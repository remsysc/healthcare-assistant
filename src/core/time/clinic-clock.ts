export const CLINIC_TIME_ZONE = "Asia/Manila";
export const CLINIC_UTC_OFFSET_HOURS = 8;
export const CLINIC_OFFSET_MS = CLINIC_UTC_OFFSET_HOURS * 60 * 60 * 1000;

const DAY_MS = 24 * 60 * 60 * 1000;
export const HH_MM_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function toShiftedClinicDate(date: Date): Date {
  return new Date(date.getTime() + CLINIC_OFFSET_MS);
}

export function formatClinicDate(date: Date): string {
  const shifted = toShiftedClinicDate(date);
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

export function getClinicDayBoundsUtc(date: Date): { start: Date; end: Date } {
  const clinicDate = formatClinicDate(date);
  const start = clinicDateTimeToUtc(clinicDate, "00:00");
  return {
    start,
    end: new Date(start.getTime() + DAY_MS),
  };
}

export function formatClinicTime(date: Date): string {
  const shifted = toShiftedClinicDate(date);
  const hour24 = shifted.getUTCHours();
  const minute = String(shifted.getUTCMinutes()).padStart(2, "0");
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour12 = String(hour24 % 12 || 12).padStart(2, "0");
  return `${hour12}:${minute} ${period}`;
}

export function formatClinicDateTime(date: Date): string {
  return `${formatClinicDate(date)} ${formatClinicTime(date)} PHT`;
}

export function getClinicOpenStatus(now: Date): { isOpen: boolean; label: string } {
  const shifted = toShiftedClinicDate(now);
  const dayOfWeek = shifted.getUTCDay();
  const hour = shifted.getUTCHours();
  const isOpenDay = dayOfWeek !== 0;
  const isOpen = isOpenDay && hour >= 8 && hour < 17;
  return {
    isOpen,
    label: isOpen ? "Open Now" : "Closed",
  };
}
