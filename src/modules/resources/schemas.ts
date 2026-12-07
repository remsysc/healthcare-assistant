import { z } from "zod";
import { isValidResourceSlug } from "@/core/resources/slug";

export const resourceStepSchema = z.object({
  step: z.number().int().min(1).max(50),
  title: z.string().trim().min(2).max(160),
  detail: z.string().trim().min(2).max(1000),
});

export const listResourcesQuerySchema = z.object({
  category: z
    .enum(["FIRST_AID", "CPR", "EMERGENCY_RESPONSE", "GENERAL"])
    .optional(),
  q: z.string().trim().max(120).optional(),
  includeDrafts: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

export const createResourceSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .refine(isValidResourceSlug, {
      message: "Slug must contain lowercase letters, numbers, and hyphens",
    })
    .optional(),
  category: z.enum(["FIRST_AID", "CPR", "EMERGENCY_RESPONSE", "GENERAL"]),
  title: z.string().trim().min(3).max(160),
  summary: z.string().trim().min(5).max(400),
  stepsJson: z.array(resourceStepSchema).min(1).max(30),
  isPublished: z.boolean().optional().default(true),
});

export const updateResourceSchema = z
  .object({
    category: z.enum(["FIRST_AID", "CPR", "EMERGENCY_RESPONSE", "GENERAL"]).optional(),
    title: z.string().trim().min(3).max(160).optional(),
    summary: z.string().trim().min(5).max(400).optional(),
    stepsJson: z.array(resourceStepSchema).min(1).max(30).optional(),
    isPublished: z.boolean().optional(),
  })
  .refine((v) => Object.values(v).some((val) => val !== undefined), {
    message: "At least one resource field is required",
  });

export type ListResourcesQuery = z.infer<typeof listResourcesQuerySchema>;
export type CreateResourceInput = z.infer<typeof createResourceSchema>;
export type UpdateResourceInput = z.infer<typeof updateResourceSchema>;
