import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Organization, User } from "@/lib/models";
import { organizationUpdateSchema } from "@/lib/validations/organization";
import { requireRole, apiError, apiSuccess } from "@/lib/api";
import { ROLES } from "@/lib/constants";

function canAccessOrg(role: string, orgId: string, sessionOrgId: string | undefined): boolean {
  if (role === ROLES.SUPER_ADMIN) return true;
  return role === ROLES.ORG_ADMIN && sessionOrgId === orgId;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireRole([ROLES.SUPER_ADMIN, ROLES.ORG_ADMIN]);
  if (error) return error;
  const { id } = await params;
  if (!id) return apiError("Organization ID required", "BAD_REQUEST", undefined, 400);
  const allowed = canAccessOrg(session!.user.role as string, id, session!.user.orgId as string | undefined);
  if (!allowed) return apiError("Forbidden", "FORBIDDEN", undefined, 403);
  await connectDB();
  const org = await Organization.findById(id).lean();
  if (!org) return apiError("Organization not found", "NOT_FOUND", undefined, 404);
  return apiSuccess(org);
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireRole([ROLES.SUPER_ADMIN, ROLES.ORG_ADMIN]);
  if (error) return error;
  const { id } = await params;
  if (!id) return apiError("Organization ID required", "BAD_REQUEST", undefined, 400);
  const allowed = canAccessOrg(session!.user.role as string, id, session!.user.orgId as string | undefined);
  if (!allowed) return apiError("Forbidden", "FORBIDDEN", undefined, 403);
  try {
    const body = await req.json();
    const parsed = organizationUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid input", "VALIDATION_ERROR", parsed.error.flatten(), 400);
    }
    await connectDB();
    const org = await Organization.findById(id);
    if (!org) return apiError("Organization not found", "NOT_FOUND", undefined, 404);
    if (parsed.data.name !== undefined) org.name = parsed.data.name.trim();
    if (parsed.data.code !== undefined) {
      const code = parsed.data.code.trim().toUpperCase();
      const existing = await Organization.findOne({ code, _id: { $ne: new mongoose.Types.ObjectId(id) } });
      if (existing) return apiError("Another organization with this code exists", "CONFLICT", undefined, 409);
      org.code = code;
    }
    if (parsed.data.timezone !== undefined) org.timezone = parsed.data.timezone;
    if (parsed.data.settings !== undefined) {
      const s = parsed.data.settings;
      org.settings = {
        ...org.settings,
        ...(s.minRestHours !== undefined && { minRestHours: s.minRestHours }),
        ...(s.maxDutyHoursPerDay !== undefined && { maxDutyHoursPerDay: s.maxDutyHoursPerDay }),
        ...(s.maxDutyHoursPerWeek !== undefined && { maxDutyHoursPerWeek: s.maxDutyHoursPerWeek }),
        ...(s.allowOverride !== undefined && { allowOverride: s.allowOverride }),
        ...(s.bases !== undefined && { bases: s.bases }),
        ...(s.dutyTypes !== undefined && { dutyTypes: s.dutyTypes }),
      };
    }
    await org.save();
    return apiSuccess(org.toObject());
  } catch (e) {
    console.error("[PUT /api/organizations/:id]", e);
    return apiError("Failed to update organization", "INTERNAL_ERROR", undefined, 500);
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireRole([ROLES.SUPER_ADMIN]);
  if (error) return error;
  const { id } = await params;
  if (!id) return apiError("Organization ID required", "BAD_REQUEST", undefined, 400);
  await connectDB();
  const orgId = new mongoose.Types.ObjectId(id);
  const org = await Organization.findById(orgId);
  if (!org) return apiError("Organization not found", "NOT_FOUND", undefined, 404);
  const userCount = await User.countDocuments({ orgId });
  if (userCount > 0) {
    return apiError(
      `Cannot delete: ${userCount} user(s) belong to this organization. Remove or reassign them first.`,
      "CONFLICT",
      undefined,
      409
    );
  }
  await Organization.deleteOne({ _id: orgId });
  return apiSuccess({ deleted: true });
}
