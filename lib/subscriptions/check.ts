import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Organization, Subscription } from "@/lib/models";
import type { SubscriptionPlan } from "@/lib/models/Subscription";

export interface SubscriptionLimits {
  maxCrewMembers: number;
  maxDutiesPerMonth: number;
  canUseAdvancedFeatures: boolean;
  canUseAPI: boolean;
  canUseCustomBranding: boolean;
}

const PLAN_LIMITS: Record<SubscriptionPlan, SubscriptionLimits> = {
  basic: {
    maxCrewMembers: 50,
    maxDutiesPerMonth: 500,
    canUseAdvancedFeatures: false,
    canUseAPI: false,
    canUseCustomBranding: false,
  },
  professional: {
    maxCrewMembers: 200,
    maxDutiesPerMonth: 2000,
    canUseAdvancedFeatures: true,
    canUseAPI: false,
    canUseCustomBranding: false,
  },
  enterprise: {
    maxCrewMembers: Infinity,
    maxDutiesPerMonth: Infinity,
    canUseAdvancedFeatures: true,
    canUseAPI: true,
    canUseCustomBranding: true,
  },
};

/**
 * Check if an organization has an active subscription
 */
export async function hasActiveSubscription(orgId: string | mongoose.Types.ObjectId): Promise<boolean> {
  await connectDB();
  const orgObjectId = typeof orgId === "string" ? new mongoose.Types.ObjectId(orgId) : orgId;
  
  const org = await Organization.findById(orgObjectId).lean();
  if (!org) return false;
  
  // Check organization subscription status
  if (org.subscriptionStatus === "active" && org.subscriptionExpiresAt) {
    return new Date(org.subscriptionExpiresAt) > new Date();
  }
  
  // Also check active subscriptions
  const activeSubscription = await Subscription.findOne({
    orgId: orgObjectId,
    status: "active",
    endDate: { $gt: new Date() },
  }).lean();
  
  return !!activeSubscription;
}

/**
 * Get the current subscription plan for an organization
 */
export async function getSubscriptionPlan(
  orgId: string | mongoose.Types.ObjectId
): Promise<SubscriptionPlan | null> {
  await connectDB();
  const orgObjectId = typeof orgId === "string" ? new mongoose.Types.ObjectId(orgId) : orgId;
  
  const subscription = await Subscription.findOne({
    orgId: orgObjectId,
    status: "active",
    endDate: { $gt: new Date() },
  })
    .sort({ createdAt: -1 })
    .lean();
  
  return subscription?.plan || null;
}

/**
 * Get subscription limits for an organization
 */
export async function getSubscriptionLimits(
  orgId: string | mongoose.Types.ObjectId
): Promise<SubscriptionLimits> {
  const plan = await getSubscriptionPlan(orgId);
  if (!plan) {
    // Default to basic plan limits for trial/expired
    return PLAN_LIMITS.basic;
  }
  return PLAN_LIMITS[plan];
}

/**
 * Check if an organization can perform an action based on subscription
 */
export async function canPerformAction(
  orgId: string | mongoose.Types.ObjectId,
  action: keyof SubscriptionLimits
): Promise<boolean> {
  const limits = await getSubscriptionLimits(orgId);
  return limits[action] === true || limits[action] === Infinity;
}

/**
 * Check if organization has reached crew member limit
 */
export async function checkCrewLimit(orgId: string | mongoose.Types.ObjectId): Promise<{
  allowed: boolean;
  current: number;
  limit: number;
}> {
  await connectDB();
  const { User } = await import("@/lib/models");
  const orgObjectId = typeof orgId === "string" ? new mongoose.Types.ObjectId(orgId) : orgId;
  
  const limits = await getSubscriptionLimits(orgId);
  const currentCrewCount = await User.countDocuments({ orgId: orgObjectId });
  
  return {
    allowed: limits.maxCrewMembers === Infinity || currentCrewCount < limits.maxCrewMembers,
    current: currentCrewCount,
    limit: limits.maxCrewMembers === Infinity ? 999999 : limits.maxCrewMembers,
  };
}
