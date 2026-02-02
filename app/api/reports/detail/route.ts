import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Duty, LeaveRequest, SwapRequest, User, Organization } from "@/lib/models";
import { requireRole, apiError, apiSuccess } from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { hoursBetween } from "@/lib/utils";
import { startOfDay, addDays, isWithinInterval } from "date-fns";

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

  const org = await Organization.findById(scopeOrgId).select("settings").lean();
  const settings = (org as { settings?: { maxDutyHoursPerDay?: number; maxDutyHoursPerWeek?: number } })?.settings ?? {};
  const maxDay = settings.maxDutyHoursPerDay ?? 14;
  const maxWeek = settings.maxDutyHoursPerWeek ?? 60;

  const leaveFilter: Record<string, unknown> = {
    orgId: orgObj,
    start: { $lte: end },
    end: { $gte: start },
  };
  if (isCrew) leaveFilter.userId = new mongoose.Types.ObjectId(session.user.id);

  const swapFilter: Record<string, unknown> = {
    orgId: orgObj,
    createdAt: { $gte: start, $lte: end },
  };
  if (isCrew) swapFilter.fromUserId = new mongoose.Types.ObjectId(session.user.id);

  const dutyFilter: Record<string, unknown> = {
    orgId: orgObj,
    start: { $gte: start },
    end: { $lte: end },
  };
  if (isCrew) dutyFilter.assignedUserIds = new mongoose.Types.ObjectId(session.user.id);

  const [leaves, swaps, duties, usersForLeaves] = await Promise.all([
    LeaveRequest.find(leaveFilter)
      .populate("userId", "name email")
      .sort({ start: 1 })
      .lean(),
    SwapRequest.find(swapFilter)
      .populate("fromUserId", "name email")
      .populate("toUserId", "name email")
      .populate("dutyId")
      .sort({ createdAt: -1 })
      .lean(),
    Duty.find(dutyFilter).select("assignedUserIds start end type base").lean(),
    isCrew ? Promise.resolve([]) : User.find({ orgId: orgObj, role: ROLES.CREW }).select("name").lean(),
  ]);

  const userNames: Record<string, string> = {};
  for (const u of usersForLeaves as { _id: unknown; name?: string }[]) {
    userNames[String(u._id)] = u.name ?? "";
  }

  const leaveDetails = (leaves as { _id: unknown; userId: { name?: string }; type: string; start: Date; end: Date; status: string }[]).map((l) => {
    const user = l.userId as { name?: string } | null;
    const startD = new Date(l.start);
    const endD = new Date(l.end);
    const days = Math.max(1, differenceInCalendarDays(endD, startD) + 1);
    return {
      id: String(l._id),
      userName: user?.name ?? "",
      type: l.type,
      start: l.start,
      end: l.end,
      days,
      status: l.status,
    };
  });

  const swapDetails = (swaps as { _id: unknown; fromUserId: { name?: string }; toUserId?: { name?: string } | null; dutyId?: { start?: Date; type?: string } | null; status: string }[]).map((s) => ({
    id: String(s._id),
    fromUser: (s.fromUserId as { name?: string })?.name ?? "",
    toUser: (s.toUserId as { name?: string })?.name ?? "Open",
    dutyDate: s.dutyId && typeof s.dutyId === "object" && (s.dutyId as { start?: Date }).start
      ? new Date((s.dutyId as { start: Date }).start).toISOString().slice(0, 10)
      : "",
    dutyType: (s.dutyId as { type?: string })?.type ?? "",
    status: s.status,
  }));

  const dutyByBase: Record<string, { count: number; totalHours: number }> = {};
  for (const d of duties as { base?: string; start: Date; end: Date }[]) {
    const base = d.base ?? "—";
    if (!dutyByBase[base]) dutyByBase[base] = { count: 0, totalHours: 0 };
    dutyByBase[base].count += 1;
    dutyByBase[base].totalHours += hoursBetween(new Date(d.start), new Date(d.end));
  }
  const dutyByBaseList = Object.entries(dutyByBase).map(([base, data]) => ({ base, ...data }));

  const dayHoursByUser: Record<string, Record<number, number>> = {};
  for (const d of duties as { assignedUserIds: mongoose.Types.ObjectId[]; start: Date; end: Date }[]) {
    const startD = new Date(d.start);
    const endD = new Date(d.end);
    const hrs = hoursBetween(startD, endD);
    const dayStart = startOfDay(startD).getTime();
    const dayEnd = startOfDay(endD).getTime();
    const daysCovered = new Set<number>();
    for (let t = dayStart; t <= dayEnd; t += 24 * 60 * 60 * 1000) {
      daysCovered.add(t);
    }
    for (const uid of d.assignedUserIds || []) {
      const id = String(uid);
      if (!dayHoursByUser[id]) dayHoursByUser[id] = {};
      for (const t of daysCovered) {
        const dayStartT = t;
        const dayEndT = t + 24 * 60 * 60 * 1000 - 1;
        const overlapStart = new Date(Math.max(startD.getTime(), dayStartT));
        const overlapEnd = new Date(Math.min(endD.getTime(), dayEndT));
        const overlapHrs = Math.max(0, hoursBetween(overlapStart, overlapEnd));
        dayHoursByUser[id][t] = (dayHoursByUser[id][t] ?? 0) + overlapHrs;
      }
    }
  }

  const userIds = Object.keys(dayHoursByUser).filter((id) => mongoose.Types.ObjectId.isValid(id));
  const userList =
    userIds.length > 0
      ? await User.find({ _id: { $in: userIds.map((id) => new mongoose.Types.ObjectId(id)) } })
          .select("name")
          .lean()
      : [];
  const nameMap: Record<string, string> = {};
  for (const u of userList) {
    nameMap[String((u as { _id: unknown })._id)] = (u as { name?: string }).name ?? "";
  }

  const monthStart = startOfDay(start);
  const monthEnd = startOfDay(end);
  const compliance: { userId: string; name: string; maxDayHours: number; maxWeekHours: number; overDay: boolean; overWeek: boolean }[] = [];
  for (const userId of userIds) {
    const dayH = dayHoursByUser[userId] ?? {};
    let maxDayHours = 0;
    for (const h of Object.values(dayH)) {
      if (h > maxDayHours) maxDayHours = h;
    }
    let maxWeekHours = 0;
    for (let d = monthStart.getTime(); d <= monthEnd.getTime(); d += 24 * 60 * 60 * 1000) {
      let weekSum = 0;
      for (let w = 0; w < 7; w++) {
        const t = d + w * 24 * 60 * 60 * 1000;
        weekSum += dayH[t] ?? 0;
      }
      if (weekSum > maxWeekHours) maxWeekHours = weekSum;
    }
    compliance.push({
      userId,
      name: nameMap[userId] ?? userId,
      maxDayHours: Math.round(maxDayHours * 10) / 10,
      maxWeekHours: Math.round(maxWeekHours * 10) / 10,
      overDay: maxDayHours > maxDay,
      overWeek: maxWeekHours > maxWeek,
    });
  }

  return apiSuccess({
    month,
    leaveDetails,
    swapDetails,
    dutyByBase: dutyByBaseList,
    compliance: compliance.filter((c) => c.overDay || c.overWeek),
    limits: { maxDutyHoursPerDay: maxDay, maxDutyHoursPerWeek: maxWeek },
  });
}
