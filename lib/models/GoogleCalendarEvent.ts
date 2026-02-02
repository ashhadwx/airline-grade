import mongoose, { Schema, model, models } from "mongoose";

export interface IGoogleCalendarEvent {
  userId: mongoose.Types.ObjectId;
  dutyId: mongoose.Types.ObjectId;
  eventId: string;
  createdAt: Date;
  updatedAt: Date;
}

const GoogleCalendarEventSchema = new Schema<IGoogleCalendarEvent>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    dutyId: { type: Schema.Types.ObjectId, ref: "Duty", required: true },
    eventId: { type: String, required: true },
  },
  { timestamps: true }
);

GoogleCalendarEventSchema.index({ userId: 1, dutyId: 1 }, { unique: true });

export const GoogleCalendarEvent =
  models?.GoogleCalendarEvent ?? model<IGoogleCalendarEvent>("GoogleCalendarEvent", GoogleCalendarEventSchema);
