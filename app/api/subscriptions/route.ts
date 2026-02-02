import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { requireRole, apiError, apiSuccess } from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { Subscription } from "@/lib/models/Subscription";
import { Organization } from "@/lib/models/Organization";
import {
  getPlanPricing,
  calculateEndDate,
  SUBSCRIPTION_PLANS,
  isPlanHigherTier,
  isBillingPeriodLonger,
  getPlanTier,
  getBillingPeriodTier,
} from "@/lib/subscriptions/pricing";
import { PaymentGatewayFactory } from "@/lib/payments";
import type { SubscriptionPlan, SubscriptionBillingPeriod, PaymentGateway } from "@/lib/models/Subscription";

export async function GET(req: NextRequest) {
  const { session, orgId, error } = await requireRole([
    ROLES.SUPER_ADMIN,
    ROLES.ORG_ADMIN,
  ]);
  if (error) return error;

  const url = req.url ? new URL(req.url) : null;
  const scopeOrgId = session.user.role === ROLES.SUPER_ADMIN && url?.searchParams.get("orgId")
    ? url.searchParams.get("orgId")
    : orgId;

  if (!scopeOrgId) {
    return apiError("Organization ID required", "BAD_REQUEST", undefined, 400);
  }

  try {
    await connectDB();
    const orgObjectId = new mongoose.Types.ObjectId(scopeOrgId);

    const subscriptions = await Subscription.find({ orgId: orgObjectId })
      .sort({ createdAt: -1 })
      .lean();

    return apiSuccess({ subscriptions });
  } catch (e) {
    console.error("[GET /api/subscriptions]", e);
    return apiError("Failed to fetch subscriptions", "INTERNAL_ERROR", undefined, 500);
  }
}

