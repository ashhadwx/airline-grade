import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { SwapRequest, Duty } from "@/lib/models";
import { swapCreateSchema } from "@/lib/validations/swap";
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
  const scopeOrg = session.user.role === ROLES.SUPER_ADMIN
    ? req.nextUrl.searchParams.get("orgId") || orgId
    : orgId;
  if (!scopeOrg) return apiError("Org required", "FORBIDDEN", undefined, 403);
  const statusParam = req.nextUrl.searchParams.get("status");
  await connectDB();
  const query: Record<string, unknown> = { orgId: new mongoose.Types.ObjectId(scopeOrg) };
  if (session.user.role === ROLES.CREW) {
    query.fromUserId = new mongoose.Types.ObjectId(session.user.id);
  }
  if (statusParam) query.status = statusParam;
  const swaps = await SwapRequest.find(query)
    .populate("fromUserId", "name email")
    .populate("toUserId", "name email")
    .populate("dutyId")
    .populate("reviewedBy", "name email")
    .sort({ createdAt: -1 })
    .lean();
  return apiSuccess(swaps);
}

export async function POST(req: NextRequest) {
  const { session, orgId, error } = await requireRole([
    ROLES.SUPER_ADMIN,
    ROLES.ORG_ADMIN,
    ROLES.SCHEDULER,
    ROLES.MANAGER,
    ROLES.CREW,
  ]);
  if (error) return error;
  if (!orgId) return apiError("Org required", "FORBIDDEN", undefined, 403);
  try {
    const body = await req.json();
    const parsed = swapCreateSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid input", "VALIDATION_ERROR", parsed.error.flatten(), 400);
    }
    await connectDB();
    const duty = await Duty.findOne({
      _id: parsed.data.dutyId,
      orgId: new mongoose.Types.ObjectId(orgId),
    });
    if (!duty) return apiError("Duty not found", "NOT_FOUND", undefined, 404);

    const canCreateOnBehalf =
      session.user.role === ROLES.SUPER_ADMIN || session.user.role === ROLES.ORG_ADMIN;
    const requestedFromId = parsed.data.fromUserId
      ? new mongoose.Types.ObjectId(parsed.data.fromUserId)
      : null;

    let fromUserId: mongoose.Types.ObjectId;
    if (canCreateOnBehalf && requestedFromId) {
      const assignedIds = duty.assignedUserIds as mongoose.Types.ObjectId[];
      const isAssignedToDuty = assignedIds.some((a: mongoose.Types.ObjectId) =>
        a.equals(requestedFromId)
      );
      if (!isAssignedToDuty) {
        return apiError("Selected user is not assigned to this duty", "FORBIDDEN", undefined, 403);
      }
      if (session.user.role === ROLES.ORG_ADMIN) {
        const { User } = await import("@/lib/models");
        const targetUser = await User.findOne({
          _id: requestedFromId,
          orgId: new mongoose.Types.ObjectId(orgId),
        }).select("_id").lean();
        if (!targetUser) {
          return apiError("User is not in your organization", "FORBIDDEN", undefined, 403);
        }
      }
      fromUserId = requestedFromId;
    } else {
      const myId = new mongoose.Types.ObjectId(session.user.id);
      const isAssigned = duty.assignedUserIds.some((a: mongoose.Types.ObjectId) => a.equals(myId));
      if (!isAssigned) {
        return apiError("You are not assigned to this duty", "FORBIDDEN", undefined, 403);
      }
      fromUserId = myId;
    }

    const swap = await SwapRequest.create({
      orgId: new mongoose.Types.ObjectId(orgId),
      fromUserId,
      dutyId: new mongoose.Types.ObjectId(parsed.data.dutyId),
      toUserId: parsed.data.toUserId
        ? new mongoose.Types.ObjectId(parsed.data.toUserId)
        : undefined,
      notes: parsed.data.notes,
      status: "pending",
    });
    const populated = await SwapRequest.findById(swap._id)
      .populate("fromUserId", "name email")
      .populate("dutyId")
      .lean();
    return apiSuccess(populated, 201);
  } catch (e) {
    console.error(e);
    return apiError("Failed to create swap request", "INTERNAL_ERROR", undefined, 500);
  }
}
