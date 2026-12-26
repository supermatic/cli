import { z } from "zod";

export const organizationSchema = z.object({
  id: z.string(),
  name: z.string(),
});

export const projectSchema = z.object({
  id: z.string(),
  name: z.string(),
  organization: organizationSchema.optional(),
});

export const userSchema = z.object({
  email: z.string(),
  name: z.string(),
});

export type Project = z.infer<typeof projectSchema>;

export type User = z.infer<typeof userSchema>;
