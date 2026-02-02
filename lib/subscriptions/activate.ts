import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Subscription } from "@/lib/models/Subscription";
import { Organization } from "@/lib/models/Organization";

/**
 * Activate a subscription and deactivate all other subscriptions for the same organization
 */
export async function activateSubscription(
  subscriptionId: string | mongoose.Types.ObjectId
): Promise<void> {
  await connectDB();
  
  const subObjectId = typeof subscriptionId === "string" 
    ? new mongoose.Types.ObjectId(subscriptionId) 
    : subscriptionId;
  
  const subscription = await Subscription.findById(subObjectId);
  
  if (!subscription) {
    throw new Error("Subscription not found");
  }
  
  const orgId = subscription.orgId;
  
  // Deactivate all other active subscriptions for this organization
  await Subscription.updateMany(
    {
      orgId: orgId,
      _id: { $ne: subObjectId },
      status: "active",
    },
    {
      $set: {
        status: "expired",
        cancelledAt: new Date(),
      },
    }
  );
  
  // Activate the current subscription
  subscription.status = "active";
  await subscription.save();
  
  // Update organization subscription status
  const org = await Organization.findById(orgId);
  if (org) {
    org.subscriptionStatus = "active";
    org.subscriptionExpiresAt = subscription.endDate;
    await org.save();
  }
}
