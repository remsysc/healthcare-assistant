import { z } from "zod";

const QUEUE_PRIORITY_ENUM = z.enum(["NORMAL", "PRIORITY", "URGENT"]);

const APPOINTMENT_STATUS_ENUM = z.enum([
  "REQUESTED",
  "CONFIRMED",
  "IN_PROGRESS",
  "COMPLETED",
  "RESCHEDULED",
  "CANCELLED",
  "NO_SHOW",
]);

export const listSlotsQuerySchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  professionalId: z.string().uuid().optional(),
  includeBooked: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
  includePast: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
});

export const createSlotSchema = z
  .object({
    startTime: z.coerce.date(),
    endTime: z.coerce.date(),
    capacity: z.coerce.number().int().min(1).max(100).default(1),
    allowWalkIns: z.boolean().default(true),
    label: z.string().trim().max(80).optional(),
    blockMinutes: z.coerce.number().int().min(10).max(240).optional(),
    repeatDays: z.coerce.number().int().min(1).max(14).default(1),
  })
  .refine(
    (v) => !Number.isNaN(v.startTime.getTime()) && !Number.isNaN(v.endTime.getTime()),
    {
      message: "Valid startTime and endTime are required",
    }
  )
  .refine((v) => v.endTime.getTime() > v.startTime.getTime(), {
    message: "endTime must be after startTime",
  });

export const updateSlotSchema = z
  .object({
    startTime: z.coerce.date().optional(),
    endTime: z.coerce.date().optional(),
    capacity: z.coerce.number().int().min(1).max(100).optional(),
    allowWalkIns: z.boolean().optional(),
    label: z.string().trim().max(80).nullable().optional(),
  })
  .refine(
    (v) =>
      v.startTime !== undefined ||
      v.endTime !== undefined ||
      v.capacity !== undefined ||
      v.allowWalkIns !== undefined ||
      v.label !== undefined,
    {
      message: "At least one slot field must be provided",
    }
  );

export const listAppointmentsQuerySchema = z.object({
  status: APPOINTMENT_STATUS_ENUM.optional(),
  patientId: z.string().uuid().optional(),
  professionalId: z.string().uuid().optional(),
  scope: z.enum(["queue", "today", "all"]).optional(),
  mine: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
});

export const createAppointmentSchema = z
  .object({
    patientId: z.string().uuid().optional(),
    professionalId: z.string().uuid().optional(),
    slotId: z.string().uuid().optional(),
    scheduledAt: z.coerce.date().optional(),
    reason: z.string().trim().min(2).max(300),
    notes: z.string().trim().max(500).optional(),
    priority: QUEUE_PRIORITY_ENUM.default("NORMAL"),
    isWalkIn: z.boolean().default(false),
    checkInNow: z.boolean().default(false),
  })
  .refine(
    (v) => Boolean(v.slotId) || (Boolean(v.professionalId) && Boolean(v.scheduledAt)),
    {
      message: "Provide slotId, or both professionalId and scheduledAt",
    }
  );

export const transitionAppointmentSchema = z
  .object({
    status: z
      .enum([
        "CONFIRMED",
        "IN_PROGRESS",
        "COMPLETED",
        "RESCHEDULED",
        "CANCELLED",
        "NO_SHOW",
      ])
      .optional(),
    newSlotId: z.string().uuid().optional(),
    scheduledAt: z.coerce.date().optional(),
    notes: z.string().trim().max(500).optional(),
    priority: QUEUE_PRIORITY_ENUM.optional(),
    checkIn: z.boolean().optional(),
  })
  .refine(
    (v) =>
      v.status !== undefined ||
      v.priority !== undefined ||
      v.checkIn !== undefined,
    {
      message: "Provide status, priority, or checkIn",
    }
  );

export type ListSlotsQuery = z.infer<typeof listSlotsQuerySchema>;
export type CreateSlotInput = z.infer<typeof createSlotSchema>;
export type UpdateSlotInput = z.infer<typeof updateSlotSchema>;
export type ListAppointmentsQuery = z.infer<typeof listAppointmentsQuerySchema>;
export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;
export type TransitionAppointmentInput = z.infer<typeof transitionAppointmentSchema>;
