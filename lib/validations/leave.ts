import { z } from "zod";

export const leaveCreateSchema = z.object({
  type: z.enum(["sick", "casual", "vacation", "emergency"]),
  start: z.coerce.date(),
  end: z.coerce.date(),
  reason: z.string().optional(),
  attachment: z
    .object({
      name: z.string(),
      url: z.string().url(),
      mimeType: z.string().optional(),
    })
    .optional(),
});

export const leaveReviewSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  reviewNotes: z.string().optional(),
});

export type LeaveCreateInput = z.infer<typeof leaveCreateSchema>;
export type LeaveReviewInput = z.infer<typeof leaveReviewSchema>;
