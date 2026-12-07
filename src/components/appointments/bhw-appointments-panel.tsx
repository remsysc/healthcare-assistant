"use client";

import { CalendarClock } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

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

export function BhwAppointmentsPanel() {
  const [appointments, setAppointments] = useState<BhwAppointment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadAppointments = useCallback(async () => {
    try {
      const response = await fetch("/api/v1/appointments");
      const data = (await response.json()) as {
        appointments?: BhwAppointment[];
        error?: { message?: string };
      };
      if (!response.ok) {
        setError(data.error?.message ?? "Unable to load appointments.");
        return;
      }
      setAppointments(data.appointments ?? []);
    } catch {
      setError("Network error while loading appointments.");
    }
  }, []);

  useEffect(() => {
    void loadAppointments();
  }, [loadAppointments]);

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
      await loadAppointments();
    } catch {
      setError("Network error while updating appointment.");
    }
  }

  return (
    <section
      id="appointments"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
    >
      <div className="flex items-center gap-2">
        <CalendarClock className="h-5 w-5 text-teal-700" aria-hidden="true" />
        <h2 className="text-base font-bold text-slate-900">Clinic appointment queue</h2>
      </div>

      {error ? (
        <p className="text-xs font-medium text-red-700">{error}</p>
      ) : null}
      {feedback ? (
        <p className="text-xs font-medium text-teal-800">{feedback}</p>
      ) : null}

      {appointments.length === 0 ? (
        <p className="text-xs text-slate-600">No appointments in queue.</p>
      ) : (
        <div className="space-y-2">
          {appointments.map((appt) => (
            <div
              key={appt.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs"
            >
              <div>
                <p className="font-semibold text-slate-900">
                  {appt.patient.fullName} ({appt.patient.patientCode}) — {appt.professional.fullName}
                </p>
                <p className="text-slate-600">
                  {new Date(appt.scheduledAt).toLocaleString()} · {appt.reason}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="rounded bg-teal-100 px-2 py-0.5 text-[11px] font-bold text-teal-900">
                  {appt.status}
                </span>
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
                  <button
                    type="button"
                    onClick={() => void handleTransition(appt.id, "NO_SHOW")}
                    className="rounded border border-amber-400 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-900"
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
                    className="rounded border border-red-300 bg-white px-2 py-1 text-[11px] font-semibold text-red-700"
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
