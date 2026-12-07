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
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
    >
      <div className="flex items-center gap-2">
        <CalendarClock className="h-5 w-5 text-teal-700" aria-hidden="true" />
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Availability slots & appointment queue
          </h2>
          <p className="text-xs text-slate-600">
            Publish consultation windows and transition incoming appointments.
          </p>
        </div>
      </div>

      <form onSubmit={handleCreateSlot} className="grid gap-2 sm:grid-cols-3">
        <div>
          <label className="block text-[11px] font-semibold uppercase text-slate-600" htmlFor="slot-start">
            Start time
          </label>
          <input
            id="slot-start"
            type="datetime-local"
            required
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase text-slate-600" htmlFor="slot-end">
            End time
          </label>
          <input
            id="slot-end"
            type="datetime-local"
            required
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
          />
        </div>
        <div className="flex items-end">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{busy ? "Publishing..." : "Publish slot"}</span>
          </button>
        </div>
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

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase text-slate-700">
            My availability slots ({slots.length})
          </h3>
          {slots.length === 0 ? (
            <p className="text-xs text-slate-600">No slots published yet.</p>
          ) : (
            <div className="space-y-2">
              {slots.map((slot) => (
                <div
                  key={slot.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {new Date(slot.startTime).toLocaleString()}
                    </p>
                    <p className="text-slate-600">
                      Until {new Date(slot.endTime).toLocaleTimeString()} ·{" "}
                      {slot.isBooked ? "Booked" : "Open"}
                    </p>
                  </div>
                  {!slot.isBooked ? (
                    <button
                      type="button"
                      onClick={() => void handleDeleteSlot(slot.id)}
                      className="inline-flex items-center gap-1 rounded border border-red-300 bg-white px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase text-slate-700">
            Appointments ({appointments.length})
          </h3>
          {appointments.length === 0 ? (
            <p className="text-xs text-slate-600">No appointments scheduled.</p>
          ) : (
            <div className="space-y-2">
              {appointments.map((appt) => (
                <div
                  key={appt.id}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {appt.patient.fullName} ({appt.patient.patientCode})
                      </p>
                      <p className="text-slate-600">
                        {new Date(appt.scheduledAt).toLocaleString()} · {appt.reason}
                      </p>
                    </div>
                    <span className="rounded bg-teal-100 px-2 py-0.5 text-[11px] font-bold text-teal-900">
                      {appt.status}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {appt.status === "REQUESTED" || appt.status === "RESCHEDULED" ? (
                      <button
                        type="button"
                        onClick={() => void handleTransition(appt.id, "CONFIRMED")}
                        className="rounded bg-teal-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-800"
                      >
                        Confirm
                      </button>
                    ) : null}
                    {appt.status === "CONFIRMED" ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleTransition(appt.id, "IN_PROGRESS")}
                          className="rounded bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
                        >
                          Start consultation
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleTransition(appt.id, "NO_SHOW")}
                          className="rounded border border-amber-400 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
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
                        className="rounded border border-red-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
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
