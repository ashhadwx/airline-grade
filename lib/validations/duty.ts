import { z } from "zod";

const sectorSchema = z.object({
  origin: z.string(),
  destination: z.string(),
  departure: z.coerce.date().optional(),
  arrival: z.coerce.date().optional(),
});

export const dutyCreateSchema = z.object({
  type: z.string().min(1, "Type required"),
  start: z.coerce.date(),
  end: z.coerce.date(),
  base: z.string().min(1, "Base required"),
  metadata: z
    .object({
      flightNo: z.string().optional(),
      origin: z.string().optional(),
      destination: z.string().optional(),
      reportTime: z.coerce.date().optional(),
      departure: z.coerce.date().optional(),
      arrival: z.coerce.date().optional(),
      debriefTime: z.coerce.date().optional(),
      sectors: z.array(sectorSchema).optional(),
    })
    .optional(),
  assignedUserIds: z.array(z.string()).optional(),
  overrideReason: z.string().optional(),
});

export const dutyUpdateSchema = dutyCreateSchema.partial();

export const dutyAssignSchema = z.object({
  userId: z.string().min(1, "User ID required"),
  overrideReason: z.string().optional(),
});

export const dutyUnassignSchema = z.object({
  userId: z.string().min(1, "User ID required"),
});

export type DutyCreateInput = z.infer<typeof dutyCreateSchema>;
export type DutyUpdateInput = z.infer<typeof dutyUpdateSchema>;
