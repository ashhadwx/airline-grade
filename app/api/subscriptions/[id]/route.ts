import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { requireRole, apiError, apiSuccess } from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { Subscription } from "@/lib/models/Subscription";
import { Organization } from "@/lib/models/Organization";
import { PaymentGatewayFactory } from "@/lib/payments";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, orgId, error } = await requireRole([
    ROLES.SUPER_ADMIN,
    ROLES.ORG_ADMIN,
  ]);
  if (error) return error;

  try {
    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return apiError("Invalid subscription ID", "BAD_REQUEST", undefined, 400);
    }

    await connectDB();
    const subscription = await Subscription.findById(id).lean();

    if (!subscription) {
      return apiError("Subscription not found", "NOT_FOUND", undefined, 404);
    }

    // Check access
    const subscriptionOrgId = String(subscription.orgId);
    const url = req.url ? new URL(req.url) : null;
    const scopeOrgId = session.user.role === ROLES.SUPER_ADMIN && url?.searchParams.get("orgId")
      ? url.searchParams.get("orgId")
      : orgId;

    if (subscriptionOrgId !== scopeOrgId && session.user.role !== ROLES.SUPER_ADMIN) {
      return apiError("Forbidden", "FORBIDDEN", undefined, 403);
    }

    return apiSuccess({ subscription });
  } catch (e) {
    console.error("[GET /api/subscriptions/[id]]", e);
    return apiError("Failed to fetch subscription", "INTERNAL_ERROR", undefined, 500);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, orgId, error } = await requireRole([
    ROLES.SUPER_ADMIN,
    ROLES.ORG_ADMIN,
  ]);
  if (error) return error;

  try {
    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return apiError("Invalid subscription ID", "BAD_REQUEST", undefined, 400);
    }

    await connectDB();
    const subscription = await Subscription.findById(id);

    if (!subscription) {
      return apiError("Subscription not found", "NOT_FOUND", undefined, 404);
    }

    // Check access
    const subscriptionOrgId = String(subscription.orgId);
    const url = req.url ? new URL(req.url) : null;
    const scopeOrgId = session.user.role === ROLES.SUPER_ADMIN && url?.searchParams.get("orgId")
      ? url.searchParams.get("orgId")
      : orgId;

    if (subscriptionOrgId !== scopeOrgId && session.user.role !== ROLES.SUPER_ADMIN) {
      return apiError("Forbidden", "FORBIDDEN", undefined, 403);
    }

    // Cancel subscription in payment gateway
    if (subscription.paymentGatewaySubscriptionId && subscription.status === "active") {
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

      try {
        const paymentService = PaymentGatewayFactory.create(subscription.paymentGateway, gatewayConfig);
        if (subscription.paymentGateway === "razorpay" || subscription.paymentGateway === "stripe") {
          await paymentService.cancelSubscription(subscription.paymentGatewaySubscriptionId);
        }
      } catch (e) {
        console.error("[DELETE /api/subscriptions/[id]] Failed to cancel in gateway:", e);
        // Continue with local cancellation even if gateway cancellation fails
      }
    }

    subscription.status = "cancelled";
    subscription.cancelledAt = new Date();
    await subscription.save();

    // Update organization subscription status
    const org = await Organization.findById(subscription.orgId);
    if (org) {
      org.subscriptionStatus = "cancelled";
      await org.save();
    }

    return apiSuccess({ message: "Subscription cancelled successfully" });
  } catch (e) {
    console.error("[DELETE /api/subscriptions/[id]]", e);
    return apiError("Failed to cancel subscription", "INTERNAL_ERROR", undefined, 500);
  }
}
