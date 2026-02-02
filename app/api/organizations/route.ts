import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Organization } from "@/lib/models";
import { organizationCreateSchema } from "@/lib/validations/organization";
import { requireRole, apiError, apiSuccess } from "@/lib/api";
import { ROLES } from "@/lib/constants";

export async function GET() {
  const { session, error } = await requireRole([ROLES.SUPER_ADMIN]);
  if (error) return error;
  if (session!.user.role !== ROLES.SUPER_ADMIN) {
    return apiError("Forbidden", "FORBIDDEN", undefined, 403);
  }
  await connectDB();
  const orgs = await Organization.find({}).sort({ name: 1 }).select("name code timezone settings _id createdAt").lean();
  return apiSuccess(orgs);
}

export async function POST(req: NextRequest) {
  const { session, error } = await requireRole([ROLES.SUPER_ADMIN]);
  if (error) return error;
  try {
    const body = await req.json();
    const parsed = organizationCreateSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid input", "VALIDATION_ERROR", parsed.error.flatten(), 400);
    }
    await connectDB();
    const existing = await Organization.findOne({ code: new RegExp(`^${parsed.data.code}$`, "i") });
    if (existing) {
      return apiError("Organization with this code already exists", "CONFLICT", undefined, 409);
    }
    const org = await Organization.create({
      name: parsed.data.name.trim(),
      code: parsed.data.code.trim().toUpperCase(),
      timezone: parsed.data.timezone ?? "Asia/Kolkata",
      settings: parsed.data.settings
        ? {
            minRestHours: parsed.data.settings.minRestHours ?? 12,
            maxDutyHoursPerDay: parsed.data.settings.maxDutyHoursPerDay ?? 14,
            maxDutyHoursPerWeek: parsed.data.settings.maxDutyHoursPerWeek ?? 60,
            allowOverride: parsed.data.settings.allowOverride ?? true,
            bases: parsed.data.settings.bases ?? [],
            dutyTypes: parsed.data.settings.dutyTypes ?? [],
          }
        : undefined,
    });
    const out = org.toObject();
    return apiSuccess(out, 201);
  } catch (e) {
    console.error("[POST /api/organizations]", e);
    return apiError("Failed to create organization", "INTERNAL_ERROR", undefined, 500);
  }
}
