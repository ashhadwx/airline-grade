import { NextResponse } from "next/server";
import { requireAuth, apiError, apiSuccess } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { User, GoogleCalendarEvent } from "@/lib/models";
import mongoose from "mongoose";

export async function POST() {
  const { session, error } = await requireAuth();
  if (error) return error;
  if (!session?.user?.id) return apiError("Unauthorized", "UNAUTHORIZED", undefined, 401);

  await connectDB();
  await User.updateOne(
    { _id: new mongoose.Types.ObjectId(session.user.id) },
    { $unset: { googleCalendarRefreshToken: 1, googleCalendarConnectedAt: 1 } }
  );
  await GoogleCalendarEvent.deleteMany({ userId: new mongoose.Types.ObjectId(session.user.id) });

  return apiSuccess({ ok: true });
}
