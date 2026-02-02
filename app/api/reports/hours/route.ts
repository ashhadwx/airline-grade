import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Duty, User } from "@/lib/models";
import { requireRole, apiError, apiSuccess } from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { hoursBetween } from "@/lib/utils";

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
  const duties = await Duty.find({
    orgId: new mongoose.Types.ObjectId(scopeOrgId),
    start: { $gte: start },
    end: { $lte: end },
  })
    .select("assignedUserIds start end type base")
    .lean();
  const byUser: Record<
    string,
    { hours: number; dutyCount: number; byType: Record<string, number>; hoursByType: Record<string, number>; byBase: Record<string, number> }
  > = {};
  for (const d of duties) {
    const hrs = hoursBetween(new Date(d.start), new Date(d.end));
    const base = (d as { base?: string }).base ?? "";
    for (const uid of d.assignedUserIds || []) {
      const id = String(uid);
      if (!byUser[id]) {
        byUser[id] = { hours: 0, dutyCount: 0, byType: {}, hoursByType: {}, byBase: {} };
      }
      byUser[id].hours += hrs;
      byUser[id].dutyCount += 1;
      byUser[id].byType[d.type] = (byUser[id].byType[d.type] || 0) + 1;
      byUser[id].hoursByType[d.type] = (byUser[id].hoursByType[d.type] || 0) + hrs;
      if (base) byUser[id].byBase[base] = (byUser[id].byBase[base] || 0) + hrs;
    }
  }
  if (session.user.role === ROLES.CREW) {
    const my = byUser[session.user.id];
    let crewBase = "";
    const crewUser = await User.findById(session.user.id).select("base").lean();
    if (crewUser) crewBase = (crewUser as { base?: string }).base ?? "";
    const crewSummary = my
      ? [{ userId: session.user.id, name: session.user.name ?? undefined, base: crewBase, ...my }]
      : [];
    return apiSuccess({ month, summary: crewSummary, byUser: my ? { [session.user.id]: my } : {} });
  }
  const userIds = Object.keys(byUser).filter((id) => mongoose.Types.ObjectId.isValid(id));
  const users =
    userIds.length > 0
      ? await User.find({ _id: { $in: userIds.map((id) => new mongoose.Types.ObjectId(id)) } })
          .select("name base")
          .lean()
      : [];
  const nameMap: Record<string, string> = {};
  const baseMap: Record<string, string> = {};
  for (const u of users) {
    const id = String((u as { _id: unknown })._id);
    nameMap[id] = (u as { name?: string }).name ?? "";
    baseMap[id] = (u as { base?: string }).base ?? "";
  }
  const summary = Object.entries(byUser).map(([userId, data]) => ({
    userId,
    name: nameMap[userId] || userId,
    base: baseMap[userId] ?? "",
    ...data,
  }));
  return apiSuccess({ month, summary, byUser });
}
