import { z } from "zod";

export const listPrescriptionsQuerySchema = z.object({
  mine: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  patientId: z.string().uuid().optional(),
});

export type ListPrescriptionsQuery = z.infer<
  typeof listPrescriptionsQuerySchema
>;
