import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { apiError, apiSuccess } from "@/lib/api";
import { Subscription } from "@/lib/models/Subscription";
import { Organization } from "@/lib/models/Organization";
import { StripeService } from "@/lib/payments/stripe";
import { activateSubscription } from "@/lib/subscriptions/activate";

export async function POST(req: NextRequest) {
  try {
    const signature = req.headers.get("stripe-signature");
    if (!signature) {
      return apiError("Missing signature", "BAD_REQUEST", undefined, 400);
    }

    const body = await req.text();
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!webhookSecret) {
      return apiError("Webhook secret not configured", "INTERNAL_ERROR", undefined, 500);
    }

    // Verify webhook signature
    const stripeService = new StripeService({
      secretKey: process.env.STRIPE_SECRET_KEY || "",
      publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || "",
    });

    if (!stripeService.verifyWebhookSignature(body, signature, webhookSecret)) {
      return apiError("Invalid signature", "UNAUTHORIZED", undefined, 401);
    }

    const event = JSON.parse(body);
    await connectDB();

    if (event.type === "payment_intent.succeeded") {
      const paymentIntent = event.data.object;
      const subscriptionId = paymentIntent.metadata?.subscriptionId;

      if (subscriptionId) {
        const subscription = await Subscription.findById(subscriptionId);
        if (subscription) {
          subscription.status = "active";
          subscription.paymentGatewayPaymentId = paymentIntent.id;
          await subscription.save();

          const org = await Organization.findById(subscription.orgId);
          if (org) {
            org.subscriptionStatus = "active";
            org.subscriptionExpiresAt = subscription.endDate;
            await org.save();
          }
        }
      }
    } else if (event.type === "customer.subscription.created" || event.type === "customer.subscription.updated") {
      const stripeSubscription = event.data.object;
      const subscription = await Subscription.findOne({
        paymentGatewaySubscriptionId: stripeSubscription.id,
      });

      if (subscription) {
        subscription.paymentGatewaySubscriptionId = stripeSubscription.id;
        await subscription.save();

        if (stripeSubscription.status === "active") {
          // Activate this subscription and deactivate others
          await activateSubscription(subscription._id);
        } else {
          // Handle past_due status
          subscription.status = "past_due";
          await subscription.save();
          
          const org = await Organization.findById(subscription.orgId);
          if (org) {
            org.subscriptionStatus = "expired";
            org.subscriptionExpiresAt = new Date(stripeSubscription.current_period_end * 1000);
            await org.save();
          }
        }
      }
    } else if (event.type === "customer.subscription.deleted") {
      const stripeSubscription = event.data.object;
      const subscription = await Subscription.findOne({
        paymentGatewaySubscriptionId: stripeSubscription.id,
      });

      if (subscription) {
        subscription.status = "cancelled";
        subscription.cancelledAt = new Date();
        await subscription.save();

        const org = await Organization.findById(subscription.orgId);
        if (org) {
          org.subscriptionStatus = "cancelled";
          await org.save();
        }
      }
    }

    return apiSuccess({ received: true });
  } catch (e) {
    console.error("[POST /api/subscriptions/webhook/stripe]", e);
    return apiSuccess({ received: true }); // Return success to prevent retries
  }
}
