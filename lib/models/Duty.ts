import mongoose, { Schema, model, models } from "mongoose";

export interface IFlightMetadata {
  flightNo?: string;
  origin?: string;
  destination?: string;
  reportTime?: Date;
  departure?: Date;
  arrival?: Date;
  debriefTime?: Date;
  sectors?: { origin: string; destination: string; departure?: Date; arrival?: Date }[];
}

export interface IDuty {
  _id: mongoose.Types.ObjectId;
  orgId: mongoose.Types.ObjectId;
  type: string;
  start: Date;
  end: Date;
  metadata?: IFlightMetadata;
  assignedUserIds: mongoose.Types.ObjectId[];
  base: string;
  overrideReason?: string;
  createdBy: mongoose.Types.ObjectId;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const DutySchema = new Schema<IDuty>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    type: { type: String, required: true },
    start: { type: Date, required: true },
    end: { type: Date, required: true },
    metadata: {
      flightNo: String,
      origin: String,
      destination: String,
      reportTime: Date,
      departure: Date,
      arrival: Date,
      debriefTime: Date,
      sectors: [
        {
          origin: String,
          destination: String,
          departure: Date,
          arrival: Date,
        },
      ],
    },
    assignedUserIds: [{ type: Schema.Types.ObjectId, ref: "User" }],
    base: { type: String, required: true },
    overrideReason: { type: String },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

DutySchema.index({ orgId: 1, start: 1 });
DutySchema.index({ orgId: 1, assignedUserIds: 1, start: 1 });
DutySchema.index({ orgId: 1, base: 1, start: 1 });

export const Duty = models?.Duty ?? model<IDuty>("Duty", DutySchema);
