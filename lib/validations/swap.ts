import { z } from "zod";

export const swapCreateSchema = z.object({
  dutyId: z.string().min(1, "Duty ID required"),
  toUserId: z.string().optional(),
  notes: z.string().optional(),
});

export const swapReviewSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  reviewNotes: z.string().optional(),
});

export type SwapCreateInput = z.infer<typeof swapCreateSchema>;
export type SwapReviewInput = z.infer<typeof swapReviewSchema>;
