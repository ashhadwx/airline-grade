import { z } from "zod";

export const settingsSchema = z.object({
  minRestHours: z.number().min(0).optional(),
  maxDutyHoursPerDay: z.number().min(0).optional(),
  maxDutyHoursPerWeek: z.number().min(0).optional(),
  allowOverride: z.boolean().optional(),
  timezone: z.string().optional(),
  bases: z.array(z.string()).optional(),
  dutyTypes: z.array(z.string()).optional(),
});

export type SettingsInput = z.infer<typeof settingsSchema>;
