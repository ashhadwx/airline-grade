import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Duty } from "@/lib/models";
import { dutyCreateSchema } from "@/lib/validations/duty";
import { requireRole, apiError, apiSuccess } from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { logAudit } from "@/lib/audit";
import { validateCrewAssignment } from "@/lib/validations/crew-assignment";

export async function GET(req: NextRequest) {
  const { session, orgId, error } = await requireRole([
    ROLES.SUPER_ADMIN,
    ROLES.ORG_ADMIN,
    ROLES.SCHEDULER,
    ROLES.MANAGER,
    ROLES.CREW,
  ]);
  if (error) return error;
  const scopeOrg = session.user.role === ROLES.SUPER_ADMIN
    ? req.nextUrl.searchParams.get("orgId") || orgId
    : orgId;
  if (!scopeOrg) return apiError("Org required", "FORBIDDEN", undefined, 403);
  const startParam = req.nextUrl.searchParams.get("start");
  const endParam = req.nextUrl.searchParams.get("end");
  const base = req.nextUrl.searchParams.get("base");
  const userId = req.nextUrl.searchParams.get("userId");
  const type = req.nextUrl.searchParams.get("type");
  await connectDB();
  const query: Record<string, unknown> = { orgId: new mongoose.Types.ObjectId(scopeOrg) };
  if (base) query.base = base;
  if (type) query.type = type;
  if (userId) query.assignedUserIds = new mongoose.Types.ObjectId(userId);
  if (startParam && endParam) {
    query.start = { $gte: new Date(startParam), $lte: new Date(endParam) };
  } else if (startParam) {
    query.start = { $gte: new Date(startParam) };
  } else if (endParam) {
    query.end = { $lte: new Date(endParam) };
  }
  const duties = await Duty.find(query)
    .populate("createdBy", "name email")
    .populate("assignedUserIds", "name email base")
    .sort({ start: 1 })
    .lean();
  let result = duties;
  if (session.user.role === ROLES.CREW) {
    const myId = new mongoose.Types.ObjectId(session.user.id);
    result = duties.filter((d) =>
      (d.assignedUserIds as { _id: mongoose.Types.ObjectId }[]).some(
        (u) => u._id && u._id.equals(myId)
      )
    );
  }
  return apiSuccess(result);
}

export async function POST(req: NextRequest) {
  const { session, orgId, error } = await requireRole([
    ROLES.SUPER_ADMIN,
    ROLES.ORG_ADMIN,
    ROLES.SCHEDULER,
    ROLES.MANAGER,
  ]);
  if (error) return error;
  if (!orgId) return apiError("Org required", "FORBIDDEN", undefined, 403);
  try {
    const body = await req.json();
    const parsed = dutyCreateSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid input", "VALIDATION_ERROR", parsed.error.flatten(), 400);
    }
    const data = parsed.data;
    await connectDB();

    // Check for duplicate flight duties
    if (data.type === "flight" && data.metadata?.flightNo && data.metadata?.origin && data.metadata?.destination) {
      const normalizedFlightNo = data.metadata.flightNo.toUpperCase().replace(/\s+/g, "").trim();
      const normalizedOrigin = data.metadata.origin.toUpperCase().slice(0, 3).trim();
      const normalizedDestination = data.metadata.destination.toUpperCase().slice(0, 3).trim();
      const startDate = new Date(data.start);
      const startDateStart = new Date(startDate);
      startDateStart.setHours(0, 0, 0, 0);
      const startDateEnd = new Date(startDate);
      startDateEnd.setHours(23, 59, 59, 999);

      const existingDuty = await Duty.findOne({
        orgId: new mongoose.Types.ObjectId(orgId),
        type: "flight",
        "metadata.flightNo": { $regex: new RegExp(`^${normalizedFlightNo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") },
        "metadata.origin": { $regex: new RegExp(`^${normalizedOrigin.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") },
        "metadata.destination": { $regex: new RegExp(`^${normalizedDestination.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") },
        start: { $gte: startDateStart, $lte: startDateEnd },
      })
        .select("_id")
        .lean() as { _id: mongoose.Types.ObjectId } | null;

      if (existingDuty) {
        return apiError(
          "Duplicate flight duty",
          "DUPLICATE_ERROR",
          {
            message: `A duty for flight ${normalizedFlightNo} from ${normalizedOrigin} to ${normalizedDestination} on ${startDateStart.toISOString().slice(0, 10)} already exists.`,
            existingDutyId: String(existingDuty._id),
          },
          409
        );
      }
    }

    // Validate crew assignments if provided
    if (data.assignedUserIds && data.assignedUserIds.length > 0) {
      const orgObjId = new mongoose.Types.ObjectId(orgId);
      const tempDutyId = new mongoose.Types.ObjectId(); // Temporary ID for validation
      const validationErrors: string[] = [];
      const validationWarnings: string[] = [];

      for (const userId of data.assignedUserIds) {
        const uid = new mongoose.Types.ObjectId(userId);
        const validation = await validateCrewAssignment(
          uid,
          tempDutyId,
          data.start,
          data.end,
          orgObjId,
          data.overrideReason
        );

        if (!validation.valid) {
          validationErrors.push(`User ${userId}: ${validation.errors.join("; ")}`);
        }
        if (validation.warnings.length > 0) {
          validationWarnings.push(`User ${userId}: ${validation.warnings.join("; ")}`);
        }
      }

      // If errors exist and no override reason, reject
      if (validationErrors.length > 0 && !data.overrideReason) {
        return apiError(
          "Crew assignment validation failed",
          "VALIDATION_ERROR",
          {
            errors: validationErrors,
            warnings: validationWarnings,
          },
          400
        );
      }

      // Log warnings if any
      if (validationWarnings.length > 0) {
        console.warn(`[duty-creation] Warnings:`, validationWarnings);
      }
    }

    const duty = await Duty.create({
      orgId: new mongoose.Types.ObjectId(orgId),
      type: data.type,
      start: data.start,
      end: data.end,
      base: data.base,
      metadata: data.metadata,
      assignedUserIds: (data.assignedUserIds || []).map((id) => new mongoose.Types.ObjectId(id)),
      overrideReason: data.overrideReason,
      createdBy: new mongoose.Types.ObjectId(session.user.id),
    });
    await logAudit({
      orgId: duty.orgId,
      actorUserId: new mongoose.Types.ObjectId(session.user.id),
      action: "create",
      entityType: "Duty",
      entityId: duty._id,
      after: { type: duty.type, start: duty.start, base: duty.base },
    });
    const populated = await Duty.findById(duty._id)
      .populate("createdBy", "name email")
      .populate("assignedUserIds", "name email base")
      .lean();
    return apiSuccess(populated, 201);
  } catch (e) {
    console.error(e);
    return apiError("Failed to create duty", "INTERNAL_ERROR", undefined, 500);
  }
}
