"use client";

import { CalendarClock } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useOnlineStatus } from "@/lib/use-online-status";

interface OpenSlot {
  id: string;
  startTime: string;
  endTime: string;
  professional: {
    id: string;
    fullName: string;
  };
}

interface CitizenAppointment {
  id: string;
  status: string;
  reason: string;
  scheduledAt: string;
  professional: {
    fullName: string;
  };
}

export function CitizenAppointmentsPanel() {
  const online = useOnlineStatus();
  const [slots, setSlots] = useState<OpenSlot[]>([]);
  const [appointments, setAppointments] = useState<CitizenAppointment[]>([]);
  const [selectedSlotId, setSelectedSlotId] = useState("");
  const [reason, setReason] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [slotsRes, apptsRes] = await Promise.all([
        fetch("/api/v1/slots"),
        fetch("/api/v1/appointments"),
      ]);
      const slotsData = (await slotsRes.json()) as { slots?: OpenSlot[] };
      const apptsData = (await apptsRes.json()) as {
        appointments?: CitizenAppointment[];
      };
      if (slotsRes.ok) {
        const list = slotsData.slots ?? [];
        setSlots(list);
        if (list.length > 0 && !selectedSlotId) {
          setSelectedSlotId(list[0]?.id ?? "");
        }
      }
      if (apptsRes.ok) {
        setAppointments(apptsData.appointments ?? []);
      }
    } catch {
      setError("Network error while loading appointments.");
    }
  }, [selectedSlotId]);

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
      const response = await fetch("/api/v1/appointments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          slotId: selectedSlotId,
          reason,
        }),
      });
      const data = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) {
        setError(data.error?.message ?? "Unable to book appointment.");
        return;
      }
      setReason("");
      setSelectedSlotId("");
      setFeedback("Appointment requested.");
      await loadData();
    } catch {
      setError("Network error while booking appointment.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel(appointmentId: string) {
    setError(null);
    setFeedback(null);
    try {
      const response = await fetch(
        `/api/v1/appointments/${appointmentId}/transition`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ status: "CANCELLED" }),
        }
      );
      const data = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) {
        setError(data.error?.message ?? "Unable to cancel appointment.");
        return;
      }
      setFeedback("Appointment cancelled.");
      await loadData();
    } catch {
      setError("Network error while cancelling appointment.");
    }
  }

  return (
    <section
      id="appointments"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
    >
      <div className="flex items-center gap-2">
        <CalendarClock className="h-5 w-5 text-teal-700" aria-hidden="true" />
        <h2 className="text-base font-bold text-slate-900">Appointments</h2>
      </div>

      <form onSubmit={handleBook} className="grid gap-2 sm:grid-cols-3">
        <select
          aria-label="Open availability slot"
          value={selectedSlotId}
          onChange={(e) => setSelectedSlotId(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
        >
          {slots.length === 0 ? (
            <option value="">No open slots available</option>
          ) : (
            slots.map((slot) => (
              <option key={slot.id} value={slot.id}>
                {slot.professional.fullName} —{" "}
                {new Date(slot.startTime).toLocaleString()}
              </option>
            ))
          )}
        </select>
        <input
          type="text"
          required
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Reason for visit"
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
        />
        <button
          type="submit"
          disabled={!online || busy || slots.length === 0}
          title={!online ? "Unavailable while offline — read-only mode" : undefined}
          className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
        >
          {busy ? "Booking..." : "Request appointment"}
        </button>
      </form>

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

      <div className="space-y-2">
        {appointments.length === 0 ? (
          <p className="text-xs text-slate-600">No appointments booked yet.</p>
        ) : (
          appointments.map((appt) => (
            <div
              key={appt.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs"
            >
              <div>
                <p className="font-semibold text-slate-900">
                  {appt.professional.fullName} · {appt.reason}
                </p>
                <p className="text-slate-600">
                  {new Date(appt.scheduledAt).toLocaleString()}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded bg-teal-100 px-2 py-0.5 text-[11px] font-bold text-teal-900">
                  {appt.status}
                </span>
                {appt.status === "REQUESTED" ||
                appt.status === "CONFIRMED" ||
                appt.status === "RESCHEDULED" ? (
                  <button
                    type="button"
                    onClick={() => void handleCancel(appt.id)}
                    className="rounded border border-red-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                  >
                    Cancel
                  </button>
                ) : null}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
