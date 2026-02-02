import { Notification } from "@/lib/models";
import type { mongoose } from "mongoose";

export async function createNotification(params: {
  orgId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  type: string;
  title: string;
  body: string;
  link?: string;
}) {
  await Notification.create(params);
}

export async function createNotificationForUsers(
  orgId: mongoose.Types.ObjectId,
  userIds: mongoose.Types.ObjectId[],
  type: string,
  title: string,
  body: string,
  link?: string
) {
  await Notification.insertMany(
    userIds.map((userId) => ({
      orgId,
      userId,
      type,
      title,
      body,
      link,
    }))
  );
}
