import { z } from "zod";

export const listSlotsQuerySchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  professionalId: z.string().uuid().optional(),
  includeBooked: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

export const createSlotSchema = z
  .object({
    startTime: z.coerce.date(),
    endTime: z.coerce.date(),
  })
  .refine((v) => !Number.isNaN(v.startTime.getTime()) && !Number.isNaN(v.endTime.getTime()), {
    message: "Valid startTime and endTime are required",
  })
  .refine((v) => v.endTime.getTime() > v.startTime.getTime(), {
    message: "endTime must be after startTime",
  });

export const listAppointmentsQuerySchema = z.object({
  status: z
    .enum([
      "REQUESTED",
      "CONFIRMED",
      "IN_PROGRESS",
      "COMPLETED",
      "RESCHEDULED",
      "CANCELLED",
      "NO_SHOW",
    ])
    .optional(),
  patientId: z.string().uuid().optional(),
});

export const createAppointmentSchema = z
  .object({
    patientId: z.string().uuid().optional(),
    professionalId: z.string().uuid().optional(),
    slotId: z.string().uuid().optional(),
    scheduledAt: z.coerce.date().optional(),
    reason: z.string().trim().min(2).max(300),
    notes: z.string().trim().max(500).optional(),
  })
  .refine((v) => Boolean(v.slotId) || (Boolean(v.professionalId) && Boolean(v.scheduledAt)), {
    message: "Provide slotId, or both professionalId and scheduledAt",
  });

export const transitionAppointmentSchema = z.object({
  status: z.enum([
    "CONFIRMED",
    "IN_PROGRESS",
    "COMPLETED",
    "RESCHEDULED",
    "CANCELLED",
    "NO_SHOW",
  ]),
  newSlotId: z.string().uuid().optional(),
  scheduledAt: z.coerce.date().optional(),
  notes: z.string().trim().max(500).optional(),
});

export type ListSlotsQuery = z.infer<typeof listSlotsQuerySchema>;
export type CreateSlotInput = z.infer<typeof createSlotSchema>;
export type ListAppointmentsQuery = z.infer<typeof listAppointmentsQuerySchema>;
export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;
export type TransitionAppointmentInput = z.infer<typeof transitionAppointmentSchema>;
