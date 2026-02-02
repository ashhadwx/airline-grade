import mongoose, { Schema, model, models } from "mongoose";
import type { LeaveType, LeaveStatus } from "@/lib/constants";

export interface ILeaveRequest {
  _id: mongoose.Types.ObjectId;
  orgId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  type: LeaveType;
  start: Date;
  end: Date;
  status: LeaveStatus;
  reason?: string;
  attachment?: { name: string; url: string; mimeType?: string };
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
  reviewNotes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const LeaveRequestSchema = new Schema<ILeaveRequest>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, required: true, enum: ["sick", "casual", "vacation", "emergency"] },
    start: { type: Date, required: true },
    end: { type: Date, required: true },
    status: { type: String, default: "pending", enum: ["pending", "approved", "rejected"] },
    reason: { type: String },
    attachment: {
      name: String,
      url: String,
      mimeType: String,
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
    reviewedAt: { type: Date },
    reviewNotes: { type: String },
  },
  { timestamps: true }
);

LeaveRequestSchema.index({ orgId: 1, userId: 1, start: 1 });
LeaveRequestSchema.index({ orgId: 1, status: 1 });

export const LeaveRequest =
  models?.LeaveRequest ?? model<ILeaveRequest>("LeaveRequest", LeaveRequestSchema);
