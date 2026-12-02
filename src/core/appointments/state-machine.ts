import { InvalidTransitionError } from "@/core/errors";

export type AppointmentStatus =
  | "REQUESTED"
  | "CONFIRMED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "RESCHEDULED"
  | "CANCELLED"
  | "NO_SHOW";

export const ALLOWED_APPOINTMENT_TRANSITIONS: Record<
  AppointmentStatus,
  readonly AppointmentStatus[]
> = {
  REQUESTED: ["CONFIRMED", "RESCHEDULED", "CANCELLED"],
  RESCHEDULED: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["IN_PROGRESS", "RESCHEDULED", "CANCELLED", "NO_SHOW"],
  IN_PROGRESS: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};

export interface AppointmentTransitionContext {
  hasConsultation?: boolean;
}

export function canTransitionAppointment(
  from: AppointmentStatus,
  to: AppointmentStatus
): boolean {
  return ALLOWED_APPOINTMENT_TRANSITIONS[from].includes(to);
}

export function transitionAppointmentStatus(
  from: AppointmentStatus,
  to: AppointmentStatus,
  context: AppointmentTransitionContext = {}
): AppointmentStatus {
  if (!canTransitionAppointment(from, to)) {
    throw new InvalidTransitionError(
      `Cannot transition appointment from ${from} to ${to}`
    );
  }

  if (to === "COMPLETED" && !context.hasConsultation) {
    throw new InvalidTransitionError(
      "Completing an appointment requires an associated consultation record"
    );
  }

  return to;
}
