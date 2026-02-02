import { NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { requireAuth, apiError, apiSuccess } from "@/lib/api";
import { listCalendarEvents } from "@/lib/google-calendar";

export async function GET(req: NextRequest) {
  const { session, error } = await requireAuth();
  if (error) return error;
  if (!session?.user?.id) return apiError("Unauthorized", "UNAUTHORIZED", undefined, 401);

  const startParam = req.nextUrl.searchParams.get("start");
  const endParam = req.nextUrl.searchParams.get("end");
  if (!startParam || !endParam) {
    return apiError("start and end (yyyy-MM-dd) required", "BAD_REQUEST", undefined, 400);
  }

  const timeMin = new Date(startParam);
  const timeMax = new Date(endParam);
  timeMax.setHours(23, 59, 59, 999);
  if (Number.isNaN(timeMin.getTime()) || Number.isNaN(timeMax.getTime())) {
    return apiError("Invalid start or end date", "BAD_REQUEST", undefined, 400);
  }

  await connectDB();
  const user = (await User.findById(session.user.id)
    .select("googleCalendarRefreshToken")
    .lean()) as { googleCalendarRefreshToken?: string } | null;
  const refreshToken = user?.googleCalendarRefreshToken;
  if (!refreshToken) {
    return apiSuccess({ events: [] });
  }

  try {
    const events = await listCalendarEvents(
      refreshToken,
      timeMin,
      timeMax
    );
    return apiSuccess({ events });
  } catch (err: unknown) {
    console.error("Calendar events fetch error", err);
    const e = err as { code?: number; response?: { status?: number }; cause?: { message?: string } };
    const msg = String(e?.cause?.message ?? "");
    const is403 = e?.response?.status === 403 || e?.code === 403;
    const isApiDisabled = msg.includes("has not been used") || msg.includes("is disabled");
    const errorCode = is403 && isApiDisabled ? "calendar_api_disabled" : "calendar_fetch_failed";
    return apiSuccess({ events: [], error: errorCode });
  }
}
