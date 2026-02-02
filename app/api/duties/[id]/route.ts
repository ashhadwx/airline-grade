import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Duty } from "@/lib/models";
import type { IDuty } from "@/lib/models/Duty";
import { dutyUpdateSchema } from "@/lib/validations/duty";
import { requireRole, apiError, apiSuccess } from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { logAudit } from "@/lib/audit";
import { validateCrewAssignment } from "@/lib/validations/crew-assignment";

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
  const scopeOrg = session.user.role === ROLES.SUPER_ADMIN
    ? req.nextUrl.searchParams.get("orgId") || orgId
    : orgId;
  if (!scopeOrg) return apiError("Org required", "FORBIDDEN", undefined, 403);
  const { id } = await params;
  await connectDB();
  const duty = (await Duty.findOne({
    _id: id,
    orgId: new mongoose.Types.ObjectId(scopeOrg),
  })
    .populate("createdBy", "name email")
    .populate("updatedBy", "name email")
    .populate("assignedUserIds", "name email base")
    .lean()) as (Omit<IDuty, "assignedUserIds"> & { assignedUserIds: { _id: mongoose.Types.ObjectId }[] }) | null;
  if (!duty) return apiError("Not found", "NOT_FOUND", undefined, 404);
  if (session.user.role === ROLES.CREW) {
    const myId = new mongoose.Types.ObjectId(session.user.id);
    const assigned = duty.assignedUserIds || [];
    if (!assigned.some((u) => u._id && u._id.equals(myId))) {
      return apiError("Forbidden", "FORBIDDEN", undefined, 403);
    }
  }
  return apiSuccess(duty);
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
  ]);
  if (error) return error;
  if (!orgId) return apiError("Org required", "FORBIDDEN", undefined, 403);
  const { id } = await params;
  try {
    const body = await req.json();
    const parsed = dutyUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid input", "VALIDATION_ERROR", parsed.error.flatten(), 400);
    }
    await connectDB();
    const duty = await Duty.findOne({
      _id: id,
      orgId: new mongoose.Types.ObjectId(orgId),
    });
    if (!duty) return apiError("Not found", "NOT_FOUND", undefined, 404);
    const before = duty.toObject();
    const update: Record<string, unknown> = { ...parsed.data };
    
    // Determine final duty times (use updated times if provided, otherwise existing)
    const finalStart = (update.start ? new Date(update.start as string) : duty.start) as Date;
    const finalEnd = (update.end ? new Date(update.end as string) : duty.end) as Date;
    
    // Validate crew assignments if being updated
    if (update.assignedUserIds) {
      const newUserIds = (parsed.data.assignedUserIds || []).map(
        (uid) => new mongoose.Types.ObjectId(uid)
      );
      const existingUserIds = (duty.assignedUserIds || []).map((uid: mongoose.Types.ObjectId) => uid.toString());
      const newlyAdded = newUserIds.filter(
        (uid) => !existingUserIds.includes(uid.toString())
      );

      if (newlyAdded.length > 0) {
        const validationErrors: string[] = [];
        const validationWarnings: string[] = [];

        for (const userId of newlyAdded) {
          const validation = await validateCrewAssignment(
            userId,
            duty._id,
            finalStart,
            finalEnd,
            duty.orgId,
            parsed.data.overrideReason
          );

          if (!validation.valid) {
            validationErrors.push(`User ${userId}: ${validation.errors.join("; ")}`);
          }
          if (validation.warnings.length > 0) {
            validationWarnings.push(`User ${userId}: ${validation.warnings.join("; ")}`);
          }
        }

        // If errors exist and no override reason, reject
        if (validationErrors.length > 0 && !parsed.data.overrideReason) {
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
          console.warn(`[duty-update] Warnings:`, validationWarnings);
        }
      }

      update.assignedUserIds = newUserIds;
    }
    
    update.updatedBy = new mongoose.Types.ObjectId(session.user.id);
    await Duty.updateOne({ _id: id }, { $set: update });
    await logAudit({
      orgId: duty.orgId,
      actorUserId: new mongoose.Types.ObjectId(session.user.id),
      action: "update",
      entityType: "Duty",
      entityId: duty._id,
      before: before as unknown as Record<string, unknown>,
      after: { ...before, ...update } as unknown as Record<string, unknown>,
    });
    const updated = await Duty.findById(id)
      .populate("createdBy", "name email")
      .populate("assignedUserIds", "name email base")
      .lean();
    return apiSuccess(updated);
  } catch (e) {
    console.error(e);
    return apiError("Failed to update duty", "INTERNAL_ERROR", undefined, 500);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, orgId, error } = await requireRole([
    ROLES.SUPER_ADMIN,
    ROLES.ORG_ADMIN,
    ROLES.SCHEDULER,
    ROLES.MANAGER,
  ]);
  if (error) return error;
  if (!orgId) return apiError("Org required", "FORBIDDEN", undefined, 403);
  const { id } = await params;
  await connectDB();
  const duty = await Duty.findOne({
    _id: id,
    orgId: new mongoose.Types.ObjectId(orgId),
  });
  if (!duty) return apiError("Not found", "NOT_FOUND", undefined, 404);
  await Duty.deleteOne({ _id: id });
  await logAudit({
    orgId: duty.orgId,
    actorUserId: new mongoose.Types.ObjectId(session.user.id),
    action: "delete",
    entityType: "Duty",
    entityId: duty._id,
  });
  return apiSuccess({ deleted: true });
}
