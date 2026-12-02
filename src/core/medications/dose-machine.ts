import { InvalidTransitionError, ValidationError } from "@/core/errors";

export type DoseStatus = "PENDING" | "TAKEN" | "SKIPPED" | "SNOOZED";

const ALLOWED_DOSE_TRANSITIONS: Record<DoseStatus, readonly DoseStatus[]> = {
  PENDING: ["TAKEN", "SKIPPED", "SNOOZED"],
  SNOOZED: ["TAKEN", "SKIPPED", "SNOOZED"],
  TAKEN: [],
  SKIPPED: [],
};

export interface DoseTransitionResult {
  status: DoseStatus;
  actedAt: Date | null;
  snoozeUntil: Date | null;
}

export function transitionDoseStatus(
  from: DoseStatus,
  to: DoseStatus,
  now: Date,
  snoozeUntil?: Date
): DoseTransitionResult {
  if (!ALLOWED_DOSE_TRANSITIONS[from].includes(to)) {
    throw new InvalidTransitionError(
      `Cannot transition medication dose from ${from} to ${to}`
    );
  }

  if (to === "SNOOZED") {
    if (!snoozeUntil || snoozeUntil.getTime() <= now.getTime()) {
      throw new ValidationError(
        "Snoozing a medication dose requires a future snoozeUntil timestamp"
      );
    }
    return {
      status: "SNOOZED",
      actedAt: null,
      snoozeUntil,
    };
  }

  return {
    status: to,
    actedAt: now,
    snoozeUntil: null,
  };
}
