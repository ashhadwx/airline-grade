import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Duty } from "@/lib/models";
import { dutyAssignSchema } from "@/lib/validations/duty";
import { requireRole, apiError, apiSuccess } from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { createNotification } from "@/lib/notifications";
import { validateCrewAssignment } from "@/lib/validations/crew-assignment";

export async function POST(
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
    const parsed = dutyAssignSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid input", "VALIDATION_ERROR", parsed.error.flatten(), 400);
    }
    const { userId, overrideReason } = parsed.data;
    await connectDB();
    const duty = await Duty.findOne({
      _id: id,
      orgId: new mongoose.Types.ObjectId(orgId),
    });
    if (!duty) return apiError("Not found", "NOT_FOUND", undefined, 404);
    const uid = new mongoose.Types.ObjectId(userId);
    
    // Check if already assigned
    if (duty.assignedUserIds.some((a: mongoose.Types.ObjectId) => a.equals(uid))) {
      return apiSuccess(duty);
    }

    // Validate crew assignment
    const validation = await validateCrewAssignment(
      uid,
      duty._id,
      duty.start,
      duty.end,
      duty.orgId,
      overrideReason
    );

    if (!validation.valid) {
      return apiError(
        "Crew assignment validation failed",
        "VALIDATION_ERROR",
        {
          errors: validation.errors,
          warnings: validation.warnings,
        },
        400
      );
    }

    // If warnings exist, log them but allow assignment
    if (validation.warnings.length > 0) {
      console.warn(`[crew-assignment] Warnings for user ${userId} on duty ${id}:`, validation.warnings);
    }

    duty.assignedUserIds.push(uid);
    duty.updatedBy = new mongoose.Types.ObjectId(session.user.id);
    if (overrideReason) duty.overrideReason = overrideReason;
    await duty.save();
    await createNotification({
      orgId: duty.orgId,
      userId: uid,
      type: "duty_assigned",
      title: "Duty assigned",
      body: `You have been assigned to a ${duty.type} duty.`,
      link: `/roster?duty=${duty._id}`,
    });
    const updated = await Duty.findById(id)
      .populate("createdBy", "name email")
      .populate("assignedUserIds", "name email base")
      .lean();
    return apiSuccess(updated);
  } catch (e) {
    console.error(e);
    return apiError("Failed to assign", "INTERNAL_ERROR", undefined, 500);
  }
}
