"use client";

import { CalendarClock, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";

interface SlotItem {
  id: string;
  startTime: string;
  endTime: string;
  isBooked: boolean;
}

interface AppointmentItem {
  id: string;
  status: string;
  reason: string;
  scheduledAt: string;
  patient: {
    id: string;
    patientCode: string;
    fullName: string;
  };
}

function getStatusBadge(status: string): string {
  if (status === "IN_PROGRESS") {
    return "bg-secondary-fixed text-on-secondary-fixed";
  }
  if (status === "CONFIRMED") {
    return "bg-tertiary-fixed text-on-tertiary-fixed";
  }
  if (status === "CANCELLED" || status === "NO_SHOW") {
    return "bg-error-container text-on-error-container";
  }
  return "bg-surface-container-high text-on-surface";
}

export function ProfessionalSlotsAndAppointments() {
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [slotsRes, apptsRes] = await Promise.all([
        fetch("/api/v1/slots?includeBooked=true"),
        fetch("/api/v1/appointments"),
      ]);
      const slotsData = (await slotsRes.json()) as { slots?: SlotItem[] };
      const apptsData = (await apptsRes.json()) as { appointments?: AppointmentItem[] };
      if (slotsRes.ok) {
        setSlots(slotsData.slots ?? []);
      }
      if (apptsRes.ok) {
        setAppointments(apptsData.appointments ?? []);
      }
    } catch {
      setError("Network error while loading schedule.");
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleCreateSlot(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFeedback(null);
    setBusy(true);

    try {
      const response = await fetch("/api/v1/slots", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          startTime: new Date(startTime).toISOString(),
          endTime: new Date(endTime).toISOString(),
        }),
      });
      const data = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) {
        setError(data.error?.message ?? "Unable to create slot.");
        return;
      }
      setStartTime("");
      setEndTime("");
      setFeedback("Availability slot published.");
      await loadData();
    } catch {
      setError("Network error while creating slot.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteSlot(slotId: string) {
    setError(null);
    setFeedback(null);
    try {
      const response = await fetch(`/api/v1/slots/${slotId}`, {
        method: "DELETE",
      });
      const data = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) {
        setError(data.error?.message ?? "Unable to delete slot.");
        return;
      }
      setFeedback("Availability slot deleted.");
      await loadData();
    } catch {
      setError("Network error while deleting slot.");
    }
  }

  async function handleTransition(appointmentId: string, status: string) {
    setError(null);
    setFeedback(null);
    try {
      const response = await fetch(
        `/api/v1/appointments/${appointmentId}/transition`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ status }),
        }
      );
      const data = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) {
        setError(data.error?.message ?? "Unable to update appointment.");
        return;
      }
      setFeedback(`Appointment marked ${status}.`);
      await loadData();
      window.dispatchEvent(new Event("bhc:appointments-updated"));
    } catch {
      setError("Network error while updating appointment.");
    }
  }

  return (
    <section
      id="slots"
      className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-6 shadow-xs space-y-5"
    >
      <div className="flex items-center gap-3 border-b border-outline-variant/50 pb-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed/60 text-primary">
          <CalendarClock className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h2 className="font-display text-lg font-bold text-on-surface">
            Availability Slots &amp; Today&apos;s Queue
          </h2>
          <p className="text-xs text-on-surface-variant">
            Publish consultation windows and transition incoming appointments.
          </p>
        </div>
      </div>

      <form onSubmit={handleCreateSlot} className="grid gap-3 sm:grid-cols-3">
        <div>
          <label
            className="block font-label text-xs font-semibold text-on-surface-variant"
            htmlFor="slot-start"
          >
            Start time
          </label>
          <input
            id="slot-start"
            type="datetime-local"
            required
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3.5 py-2.5 text-sm text-on-surface focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary-container/30"
          />
        </div>
        <div>
          <label
            className="block font-label text-xs font-semibold text-on-surface-variant"
            htmlFor="slot-end"
          >
            End time
          </label>
          <input
            id="slot-end"
            type="datetime-local"
            required
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3.5 py-2.5 text-sm text-on-surface focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary-container/30"
          />
        </div>
        <div className="flex items-end">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary-container px-4 py-2.5 font-label text-sm font-semibold text-on-primary shadow-xs transition-colors hover:bg-primary disabled:opacity-60"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{busy ? "Publishing..." : "Publish slot"}</span>
          </button>
        </div>
      </form>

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

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-3">
          <h3 className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
            My availability slots ({slots.length})
          </h3>
          {slots.length === 0 ? (
            <p className="text-xs text-on-surface-variant">No slots published yet.</p>
          ) : (
            <div className="space-y-2.5">
              {slots.map((slot) => (
                <div
                  key={slot.id}
                  className="flex items-center justify-between rounded-xl border border-outline-variant/60 bg-surface-container-low/50 px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-on-surface tabular-nums">
                      {new Date(slot.startTime).toLocaleString()}
                    </p>
                    <p className="mt-0.5 text-on-surface-variant tabular-nums">
                      Until {new Date(slot.endTime).toLocaleTimeString()} &middot;{" "}
                      {slot.isBooked ? "Booked" : "Open"}
                    </p>
                  </div>
                  {!slot.isBooked ? (
                    <button
                      type="button"
                      onClick={() => void handleDeleteSlot(slot.id)}
                      className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-error-container bg-error-container/60 px-3 py-1.5 font-label text-xs font-semibold text-on-error-container hover:bg-error-container"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-3">
          <h3 className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
            Appointments ({appointments.length})
          </h3>
          {appointments.length === 0 ? (
            <p className="text-xs text-on-surface-variant">No appointments scheduled.</p>
          ) : (
            <div className="space-y-2.5">
              {appointments.map((appt) => (
                <div
                  key={appt.id}
                  className={`space-y-2.5 rounded-xl p-4 text-xs ${
                    appt.status === "IN_PROGRESS"
                      ? "border-2 border-primary bg-primary-fixed/15"
                      : "border border-outline-variant/60 bg-surface-container-low/50"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-on-surface">
                        {appt.patient.fullName}{" "}
                        <span className="font-mono text-on-surface-variant tabular-nums">
                          ({appt.patient.patientCode})
                        </span>
                      </p>
                      <p className="mt-0.5 text-on-surface-variant tabular-nums">
                        {new Date(appt.scheduledAt).toLocaleString()} &middot; {appt.reason}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-label text-xs font-semibold ${getStatusBadge(
                        appt.status
                      )}`}
                    >
                      {appt.status}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {appt.status === "REQUESTED" || appt.status === "RESCHEDULED" ? (
                      <button
                        type="button"
                        onClick={() => void handleTransition(appt.id, "CONFIRMED")}
                        className="min-h-9 rounded-xl bg-primary-container px-3 py-1.5 font-label text-xs font-semibold text-on-primary hover:bg-primary"
                      >
                        Confirm
                      </button>
                    ) : null}
                    {appt.status === "CONFIRMED" ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleTransition(appt.id, "IN_PROGRESS")}
                          className="min-h-9 rounded-xl bg-on-surface px-3 py-1.5 font-label text-xs font-semibold text-surface-container-lowest hover:bg-on-surface/90"
                        >
                          Start consultation
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleTransition(appt.id, "NO_SHOW")}
                          className="min-h-9 rounded-xl border border-secondary-fixed-dim bg-secondary-fixed px-3 py-1.5 font-label text-xs font-semibold text-on-secondary-fixed"
                        >
                          No-show
                        </button>
                      </>
                    ) : null}
                    {appt.status === "REQUESTED" ||
                    appt.status === "CONFIRMED" ||
                    appt.status === "RESCHEDULED" ? (
                      <button
                        type="button"
                        onClick={() => void handleTransition(appt.id, "CANCELLED")}
                        className="min-h-9 rounded-xl border border-error-container bg-error-container/70 px-3 py-1.5 font-label text-xs font-semibold text-on-error-container hover:bg-error-container"
                      >
                        Cancel
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
