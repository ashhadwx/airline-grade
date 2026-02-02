import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { SwapRequest, Duty } from "@/lib/models";
import type { ISwapRequest } from "@/lib/models/SwapRequest";
import { swapReviewSchema } from "@/lib/validations/swap";
import { requireRole, apiError, apiSuccess } from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { createNotification, createNotificationForUsers } from "@/lib/notifications";
import { sendSwapNotificationEmail } from "@/lib/email";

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
  const swap = (await SwapRequest.findOne({
    _id: id,
    orgId: new mongoose.Types.ObjectId(scopeOrg),
  })
    .populate("fromUserId", "name email")
    .populate("toUserId", "name email")
    .populate("dutyId")
    .populate("reviewedBy", "name email")
    .lean()) as (ISwapRequest & { fromUserId: { _id: mongoose.Types.ObjectId; email?: string }; toUserId?: { _id: mongoose.Types.ObjectId; email?: string }; dutyId?: mongoose.Types.ObjectId | { _id: mongoose.Types.ObjectId; assignedUserIds: mongoose.Types.ObjectId[] }; reviewedBy?: { _id: mongoose.Types.ObjectId } }) | null;
  if (!swap) return apiError("Not found", "NOT_FOUND", undefined, 404);
  const fromUserId = swap.fromUserId && typeof swap.fromUserId === "object" && "_id" in swap.fromUserId ? swap.fromUserId._id : swap.fromUserId;
  if (session.user.role === ROLES.CREW && String(fromUserId) !== session.user.id) {
    return apiError("Forbidden", "FORBIDDEN", undefined, 403);
  }
  return apiSuccess(swap);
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
    const parsed = swapReviewSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid input", "VALIDATION_ERROR", parsed.error.flatten(), 400);
    }
    await connectDB();
    const swap = await SwapRequest.findOne({
      _id: id,
      orgId: new mongoose.Types.ObjectId(orgId),
    })
      .populate("fromUserId", "name email")
      .populate("toUserId", "name email")
      .populate("dutyId");
    if (!swap) return apiError("Not found", "NOT_FOUND", undefined, 404);
    if (swap.status !== "pending") {
      return apiError("Swap already reviewed", "BAD_REQUEST", undefined, 400);
    }
    swap.status = parsed.data.status;
    swap.reviewedBy = new mongoose.Types.ObjectId(session.user.id);
    swap.reviewedAt = new Date();
    swap.reviewNotes = parsed.data.reviewNotes;
    await swap.save();
    const duty = swap.dutyId as { _id: mongoose.Types.ObjectId; assignedUserIds: mongoose.Types.ObjectId[] };
    if (parsed.data.status === "approved" && duty && swap.toUserId) {
      const toUid = (swap.toUserId as { _id: mongoose.Types.ObjectId })._id;
      const fromUid = (swap.fromUserId as { _id: mongoose.Types.ObjectId })._id;
      await Duty.updateOne(
        { _id: duty._id },
        {
          $pull: { assignedUserIds: fromUid },
          $addToSet: { assignedUserIds: toUid },
          $set: { updatedBy: new mongoose.Types.ObjectId(session.user.id) },
        }
      );
      await createNotificationForUsers(
        new mongoose.Types.ObjectId(orgId),
        [fromUid, toUid],
        "swap_approved",
        "Swap approved",
        "The duty swap has been approved and roster updated.",
        "/roster"
      );
      const fromEmail = (swap.fromUserId as { email?: string }).email;
      const toEmail = (swap.toUserId as { email?: string }).email;
      if (fromEmail) await sendSwapNotificationEmail(fromEmail, "Swap approved", "Your swap was approved.");
      if (toEmail) await sendSwapNotificationEmail(toEmail, "Swap approved", "You have been assigned to a swapped duty.");
    } else if (parsed.data.status === "rejected") {
      await createNotification({
        orgId: swap.orgId,
        userId: (swap.fromUserId as { _id: mongoose.Types.ObjectId })._id,
        type: "swap_rejected",
        title: "Swap rejected",
        body: "Your swap request was rejected.",
        link: "/swaps",
      });
    }
    const updated = await SwapRequest.findById(id)
      .populate("fromUserId", "name email")
      .populate("toUserId", "name email")
      .populate("dutyId")
      .populate("reviewedBy", "name email")
      .lean();
    return apiSuccess(updated);
  } catch (e) {
    console.error(e);
    return apiError("Failed to review swap", "INTERNAL_ERROR", undefined, 500);
  }
}
