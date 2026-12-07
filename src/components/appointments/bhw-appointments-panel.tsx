"use client";

import { CalendarClock, CalendarPlus } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";

interface BhwPatientOption {
  id: string;
  patientCode: string;
  fullName: string;
}

interface OpenSlot {
  id: string;
  startTime: string;
  endTime: string;
  professional: {
    id: string;
    fullName: string;
  };
}

interface BhwAppointment {
  id: string;
  status: string;
  reason: string;
  scheduledAt: string;
  patient: {
    patientCode: string;
    fullName: string;
  };
  professional: {
    fullName: string;
  };
}

function getBadgeClass(status: string): string {
  if (status === "CONFIRMED") {
    return "bg-tertiary-fixed text-on-tertiary-fixed";
  }
  if (status === "REQUESTED" || status === "RESCHEDULED") {
    return "bg-secondary-fixed text-on-secondary-fixed";
  }
  if (status === "CANCELLED" || status === "NO_SHOW") {
    return "bg-error-container text-on-error-container";
  }
  return "bg-surface-container-high text-on-surface-variant";
}

export function BhwAppointmentsPanel({
  patients,
}: {
  patients: BhwPatientOption[];
}) {
  const [appointments, setAppointments] = useState<BhwAppointment[]>([]);
  const [slots, setSlots] = useState<OpenSlot[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState(
    patients[0]?.id ?? ""
  );
  const [selectedSlotId, setSelectedSlotId] = useState("");
  const [reason, setReason] = useState("");
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [apptsRes, slotsRes] = await Promise.all([
        fetch("/api/v1/appointments"),
        fetch("/api/v1/slots"),
      ]);
      const apptsData = (await apptsRes.json()) as {
        appointments?: BhwAppointment[];
        error?: { message?: string };
      };
      const slotsData = (await slotsRes.json()) as {
        slots?: OpenSlot[];
      };
      if (!apptsRes.ok) {
        setError(apptsData.error?.message ?? "Unable to load appointments.");
        return;
      }
      setAppointments(apptsData.appointments ?? []);
      if (slotsRes.ok) {
        const list = slotsData.slots ?? [];
        setSlots(list);
        setSelectedSlotId((prev) =>
          prev && list.some((s) => s.id === prev) ? prev : (list[0]?.id ?? "")
        );
      }
    } catch {
      setError("Network error while loading appointments.");
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleBookForPatient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFeedback(null);
    if (!selectedPatientId || !selectedSlotId) {
      setError("Select a patient and an open availability slot.");
      return;
    }
    setBooking(true);
    try {
      const response = await fetch("/api/v1/appointments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          patientId: selectedPatientId,
          slotId: selectedSlotId,
          reason,
        }),
      });
      const data = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) {
        setError(data.error?.message ?? "Unable to book walk-in appointment.");
        return;
      }
      setReason("");
      setFeedback("Walk-in appointment booked.");
      await loadData();
    } catch {
      setError("Network error while booking walk-in appointment.");
    } finally {
      setBooking(false);
    }
  }

  async function handleTransition(id: string, status: string) {
    setError(null);
    setFeedback(null);
    try {
      const response = await fetch(`/api/v1/appointments/${id}/transition`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) {
        setError(data.error?.message ?? "Transition failed.");
        return;
      }
      setFeedback(`Appointment updated to ${status}.`);
      await loadData();
    } catch {
      setError("Network error while updating appointment.");
    }
  }

  return (
    <section
      id="appointments"
      className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-6 shadow-xs space-y-5"
    >
      <div className="flex items-center justify-between gap-2 border-b border-outline-variant/50 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed/60 text-primary">
            <CalendarClock className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="font-display text-lg font-bold text-on-surface">
            Clinic appointment queue
          </h2>
        </div>
        <span className="rounded-full bg-surface-container-low px-3 py-1 font-label text-xs font-semibold text-on-surface-variant tabular-nums">
          {appointments.length} Queued
        </span>
      </div>

      <form
        onSubmit={handleBookForPatient}
        className="grid gap-3 rounded-xl border border-outline-variant/60 bg-surface-container-low/50 p-4 md:grid-cols-12"
      >
        <div className="md:col-span-12">
          <h3 className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
            Book appointment for walk-in patient
          </h3>
        </div>
        <div className="md:col-span-3">
          <select
            aria-label="Walk-in patient"
            value={selectedPatientId}
            onChange={(e) => setSelectedPatientId(e.target.value)}
            className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2.5 text-xs text-on-surface focus:border-primary-container focus:outline-none"
          >
            {patients.length === 0 ? (
              <option value="">No patients registered</option>
            ) : (
              patients.map((patient) => (
                <option key={patient.id} value={patient.id}>
                  {patient.fullName} ({patient.patientCode})
                </option>
              ))
            )}
          </select>
        </div>
        <div className="md:col-span-4">
          <select
            aria-label="Available clinic slot"
            value={selectedSlotId}
            onChange={(e) => setSelectedSlotId(e.target.value)}
            className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2.5 text-xs text-on-surface focus:border-primary-container focus:outline-none"
          >
            {slots.length === 0 ? (
              <option value="">No open slots available</option>
            ) : (
              slots.map((slot) => (
                <option key={slot.id} value={slot.id}>
                  {slot.professional.fullName} &mdash;{" "}
                  {new Date(slot.startTime).toLocaleString()}
                </option>
              ))
            )}
          </select>
        </div>
        <div className="md:col-span-3">
          <input
            type="text"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason for visit"
            className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2.5 text-xs text-on-surface placeholder:text-outline focus:border-primary-container focus:outline-none"
          />
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={booking || patients.length === 0 || slots.length === 0}
            className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-primary-container px-3 py-2 font-label text-xs font-semibold text-on-primary shadow-xs transition-colors hover:bg-primary disabled:opacity-60"
          >
            <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{booking ? "Booking..." : "Book"}</span>
          </button>
        </div>
      </form>

      {error ? (
        <p role="alert" className="text-xs font-semibold text-error">
          {error}
        </p>
      ) : null}
      {feedback ? (
        <p role="status" aria-live="polite" className="text-xs font-semibold text-tertiary">
          {feedback}
        </p>
      ) : null}

      {appointments.length === 0 ? (
        <p className="text-xs text-on-surface-variant">No appointments in queue.</p>
      ) : (
        <div className="divide-y divide-outline-variant/50">
          {appointments.map((appt) => (
            <div
              key={appt.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-0 text-xs"
            >
              <div>
                <p className="font-semibold text-on-surface">
                  {appt.patient.fullName}{" "}
                  <span className="font-mono text-on-surface-variant tabular-nums">
                    ({appt.patient.patientCode})
                  </span>{" "}
                  &mdash; {appt.professional.fullName}
                </p>
                <p className="mt-0.5 text-on-surface-variant tabular-nums">
                  {new Date(appt.scheduledAt).toLocaleString()} &middot; {appt.reason}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 font-label text-xs font-semibold ${getBadgeClass(
                    appt.status
                  )}`}
                >
                  {appt.status}
                </span>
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
                  <button
                    type="button"
                    onClick={() => void handleTransition(appt.id, "NO_SHOW")}
                    className="min-h-9 rounded-xl border border-secondary-fixed-dim bg-secondary-fixed px-3 py-1.5 font-label text-xs font-semibold text-on-secondary-fixed"
                  >
                    No-show
                  </button>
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
    </section>
  );
}
