import type { QueuePriority } from "@/core/appointments/queue";
import { assertAuthorized, type ActorContext } from "@/core/auth/rbac";
import {
  ForbiddenError,
  InvalidTransitionError,
  ValidationError,
} from "@/core/errors";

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
  REQUESTED: ["CONFIRMED", "IN_PROGRESS", "RESCHEDULED", "CANCELLED", "NO_SHOW"],
  RESCHEDULED: ["CONFIRMED", "IN_PROGRESS", "CANCELLED", "NO_SHOW"],
  CONFIRMED: ["IN_PROGRESS", "RESCHEDULED", "CANCELLED", "NO_SHOW"],
  IN_PROGRESS: ["COMPLETED", "CONFIRMED", "CANCELLED"],
  NO_SHOW: ["CONFIRMED", "RESCHEDULED"],
  COMPLETED: [],
  CANCELLED: [],
};

const CITIZEN_ALLOWED_TRANSITIONS = new Set<AppointmentStatus>([
  "CANCELLED",
  "RESCHEDULED",
]);

const BHW_ALLOWED_TRANSITIONS = new Set<AppointmentStatus>([
  "CONFIRMED",
  "RESCHEDULED",
  "CANCELLED",
  "NO_SHOW",
]);

const PATIENT_NOTIFIED_STATUSES = new Set<AppointmentStatus>([
  "CONFIRMED",
  "RESCHEDULED",
  "CANCELLED",
]);

export interface AppointmentTransitionContext {
  hasConsultation?: boolean;
}

export interface AppointmentTransitionPlan {
  nextStatus: AppointmentStatus;
  statusChanged: boolean;
  shouldReleaseCurrentSlot: boolean;
  shouldReserveNewSlot: boolean;
  shouldNotifyPatient: boolean;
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

export function planAppointmentTransition(params: {
  actor: ActorContext;
  target: {
    status: AppointmentStatus;
    patientUserId: string | null;
    slotId: string | null;
    hasConsultation: boolean;
  };
  request: {
    status?: AppointmentStatus;
    priority?: QueuePriority;
    checkIn?: boolean;
    newSlotId?: string;
    scheduledAt?: Date;
  };
}): AppointmentTransitionPlan {
  const { actor, target, request } = params;

  if (actor.status !== "ACTIVE") {
    throw new ForbiddenError(
      `Role ${actor.role} is not authorized to modify appointments`
    );
  }

  if (actor.role === "CITIZEN") {
    if (target.patientUserId !== actor.userId) {
      throw new ForbiddenError("You can only modify your own appointments");
    }
    if (request.priority !== undefined || request.checkIn !== undefined) {
      throw new ForbiddenError(
        "Citizens cannot update queue priority or check-in"
      );
    }
    if (!request.status || !CITIZEN_ALLOWED_TRANSITIONS.has(request.status)) {
      throw new ForbiddenError(
        `Citizens cannot transition appointments to ${request.status ?? "unknown"}`
      );
    }
  } else if (actor.role === "BHW") {
    assertAuthorized(actor, "appointment:manage");
    if (request.status && !BHW_ALLOWED_TRANSITIONS.has(request.status)) {
      throw new ForbiddenError(
        `BHWs cannot transition appointments to ${request.status}`
      );
    }
  } else {
    assertAuthorized(actor, "appointment:manage");
  }

  const nextStatus = request.status
    ? transitionAppointmentStatus(target.status, request.status, {
        hasConsultation: target.hasConsultation,
      })
    : target.status;

  if (
    request.status === "RESCHEDULED" &&
    !request.newSlotId &&
    !request.scheduledAt
  ) {
    throw new ValidationError("Rescheduling requires newSlotId or scheduledAt");
  }

  const isCancellingOrNoShow =
    request.status === "CANCELLED" || request.status === "NO_SHOW";
  const isRescheduling = request.status === "RESCHEDULED";

  return {
    nextStatus,
    statusChanged: request.status !== undefined,
    shouldReleaseCurrentSlot:
      Boolean(target.slotId) && (isCancellingOrNoShow || isRescheduling),
    shouldReserveNewSlot: isRescheduling && Boolean(request.newSlotId),
    shouldNotifyPatient:
      request.status !== undefined && PATIENT_NOTIFIED_STATUSES.has(request.status),
  };
}
