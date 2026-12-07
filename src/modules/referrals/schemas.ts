import { z } from "zod";

export const createReferralSchema = z.object({
  patientId: z.string().uuid("Valid patientId is required"),
  reason: z.string().trim().min(3).max(500),
  targetFacility: z.string().trim().min(2).max(200),
});

export const updateReferralSchema = z.object({
  status: z.enum(["OPEN", "COMPLETED", "CANCELLED"]),
});

export const listReferralsQuerySchema = z.object({
  patientId: z.string().uuid().optional(),
  status: z.enum(["OPEN", "COMPLETED", "CANCELLED"]).optional(),
});

export type CreateReferralInput = z.infer<typeof createReferralSchema>;
export type UpdateReferralInput = z.infer<typeof updateReferralSchema>;
export type ListReferralsQuery = z.infer<typeof listReferralsQuerySchema>;
