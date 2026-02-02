import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Duty, LeaveRequest, SwapRequest } from "@/lib/models";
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
  const scopeOrgId = session.user.role === ROLES.SUPER_ADMIN && req.nextUrl.searchParams.get("orgId")
    ? req.nextUrl.searchParams.get("orgId")
    : orgId;
  if (!scopeOrgId) return apiError("Org required", "FORBIDDEN", undefined, 403);
  const month = req.nextUrl.searchParams.get("month");
  if (!month) return apiError("month (YYYY-MM) required", "BAD_REQUEST", undefined, 400);
  const [y, m] = month.split("-").map(Number);
  if (!y || !m) return apiError("Invalid month", "BAD_REQUEST", undefined, 400);
  const start = new Date(y, m - 1, 1);
  const end = new Date(y, m, 0, 23, 59, 59);
  await connectDB();
  const orgObj = new mongoose.Types.ObjectId(scopeOrgId);
  const isCrew = session.user.role === ROLES.CREW;
  const userFilter = isCrew ? { userId: new mongoose.Types.ObjectId(session.user.id) } : {};
  const swapUserFilter = isCrew ? { fromUserId: new mongoose.Types.ObjectId(session.user.id) } : {};

  const [leaves, swaps, duties] = await Promise.all([
    LeaveRequest.find({
      orgId: orgObj,
      start: { $lte: end },
      end: { $gte: start },
      ...userFilter,
    })
      .select("type status")
      .lean(),
    SwapRequest.find({
      orgId: orgObj,
      createdAt: { $gte: start, $lte: end },
      ...swapUserFilter,
    })
      .select("status")
      .lean(),
    Duty.find({
      orgId: orgObj,
      start: { $gte: start },
      end: { $lte: end },
      ...(isCrew ? { assignedUserIds: new mongoose.Types.ObjectId(session.user.id) } : {}),
    })
      .select("type")
      .lean(),
  ]);

  const leaveByStatus = { pending: 0, approved: 0, rejected: 0 };
  const leaveByType: Record<string, number> = { sick: 0, casual: 0, vacation: 0, emergency: 0 };
  for (const l of leaves) {
    const row = l as { type: string; status: string };
    if (row.status in leaveByStatus) leaveByStatus[row.status as keyof typeof leaveByStatus]++;
    if (row.type in leaveByType) leaveByType[row.type]++;
  }

  const swapByStatus = { pending: 0, approved: 0, rejected: 0 };
  for (const s of swaps) {
    const row = s as { status: string };
    if (row.status in swapByStatus) swapByStatus[row.status as keyof typeof swapByStatus]++;
  }

  const dutyByType: Record<string, number> = { flight: 0, standby: 0, off: 0, rest: 0, training: 0 };
  for (const d of duties) {
    const row = d as { type: string };
    dutyByType[row.type] = (dutyByType[row.type] ?? 0) + 1;
  }

  return apiSuccess({
    month,
    leaveSummary: { byStatus: leaveByStatus, byType: leaveByType, total: leaves.length },
    swapSummary: { byStatus: swapByStatus, total: swaps.length },
    dutyByType: dutyByType,
    dutyTotal: duties.length,
  });
}
