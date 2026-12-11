import { z } from "zod";

export const listPrescriptionsQuerySchema = z.object({
  mine: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  patientId: z.string().uuid().optional(),
});

export const updatePrescriptionSchema = z
  .object({
    status: z.enum(["ACTIVE", "COMPLETED", "REVOKED"]).optional(),
    notes: z.string().trim().max(500).nullable().optional(),
    expiresAt: z.coerce.date().nullable().optional(),
  })
  .refine((v) => Object.values(v).some((val) => val !== undefined), {
    message: "At least one prescription field is required",
  });

export type ListPrescriptionsQuery = z.infer<
  typeof listPrescriptionsQuerySchema
>;
export type UpdatePrescriptionInput = z.infer<typeof updatePrescriptionSchema>;
