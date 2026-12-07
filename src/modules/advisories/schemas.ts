import { z } from "zod";

export const advisoryCategorySchema = z.enum([
  "IMMUNIZATION",
  "MATERNAL_CHILD",
  "CLINIC_SCHEDULE",
  "PUBLIC_HEALTH",
]);

export const listAdvisoriesQuerySchema = z.object({
  category: advisoryCategorySchema.optional(),
  includeUnpublished: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

export const createAdvisorySchema = z.object({
  category: advisoryCategorySchema,
  title: z.string().trim().min(3).max(160),
  body: z.string().trim().min(5).max(600),
  sortOrder: z.number().int().min(0).max(999).optional().default(0),
  isPublished: z.boolean().optional().default(true),
});

export const updateAdvisorySchema = z
  .object({
    category: advisoryCategorySchema.optional(),
    title: z.string().trim().min(3).max(160).optional(),
    body: z.string().trim().min(5).max(600).optional(),
    sortOrder: z.number().int().min(0).max(999).optional(),
    isPublished: z.boolean().optional(),
  })
  .refine((v) => Object.values(v).some((val) => val !== undefined), {
    message: "At least one advisory field is required",
  });

export type ListAdvisoriesQuery = z.infer<typeof listAdvisoriesQuerySchema>;
export type CreateAdvisoryInput = z.infer<typeof createAdvisorySchema>;
export type UpdateAdvisoryInput = z.infer<typeof updateAdvisorySchema>;
