import mongoose, { Schema, model, models } from "mongoose";

export interface IAuditLog {
  _id: mongoose.Types.ObjectId;
  orgId: mongoose.Types.ObjectId;
  actorUserId: mongoose.Types.ObjectId;
  action: string;
  entityType: string;
  entityId: mongoose.Types.ObjectId | string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    actorUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    action: { type: String, required: true },
    entityType: { type: String, required: true },
    entityId: { type: Schema.Types.Mixed, required: true },
    before: { type: Schema.Types.Mixed },
    after: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

AuditLogSchema.index({ orgId: 1, entityType: 1, entityId: 1 });
AuditLogSchema.index({ orgId: 1, createdAt: -1 });

export const AuditLog = models?.AuditLog ?? model<IAuditLog>("AuditLog", AuditLogSchema);
