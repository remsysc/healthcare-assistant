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
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BellRing className="h-5 w-5 text-teal-700" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Medication schedule & adherence
            </h2>
            <p className="text-xs text-slate-600">
              {schedule ? `Clinic date: ${schedule.date} (Asia/Manila)` : "Daily timeline"}
              {cachedAt ? ` · Cached offline snapshot (${cachedAt.slice(0, 16)})` : ""}
            </p>
          </div>
        </div>
        <PushSubscriptionToggle />
      </div>

      {schedule ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-semibold uppercase text-slate-600">
              7-day adherence
            </p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {schedule.adherence7d.adherenceRate}%
            </p>
            <p className="text-xs text-slate-600">
              {schedule.adherence7d.takenCount} taken of {schedule.adherence7d.totalCount} due
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-semibold uppercase text-slate-600">
              30-day adherence
            </p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {schedule.adherence30d.adherenceRate}%
            </p>
            <p className="text-xs text-slate-600">
              {schedule.adherence30d.takenCount} taken of {schedule.adherence30d.totalCount} due
            </p>
          </div>
        </div>
      ) : null}

      {error ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
          {error}
        </p>
      ) : null}
      {feedback ? (
        <p className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-medium text-teal-900">
          {feedback}
        </p>
      ) : null}

      {loading ? (
        <p className="text-xs text-slate-600">Loading medication schedule...</p>
      ) : !schedule || schedule.dailyDoses.length === 0 ? (
        <p className="text-xs text-slate-600">No active medication doses scheduled today.</p>
      ) : (
        <div className="space-y-2">
          {schedule.dailyDoses.map((dose) => {
            const actionable =
              Boolean(dose.doseLogId) &&
              (dose.status === "PENDING" || dose.status === "SNOOZED");

            return (
              <div
                key={`${dose.prescriptionItemId}-${dose.hhmm}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-teal-900">{dose.hhmm}</span>
                    <span className="font-semibold text-slate-900">
                      {dose.medicationName} ({dose.dosage})
                    </span>
                    <span className="rounded bg-white px-2 py-0.5 text-[11px] font-bold text-slate-800 border border-slate-200">
                      {dose.status}
                    </span>
                  </div>
                  {dose.instructions ? (
                    <p className="mt-0.5 text-slate-600">{dose.instructions}</p>
                  ) : null}
                </div>

                {actionable && dose.doseLogId ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!online || busyDoseId === dose.doseLogId}
                      title={!online ? "Unavailable while offline — read-only mode" : undefined}
                      onClick={() => void handleLogDose(dose.doseLogId as string, "TAKEN")}
                      className="inline-flex items-center gap-1 rounded bg-teal-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                    >
                      <Check className="h-3 w-3" aria-hidden="true" />
                      <span>Taken</span>
                    </button>
                    <button
                      type="button"
                      disabled={!online || busyDoseId === dose.doseLogId}
                      title={!online ? "Unavailable while offline — read-only mode" : undefined}
                      onClick={() =>
                        void handleLogDose(dose.doseLogId as string, "SNOOZED", 15)
                      }
                      className="inline-flex items-center gap-1 rounded border border-amber-400 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-50"
                    >
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      <span>Snooze 15m</span>
                    </button>
                    <button
                      type="button"
                      disabled={!online || busyDoseId === dose.doseLogId}
                      title={!online ? "Unavailable while offline — read-only mode" : undefined}
                      onClick={() => void handleLogDose(dose.doseLogId as string, "SKIPPED")}
                      className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50"
                    >
                      <SkipForward className="h-3 w-3" aria-hidden="true" />
                      <span>Skip</span>
                    </button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
