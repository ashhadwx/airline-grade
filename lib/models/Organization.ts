import mongoose, { Schema, model, models } from "mongoose";

export interface IOrganizationSettings {
  minRestHours?: number;
  maxDutyHoursPerDay?: number;
  maxDutyHoursPerWeek?: number;
  allowOverride?: boolean;
  timezone?: string;
  bases?: string[];
  dutyTypes?: string[];
}

export interface IOrganization {
  _id: mongoose.Types.ObjectId;
  name: string;
  code: string;
  timezone: string;
  settings: IOrganizationSettings;
  subscriptionStatus?: "active" | "expired" | "trial" | "cancelled";
  subscriptionExpiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const OrganizationSchema = new Schema<IOrganization>(
  {
    name: { type: String, required: true },
    code: { type: String, required: true, unique: true },
    timezone: { type: String, default: "Asia/Kolkata" },
    settings: {
      minRestHours: { type: Number, default: 12 },
      maxDutyHoursPerDay: { type: Number, default: 14 },
      maxDutyHoursPerWeek: { type: Number, default: 60 },
      allowOverride: { type: Boolean, default: true },
      bases: [{ type: String }],
      dutyTypes: [{ type: String }],
    },
    subscriptionStatus: {
      type: String,
      enum: ["active", "expired", "trial", "cancelled"],
      default: "trial",
      index: true,
    },
    subscriptionExpiresAt: { type: Date },
  },
  { timestamps: true }
);

export const Organization =
  models?.Organization ?? model<IOrganization>("Organization", OrganizationSchema);
