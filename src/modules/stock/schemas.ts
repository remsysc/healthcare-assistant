import { z } from "zod";

export const stockCategorySchema = z.enum(["MEDICINE", "VACCINE"]);
export const stockStatusSchema = z.enum([
  "AVAILABLE",
  "LIMITED",
  "RESTOCKING",
  "OUT_OF_STOCK",
]);

export const listStockQuerySchema = z.object({
  category: stockCategorySchema.optional(),
  includeUnpublished: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

export const createStockItemSchema = z.object({
  category: stockCategorySchema,
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(2).max(240),
  status: stockStatusSchema.optional().default("AVAILABLE"),
  statusNote: z
    .string()
    .trim()
    .max(60)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  sortOrder: z.number().int().min(0).max(999).optional().default(0),
  isPublished: z.boolean().optional().default(true),
});

export const updateStockItemSchema = z
  .object({
    category: stockCategorySchema.optional(),
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().min(2).max(240).optional(),
    status: stockStatusSchema.optional(),
    statusNote: z
      .string()
      .trim()
      .max(60)
      .nullable()
      .optional()
      .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null)),
    sortOrder: z.number().int().min(0).max(999).optional(),
    isPublished: z.boolean().optional(),
  })
  .refine((v) => Object.values(v).some((val) => val !== undefined), {
    message: "At least one stock field is required",
  });

export type ListStockQuery = z.infer<typeof listStockQuerySchema>;
export type CreateStockItemInput = z.infer<typeof createStockItemSchema>;
export type UpdateStockItemInput = z.infer<typeof updateStockItemSchema>;
