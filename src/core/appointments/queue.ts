import type { AppointmentStatus } from "@/core/appointments/state-machine";
import { ValidationError } from "@/core/errors";

export type QueuePriority = "NORMAL" | "PRIORITY" | "URGENT";

export const QUEUE_PRIORITY_RANK: Record<QueuePriority, number> = {
  URGENT: 0,
  PRIORITY: 1,
  NORMAL: 2,
};

export const ACTIVE_QUEUE_STATUSES: readonly AppointmentStatus[] = [
  "REQUESTED",
  "RESCHEDULED",
  "CONFIRMED",
  "IN_PROGRESS",
];

export interface QueueSortableAppointment {
  status: AppointmentStatus;
  priority: QueuePriority;
  arrivedAt: Date | string | null;
  scheduledAt: Date | string;
  queueNumber: number | null;
}

function toMs(value: Date | string): number {
  return value instanceof Date ? value.getTime() : new Date(value).getTime();
}

export function compareClinicQueue(
  a: QueueSortableAppointment,
  b: QueueSortableAppointment
): number {
  const aInProgress = a.status === "IN_PROGRESS" ? 0 : 1;
  const bInProgress = b.status === "IN_PROGRESS" ? 0 : 1;
  if (aInProgress !== bInProgress) {
    return aInProgress - bInProgress;
  }

  const priorityDiff =
    QUEUE_PRIORITY_RANK[a.priority] - QUEUE_PRIORITY_RANK[b.priority];
  if (priorityDiff !== 0) {
    return priorityDiff;
  }

  const aArrived = a.arrivedAt !== null ? 0 : 1;
  const bArrived = b.arrivedAt !== null ? 0 : 1;
  if (aArrived !== bArrived) {
    return aArrived - bArrived;
  }

  if (a.arrivedAt !== null && b.arrivedAt !== null) {
    const arrivedDiff = toMs(a.arrivedAt) - toMs(b.arrivedAt);
    if (arrivedDiff !== 0) {
      return arrivedDiff;
    }
  }

  const scheduledDiff = toMs(a.scheduledAt) - toMs(b.scheduledAt);
  if (scheduledDiff !== 0) {
    return scheduledDiff;
  }

  const aNum = a.queueNumber ?? Number.MAX_SAFE_INTEGER;
  const bNum = b.queueNumber ?? Number.MAX_SAFE_INTEGER;
  return aNum - bNum;
}

export function sortClinicQueue<T extends QueueSortableAppointment>(
  items: readonly T[]
): T[] {
  return [...items].sort(compareClinicQueue);
}

export interface SessionWindowInput {
  startTime: Date;
  endTime: Date;
  blockMinutes?: number;
  repeatDays?: number;
}

export interface SessionWindow {
  startTime: Date;
  endTime: Date;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_GENERATED_WINDOWS = 100;

export function generateSessionWindows(
  input: SessionWindowInput
): SessionWindow[] {
  const startMs = input.startTime.getTime();
  const endMs = input.endTime.getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    throw new ValidationError("endTime must be after startTime");
  }

  const repeatDays = input.repeatDays ?? 1;
  if (!Number.isInteger(repeatDays) || repeatDays < 1 || repeatDays > 14) {
    throw new ValidationError("repeatDays must be between 1 and 14");
  }

  const blockMs = input.blockMinutes ? input.blockMinutes * 60 * 1000 : null;
  if (blockMs !== null && blockMs > endMs - startMs) {
    throw new ValidationError(
      "blockMinutes cannot exceed the duration between startTime and endTime"
    );
  }

  const windows: SessionWindow[] = [];

  for (let day = 0; day < repeatDays; day += 1) {
    const dayStart = startMs + day * DAY_MS;
    const dayEnd = endMs + day * DAY_MS;

    if (blockMs === null) {
      windows.push({
        startTime: new Date(dayStart),
        endTime: new Date(dayEnd),
      });
      continue;
    }

    for (let cursor = dayStart; cursor + blockMs <= dayEnd; cursor += blockMs) {
      windows.push({
        startTime: new Date(cursor),
        endTime: new Date(cursor + blockMs),
      });
      if (windows.length > MAX_GENERATED_WINDOWS) {
        throw new ValidationError(
          `Cannot generate more than ${MAX_GENERATED_WINDOWS} session blocks at once`
        );
      }
    }
  }

  if (windows.length === 0) {
    throw new ValidationError("No session blocks could be generated for this range");
  }

  return windows;
}
