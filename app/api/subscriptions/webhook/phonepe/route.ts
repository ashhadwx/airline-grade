import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { apiError, apiSuccess } from "@/lib/api";
import { Subscription } from "@/lib/models/Subscription";
import { Organization } from "@/lib/models/Organization";
import { PhonePeService } from "@/lib/payments/phonepe";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { code, data, merchantTransactionId } = body;

    if (!merchantTransactionId) {
      return apiSuccess({ received: true });
    }

    await connectDB();

    // Extract subscription ID from merchant transaction ID
    const match = merchantTransactionId.match(/^sub_([^_]+)_/);
    if (!match) {
      return apiSuccess({ received: true });
    }

    const subscriptionId = match[1];
    const subscription = await Subscription.findById(subscriptionId);

    if (!subscription) {
      return apiSuccess({ received: true });
    }

    // Verify payment status
    const phonepeService = new PhonePeService({
      merchantId: process.env.PHONEPE_MERCHANT_ID || "",
      saltKey: process.env.PHONEPE_SALT_KEY || "",
      saltIndex: parseInt(process.env.PHONEPE_SALT_INDEX || "1", 10),
      environment: (process.env.PHONEPE_ENVIRONMENT || "sandbox") as "sandbox" | "production",
    });

    const statusResponse = await phonepeService.checkPaymentStatus(merchantTransactionId);

    if (statusResponse.success && statusResponse.code === "PAYMENT_SUCCESS") {
      subscription.paymentGatewayPaymentId = merchantTransactionId;
      await subscription.save();
      
      // Activate this subscription and deactivate others
      await activateSubscription(subscription._id);
    }

    return apiSuccess({ received: true });
  } catch (e) {
    console.error("[POST /api/subscriptions/webhook/phonepe]", e);
    return apiSuccess({ received: true }); // Return success to prevent retries
  }
}
