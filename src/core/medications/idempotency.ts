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
