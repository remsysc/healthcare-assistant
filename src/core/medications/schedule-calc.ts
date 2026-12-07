import type { DoseStatus } from "@/core/medications/dose-machine";

const CLINIC_OFFSET_MS = 8 * 60 * 60 * 1000;
const HH_MM_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface ScheduleItemInput {
  id: string;
  medicationName: string;
  dosage: string;
  frequency: string;
  scheduleTimes: string[];
  startDate: Date;
  endDate: Date | null;
  instructions?: string | null;
  reminderEnabled?: boolean;
}

export interface AdherenceSummary {
  windowDays: number;
  takenCount: number;
  skippedCount: number;
  pendingCount: number;
  snoozedCount: number;
  totalCount: number;
  adherenceRate: number;
}

export function formatClinicDate(date: Date): string {
  const shifted = new Date(date.getTime() + CLINIC_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(shifted.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function clinicDateTimeToUtc(clinicDate: string, hhmm: string): Date {
  const dateMatch = DATE_PATTERN.exec(clinicDate.trim());
  if (!dateMatch) {
    throw new Error(`Invalid clinic date: ${clinicDate}`);
  }
  const timeMatch = HH_MM_PATTERN.exec(hhmm.trim());
  if (!timeMatch) {
    throw new Error(`Invalid HH:mm time: ${hhmm}`);
  }

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);

  const utcMillis =
    Date.UTC(year, month - 1, day, hour, minute, 0, 0) - CLINIC_OFFSET_MS;
  return new Date(utcMillis);
}

export function isItemActiveOnClinicDate(
  item: { startDate: Date; endDate: Date | null },
  clinicDate: string
): boolean {
  const startClinicDate = item.startDate.toISOString().slice(0, 10);
  if (clinicDate < startClinicDate) {
    return false;
  }
  if (item.endDate) {
    const endClinicDate = item.endDate.toISOString().slice(0, 10);
    if (clinicDate > endClinicDate) {
      return false;
    }
  }
  return true;
}

export function computeDueScheduleTimes(
  item: {
    scheduleTimes: string[];
    startDate: Date;
    endDate: Date | null;
  },
  now: Date,
  windowMinutes = 5
): Date[] {
  const windowStartMs = now.getTime() - windowMinutes * 60 * 1000;
  const windowEndMs = now.getTime();
  const candidateDates = new Set<string>([
    formatClinicDate(new Date(windowStartMs)),
    formatClinicDate(now),
  ]);

  const due: Date[] = [];
  for (const clinicDate of candidateDates) {
    if (!isItemActiveOnClinicDate(item, clinicDate)) {
      continue;
    }
    for (const hhmm of item.scheduleTimes) {
      if (!HH_MM_PATTERN.test(hhmm)) {
        continue;
      }
      const scheduledUtc = clinicDateTimeToUtc(clinicDate, hhmm);
      const ms = scheduledUtc.getTime();
      if (ms >= windowStartMs && ms <= windowEndMs) {
        due.push(scheduledUtc);
      }
    }
  }

  return due.sort((a, b) => a.getTime() - b.getTime());
}

export interface DailyScheduleSlot {
  prescriptionItemId: string;
  medicationName: string;
  dosage: string;
  frequency: string;
  instructions: string | null;
  hhmm: string;
  scheduledFor: Date;
}

export function computeDailyScheduleSlots(
  items: ScheduleItemInput[],
  clinicDate: string
): DailyScheduleSlot[] {
  const slots: DailyScheduleSlot[] = [];

  for (const item of items) {
    if (!isItemActiveOnClinicDate(item, clinicDate)) {
      continue;
    }
    for (const hhmm of item.scheduleTimes) {
      if (!HH_MM_PATTERN.test(hhmm)) {
        continue;
      }
      slots.push({
        prescriptionItemId: item.id,
        medicationName: item.medicationName,
        dosage: item.dosage,
        frequency: item.frequency,
        instructions: item.instructions ?? null,
        hhmm,
        scheduledFor: clinicDateTimeToUtc(clinicDate, hhmm),
      });
    }
  }

  return slots.sort((a, b) => a.scheduledFor.getTime() - b.scheduledFor.getTime());
}

export function computeAdherenceSummary(
  doseLogs: Array<{ status: DoseStatus; scheduledFor: Date }>,
  now: Date,
  days: number
): AdherenceSummary {
  const cutoffMs = now.getTime() - days * 24 * 60 * 60 * 1000;
  let takenCount = 0;
  let skippedCount = 0;
  let pendingCount = 0;
  let snoozedCount = 0;

  for (const log of doseLogs) {
    const ms = log.scheduledFor.getTime();
    if (ms < cutoffMs || ms > now.getTime()) {
      continue;
    }
    if (log.status === "TAKEN") {
      takenCount += 1;
    } else if (log.status === "SKIPPED") {
      skippedCount += 1;
    } else if (log.status === "PENDING") {
      pendingCount += 1;
    } else if (log.status === "SNOOZED") {
      snoozedCount += 1;
    }
  }

  const totalCount = takenCount + skippedCount + pendingCount + snoozedCount;
  const adherenceRate =
    totalCount <= 0 ? 100 : Math.round((takenCount / totalCount) * 100);

  return {
    windowDays: days,
    takenCount,
    skippedCount,
    pendingCount,
    snoozedCount,
    totalCount,
    adherenceRate,
  };
}
