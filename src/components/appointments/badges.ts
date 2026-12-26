import type { QueuePriority } from "@/core/appointments/queue";
import type { AppointmentStatus } from "@/core/appointments/state-machine";

export const APPOINTMENT_STATUS_META: Record<
  AppointmentStatus,
  { label: string; pillClass: string; dotClass: string }
> = {
  REQUESTED: {
    label: "Requested",
    pillClass: "bg-secondary-fixed text-on-secondary-fixed",
    dotClass: "bg-secondary",
  },
  RESCHEDULED: {
    label: "Rescheduled",
    pillClass: "bg-secondary-fixed text-on-secondary-fixed",
    dotClass: "bg-secondary",
  },
  CONFIRMED: {
    label: "Confirmed",
    pillClass: "bg-tertiary-fixed text-on-tertiary-fixed",
    dotClass: "bg-tertiary",
  },
  IN_PROGRESS: {
    label: "In Progress",
    pillClass: "bg-surface-container-high text-on-surface-variant",
    dotClass: "bg-secondary",
  },
  COMPLETED: {
    label: "Completed",
    pillClass: "bg-tertiary-fixed text-on-tertiary-fixed",
    dotClass: "bg-tertiary",
  },
  CANCELLED: {
    label: "Cancelled",
    pillClass: "bg-error-container text-on-error-container",
    dotClass: "bg-error",
  },
  NO_SHOW: {
    label: "No Show",
    pillClass: "bg-error-container text-on-error-container",
    dotClass: "bg-error",
  },
};

export const QUEUE_PRIORITY_META: Record<
  QueuePriority,
  { label: string; badgeClass: string }
> = {
  URGENT: {
    label: "URGENT",
    badgeClass: "bg-error-container text-on-error-container",
  },
  PRIORITY: {
    label: "PRIORITY",
    badgeClass: "bg-secondary-fixed text-on-secondary-fixed",
  },
  NORMAL: {
    label: "NORMAL",
    badgeClass: "bg-surface-container-high text-on-surface-variant",
  },
};