export async function POST(req: NextRequest) {
  const { session, orgId, error } = await requireRole([
    ROLES.SUPER_ADMIN,
    ROLES.ORG_ADMIN,
  ]);
  if (error) return error;

  try {
    const body = await req.json();
    const { plan, billingPeriod, paymentGateway } = body as {
      plan: SubscriptionPlan;
      billingPeriod: SubscriptionBillingPeriod;
      paymentGateway: PaymentGateway;
    };

    if (!plan || !billingPeriod || !paymentGateway) {
      return apiError("Missing required fields: plan, billingPeriod, paymentGateway", "BAD_REQUEST", undefined, 400);
    }

    const url = req.url ? new URL(req.url) : null;
    const scopeOrgId = session.user.role === ROLES.SUPER_ADMIN && url?.searchParams.get("orgId")
      ? url.searchParams.get("orgId")
      : orgId;

    if (!scopeOrgId) {
      return apiError("Organization ID required", "BAD_REQUEST", undefined, 400);
    }

    await connectDB();
    const orgObjectId = new mongoose.Types.ObjectId(scopeOrgId);

    // Check if organization exists
    const org = await Organization.findById(orgObjectId);
    if (!org) {
      return apiError("Organization not found", "NOT_FOUND", undefined, 404);
    }

    // Check for active subscription and validate upgrade/downgrade rules
    const activeSubscription = await Subscription.findOne({
      orgId: orgObjectId,
      status: "active",
      endDate: { $gt: new Date() },
    }).lean();

    if (activeSubscription) {
      const activePlan = activeSubscription.plan as SubscriptionPlan;
      const activeBillingPeriod = activeSubscription.billingPeriod as SubscriptionBillingPeriod;

      // Check if trying to downgrade plan
      if (getPlanTier(plan) < getPlanTier(activePlan)) {
        return apiError(
          `Cannot downgrade from ${activePlan} plan to ${plan} plan. Please cancel your current subscription first.`,
          "SUBSCRIPTION_DOWNGRADE",
          {
            currentPlan: activePlan,
            requestedPlan: plan,
          },
          400
        );
      }

      // Check if trying to use shorter billing period
      if (plan === activePlan && getBillingPeriodTier(billingPeriod) < getBillingPeriodTier(activeBillingPeriod)) {
        return apiError(
          `Cannot switch from ${activeBillingPeriod} billing to ${billingPeriod} billing for ${plan} plan. Please cancel your current subscription first.`,
          "SUBSCRIPTION_DOWNGRADE",
          {
            currentBillingPeriod: activeBillingPeriod,
            requestedBillingPeriod: billingPeriod,
          },
          400
        );
      }

      // If same plan and billing period, check if it's an upgrade scenario
      if (plan === activePlan && billingPeriod === activeBillingPeriod) {
        return apiError(
          `You already have an active ${plan} plan with ${billingPeriod} billing. Please cancel your current subscription before creating a new one.`,
          "SUBSCRIPTION_EXISTS",
          undefined,
          400
        );
      }
    }

    // Get pricing
    const pricing = getPlanPricing(plan, billingPeriod);
    const startDate = new Date();
    const endDate = calculateEndDate(startDate, billingPeriod);

    // Create subscription record
    const subscription = new Subscription({
      orgId: orgObjectId,
      plan,
      billingPeriod,
      status: "pending",
      paymentGateway,
      amount: pricing.amount,
      currency: pricing.currency,
      startDate,
      endDate,
      nextBillingDate: endDate,
    });

    await subscription.save();

    // Initialize payment gateway
    const gatewayConfig = {
      razorpay: process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
        ? {
            keyId: process.env.RAZORPAY_KEY_ID,
            keySecret: process.env.RAZORPAY_KEY_SECRET,
          }
        : undefined,
      stripe: process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PUBLISHABLE_KEY
        ? {
            secretKey: process.env.STRIPE_SECRET_KEY,
            publishableKey: process.env.STRIPE_PUBLISHABLE_KEY,
            webhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
          }
        : undefined,
      phonepe: process.env.PHONEPE_MERCHANT_ID && process.env.PHONEPE_SALT_KEY
        ? {
            merchantId: process.env.PHONEPE_MERCHANT_ID,
            saltKey: process.env.PHONEPE_SALT_KEY,
            saltIndex: parseInt(process.env.PHONEPE_SALT_INDEX || "1", 10),
            environment: (process.env.PHONEPE_ENVIRONMENT || "sandbox") as "sandbox" | "production",
          }
        : undefined,
    };

    const paymentService = PaymentGatewayFactory.create(paymentGateway, gatewayConfig);

    // Create payment based on gateway
    let paymentData: Record<string, unknown> = {};
    
    if (paymentGateway === "razorpay") {
      // For Razorpay, create an order first
      const order = await paymentService.createOrder({
        amount: pricing.amount,
        currency: pricing.currency,
        receipt: `sub_${subscription._id}`,
        notes: {
          orgId: scopeOrgId,
          subscriptionId: String(subscription._id),
          plan,
          billingPeriod,
        },
      });
      
      // Store order ID in subscription metadata for webhook lookup
      subscription.metadata = {
        ...subscription.metadata,
        orderId: order.id,
      };
      await subscription.save();
      
      paymentData = {
        orderId: order.id,
        keyId: process.env.RAZORPAY_KEY_ID,
      };
    } else if (paymentGateway === "stripe") {
      // For Stripe, create payment intent
      const paymentIntent = await paymentService.createPaymentIntent({
        amount: pricing.amount,
        currency: pricing.currency,
        metadata: {
          orgId: scopeOrgId,
          subscriptionId: String(subscription._id),
          plan,
          billingPeriod,
        },
      });
      paymentData = {
        clientSecret: paymentIntent.client_secret,
        publishableKey: process.env.STRIPE_PUBLISHABLE_KEY,
      };
    } else if (paymentGateway === "phonepe") {
      // For PhonePe, create payment request
      const paymentRequest = await paymentService.initiatePayment({
        amount: pricing.amount,
        merchantTransactionId: `sub_${subscription._id}_${Date.now()}`,
        merchantUserId: scopeOrgId,
        redirectUrl: `${process.env.NEXTAUTH_URL}/subscriptions/callback?subscriptionId=${subscription._id}`,
        redirectMode: "REDIRECT",
        callbackUrl: `${process.env.NEXTAUTH_URL}/api/subscriptions/webhook/phonepe`,
      });
      paymentData = {
        redirectUrl: paymentRequest.data.instrumentResponse.redirectInfo.url,
      };
    }

    return apiSuccess({
      subscription: {
        _id: subscription._id,
        plan,
        billingPeriod,
        amount: pricing.amount,
        currency: pricing.currency,
        status: subscription.status,
        endDate: subscription.endDate,
      },
      payment: paymentData,
    });
  } catch (e) {
    console.error("[POST /api/subscriptions]", e);
    return apiError("Failed to create subscription", "INTERNAL_ERROR", undefined, 500);
  }
}

// Get available plans
export async function OPTIONS() {
  return apiSuccess({
    plans: SUBSCRIPTION_PLANS,
  });
}
