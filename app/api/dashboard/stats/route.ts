import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Duty, LeaveRequest, SwapRequest, User } from "@/lib/models";
import { requireRole, apiError, apiSuccess } from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { addDays, startOfDay } from "date-fns";

export async function GET(req: Request) {
  const { session, orgId, error } = await requireRole([
    ROLES.SUPER_ADMIN,
    ROLES.ORG_ADMIN,
    ROLES.SCHEDULER,
    ROLES.MANAGER,
    ROLES.CREW,
  ]);
  if (error) return error;
  const url = req.url ? new URL(req.url) : null;
  const scopeOrgId = session!.user.role === ROLES.SUPER_ADMIN && url?.searchParams.get("orgId")
    ? url.searchParams.get("orgId")
    : orgId;
  if (!scopeOrgId) return apiError("Org required", "FORBIDDEN", undefined, 403);

  try {
    await connectDB();
    const orgObj = new mongoose.Types.ObjectId(scopeOrgId);
    const isCrew = session!.user.role === ROLES.CREW;

    const today = startOfDay(new Date());
    const weekEnd = addDays(today, 7);

    const dutyQuery: Record<string, unknown> = {
      orgId: orgObj,
      start: { $gte: today },
    };
    if (isCrew) dutyQuery.assignedUserIds = new mongoose.Types.ObjectId(session!.user.id);

    const [upcomingDuties, pendingLeaves, pendingSwaps, crewCount, upcomingDutiesList] =
      await Promise.all([
        Duty.countDocuments({
          ...dutyQuery,
          start: { $gte: today, $lte: weekEnd },
        }),
        LeaveRequest.countDocuments({
          orgId: orgObj,
          ...(isCrew ? { userId: new mongoose.Types.ObjectId(session!.user.id) } : {}),
          status: "pending",
        }),
        SwapRequest.countDocuments({
          orgId: orgObj,
          ...(isCrew ? { fromUserId: new mongoose.Types.ObjectId(session!.user.id) } : {}),
          status: "pending",
        }),
        isCrew
          ? Promise.resolve(0)
          : User.countDocuments({ orgId: orgObj, role: ROLES.CREW }),
        Duty.find(dutyQuery)
          .sort({ start: 1 })
          .limit(5)
          .select("type start end base metadata")
          .lean(),
      ]);

    type DutyRow = { _id: unknown; type: string; start: Date; end: Date; base: string; metadata?: { flightNo?: string; origin?: string; destination?: string } };
    const rawList = (upcomingDutiesList || []) as unknown as DutyRow[];
    const list = rawList.map((d) => ({
      id: String(d._id),
      type: d.type,
      start: d.start,
      end: d.end,
      base: d.base,
      flightNo: d.metadata?.flightNo,
      origin: d.metadata?.origin,
      destination: d.metadata?.destination,
    }));

    return apiSuccess({
      upcomingDuties,
      pendingLeaves,
      pendingSwaps,
      crewCount,
      upcomingDutiesList: list,
    });
  } catch (e) {
    console.error("[dashboard/stats]", e);
    return apiError("Failed to load stats", "INTERNAL_ERROR", undefined, 500);
  }
}
