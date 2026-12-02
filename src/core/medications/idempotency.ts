export type ReminderChannel = "IN_APP" | "WEB_PUSH" | "EMAIL";

export function buildDoseNotificationIdempotencyKey(
  doseLogId: string,
  channel: ReminderChannel,
  snoozeUntilIso?: string
): string {
  if (snoozeUntilIso) {
    return `dose:${doseLogId}:${channel}:snooze:${snoozeUntilIso}`;
  }
  return `dose:${doseLogId}:${channel}:initial`;
}

export function calculateAdherenceRate(
  takenCount: number,
  totalResolvedOrDueCount: number
): number {
  if (totalResolvedOrDueCount <= 0) {
    return 100;
  }
  const clampedTaken = Math.max(0, Math.min(takenCount, totalResolvedOrDueCount));
  return Math.round((clampedTaken / totalResolvedOrDueCount) * 100);
}
