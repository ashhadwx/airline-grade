import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { LeaveRequest } from "@/lib/models";
import type { ILeaveRequest } from "@/lib/models/LeaveRequest";
import { leaveReviewSchema } from "@/lib/validations/leave";
import { requireRole, apiError, apiSuccess } from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { createNotification } from "@/lib/notifications";
import { sendLeaveApprovalEmail } from "@/lib/email";

/** Get user ObjectId from populated or raw ref */
function getUserId(
  userId: mongoose.Types.ObjectId | { _id: mongoose.Types.ObjectId; email?: string }
): mongoose.Types.ObjectId {
  if (userId && typeof userId === "object" && "_id" in userId) {
    return userId._id;
  }
  return userId as mongoose.Types.ObjectId;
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
  const scopeOrg = session.user.role === ROLES.SUPER_ADMIN
    ? req.nextUrl.searchParams.get("orgId") || orgId
    : orgId;
  if (!scopeOrg) return apiError("Org required", "FORBIDDEN", undefined, 403);
  const { id } = await params;
  await connectDB();
  const leave = (await LeaveRequest.findOne({
    _id: id,
    orgId: new mongoose.Types.ObjectId(scopeOrg),
  })
    .populate("userId", "name email")
    .populate("reviewedBy", "name email")
    .lean()) as (ILeaveRequest & { userId: mongoose.Types.ObjectId | { _id: mongoose.Types.ObjectId; email?: string }; reviewedBy?: { _id: mongoose.Types.ObjectId } }) | null;
  if (!leave) return apiError("Not found", "NOT_FOUND", undefined, 404);
  const leaveUserId = getUserId(leave.userId);
  if (session.user.role === ROLES.CREW && String(leaveUserId) !== session.user.id) {
    return apiError("Forbidden", "FORBIDDEN", undefined, 403);
  }
  return apiSuccess(leave);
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
    const parsed = leaveReviewSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid input", "VALIDATION_ERROR", parsed.error.flatten(), 400);
    }
    await connectDB();
    const leave = await LeaveRequest.findOne({
      _id: id,
      orgId: new mongoose.Types.ObjectId(orgId),
    }).populate("userId", "name email");
    if (!leave) return apiError("Not found", "NOT_FOUND", undefined, 404);
    if (leave.status !== "pending") {
      return apiError("Leave already reviewed", "BAD_REQUEST", undefined, 400);
    }
    leave.status = parsed.data.status;
    leave.reviewedBy = new mongoose.Types.ObjectId(session.user.id);
    leave.reviewedAt = new Date();
    leave.reviewNotes = parsed.data.reviewNotes;
    await leave.save();
    const leaveUserId = getUserId(leave.userId as mongoose.Types.ObjectId | { _id: mongoose.Types.ObjectId; email?: string });
    const leaveUser = leave.userId as { _id: mongoose.Types.ObjectId; email?: string } | undefined;
    const leaveUserEmail = leaveUser && typeof leaveUser === "object" && "email" in leaveUser ? leaveUser.email : undefined;
    await createNotification({
      orgId: leave.orgId,
      userId: leaveUserId,
      type: "leave_reviewed",
      title: `Leave ${parsed.data.status}`,
      body: `Your leave request has been ${parsed.data.status}.`,
      link: "/leaves",
    });
    if (leaveUserEmail) {
      await sendLeaveApprovalEmail(
        leaveUserEmail,
        parsed.data.status,
        leave.type,
        leave.start.toISOString().slice(0, 10),
        leave.end.toISOString().slice(0, 10)
      );
    }
    const updated = await LeaveRequest.findById(id)
      .populate("userId", "name email")
      .populate("reviewedBy", "name email")
      .lean();
    return apiSuccess(updated);
  } catch (e) {
    console.error(e);
    return apiError("Failed to review leave", "INTERNAL_ERROR", undefined, 500);
  }
}
