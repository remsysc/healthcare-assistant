"use client";

import { CalendarClock, CalendarPlus, RefreshCw, Search } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";

interface PatientOption {
  id: string;
  patientCode: string;
  fullName: string;
}

interface ProfessionalOption {
  id: string;
  fullName: string;
}

interface OpenSlot {
  id: string;
  startTime: string;
  endTime: string;
  capacity: number;
  bookedCount: number;
  remainingCapacity: number;
  label: string | null;
  professional: {
    id: string;
    fullName: string;
  };
}

interface BhwAppointment {
  id: string;
  status: string;
  priority: "NORMAL" | "PRIORITY" | "URGENT";
  queueNumber: number | null;
  arrivedAt: string | null;
  isWalkIn: boolean;
  reason: string;
  scheduledAt: string;
  patient: {
    patientCode: string;
    fullName: string;
  };
  professional: {
    id: string;
    fullName: string;
  };
}

function getPriorityBadgeClass(priority: string): string {
  if (priority === "URGENT") {
    return "bg-red-100 text-red-900 border border-red-300";
  }
  if (priority === "PRIORITY") {
    return "bg-amber-100 text-amber-900 border border-amber-300";
  }
  return "bg-slate-100 text-slate-700 border border-slate-200";
}

export function BhwAppointmentsPanel({
  patients: initialPatients = [],
  professionals = [],
}: {
  patients?: PatientOption[];
  professionals?: ProfessionalOption[];
}) {
  const [appointments, setAppointments] = useState<BhwAppointment[]>([]);
  const [slots, setSlots] = useState<OpenSlot[]>([]);
  const [patients, setPatients] = useState<PatientOption[]>(initialPatients);
  const [patientSearch, setPatientSearch] = useState("");
  const [selectedPatientId, setSelectedPatientId] = useState(
    initialPatients[0]?.id ?? ""
  );
  const [bookingMode, setBookingMode] = useState<"slot" | "walkin">("slot");
  const [selectedSlotId, setSelectedSlotId] = useState("");
  const [selectedProfessionalId, setSelectedProfessionalId] = useState(
    professionals[0]?.id ?? ""
  );
  const [priority, setPriority] = useState<"NORMAL" | "PRIORITY" | "URGENT">("NORMAL");
  const [reason, setReason] = useState("");
  const [scope, setScope] = useState<"queue" | "all">("queue");
  const [reschedulingId, setReschedulingId] = useState<string | null>(null);
  const [rescheduleSlotId, setRescheduleSlotId] = useState("");
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [apptsRes, slotsRes] = await Promise.all([
        fetch(`/api/v1/appointments?scope=${scope}`),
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
        if (list.length === 0 && professionals.length > 0) {
          setBookingMode("walkin");
        }
      }
    } catch {
      setError("Network error while loading appointments.");
    }
  }, [scope, professionals.length]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleSearchPatients() {
    const query = patientSearch.trim();
    if (!query) {
      setPatients(initialPatients);
      return;
    }
    try {
      const res = await fetch(
        `/api/v1/patients?q=${encodeURIComponent(query)}`
      );
      const data = (await res.json()) as { patients?: PatientOption[] };
      if (res.ok && data.patients) {
        setPatients(data.patients);
        if (data.patients[0]) {
          setSelectedPatientId(data.patients[0].id);
        }
      }
    } catch {
      setError("Network error while searching patients.");
    }
  }

  async function handleBook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFeedback(null);

    if (!selectedPatientId) {
      setError("Select a patient first.");
      return;
    }
    if (bookingMode === "slot" && !selectedSlotId) {
      setError("Select an open session block or switch to direct walk-in.");
      return;
    }
    if (bookingMode === "walkin" && !selectedProfessionalId) {
      setError("Select a healthcare professional for the walk-in.");
      return;
    }

    setBooking(true);
    try {
      const payload =
        bookingMode === "slot"
          ? {
              patientId: selectedPatientId,
              slotId: selectedSlotId,
              reason,
              priority,
              isWalkIn: true,
              checkInNow: true,
            }
          : {
              patientId: selectedPatientId,
              professionalId: selectedProfessionalId,
              scheduledAt: new Date().toISOString(),
              reason,
              priority,
              isWalkIn: true,
              checkInNow: true,
            };

      const response = await fetch("/api/v1/appointments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as {
        appointment?: { queueNumber: number | null };
        error?: { message?: string };
      };
      if (!response.ok) {
        setError(data.error?.message ?? "Unable to queue patient.");
        return;
      }
      setReason("");
      const qNum = data.appointment?.queueNumber;
      setFeedback(
        qNum !== null && qNum !== undefined
          ? `Patient queued as #${qNum}.`
          : "Patient added to clinic queue."
      );
      await loadData();
    } catch {
      setError("Network error while booking walk-in appointment.");
    } finally {
      setBooking(false);
    }
  }

  async function handleUpdate(
    id: string,
    payload: {
      status?: string;
      priority?: string;
      checkIn?: boolean;
      newSlotId?: string;
    },
    successMessage: string
  ) {
    setError(null);
    setFeedback(null);
    try {
      const response = await fetch(`/api/v1/appointments/${id}/transition`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) {
        setError(data.error?.message ?? "Update failed.");
        return;
      }
      setReschedulingId(null);
      setRescheduleSlotId("");
      setFeedback(successMessage);
      await loadData();
    } catch {
      setError("Network error while updating appointment.");
    }
  }

  return (
    <section
      id="appointments"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-5 w-5 text-teal-700" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-900">Clinic appointment queue</h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
            {appointments.length} {scope === "queue" ? "Active in Queue" : "Total"}
          </span>
          <button
            type="button"
            onClick={() => setScope(scope === "queue" ? "all" : "queue")}
            className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
          >
            {scope === "queue" ? "Show History" : "Show Active Queue"}
          </button>
        </div>
      </div>

      <form
        onSubmit={handleBook}
        className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase text-slate-700">
            Queue walk-in or session booking
          </h3>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setBookingMode("slot")}
              className={`rounded px-2 py-1 text-[11px] font-semibold ${
                bookingMode === "slot"
                  ? "bg-teal-700 text-white"
                  : "border border-slate-300 bg-white text-slate-700"
              }`}
            >
              Session Block ({slots.length})
            </button>
            <button
              type="button"
              onClick={() => setBookingMode("walkin")}
              className={`rounded px-2 py-1 text-[11px] font-semibold ${
                bookingMode === "walkin"
                  ? "bg-teal-700 text-white"
                  : "border border-slate-300 bg-white text-slate-700"
              }`}
            >
              Direct Walk-In (No Slot)
            </button>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-12">
          <div className="flex gap-1.5 sm:col-span-4">
            <input
              type="text"
              value={patientSearch}
              onChange={(e) => setPatientSearch(e.target.value)}
              placeholder="Search patient name or code"
              className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            />
            <button
              type="button"
              onClick={() => void handleSearchPatients()}
              aria-label="Search patients"
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="sm:col-span-4">
            <select
              aria-label="Walk-in patient"
              value={selectedPatientId}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            >
              {patients.length === 0 ? (
                <option value="">No patients found</option>
              ) : (
                patients.map((patient) => (
                  <option key={patient.id} value={patient.id}>
                    {patient.fullName} ({patient.patientCode})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="sm:col-span-4">
            {bookingMode === "slot" ? (
              <select
                aria-label="Available clinic session"
                value={selectedSlotId}
                onChange={(e) => setSelectedSlotId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              >
                {slots.length === 0 ? (
                  <option value="">No open session blocks</option>
                ) : (
                  slots.map((slot) => (
                    <option key={slot.id} value={slot.id}>
                      {slot.professional.fullName} —{" "}
                      {slot.label ? `${slot.label} ` : ""}
                      {new Date(slot.startTime).toLocaleString()} (
                      {slot.remainingCapacity}/{slot.capacity} left)
                    </option>
                  ))
                )}
              </select>
            ) : (
              <select
                aria-label="Assigned clinician for walk-in"
                value={selectedProfessionalId}
                onChange={(e) => setSelectedProfessionalId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              >
                {professionals.length === 0 ? (
                  <option value="">No active clinicians</option>
                ) : (
                  professionals.map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.fullName} (Immediate walk-in)
                    </option>
                  ))
                )}
              </select>
            )}
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-12">
          <div className="sm:col-span-6">
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason for visit"
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            />
          </div>
          <div className="sm:col-span-3">
            <select
              aria-label="Queue triage priority"
              value={priority}
              onChange={(e) =>
                setPriority(e.target.value as "NORMAL" | "PRIORITY" | "URGENT")
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            >
              <option value="NORMAL">Normal</option>
              <option value="PRIORITY">Priority (Senior/PWD/Pregnant)</option>
              <option value="URGENT">Urgent</option>
            </select>
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={booking || patients.length === 0}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{booking ? "Queueing..." : "Add to Queue"}</span>
            </button>
          </div>
        </div>
      </form>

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
              className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-slate-900">
                    {appt.queueNumber !== null ? `#${appt.queueNumber} ` : ""}
                    {appt.patient.fullName} ({appt.patient.patientCode}) —{" "}
                    {appt.professional.fullName}
                  </p>
                  <p className="text-slate-600">
                    {new Date(appt.scheduledAt).toLocaleString()} · {appt.reason}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-bold ${getPriorityBadgeClass(
                      appt.priority
                    )}`}
                  >
                    {appt.priority}
                  </span>
                  {appt.arrivedAt ? (
                    <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                      ARRIVED
                    </span>
                  ) : null}
                  <span className="rounded bg-teal-100 px-2 py-0.5 text-[11px] font-bold text-teal-900">
                    {appt.status}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {!appt.arrivedAt &&
                (appt.status === "REQUESTED" ||
                  appt.status === "CONFIRMED" ||
                  appt.status === "RESCHEDULED") ? (
                  <button
                    type="button"
                    onClick={() =>
                      void handleUpdate(
                        appt.id,
                        { checkIn: true },
                        "Patient checked in."
                      )
                    }
                    className="rounded border border-emerald-400 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-900"
                  >
                    Check in
                  </button>
                ) : null}

                {appt.status === "REQUESTED" || appt.status === "RESCHEDULED" ? (
                  <button
                    type="button"
                    onClick={() =>
                      void handleUpdate(
                        appt.id,
                        { status: "CONFIRMED" },
                        "Appointment updated to CONFIRMED."
                      )
                    }
                    className="rounded bg-teal-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-800"
                  >
                    Confirm
                  </button>
                ) : null}

                {appt.status === "NO_SHOW" ? (
                  <button
                    type="button"
                    onClick={() =>
                      void handleUpdate(
                        appt.id,
                        { status: "CONFIRMED", checkIn: true },
                        "Patient reinstated to queue."
                      )
                    }
                    className="rounded bg-teal-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-800"
                  >
                    Reinstate
                  </button>
                ) : null}

                {appt.status === "REQUESTED" ||
                appt.status === "CONFIRMED" ||
                appt.status === "RESCHEDULED" ? (
                  <>
                    {slots.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setReschedulingId((prev) =>
                            prev === appt.id ? null : appt.id
                          );
                          setRescheduleSlotId(slots[0]?.id ?? "");
                        }}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700"
                      >
                        <RefreshCw className="h-3 w-3" aria-hidden="true" />
                        <span>Reschedule</span>
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() =>
                        void handleUpdate(
                          appt.id,
                          { status: "NO_SHOW" },
                          "Appointment updated to NO_SHOW."
                        )
                      }
                      className="rounded border border-amber-400 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-900"
                    >
                      No-show
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleUpdate(
                          appt.id,
                          { status: "CANCELLED" },
                          "Appointment updated to CANCELLED."
                        )
                      }
                      className="rounded border border-red-300 bg-white px-2 py-1 text-[11px] font-semibold text-red-700"
                    >
                      Cancel
                    </button>
                  </>
                ) : null}

                {appt.status !== "COMPLETED" && appt.status !== "CANCELLED" ? (
                  <select
                    aria-label={`Priority for ${appt.patient.fullName}`}
                    value={appt.priority}
                    onChange={(e) =>
                      void handleUpdate(
                        appt.id,
                        { priority: e.target.value },
                        `Priority updated to ${e.target.value}.`
                      )
                    }
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-800"
                  >
                    <option value="NORMAL">Normal</option>
                    <option value="PRIORITY">Priority</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                ) : null}
              </div>

              {reschedulingId === appt.id ? (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white p-2">
                  <select
                    aria-label="New session block for reschedule"
                    value={rescheduleSlotId}
                    onChange={(e) => setRescheduleSlotId(e.target.value)}
                    className="min-w-48 flex-1 rounded border border-slate-300 px-2 py-1 text-xs text-slate-900"
                  >
                    {slots.map((slot) => (
                      <option key={slot.id} value={slot.id}>
                        {slot.professional.fullName} —{" "}
                        {slot.label ? `${slot.label} ` : ""}
                        {new Date(slot.startTime).toLocaleString()} (
                        {slot.remainingCapacity} left)
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      void handleUpdate(
                        appt.id,
                        { status: "RESCHEDULED", newSlotId: rescheduleSlotId },
                        "Appointment rescheduled."
                      )
                    }
                    className="rounded bg-teal-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-800"
                  >
                    Save reschedule
                  </button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
