import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { LeaveRequest } from "@/lib/models";
import { leaveCreateSchema } from "@/lib/validations/leave";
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
  const userIdParam = req.nextUrl.searchParams.get("userId");
  const statusParam = req.nextUrl.searchParams.get("status");
  await connectDB();
  const query: Record<string, unknown> = { orgId: new mongoose.Types.ObjectId(scopeOrg) };
  if (session.user.role === ROLES.CREW) {
    query.userId = new mongoose.Types.ObjectId(session.user.id);
  } else if (userIdParam) {
    query.userId = new mongoose.Types.ObjectId(userIdParam);
  }
  if (statusParam) query.status = statusParam;
  const leaves = await LeaveRequest.find(query)
    .populate("userId", "name email")
    .populate("reviewedBy", "name email")
    .sort({ createdAt: -1 })
    .lean();
  return apiSuccess(leaves);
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
    const parsed = leaveCreateSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid input", "VALIDATION_ERROR", parsed.error.flatten(), 400);
    }
    await connectDB();
    const leave = await LeaveRequest.create({
      orgId: new mongoose.Types.ObjectId(orgId),
      userId: new mongoose.Types.ObjectId(session.user.id),
      type: parsed.data.type,
      start: parsed.data.start,
      end: parsed.data.end,
      reason: parsed.data.reason,
      attachment: parsed.data.attachment,
      status: "pending",
    });
    const populated = await LeaveRequest.findById(leave._id)
      .populate("userId", "name email")
      .lean();
    return apiSuccess(populated, 201);
  } catch (e) {
    console.error(e);
    return apiError("Failed to create leave request", "INTERNAL_ERROR", undefined, 500);
  }
}
