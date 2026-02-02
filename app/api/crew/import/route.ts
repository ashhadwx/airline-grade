import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { requireRole, apiError, apiSuccess } from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { logAudit } from "@/lib/audit";
import { getAllowedRolesForCreation } from "@/lib/rbac";
import type { Role } from "@/lib/constants";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const MAX_ROWS = 1000;

function parseCSV(text: string): string[][] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  return lines.map((line) => {
    const result: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') {
        inQuotes = !inQuotes;
      } else if ((c === "," && !inQuotes) || (c === "\t" && !inQuotes)) {
        result.push(current.trim());
        current = "";
      } else {
        current += c;
      }
    }
    result.push(current.trim());
    return result;
  });
}

function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

function validateRole(role: string, allowedRoles: Role[]): Role {
  const normalizedRole = role.toLowerCase().trim() as Role;
  if (allowedRoles.includes(normalizedRole)) {
    return normalizedRole;
  }
  return "crew"; // Default to crew if invalid
}

export async function POST(req: NextRequest) {
  const { session, orgId, error } = await requireRole([ROLES.ORG_ADMIN, ROLES.SUPER_ADMIN]);
  if (error) return error;
  if (!orgId) return apiError("Org required", "FORBIDDEN", undefined, 403);

  // Check subscription for crew import
  const userRole = session.user.role as Role;
  const { requireSubscription } = await import("@/lib/api");
  const { checkCrewLimit } = await import("@/lib/subscriptions/check");
  const subscriptionCheck = await requireSubscription(orgId, userRole);
  if (subscriptionCheck.error) return subscriptionCheck.error;

  try {
    await connectDB();
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    
    if (!file) {
      return apiError("No file provided", "BAD_REQUEST", undefined, 400);
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return apiError(
        `File size exceeds maximum allowed size of ${MAX_FILE_SIZE / 1024 / 1024}MB`,
        "BAD_REQUEST",
        undefined,
        400
      );
    }

    // Validate file type
    const validTypes = ["text/csv", "text/plain", "application/vnd.ms-excel"];
    const validExtensions = [".csv", ".txt"];
    const fileName = file.name.toLowerCase();
    const hasValidExtension = validExtensions.some((ext) => fileName.endsWith(ext));
    
    if (!validTypes.includes(file.type) && !hasValidExtension) {
      return apiError(
        "Invalid file type. Please upload a CSV file (.csv)",
        "BAD_REQUEST",
        undefined,
        400
      );
    }

    const text = await file.text();
    const rows = parseCSV(text);

    if (rows.length < 2) {
      return apiError(
        "CSV must have a header row and at least one data row",
        "BAD_REQUEST",
        undefined,
        400
      );
    }

    if (rows.length > MAX_ROWS + 1) {
      return apiError(
        `CSV exceeds maximum allowed rows of ${MAX_ROWS}. Please split your file into smaller batches.`,
        "BAD_REQUEST",
        undefined,
        400
      );
    }

    // Parse header
    const header = rows[0].map((h) => h.toLowerCase().replace(/\s/g, ""));
    const nameIdx = header.indexOf("name") >= 0 ? header.indexOf("name") : 0;
    const emailIdx = header.indexOf("email") >= 0 ? header.indexOf("email") : 1;

    if (nameIdx < 0 || emailIdx < 0) {
      return apiError(
        "CSV must contain 'name' and 'email' columns",
        "BAD_REQUEST",
        undefined,
        400
      );
    }

    const roleIdx = header.indexOf("role") >= 0 ? header.indexOf("role") : -1;
    const baseIdx = header.indexOf("base") >= 0 ? header.indexOf("base") : -1;
    const phoneIdx = header.indexOf("phone") >= 0 ? header.indexOf("phone") : -1;
    const employeeidIdx = header.indexOf("employeeid") >= 0 ? header.indexOf("employeeid") : -1;

    // Get allowed roles for the current user
    const allowedRoles = getAllowedRolesForCreation(session.user.role as Role);
    const orgObjectId = new mongoose.Types.ObjectId(orgId);
    const defaultPassword = await bcrypt.hash("ChangeMe@123", 10);

    // Pre-validate all rows and check for existing users
    const rowsToProcess: Array<{
      name: string;
      email: string;
      role: Role;
      base?: string;
      phone?: string;
      employeeId?: string;
      rowNumber: number;
    }> = [];

    const skipped: string[] = [];
    const existingEmails = new Set<string>();

    // First pass: validate and collect valid rows
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      const rowNumber = i + 1;
      const name = row[nameIdx]?.trim();
      const email = row[emailIdx]?.trim()?.toLowerCase();

      if (!name || !email) {
        skipped.push(`Row ${rowNumber}: missing name or email`);
        continue;
      }

      if (!isValidEmail(email)) {
        skipped.push(`Row ${rowNumber}: invalid email format (${email})`);
        continue;
      }

      const role = roleIdx >= 0 ? row[roleIdx]?.trim() : "crew";
      const validRole = validateRole(role, allowedRoles);

      rowsToProcess.push({
        name,
        email,
        role: validRole,
        base: baseIdx >= 0 ? row[baseIdx]?.trim() : undefined,
        phone: phoneIdx >= 0 ? row[phoneIdx]?.trim() : undefined,
        employeeId: employeeidIdx >= 0 ? row[employeeidIdx]?.trim() : undefined,
        rowNumber,
      });
    }

    if (rowsToProcess.length === 0) {
      return apiError(
        "No valid rows to import. Please check your CSV format.",
        "BAD_REQUEST",
        { skipped },
        400
      );
    }

    // Check for existing users in batch
    const emailsToCheck = rowsToProcess.map((r) => r.email);
    const existingUsers = await User.find({
      orgId: orgObjectId,
      email: { $in: emailsToCheck },
    })
      .select("email")
      .lean();

    existingUsers.forEach((user) => {
      existingEmails.add(user.email.toLowerCase());
    });

    // Filter out existing users and check limits
    const newUsersToCreate = rowsToProcess.filter((row) => !existingEmails.has(row.email));
    
    existingEmails.forEach((email) => {
      const row = rowsToProcess.find((r) => r.email === email);
      if (row) {
        skipped.push(`Row ${row.rowNumber}: ${email} already exists`);
      }
    });

    // Check crew limit
    const crewLimit = await checkCrewLimit(orgId);
    const newUsersCount = newUsersToCreate.length;

    if (crewLimit.limit !== Infinity && crewLimit.current + newUsersCount > crewLimit.limit) {
      return apiError(
        `Import would exceed crew limit. Current: ${crewLimit.current}/${crewLimit.limit}, attempting to add: ${newUsersCount}. Please upgrade your subscription or reduce the number of rows.`,
        "SUBSCRIPTION_LIMIT",
        {
          current: crewLimit.current,
          limit: crewLimit.limit,
          attempting: newUsersCount,
          skipped: skipped.length,
        },
        402
      );
    }

    // Create users
    const created: string[] = [];
    const createdUserIds: mongoose.Types.ObjectId[] = [];

    for (const userData of newUsersToCreate) {
      try {
        const user = await User.create({
          orgId: orgObjectId,
          name: userData.name,
          email: userData.email,
          passwordHash: defaultPassword,
          role: userData.role,
          status: "active",
          phone: userData.phone,
          base: userData.base,
          employeeId: userData.employeeId,
        });

        created.push(userData.email);
        createdUserIds.push(user._id);

        // Log audit for each user creation
        await logAudit({
          orgId: orgObjectId,
          actorUserId: new mongoose.Types.ObjectId(session.user.id),
          action: "import",
          entityType: "User",
          entityId: user._id,
          after: {
            email: user.email,
            role: user.role,
            name: user.name,
            source: "csv_import",
          },
        });
      } catch (err) {
        console.error(`Failed to create user ${userData.email}:`, err);
        skipped.push(`Row ${userData.rowNumber}: failed to create user (${userData.email})`);
      }
    }

    // Log bulk import audit
    if (created.length > 0) {
      await logAudit({
        orgId: orgObjectId,
        actorUserId: new mongoose.Types.ObjectId(session.user.id),
        action: "bulk_import",
        entityType: "User",
        entityId: "csv_import",
        after: {
          totalRows: rows.length - 1,
          created: created.length,
          skipped: skipped.length,
          file: file.name,
        },
      });
    }

    return apiSuccess({
      created: created.length,
      createdEmails: created,
      skipped: skipped.length,
      skippedDetails: skipped,
      summary: {
        totalRows: rows.length - 1,
        validRows: rowsToProcess.length,
        newUsers: created.length,
        existingUsers: existingEmails.size,
        errors: skipped.length - existingEmails.size,
      },
    });
  } catch (e) {
    console.error("[POST /api/crew/import]", e);
    return apiError(
      "Import failed. Please check your file format and try again.",
      "INTERNAL_ERROR",
      e instanceof Error ? { message: e.message } : undefined,
      500
    );
  }
}
