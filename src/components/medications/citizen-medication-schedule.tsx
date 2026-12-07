"use client";

import { BellRing, Check, Clock, SkipForward } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { PushSubscriptionToggle } from "@/components/medications/push-subscription-toggle";
import {
  readCitizenOfflineSnapshot,
  saveCitizenOfflineSnapshot,
} from "@/lib/offline-cache";
import { useOnlineStatus } from "@/lib/use-online-status";

interface DailyDoseItem {
  doseLogId: string | null;
  prescriptionItemId: string;
  medicationName: string;
  dosage: string;
  frequency: string;
  instructions: string | null;
  hhmm: string;
  scheduledFor: string;
  status: string;
  actedAt: string | null;
  snoozeUntil: string | null;
}

interface AdherenceMetrics {
  windowDays: number;
  takenCount: number;
  skippedCount: number;
  pendingCount: number;
  snoozedCount: number;
  totalCount: number;
  adherenceRate: number;
}

interface ScheduleResponse {
  date: string;
  dailyDoses: DailyDoseItem[];
  adherence7d: AdherenceMetrics;
  adherence30d: AdherenceMetrics;
}

function getDoseBadgeStyle(status: string): string {
  if (status === "TAKEN") {
    return "bg-tertiary-fixed text-on-tertiary-fixed";
  }
  if (status === "PENDING") {
    return "bg-error-container text-on-error-container";
  }
  if (status === "SNOOZED") {
    return "bg-secondary-fixed text-on-secondary-fixed";
  }
  return "bg-surface-container-high text-on-surface-variant";
}

