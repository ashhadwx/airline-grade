import { AuditLog } from "@/lib/models";
import type { mongoose } from "mongoose";

export async function logAudit(params: {
  orgId: mongoose.Types.ObjectId;
  actorUserId: mongoose.Types.ObjectId;
  action: string;
  entityType: string;
  entityId: mongoose.Types.ObjectId | string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
}) {
  await AuditLog.create(params);
}
