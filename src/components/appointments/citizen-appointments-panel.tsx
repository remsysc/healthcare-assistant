"use client";

import { CalendarClock, RefreshCw, Send } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { APPOINTMENT_STATUS_META } from "@/components/appointments/badges";
import { RescheduleControls } from "@/components/appointments/reschedule-panel";
import type { AppointmentDto, SlotDto } from "@/components/appointments/types";
import { apiGet, apiPatch, apiPost, getErrorMessage } from "@/lib/api-client";
import { useOnlineStatus } from "@/lib/use-online-status";

export function CitizenAppointmentsPanel() {
  const online = useOnlineStatus();
  const [slots, setSlots] = useState<SlotDto[]>([]);
  const [appointments, setAppointments] = useState<AppointmentDto[]>([]);
  const [selectedSlotId, setSelectedSlotId] = useState("");
  const [reason, setReason] = useState("");
  const [reschedulingId, setReschedulingId] = useState<string | null>(null);
  const [rescheduleSlotId, setRescheduleSlotId] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [slotsData, apptsData] = await Promise.all([
        apiGet<{ slots?: SlotDto[] }>("/api/v1/slots", "Unable to load slots."),
        apiGet<{ appointments?: AppointmentDto[] }>(
          "/api/v1/appointments",
          "Unable to load appointments."
        ),
      ]);
      const list = slotsData.slots ?? [];
      setSlots(list);
      setSelectedSlotId((prev) =>
        prev && list.some((s) => s.id === prev) ? prev : (list[0]?.id ?? "")
      );
      setAppointments(apptsData.appointments ?? []);
    } catch (err) {
      setError(getErrorMessage(err, "Network error while loading appointments."));
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleBook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFeedback(null);
    if (!selectedSlotId) {
      setError("Select an open availability slot first.");
      return;
    }

    setBusy(true);
    try {
      await apiPost(
        "/api/v1/appointments",
        {
          slotId: selectedSlotId,
          reason,
        },
        "Unable to book appointment."
      );
      setReason("");
      setSelectedSlotId("");
      setFeedback("Appointment requested.");
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, "Network error while booking appointment."));
    } finally {
      setBusy(false);
    }
  }

  async function handleReschedule(appointmentId: string) {
    setError(null);
    setFeedback(null);
    if (!rescheduleSlotId) {
      setError("Select a new availability slot to reschedule.");
      return;
    }
    try {
      await apiPatch(
        `/api/v1/appointments/${appointmentId}/transition`,
        {
          status: "RESCHEDULED",
          newSlotId: rescheduleSlotId,
        },
        "Unable to reschedule appointment."
      );
      setReschedulingId(null);
      setRescheduleSlotId("");
      setFeedback("Appointment rescheduled.");
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, "Network error while rescheduling appointment."));
    }
  }

  async function handleCancel(appointmentId: string) {
    setError(null);
    setFeedback(null);
    try {
      await apiPatch(
        `/api/v1/appointments/${appointmentId}/transition`,
        { status: "CANCELLED" },
        "Unable to cancel appointment."
      );
      setFeedback("Appointment cancelled.");
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, "Network error while cancelling appointment."));
    }
  }

  return (
    <section
      id="appointments"
      className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-6 shadow-xs space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/50 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed/60 text-primary">
            <CalendarClock className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-on-surface">
              Appointments &amp; Clinic Booking
            </h2>
            <p className="text-xs text-on-surface-variant">
              Select an open clinic session and describe your reason for visiting
            </p>
          </div>
        </div>
        <span className="rounded-full bg-surface-container-low px-3 py-1 font-label text-xs font-semibold text-on-surface-variant tabular-nums">
          {appointments.length} Records
        </span>
      </div>

      <form onSubmit={handleBook} className="grid items-end gap-3 md:grid-cols-12">
        <div className="space-y-1 md:col-span-5">
          <label
            htmlFor="citizen-slot-select"
            className="block font-label text-xs font-semibold text-on-surface-variant"
          >
            Open clinic session
          </label>
          <select
            id="citizen-slot-select"
            aria-label="Open availability slot"
            value={selectedSlotId}
            onChange={(e) => setSelectedSlotId(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3.5 py-2.5 text-sm text-on-surface focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary-container/30"
          >
            {slots.length === 0 ? (
              <option value="">No open slots available</option>
            ) : (
              slots.map((slot) => (
                <option key={slot.id} value={slot.id}>
                  {slot.professional.fullName} &mdash;{" "}
                  {slot.label ? `${slot.label} ` : ""}
                  {new Date(slot.startTime).toLocaleString()}
                  {slot.capacity > 1
                    ? ` (${slot.remainingCapacity} of ${slot.capacity} spots left)`
                    : ""}
                </option>
              ))
            )}
          </select>
        </div>

        <div className="space-y-1 md:col-span-4">
          <label
            htmlFor="citizen-visit-reason"
            className="block font-label text-xs font-semibold text-on-surface-variant"
          >
            Reason for visit
          </label>
          <input
            id="citizen-visit-reason"
            type="text"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason for visit"
            className="min-h-11 w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3.5 py-2.5 text-sm text-on-surface placeholder:text-outline focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary-container/30"
          />
        </div>

        <div className="md:col-span-3">
          <button
            type="submit"
            disabled={!online || busy || slots.length === 0}
            title={!online ? "Unavailable while offline — read-only mode" : undefined}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary-container px-4 py-2.5 font-label text-sm font-semibold text-on-primary shadow-xs transition-colors hover:bg-primary disabled:opacity-60"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>{busy ? "Booking..." : "Request appointment"}</span>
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

      <div className="divide-y divide-outline-variant/50">
        {appointments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-outline-variant/70 bg-surface-container-low/40 p-4 text-sm text-on-surface-variant">
            <p className="font-medium text-on-surface">No appointments booked yet.</p>
            <p className="mt-0.5 text-xs">
              {slots.length > 0
                ? "Choose an open session above to request a visit."
                : "No online sessions are open right now. Walk-ins are welcome Mon–Sat, 8:00 AM–5:00 PM."}
            </p>
          </div>
        ) : (
          appointments.map((appt) => {
            const badge = APPOINTMENT_STATUS_META[appt.status];
            return (
            <div key={appt.id} className="space-y-3 py-4 first:pt-1 last:pb-0">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-label text-xs font-semibold ${badge.pillClass}`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${badge.dotClass}`}
                        aria-hidden="true"
                      />
                      <span>{badge.label}</span>
                    </span>
                    {appt.queueNumber !== null ? (
                      <span className="rounded-full bg-surface-container-low px-2.5 py-0.5 font-label text-xs font-semibold text-on-surface-variant tabular-nums">
                        Queue #{appt.queueNumber}
                      </span>
                    ) : null}
                    <span className="text-sm font-semibold text-on-surface">
                      {appt.reason}
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant tabular-nums">
                    {appt.professional.fullName} &bull;{" "}
                    {new Date(appt.scheduledAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {(appt.status === "REQUESTED" || appt.status === "CONFIRMED") &&
                  slots.length > 0 ? (
                    <button
                      type="button"
                      disabled={!online}
                      onClick={() => {
                        setReschedulingId((prev) =>
                          prev === appt.id ? null : appt.id
                        );
                        setRescheduleSlotId(slots[0]?.id ?? "");
                      }}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2 font-label text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container-low disabled:opacity-60"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reschedule</span>
                    </button>
                  ) : null}
                  {appt.status === "REQUESTED" ||
                  appt.status === "CONFIRMED" ||
                  appt.status === "RESCHEDULED" ? (
                    <button
                      type="button"
                      disabled={!online}
                      onClick={() => void handleCancel(appt.id)}
                      className="min-h-10 rounded-xl border border-error-container bg-error-container/70 px-3.5 py-2 font-label text-xs font-semibold text-on-error-container transition-colors hover:bg-error-container disabled:opacity-60"
                    >
                      Cancel
                    </button>
                  ) : null}
                </div>
              </div>

              {reschedulingId === appt.id ? (
                <RescheduleControls
                  slots={slots}
                  selectedSlotId={rescheduleSlotId}
                  onSelectSlot={setRescheduleSlotId}
                  onConfirm={() => void handleReschedule(appt.id)}
                  onCancel={() => setReschedulingId(null)}
                  ariaLabel="New slot for reschedule"
                  confirmLabel="Confirm reschedule"
                  cancelLabel="Close"
                />
              ) : null}
            </div>
            );
          })
        )}
      </div>
    </section>
  );
}