export function CitizenMedicationSchedule({ userId }: { userId: string }) {
  const online = useOnlineStatus();
  const [schedule, setSchedule] = useState<ScheduleResponse | null>(null);
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyDoseId, setBusyDoseId] = useState<string | null>(null);

  const loadSchedule = useCallback(async () => {
    try {
      const response = await fetch("/api/v1/medications/schedule");
      const data = (await response.json()) as ScheduleResponse & {
        error?: { message?: string };
      };
      if (!response.ok) {
        setError(data.error?.message ?? "Unable to load medication schedule.");
        return;
      }
      setSchedule(data);
      setCachedAt(null);
      await saveCitizenOfflineSnapshot(userId, { schedule: data });
    } catch {
      const cached = await readCitizenOfflineSnapshot(userId);
      if (cached?.schedule) {
        setSchedule(cached.schedule as ScheduleResponse);
        setCachedAt(cached.updatedAt);
        setError(null);
      } else {
        setError("Network error while loading medication schedule.");
      }
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void loadSchedule();
  }, [loadSchedule]);

  async function handleLogDose(
    doseLogId: string,
    action: "TAKEN" | "SKIPPED" | "SNOOZED",
    snoozeMinutes?: number
  ) {
    setError(null);
    setFeedback(null);
    setBusyDoseId(doseLogId);

    try {
      const response = await fetch(`/api/v1/doses/${doseLogId}/log`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action,
          ...(snoozeMinutes ? { snoozeMinutes } : {}),
        }),
      });
      const data = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) {
        setError(data.error?.message ?? "Unable to log medication dose.");
        return;
      }
      setFeedback(`Dose marked ${action}.`);
      await loadSchedule();
    } catch {
      setError("Network error while updating dose.");
    } finally {
      setBusyDoseId(null);
    }
  }

  return (
    <section
      id="schedule"
      className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-6 shadow-xs space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/50 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed/60 text-primary">
            <BellRing className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-on-surface">
              Today&apos;s Medication Timeline
            </h2>
            <p className="text-xs text-on-surface-variant">
              {schedule
                ? `Clinic date: ${schedule.date} (Asia/Manila)`
                : "Daily dosage timeline"}
              {cachedAt ? ` · Cached offline (${cachedAt.slice(0, 16)})` : ""}
            </p>
          </div>
        </div>
        <PushSubscriptionToggle />
      </div>

      {schedule ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-surface-container-low/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-xs font-semibold text-on-surface-variant">
                7-Day Adherence
              </span>
              {schedule.adherence7d.totalCount > 0 ? (
                <span className="shrink-0 whitespace-nowrap rounded-full bg-tertiary-fixed px-2.5 py-0.5 font-label text-xs font-semibold text-on-tertiary-fixed">
                  {schedule.adherence7d.adherenceRate >= 80
                    ? "On Track"
                    : "Needs Attention"}
                </span>
              ) : null}
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-on-surface tabular-nums">
              {schedule.adherence7d.totalCount > 0
                ? `${schedule.adherence7d.adherenceRate}%`
                : "—"}
            </p>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-surface-container-high">
              <div
                className="h-full rounded-full bg-tertiary-container transition-all"
                style={{
                  width: `${
                    schedule.adherence7d.totalCount > 0
                      ? Math.min(100, Math.max(0, schedule.adherence7d.adherenceRate))
                      : 0
                  }%`,
                }}
              />
            </div>
            <p className="mt-2 text-xs text-on-surface-variant tabular-nums">
              {schedule.adherence7d.totalCount > 0
                ? `${schedule.adherence7d.takenCount} taken of ${schedule.adherence7d.totalCount} due`
                : "No doses due yet"}
            </p>
          </div>

          <div className="rounded-xl bg-surface-container-low/60 p-4">
            <span className="font-label text-xs font-semibold text-on-surface-variant">
              30-Day Adherence
            </span>
            <p className="mt-2 font-display text-2xl font-bold text-on-surface tabular-nums">
              {schedule.adherence30d.totalCount > 0
                ? `${schedule.adherence30d.adherenceRate}%`
                : "—"}
            </p>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-surface-container-high">
              <div
                className="h-full rounded-full bg-primary-container transition-all"
                style={{
                  width: `${
                    schedule.adherence30d.totalCount > 0
                      ? Math.min(100, Math.max(0, schedule.adherence30d.adherenceRate))
                      : 0
                  }%`,
                }}
              />
            </div>
            <p className="mt-2 text-xs text-on-surface-variant tabular-nums">
              {schedule.adherence30d.totalCount > 0
                ? `${schedule.adherence30d.takenCount} taken of ${schedule.adherence30d.totalCount} due`
                : "No doses due yet"}
            </p>
          </div>
        </div>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-error/30 bg-error-container/70 px-4 py-2.5 text-xs font-semibold text-on-error-container"
        >
          {error}
        </p>
      ) : null}
      {feedback ? (
        <p
          role="status"
          aria-live="polite"
          className="rounded-xl border border-tertiary/25 bg-tertiary-fixed/70 px-4 py-2.5 text-xs font-semibold text-on-tertiary-fixed"
        >
          {feedback}
        </p>
      ) : null}

      {loading ? (
        <div className="space-y-3" aria-busy="true">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="h-28 animate-pulse rounded-xl bg-surface-container-high/70" />
            <div className="h-28 animate-pulse rounded-xl bg-surface-container-high/70" />
          </div>
          <div className="h-16 animate-pulse rounded-xl bg-surface-container-high/70" />
          <div className="h-16 animate-pulse rounded-xl bg-surface-container-high/70" />
        </div>
      ) : !schedule || schedule.dailyDoses.length === 0 ? (
        <p className="rounded-xl bg-surface-container-low/60 p-4 text-xs text-on-surface-variant">
          No active medication doses scheduled today.
        </p>
      ) : (
        <div className="divide-y divide-outline-variant/50">
          {schedule.dailyDoses.map((dose) => {
            const actionable =
              Boolean(dose.doseLogId) &&
              (dose.status === "PENDING" || dose.status === "SNOOZED");

            return (
              <div
                key={`${dose.prescriptionItemId}-${dose.hhmm}`}
                className={actionable ? "py-3" : "py-4 first:pt-1 last:pb-0"}
              >
                <div
                  className={
                    actionable
                      ? "flex flex-col gap-3 rounded-xl border border-primary-container/30 bg-primary-fixed/25 p-4"
                      : "flex items-start justify-between gap-3"
                  }
                >
                  <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-4">
                      <span
                        className={`w-14 shrink-0 pt-0.5 font-label text-sm font-semibold tabular-nums ${
                          actionable ? "text-primary" : "text-on-surface-variant"
                        }`}
                      >
                        {dose.hhmm}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-on-surface">
                          {dose.medicationName} ({dose.dosage})
                        </p>
                        <p className="text-xs text-on-surface-variant">
                          {dose.frequency}
                          {dose.instructions ? ` • ${dose.instructions}` : ""}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`inline-flex shrink-0 whitespace-nowrap items-center rounded-full px-3 py-1 font-label text-xs font-semibold ${getDoseBadgeStyle(
                        dose.status
                      )}`}
                    >
                      {dose.status}
                    </span>
                  </div>

                  {actionable && dose.doseLogId ? (
                    <div className="flex flex-wrap items-center gap-2 sm:pl-18">
                      <button
                        type="button"
                        disabled={!online || busyDoseId === dose.doseLogId}
                        title={
                          !online ? "Unavailable while offline — read-only mode" : undefined
                        }
                        onClick={() => void handleLogDose(dose.doseLogId as string, "TAKEN")}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary-container px-4 py-2 font-label text-xs font-semibold text-on-primary shadow-xs transition-colors hover:bg-primary disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Taken</span>
                      </button>
                      <button
                        type="button"
                        disabled={!online || busyDoseId === dose.doseLogId}
                        title={
                          !online ? "Unavailable while offline — read-only mode" : undefined
                        }
                        onClick={() =>
                          void handleLogDose(dose.doseLogId as string, "SNOOZED", 15)
                        }
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-4 py-2 font-label text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container-low disabled:opacity-50"
                      >
                        <Clock className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
                        <span>Snooze 15m</span>
                      </button>
                      <button
                        type="button"
                        disabled={!online || busyDoseId === dose.doseLogId}
                        title={
                          !online ? "Unavailable while offline — read-only mode" : undefined
                        }
                        onClick={() =>
                          void handleLogDose(dose.doseLogId as string, "SKIPPED")
                        }
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-4 py-2 font-label text-xs font-semibold text-on-surface-variant transition-colors hover:bg-error-container hover:text-on-error-container disabled:opacity-50"
                      >
                        <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Skip</span>
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
