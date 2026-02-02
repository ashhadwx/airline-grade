import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Organization } from "@/lib/models";
import { settingsSchema } from "@/lib/validations/settings";
import { requireRole, apiError, apiSuccess } from "@/lib/api";
import { ROLES } from "@/lib/constants";

export async function GET(req: NextRequest) {
  const { session, orgId, error } = await requireRole([
    ROLES.SUPER_ADMIN,
    ROLES.ORG_ADMIN,
    ROLES.SCHEDULER,
    ROLES.MANAGER,
    ROLES.CREW,
  ]);
  if (error) return error;
  const targetOrg = session.user.role === ROLES.SUPER_ADMIN
    ? req.nextUrl.searchParams.get("orgId") || orgId
    : orgId;
  if (!targetOrg) return apiError("Org required", "FORBIDDEN", undefined, 403);
  await connectDB();
  const org = await Organization.findById(targetOrg).lean();
  if (!org) return apiError("Organization not found", "NOT_FOUND", undefined, 404);
  return apiSuccess(org);
}

export async function PUT(req: NextRequest) {
  const { session, orgId, error } = await requireRole([ROLES.ORG_ADMIN, ROLES.SUPER_ADMIN]);
  if (error) return error;
  const targetOrg = session.user.role === ROLES.SUPER_ADMIN
    ? req.nextUrl.searchParams.get("orgId") || orgId
    : orgId;
  if (!targetOrg) return apiError("Org required", "FORBIDDEN", undefined, 403);
  try {
    const body = await req.json();
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid input", "VALIDATION_ERROR", parsed.error.flatten(), 400);
    }
    await connectDB();
    const update: Record<string, unknown> = {};
    if (parsed.data.timezone !== undefined) update.timezone = parsed.data.timezone;
    if (parsed.data.bases !== undefined) {
      if (!update.settings) update.settings = {};
      (update.settings as Record<string, unknown>).bases = parsed.data.bases;
    }
    if (parsed.data.dutyTypes !== undefined) {
      if (!update.settings) update.settings = {};
      (update.settings as Record<string, unknown>).dutyTypes = parsed.data.dutyTypes;
    }
    if (parsed.data.minRestHours !== undefined) {
      if (!update.settings) update.settings = {};
      (update.settings as Record<string, unknown>).minRestHours = parsed.data.minRestHours;
    }
    if (parsed.data.maxDutyHoursPerDay !== undefined) {
      if (!update.settings) update.settings = {};
      (update.settings as Record<string, unknown>).maxDutyHoursPerDay = parsed.data.maxDutyHoursPerDay;
    }
    if (parsed.data.maxDutyHoursPerWeek !== undefined) {
      if (!update.settings) update.settings = {};
      (update.settings as Record<string, unknown>).maxDutyHoursPerWeek = parsed.data.maxDutyHoursPerWeek;
    }
    if (parsed.data.allowOverride !== undefined) {
      if (!update.settings) update.settings = {};
      (update.settings as Record<string, unknown>).allowOverride = parsed.data.allowOverride;
    }
    const orgDoc = await Organization.findById(targetOrg);
    if (!orgDoc) return apiError("Organization not found", "NOT_FOUND", undefined, 404);
    const current = orgDoc.settings || {};
    const newSettings = {
      ...current,
      ...(parsed.data.minRestHours !== undefined && { minRestHours: parsed.data.minRestHours }),
      ...(parsed.data.maxDutyHoursPerDay !== undefined && { maxDutyHoursPerDay: parsed.data.maxDutyHoursPerDay }),
      ...(parsed.data.maxDutyHoursPerWeek !== undefined && { maxDutyHoursPerWeek: parsed.data.maxDutyHoursPerWeek }),
      ...(parsed.data.allowOverride !== undefined && { allowOverride: parsed.data.allowOverride }),
      ...(parsed.data.bases !== undefined && { bases: parsed.data.bases }),
      ...(parsed.data.dutyTypes !== undefined && { dutyTypes: parsed.data.dutyTypes }),
    };
    await Organization.updateOne(
      { _id: new mongoose.Types.ObjectId(targetOrg) },
      {
        $set: {
          ...(parsed.data.timezone !== undefined && { timezone: parsed.data.timezone }),
          settings: newSettings,
        },
      }
    );
    const org = await Organization.findById(targetOrg).lean();
    return apiSuccess(org);
  } catch (e) {
    console.error(e);
    return apiError("Failed to update settings", "INTERNAL_ERROR", undefined, 500);
  }
}
