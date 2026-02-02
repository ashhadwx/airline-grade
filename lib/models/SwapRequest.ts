import mongoose, { Schema, model, models } from "mongoose";
import type { SwapStatus } from "@/lib/constants";

export interface ISwapRequest {
  _id: mongoose.Types.ObjectId;
  orgId: mongoose.Types.ObjectId;
  fromUserId: mongoose.Types.ObjectId;
  dutyId: mongoose.Types.ObjectId;
  toUserId?: mongoose.Types.ObjectId;
  status: SwapStatus;
  notes?: string;
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
  reviewNotes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const SwapRequestSchema = new Schema<ISwapRequest>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    fromUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    dutyId: { type: Schema.Types.ObjectId, ref: "Duty", required: true },
    toUserId: { type: Schema.Types.ObjectId, ref: "User" },
    status: { type: String, default: "pending", enum: ["pending", "approved", "rejected"] },
    notes: { type: String },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
    reviewedAt: { type: Date },
    reviewNotes: { type: String },
  },
  { timestamps: true }
);

SwapRequestSchema.index({ orgId: 1, fromUserId: 1 });
SwapRequestSchema.index({ orgId: 1, status: 1 });

export const SwapRequest =
  models?.SwapRequest ?? model<ISwapRequest>("SwapRequest", SwapRequestSchema);
