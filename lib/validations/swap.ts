import { z } from "zod";

export const swapCreateSchema = z.object({
  dutyId: z.string().min(1, "Duty ID required"),
  fromUserId: z.string().optional(), // When provided: super admin / org admin creating on behalf of this user
  toUserId: z.string().optional(),
  notes: z.string().optional(),
});

export const swapReviewSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  reviewNotes: z.string().optional(),
  /** When approving an open swap (no pre-selected partner), assign the duty to this crew member. */
  assignToUserId: z.string().optional(),
});

export type SwapCreateInput = z.infer<typeof swapCreateSchema>;
export type SwapReviewInput = z.infer<typeof swapReviewSchema>;
