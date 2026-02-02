import type { SubscriptionPlan, SubscriptionBillingPeriod } from "@/lib/models/Subscription";

export interface PlanPricing {
  plan: SubscriptionPlan;
  name: string;
  description: string;
  features: string[];
  pricing: Record<SubscriptionBillingPeriod, { amount: number; currency: string }>;
}

export const SUBSCRIPTION_PLANS: PlanPricing[] = [
  {
    plan: "basic",
    name: "Basic Plan",
    description: "Perfect for small teams getting started",
    features: [
      "Up to 50 crew members",
      "Basic roster management",
      "Leave management",
      "Email support",
      "Basic reporting",
    ],
    pricing: {
      weekly: { amount: 999, currency: "INR" }, // ₹9.99 per week
      monthly: { amount: 2999, currency: "INR" }, // ₹29.99 per month
      yearly: { amount: 29999, currency: "INR" }, // ₹299.99 per year (2 months free)
    },
  },
  {
    plan: "professional",
    name: "Professional Plan",
    description: "For growing organizations with advanced needs",
    features: [
      "Up to 200 crew members",
      "Advanced roster management",
      "Duty swap management",
      "Priority email support",
      "Advanced reporting & analytics",
      "Google Calendar integration",
      "Custom duty types",
    ],
    pricing: {
      weekly: { amount: 1999, currency: "INR" }, // ₹19.99 per week
      monthly: { amount: 5999, currency: "INR" }, // ₹59.99 per month
      yearly: { amount: 59999, currency: "INR" }, // ₹599.99 per year (2 months free)
    },
  },
  {
    plan: "enterprise",
    name: "Enterprise Plan",
    description: "For large organizations with custom requirements",
    features: [
      "Unlimited crew members",
      "All Professional features",
      "24/7 priority support",
      "Custom integrations",
      "Dedicated account manager",
      "Advanced security features",
      "API access",
      "Custom branding",
    ],
    pricing: {
      weekly: { amount: 4999, currency: "INR" }, // ₹49.99 per week
      monthly: { amount: 14999, currency: "INR" }, // ₹149.99 per month
      yearly: { amount: 149999, currency: "INR" }, // ₹1499.99 per year (2 months free)
    },
  },
];

export function getPlanPricing(plan: SubscriptionPlan, billingPeriod: SubscriptionBillingPeriod) {
  const planData = SUBSCRIPTION_PLANS.find((p) => p.plan === plan);
  if (!planData) {
    throw new Error(`Plan ${plan} not found`);
  }
  return planData.pricing[billingPeriod];
}

export function calculateEndDate(startDate: Date, billingPeriod: SubscriptionBillingPeriod): Date {
  const endDate = new Date(startDate);
  switch (billingPeriod) {
    case "weekly":
      endDate.setDate(endDate.getDate() + 7);
      break;
    case "monthly":
      endDate.setMonth(endDate.getMonth() + 1);
      break;
    case "yearly":
      endDate.setFullYear(endDate.getFullYear() + 1);
      break;
  }
  return endDate;
}

export function calculateNextBillingDate(currentEndDate: Date, billingPeriod: SubscriptionBillingPeriod): Date {
  return calculateEndDate(currentEndDate, billingPeriod);
}

/**
 * Plan hierarchy: enterprise > professional > basic
 */
const PLAN_HIERARCHY: Record<SubscriptionPlan, number> = {
  basic: 1,
  professional: 2,
  enterprise: 3,
};

/**
 * Billing period hierarchy: yearly > monthly > weekly
 */
const BILLING_PERIOD_HIERARCHY: Record<SubscriptionBillingPeriod, number> = {
  weekly: 1,
  monthly: 2,
  yearly: 3,
};

/**
 * Check if a plan is higher tier than another
 */
export function isPlanHigherTier(plan1: SubscriptionPlan, plan2: SubscriptionPlan): boolean {
  return PLAN_HIERARCHY[plan1] > PLAN_HIERARCHY[plan2];
}

/**
 * Check if a billing period is longer than another
 */
export function isBillingPeriodLonger(
  period1: SubscriptionBillingPeriod,
  period2: SubscriptionBillingPeriod
): boolean {
  return BILLING_PERIOD_HIERARCHY[period1] > BILLING_PERIOD_HIERARCHY[period2];
}

/**
 * Get plan tier number (higher = better)
 */
export function getPlanTier(plan: SubscriptionPlan): number {
  return PLAN_HIERARCHY[plan];
}

/**
 * Get billing period tier number (higher = longer)
 */
export function getBillingPeriodTier(period: SubscriptionBillingPeriod): number {
  return BILLING_PERIOD_HIERARCHY[period];
}
