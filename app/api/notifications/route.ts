import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Notification } from "@/lib/models";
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
  if (!orgId) return apiError("Org required", "FORBIDDEN", undefined, 403);
  const unreadOnly = req.nextUrl.searchParams.get("unreadOnly") === "true";
  await connectDB();
  const query: Record<string, unknown> = {
    orgId: new mongoose.Types.ObjectId(orgId),
    userId: new mongoose.Types.ObjectId(session.user.id),
  };
  if (unreadOnly) query.readAt = { $exists: false };
  const notifications = await Notification.find(query).sort({ createdAt: -1 }).limit(50).lean();
  return apiSuccess(notifications);
}
