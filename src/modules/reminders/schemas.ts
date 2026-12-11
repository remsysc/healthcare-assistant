import { z } from "zod";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const scheduleQuerySchema = z.object({
  date: z.string().trim().regex(DATE_PATTERN, "Use YYYY-MM-DD date").optional(),
  patientId: z.string().uuid().optional(),
});

export const logDoseSchema = z
  .object({
    action: z.enum(["TAKEN", "SKIPPED", "SNOOZED"]),
    snoozeMinutes: z.number().int().min(5).max(240).optional(),
  })
  .refine(
    (v) => v.action !== "SNOOZED" || v.snoozeMinutes !== undefined,
    { message: "snoozeMinutes is required when snoozing a dose" }
  );

export const dispatchRemindersBodySchema = z
  .object({
    now: z.coerce.date().optional(),
  })
  .optional();

export type ScheduleQuery = z.infer<typeof scheduleQuerySchema>;
export type LogDoseInput = z.infer<typeof logDoseSchema>;
