import mongoose, { Schema, model, models } from "mongoose";
import type { Role } from "@/lib/constants";

export interface IUser {
  _id: mongoose.Types.ObjectId;
  orgId: mongoose.Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  status: "active" | "inactive" | "suspended";
  base?: string;
  image?: string;
  phone?: string;
  employeeId?: string;
  seniority?: number;
  certifications?: string[];
  emergencyContact?: string;
  lastLoginAt?: Date;
  totpSecret?: string;
  totpEnabled?: boolean;
  googleCalendarRefreshToken?: string;
  googleCalendarConnectedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    name: { type: String, required: true },
    email: { type: String, required: true },
    passwordHash: { type: String, required: true },
    role: { type: String, required: true, enum: ["super_admin", "org_admin", "scheduler", "manager", "crew"] },
    status: { type: String, default: "active", enum: ["active", "inactive", "suspended"] },
    base: { type: String },
    image: { type: String },
    phone: { type: String },
    employeeId: { type: String },
    seniority: { type: Number },
    certifications: [{ type: String }],
    emergencyContact: { type: String },
    lastLoginAt: { type: Date },
    totpSecret: { type: String },
    totpEnabled: { type: Boolean, default: false },
    googleCalendarRefreshToken: { type: String },
    googleCalendarConnectedAt: { type: Date },
  },
  { timestamps: true }
);

UserSchema.index({ orgId: 1, email: 1 }, { unique: true });
UserSchema.index({ orgId: 1 });

export const User = models?.User ?? model<IUser>("User", UserSchema);
