import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Duty, User } from "@/lib/models";
import { requireRole, apiError, apiSuccess } from "@/lib/api";
import { ROLES } from "@/lib/constants";

/**
 * GET /api/crew/available-for-duty?dutyId=xxx&excludeUserId=xxx
 * Returns crew members in the org who are available in that period:
 * - Not the requester (excludeUserId)
 * - Not assigned to any duty or rest that overlaps the given duty's start/end,
 *   including anyone already on this same duty (e.g. other crew on the same flight)
 */
export async function GET(req: NextRequest) {
  const { session, orgId, error } = await requireRole([
    ROLES.SUPER_ADMIN,
    ROLES.ORG_ADMIN,
    ROLES.SCHEDULER,
    ROLES.MANAGER,
  ]);
  if (error) return error;
  const scopeOrg = session.user.role === ROLES.SUPER_ADMIN
    ? req.nextUrl.searchParams.get("orgId") || orgId
    : orgId;
  if (!scopeOrg) return apiError("Org required", "FORBIDDEN", undefined, 403);

  const dutyId = req.nextUrl.searchParams.get("dutyId");
  const excludeUserId = req.nextUrl.searchParams.get("excludeUserId");
  if (!dutyId) return apiError("dutyId required", "BAD_REQUEST", undefined, 400);

  await connectDB();
  const orgObjId = new mongoose.Types.ObjectId(scopeOrg);
  const dutyObjId = new mongoose.Types.ObjectId(dutyId);

  const duty = await Duty.findOne({ _id: dutyObjId, orgId: orgObjId })
    .select("start end")
    .lean();
  if (!duty || !("start" in duty) || !("end" in duty)) return apiError("Duty not found", "NOT_FOUND", undefined, 404);

  const periodStart = duty.start as Date;
  const periodEnd = duty.end as Date;

  // Find all duties in org that overlap this period (including this duty – so crew already on this flight/duty are excluded)
  const overlappingDuties = await Duty.find({
    orgId: orgObjId,
    start: { $lt: periodEnd },
    end: { $gt: periodStart },
  })
    .select("assignedUserIds")
    .lean();

  const busyUserIds = new Set<string>();
  for (const d of overlappingDuties) {
    const doc = d as { assignedUserIds?: mongoose.Types.ObjectId[] };
    const ids = doc.assignedUserIds ?? [];
    ids.forEach((id) => busyUserIds.add(String(id)));
  }
  if (excludeUserId) busyUserIds.add(excludeUserId);

  const crew = await User.find({ orgId: orgObjId })
    .select("_id name")
    .sort({ name: 1 })
    .lean();

  const available = crew.filter((u) => !busyUserIds.has(String((u as { _id: mongoose.Types.ObjectId })._id)));

  return apiSuccess(available);
}
