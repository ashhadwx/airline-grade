import { z } from "zod";

export const crewCreateSchema = z.object({
  name: z.string().min(1, "Name required"),
  email: z.string().email("Invalid email"),
  password: z.string().min(8, "Password at least 8 characters").optional(),
  phone: z.string().optional(),
  role: z.enum(["org_admin", "scheduler", "manager", "crew"]),
  base: z.string().optional(),
  image: z
    .union([
      z.literal(""),
      z.string().url("Must be a valid URL"),
      z.string().regex(/^\/[^\s]*$/, "Must be a valid URL or path (e.g. /uploads/...)"),
    ])
    .optional(),
  employeeId: z.string().optional(),
  seniority: z.number().optional(),
  certifications: z.array(z.string()).optional(),
});

export const crewUpdateSchema = crewCreateSchema.partial().extend({
  name: z.string().min(1).optional(),
  email: z.string().email().optional(),
  status: z.enum(["active", "inactive", "suspended"]).optional(),
  newPassword: z.string().min(8).optional(),
});

export type CrewCreateInput = z.infer<typeof crewCreateSchema>;
export type CrewUpdateInput = z.infer<typeof crewUpdateSchema>;
