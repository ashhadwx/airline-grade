import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Duty } from "@/lib/models";
import { dutyUnassignSchema } from "@/lib/validations/duty";
import { requireRole, apiError, apiSuccess } from "@/lib/api";
import { ROLES } from "@/lib/constants";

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
    const parsed = dutyUnassignSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid input", "VALIDATION_ERROR", parsed.error.flatten(), 400);
    }
    const uid = new mongoose.Types.ObjectId(parsed.data.userId);
    await connectDB();
    const duty = await Duty.findOne({
      _id: id,
      orgId: new mongoose.Types.ObjectId(orgId),
    });
    if (!duty) return apiError("Not found", "NOT_FOUND", undefined, 404);
    duty.assignedUserIds = duty.assignedUserIds.filter((a: mongoose.Types.ObjectId) => !a.equals(uid));
    duty.updatedBy = new mongoose.Types.ObjectId(session.user.id);
    await duty.save();
    const updated = await Duty.findById(id)
      .populate("createdBy", "name email")
      .populate("assignedUserIds", "name email base")
      .lean();
    return apiSuccess(updated);
  } catch (e) {
    console.error(e);
    return apiError("Failed to unassign", "INTERNAL_ERROR", undefined, 500);
  }
}
