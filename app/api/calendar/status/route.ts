import { requireAuth, apiError, apiSuccess } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import mongoose from "mongoose";

export async function GET() {
  const { session, error } = await requireAuth();
  if (error) return error;
  if (!session?.user?.id) return apiError("Unauthorized", "UNAUTHORIZED", undefined, 401);

  await connectDB();
  const user = await User.findById(session.user.id)
    .select("googleCalendarRefreshToken googleCalendarConnectedAt")
    .lean();
  const connected = Boolean(user?.googleCalendarRefreshToken);

  return apiSuccess({
    connected,
    connectedAt: (user as { googleCalendarConnectedAt?: Date } | null)?.googleCalendarConnectedAt
      ? new Date((user as { googleCalendarConnectedAt: Date }).googleCalendarConnectedAt).toISOString()
      : null,
  });
}
