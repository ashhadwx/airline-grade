import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { crewUpdateSchema } from "@/lib/validations/crew";
import { requireRole, apiError, apiSuccess, getAllowedRolesForCreation } from "@/lib/api";
import { ROLES } from "@/lib/constants";
import type { Role } from "@/lib/constants";
import { logAudit } from "@/lib/audit";

function getOrgScope(session: { user: { role: string; orgId?: string } }, orgId: string | null) {
  return session.user.role === ROLES.SUPER_ADMIN ? orgId : session.user.orgId;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, orgId, error } = await requireRole([
    ROLES.SUPER_ADMIN,
    ROLES.ORG_ADMIN,
    ROLES.SCHEDULER,
    ROLES.MANAGER,
    ROLES.CREW,
  ]);
  if (error) return error;
  const { id } = await params;
  const scopeOrg = getOrgScope(session, orgId || null);
  if (!scopeOrg) return apiError("Org required", "FORBIDDEN", undefined, 403);
  await connectDB();
  const user = await User.findOne({
    _id: id,
    orgId: new mongoose.Types.ObjectId(scopeOrg),
  })
    .select("-passwordHash")
    .lean();
  if (!user) return apiError("Not found", "NOT_FOUND", undefined, 404);
  if (session.user.role === ROLES.CREW && session.user.id !== id) {
    return apiError("Forbidden", "FORBIDDEN", undefined, 403);
  }
  const allowedRoles = getAllowedRolesForCreation(session.user.role as Role);
  const userRole = (user as { role?: string }).role;
  if (allowedRoles.length > 0 && userRole && !allowedRoles.includes(userRole as Role) && session.user.id !== id) {
    return apiError("You cannot view this user", "FORBIDDEN", undefined, 403);
  }
  return apiSuccess(user);
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, orgId, error } = await requireRole([
    ROLES.SUPER_ADMIN,
    ROLES.ORG_ADMIN,
    ROLES.SCHEDULER,
    ROLES.MANAGER,
    ROLES.CREW,
  ]);
  if (error) return error;
  const { id } = await params;
  const scopeOrg = getOrgScope(session, orgId || null);
  if (!scopeOrg) return apiError("Org required", "FORBIDDEN", undefined, 403);
  const isSelf = session.user.id === id;
  const canEditOthers = (
    [ROLES.SUPER_ADMIN, ROLES.ORG_ADMIN, ROLES.SCHEDULER, ROLES.MANAGER] as string[]
  ).includes(session.user.role);
  if (!isSelf && !canEditOthers) {
    return apiError("Forbidden", "FORBIDDEN", undefined, 403);
  }
  try {
    const body = await req.json();
    const parsed = crewUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid input", "VALIDATION_ERROR", parsed.error.flatten(), 400);
    }
    await connectDB();
    const user = await User.findOne({
      _id: id,
      orgId: new mongoose.Types.ObjectId(scopeOrg),
    });
    if (!user) return apiError("Not found", "NOT_FOUND", undefined, 404);
    const allowedRoles = getAllowedRolesForCreation(session.user.role as Role);
    if (allowedRoles.length > 0 && !allowedRoles.includes(user.role as Role) && !isSelf) {
      return apiError("You cannot edit this user", "FORBIDDEN", undefined, 403);
    }
    if (parsed.data.role !== undefined && allowedRoles.length > 0 && !allowedRoles.includes(parsed.data.role as Role)) {
      return apiError("You cannot assign this role", "FORBIDDEN", undefined, 403);
    }
    if (isSelf && !canEditOthers) {
      const allowed = ["name", "phone", "base", "emergencyContact", "image"];
      const update: Record<string, unknown> = {};
      for (const k of allowed) {
        if (parsed.data[k as keyof typeof parsed.data] !== undefined) {
          update[k] = parsed.data[k as keyof typeof parsed.data];
        }
      }
      await User.updateOne({ _id: id }, { $set: update });
    } else {
      const update: Record<string, unknown> = { ...parsed.data };
      if (parsed.data.newPassword) {
        update.passwordHash = await bcrypt.hash(parsed.data.newPassword as string, 10);
        delete update.newPassword;
      }
      delete (update as Record<string, unknown>).password;
      await User.updateOne({ _id: id, orgId: user.orgId }, { $set: update });
    }
    await logAudit({
      orgId: user.orgId,
      actorUserId: new mongoose.Types.ObjectId(session.user.id),
      action: "update",
      entityType: "User",
      entityId: user._id,
      after: parsed.data as unknown as Record<string, unknown>,
    });
    const updated = await User.findById(id).select("-passwordHash").lean();
    return apiSuccess(updated);
  } catch (e) {
    console.error(e);
    return apiError("Failed to update", "INTERNAL_ERROR", undefined, 500);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, orgId, error } = await requireRole([ROLES.SUPER_ADMIN, ROLES.ORG_ADMIN]);
  if (error) return error;
  const scopeOrg = getOrgScope(session, orgId || null);
  if (!scopeOrg) return apiError("Org required", "FORBIDDEN", undefined, 403);
  const { id } = await params;
  await connectDB();
  const user = await User.findOne({
    _id: id,
    orgId: new mongoose.Types.ObjectId(scopeOrg),
  });
  if (!user) return apiError("Not found", "NOT_FOUND", undefined, 404);
  const allowedRoles = getAllowedRolesForCreation(session.user.role as Role);
  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role as Role)) {
    return apiError("You cannot delete this user", "FORBIDDEN", undefined, 403);
  }
  await User.deleteOne({ _id: id });
  await logAudit({
    orgId: user.orgId,
    actorUserId: new mongoose.Types.ObjectId(session.user.id),
    action: "delete",
    entityType: "User",
    entityId: user._id,
  });
  return apiSuccess({ deleted: true });
}
