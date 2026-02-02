import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Notification } from "@/lib/models";
import { requireRole, apiError, apiSuccess } from "@/lib/api";
import { ROLES } from "@/lib/constants";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, orgId, error } = await requireRole([
    ROLES.SUPER_ADMIN,
    ROLES.ORG_ADMIN,
    ROLES.SCHEDULER,
    ROLES.MANAGER,
    ROLES.CREW,
  ]);
  if (error) return error;
  if (!orgId) return apiError("Org required", "FORBIDDEN", undefined, 403);
  const { id } = await params;
  await connectDB();
  const n = await Notification.findOneAndUpdate(
    {
      _id: id,
      orgId: new mongoose.Types.ObjectId(orgId),
      userId: new mongoose.Types.ObjectId(session.user.id),
    },
    { $set: { readAt: new Date() } },
    { new: true }
  ).lean();
  if (!n) return apiError("Not found", "NOT_FOUND", undefined, 404);
  return apiSuccess(n);
}
