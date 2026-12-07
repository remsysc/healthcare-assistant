import { z } from "zod";

const HH_MM_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export const prescriptionItemInputSchema = z
  .object({
    medicationName: z.string().trim().min(1).max(120),
    dosage: z.string().trim().min(1).max(80),
    frequency: z.string().trim().min(1).max(80),
    scheduleTimes: z
      .array(z.string().trim().regex(HH_MM_PATTERN, "Use HH:mm 24-hour time"))
      .min(1)
      .max(12),
    startDate: z.coerce.date(),
    endDate: z.coerce.date().nullable().optional(),
    instructions: z.string().trim().max(400).nullable().optional(),
    reminderEnabled: z.boolean().optional().default(true),
  })
  .refine(
    (item) =>
      !item.endDate ||
      !Number.isNaN(item.endDate.getTime()) &&
        item.endDate.getTime() >= item.startDate.getTime(),
    { message: "endDate must be on or after startDate" }
  );

export const createConsultationSchema = z.object({
  patientId: z.string().uuid("Valid patientId is required"),
  appointmentId: z.string().uuid().optional(),
  completeAppointment: z.boolean().optional().default(true),
  bpSystolic: z.number().int().min(40).max(300).nullable().optional(),
  bpDiastolic: z.number().int().min(20).max(200).nullable().optional(),
  tempC: z.number().min(30).max(45).nullable().optional(),
  heartRate: z.number().int().min(20).max(250).nullable().optional(),
  weightKg: z.number().min(0.5).max(400).nullable().optional(),
  heightCm: z.number().min(20).max(260).nullable().optional(),
  chiefComplaint: z.string().trim().min(2).max(500),
  diagnosis: z.string().trim().min(2).max(500),
  clinicalNotes: z.string().trim().min(2).max(2000),
  prescription: z
    .object({
      notes: z.string().trim().max(500).nullable().optional(),
      expiresAt: z.coerce.date().nullable().optional(),
      items: z.array(prescriptionItemInputSchema).min(1).max(20),
    })
    .optional(),
});

export const listConsultationsQuerySchema = z.object({
  patientId: z.string().uuid().optional(),
});

export type CreateConsultationInput = z.infer<typeof createConsultationSchema>;
export type ListConsultationsQuery = z.infer<typeof listConsultationsQuerySchema>;
export type PrescriptionItemInput = z.infer<typeof prescriptionItemInputSchema>;
