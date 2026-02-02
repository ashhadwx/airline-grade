import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { apiError, apiSuccess } from "@/lib/api";
import { Subscription } from "@/lib/models/Subscription";
import { Organization } from "@/lib/models/Organization";
import { RazorpayService } from "@/lib/payments/razorpay";
import { activateSubscription } from "@/lib/subscriptions/activate";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { event, payload } = body;

    // Verify webhook signature (if provided)
    const signature = req.headers.get("x-razorpay-signature");
    if (signature && process.env.RAZORPAY_WEBHOOK_SECRET) {
      const crypto = require("crypto");
      const expectedSignature = crypto
        .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
        .update(JSON.stringify(body))
        .digest("hex");
      
      if (signature !== expectedSignature) {
        return apiError("Invalid signature", "UNAUTHORIZED", undefined, 401);
      }
    }

    await connectDB();

    if (event === "payment.captured" || event === "payment.authorized") {
      const payment = payload.payment?.entity;
      const orderId = payment?.order_id;
      
      if (!orderId) {
        return apiSuccess({ received: true });
      }

      // Find subscription by order ID in metadata or by payment gateway payment ID
      let subscription = await Subscription.findOne({
        "metadata.orderId": orderId,
      });
      
      // Fallback: try to find by payment gateway payment ID
      if (!subscription) {
        subscription = await Subscription.findOne({
          paymentGatewayPaymentId: payment.id,
        });
      }

      if (subscription && payment.status === "captured") {
        subscription.paymentGatewayPaymentId = payment.id;
        await subscription.save();
        
        // Activate this subscription and deactivate others
        await activateSubscription(subscription._id);
      }
    } else if (event === "subscription.activated" || event === "subscription.charged") {
      const subscriptionId = payload.subscription?.entity?.id;
      
      if (subscriptionId) {
        const subscription = await Subscription.findOne({
          paymentGatewaySubscriptionId: subscriptionId,
        });

        if (subscription) {
          // Activate this subscription and deactivate others
          await activateSubscription(subscription._id);
        }
      }
    } else if (event === "subscription.cancelled" || event === "subscription.charged") {
      const subscriptionId = payload.subscription?.entity?.id;
      
      if (subscriptionId) {
        const subscription = await Subscription.findOne({
          paymentGatewaySubscriptionId: subscriptionId,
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
    }

    return apiSuccess({ received: true });
  } catch (e) {
    console.error("[POST /api/subscriptions/webhook/razorpay]", e);
    return apiSuccess({ received: true }); // Return success to prevent retries
  }
}
