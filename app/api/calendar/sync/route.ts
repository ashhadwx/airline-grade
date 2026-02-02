import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Duty, User, GoogleCalendarEvent } from "@/lib/models";
import { requireRole, apiError, apiSuccess } from "@/lib/api";
import { ROLES } from "@/lib/constants";
import {
  createCalendarEvent,
  updateCalendarEvent,
  type DutyForCalendar,
} from "@/lib/google-calendar";

export async function POST(req: NextRequest) {
  const { session, orgId, error } = await requireRole([
    ROLES.SUPER_ADMIN,
    ROLES.ORG_ADMIN,
    ROLES.SCHEDULER,
    ROLES.MANAGER,
    ROLES.CREW,
  ]);
  if (error) return error;
  if (!session?.user?.id) return apiError("Unauthorized", "UNAUTHORIZED", undefined, 401);

  let body: { start?: string; end?: string } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const startParam = body.start || req.nextUrl.searchParams.get("start");
  const endParam = body.end || req.nextUrl.searchParams.get("end");
  if (!startParam || !endParam) {
    return apiError("start and end (yyyy-MM-dd) required", "BAD_REQUEST", undefined, 400);
  }

  const start = new Date(startParam);
  const end = new Date(endParam);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return apiError("Invalid start or end date", "BAD_REQUEST", undefined, 400);
  }

  await connectDB();

  const user = await User.findById(session.user.id)
    .select("googleCalendarRefreshToken orgId")
    .lean();
  if (!user?.googleCalendarRefreshToken) {
    return apiError("Google Calendar not connected", "CALENDAR_NOT_CONNECTED", undefined, 400);
  }

  const scopeOrg = session.user.role === ROLES.SUPER_ADMIN ? orgId : orgId;
  if (!scopeOrg) return apiError("Org required", "FORBIDDEN", undefined, 403);

  const query: Record<string, unknown> = {
    orgId: new mongoose.Types.ObjectId(scopeOrg),
    start: { $gte: start },
    end: { $lte: end },
  };
  if (session.user.role === ROLES.CREW) {
    query.assignedUserIds = new mongoose.Types.ObjectId(session.user.id);
  }

  const duties = await Duty.find(query)
    .populate("assignedUserIds", "name email")
    .sort({ start: 1 })
    .lean();

  const userIdObj = new mongoose.Types.ObjectId(session.user.id);
  const existingMappings = await GoogleCalendarEvent.find({
    userId: userIdObj,
    dutyId: { $in: duties.map((d) => d._id) },
  })
    .lean();

  const dutyIdToEventId = new Map<string, string>();
  for (const m of existingMappings) {
    dutyIdToEventId.set(String((m as { dutyId: mongoose.Types.ObjectId }).dutyId), (m as { eventId: string }).eventId);
  }

  let created = 0;
  let updated = 0;
  const refreshToken = user.googleCalendarRefreshToken as string;

  for (const d of duties) {
    const dutyId = String(d._id);
    const dutyForCal: DutyForCalendar = {
      _id: dutyId,
      type: d.type,
      base: d.base,
      start: d.start,
      end: d.end,
      metadata: d.metadata,
      assignedUserIds: (d.assignedUserIds as { name?: string }[]) || [],
    };
    const eventId = dutyIdToEventId.get(dutyId);
    try {
      if (eventId) {
        await updateCalendarEvent(refreshToken, eventId, dutyForCal);
        updated++;
      } else {
        const newEventId = await createCalendarEvent(refreshToken, dutyForCal);
        created++;
        await GoogleCalendarEvent.create({
          userId: userIdObj,
          dutyId: d._id,
          eventId: newEventId,
        });
      }
    } catch (err) {
      console.error("Calendar sync error for duty", dutyId, err);
      return apiError(
        "Failed to sync one or more duties to Google Calendar",
        "SYNC_ERROR",
        { dutyId },
        502
      );
    }
  }

  return apiSuccess({ created, updated, total: duties.length });
}
