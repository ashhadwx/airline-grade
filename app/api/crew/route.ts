import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { crewCreateSchema } from "@/lib/validations/crew";
import { requireRole, apiError, apiSuccess, getAllowedRolesForCreation } from "@/lib/api";
import { ROLES } from "@/lib/constants";
import type { Role } from "@/lib/constants";
import { logAudit } from "@/lib/audit";

export async function GET(req: NextRequest) {
  const { session, orgId, error } = await requireRole([
    ROLES.SUPER_ADMIN,
    ROLES.ORG_ADMIN,
    ROLES.SCHEDULER,
    ROLES.MANAGER,
    ROLES.CREW,
  ]);
  if (error) return error;
  const filterOrgId = session.user.role === ROLES.SUPER_ADMIN
    ? req.nextUrl.searchParams.get("orgId") || orgId
    : orgId;
  if (!filterOrgId) return apiError("Org required", "FORBIDDEN", undefined, 403);
  await connectDB();
  const base = req.nextUrl.searchParams.get("base");
  const role = req.nextUrl.searchParams.get("role");
  const forManagement = req.nextUrl.searchParams.get("forManagement") === "1";
  const query: Record<string, unknown> = { orgId: new mongoose.Types.ObjectId(filterOrgId) };
  if (base) query.base = base;
  if (role) query.role = role;
  if (forManagement) {
    const allowed = getAllowedRolesForCreation(session.user.role as Role);
    if (allowed.length) query.role = { $in: allowed };
  }
  const users = await User.find(query)
    .select("-passwordHash")
    .sort({ name: 1 })
    .lean();
  return apiSuccess(users);
}

export async function POST(req: NextRequest) {
  const { session, orgId, error } = await requireRole([
    ROLES.SUPER_ADMIN,
    ROLES.ORG_ADMIN,
    ROLES.MANAGER,
  ]);
  if (error) return error;
  if (!orgId && session.user.role !== ROLES.SUPER_ADMIN) {
    return apiError("Org required", "FORBIDDEN", undefined, 403);
  }
  const targetOrgId = orgId || req.nextUrl.searchParams.get("orgId");
  if (!targetOrgId) return apiError("Org required", "BAD_REQUEST", undefined, 400);
  
  // Check subscription for crew creation
  const { requireSubscription } = await import("@/lib/api");
  const { checkCrewLimit } = await import("@/lib/subscriptions/check");
  const subscriptionCheck = await requireSubscription(targetOrgId, session.user.role as Role);
  if (subscriptionCheck.error) return subscriptionCheck.error;
  
  const crewLimit = await checkCrewLimit(targetOrgId);
  if (!crewLimit.allowed) {
    return apiError(
      `Crew limit reached. Current: ${crewLimit.current}/${crewLimit.limit}. Please upgrade your subscription to add more crew members.`,
      "SUBSCRIPTION_LIMIT",
      { current: crewLimit.current, limit: crewLimit.limit },
      402
    );
  }
  
  try {
    const body = await req.json();
    const parsed = crewCreateSchema.safeParse({ ...body, role: body.role || "crew" });
    if (!parsed.success) {
      return apiError("Invalid input", "VALIDATION_ERROR", parsed.error.flatten(), 400);
    }
    const data = parsed.data;
    const allowedRoles = getAllowedRolesForCreation(session.user.role as Role);
    if (!allowedRoles.includes(data.role as Role)) {
      return apiError("You cannot create users with this role", "FORBIDDEN", undefined, 403);
    }
    await connectDB();
    const existing = await User.findOne({
      orgId: new mongoose.Types.ObjectId(targetOrgId),
      email: data.email,
    });
    if (existing) {
      return apiError("User with this email already exists", "CONFLICT", undefined, 409);
    }
    const passwordHash = data.password
      ? await bcrypt.hash(data.password, 10)
      : await bcrypt.hash("ChangeMe@123", 10);
    const user = await User.create({
      orgId: new mongoose.Types.ObjectId(targetOrgId),
      name: data.name,
      email: data.email,
      passwordHash,
      role: data.role,
      status: "active",
      phone: data.phone,
      base: data.base,
      image: data.image?.trim() || undefined,
      employeeId: data.employeeId,
      seniority: data.seniority,
      certifications: data.certifications,
    });
    await logAudit({
      orgId: user.orgId,
      actorUserId: new mongoose.Types.ObjectId(session.user.id),
      action: "create",
      entityType: "User",
      entityId: user._id,
      after: { email: user.email, role: user.role },
    });
    const out = user.toObject();
    delete (out as Record<string, unknown>).passwordHash;
    return apiSuccess(out, 201);
  } catch (e) {
    console.error(e);
    return apiError("Failed to create crew", "INTERNAL_ERROR", undefined, 500);
  }
}
