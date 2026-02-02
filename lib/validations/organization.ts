import { z } from "zod";

export const organizationCreateSchema = z.object({
  name: z.string().min(1, "Name required"),
  code: z.string().min(1, "Code required").regex(/^[A-Z0-9_]+$/i, "Code: letters, numbers, underscore only"),
  timezone: z.string().min(1, "Timezone required").default("Asia/Kolkata"),
  settings: z
    .object({
      minRestHours: z.number().min(0).optional(),
      maxDutyHoursPerDay: z.number().min(0).optional(),
      maxDutyHoursPerWeek: z.number().min(0).optional(),
      allowOverride: z.boolean().optional(),
      bases: z.array(z.string()).optional(),
      dutyTypes: z.array(z.string()).optional(),
    })
    .optional(),
});

export const organizationUpdateSchema = organizationCreateSchema.partial();

export type OrganizationCreateInput = z.infer<typeof organizationCreateSchema>;
export type OrganizationUpdateInput = z.infer<typeof organizationUpdateSchema>;
