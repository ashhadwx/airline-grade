import mongoose, { Schema, model, models } from "mongoose";

export type SubscriptionPlan = "basic" | "professional" | "enterprise";
export type SubscriptionBillingPeriod = "weekly" | "monthly" | "yearly";
export type SubscriptionStatus = "active" | "expired" | "cancelled" | "pending" | "past_due";
export type PaymentGateway = "razorpay" | "stripe" | "phonepe";

export interface ISubscription {
  _id: mongoose.Types.ObjectId;
  orgId: mongoose.Types.ObjectId;
  plan: SubscriptionPlan;
  billingPeriod: SubscriptionBillingPeriod;
  status: SubscriptionStatus;
  paymentGateway: PaymentGateway;
  
  // Pricing
  amount: number; // Amount in smallest currency unit (paise for INR, cents for USD)
  currency: string; // ISO currency code (INR, USD, etc.)
  
  // Dates
  startDate: Date;
  endDate: Date;
  cancelledAt?: Date;
  nextBillingDate?: Date;
  
  // Payment gateway specific IDs
  paymentGatewaySubscriptionId?: string; // Subscription ID from payment gateway
  paymentGatewayCustomerId?: string; // Customer ID from payment gateway
  paymentGatewayPaymentId?: string; // Last payment ID
  
  // Metadata
  metadata?: Record<string, unknown>;
  
  createdAt: Date;
  updatedAt: Date;
}

const SubscriptionSchema = new Schema<ISubscription>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    plan: {
      type: String,
      required: true,
      enum: ["basic", "professional", "enterprise"],
    },
    billingPeriod: {
      type: String,
      required: true,
      enum: ["weekly", "monthly", "yearly"],
    },
    status: {
      type: String,
      required: true,
      enum: ["active", "expired", "cancelled", "pending", "past_due"],
      default: "pending",
      index: true,
    },
    paymentGateway: {
      type: String,
      required: true,
      enum: ["razorpay", "stripe", "phonepe"],
    },
    amount: { type: Number, required: true },
    currency: { type: String, required: true, default: "INR" },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true, index: true },
    cancelledAt: { type: Date },
    nextBillingDate: { type: Date },
    paymentGatewaySubscriptionId: { type: String, index: true },
    paymentGatewayCustomerId: { type: String },
    paymentGatewayPaymentId: { type: String },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

SubscriptionSchema.index({ orgId: 1, status: 1 });
SubscriptionSchema.index({ paymentGatewaySubscriptionId: 1 });

export const Subscription =
  models?.Subscription ?? model<ISubscription>("Subscription", SubscriptionSchema);
