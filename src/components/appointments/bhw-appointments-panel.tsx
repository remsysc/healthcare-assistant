"use client";

import { CalendarClock, CalendarPlus, RefreshCw, Search } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";

interface BhwPatientOption {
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

function getPriorityBadge(priority: string): string {
  if (priority === "URGENT") {
    return "bg-error-container text-on-error-container border border-error/30";
  }
  if (priority === "PRIORITY") {
    return "bg-secondary-fixed text-on-secondary-fixed border border-secondary-fixed-dim";
  }
  return "bg-surface-container-low text-on-surface-variant border border-outline-variant/60";
}

export function BhwAppointmentsPanel({
  patients: initialPatients = [],
  professionals = [],
}: {
  patients?: BhwPatientOption[];
  professionals?: ProfessionalOption[];
}) {
  const [appointments, setAppointments] = useState<BhwAppointment[]>([]);
  const [slots, setSlots] = useState<OpenSlot[]>([]);
  const [patients, setPatients] = useState<BhwPatientOption[]>(initialPatients);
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
      const data = (await res.json()) as { patients?: BhwPatientOption[] };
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

  async function handleBookForPatient(event: FormEvent<HTMLFormElement>) {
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
        setError(data.error?.message ?? "Unable to book walk-in appointment.");
        return;
      }
      setReason("");
      const qNum = data.appointment?.queueNumber;
      setFeedback(
        qNum !== null && qNum !== undefined
          ? `Walk-in patient queued as #${qNum}.`
          : "Walk-in appointment booked."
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
        setError(data.error?.message ?? "Transition failed.");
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
      className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-6 shadow-xs space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/50 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed/60 text-primary">
            <CalendarClock className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="font-display text-lg font-bold text-on-surface">
            Clinic appointment queue
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-surface-container-low px-3 py-1 font-label text-xs font-semibold text-on-surface-variant tabular-nums">
            {appointments.length} {scope === "queue" ? "Active in Queue" : "Total"}
          </span>
          <button
            type="button"
            onClick={() => setScope(scope === "queue" ? "all" : "queue")}
            className="min-h-11 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2 font-label text-xs font-semibold text-on-surface hover:bg-surface-container-low"
          >
            {scope === "queue" ? "Show History" : "Show Active Queue"}
          </button>
        </div>
      </div>

      <form
        onSubmit={handleBookForPatient}
        className="space-y-3 rounded-xl bg-surface-container-low/60 p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
            Queue walk-in or session booking
          </h3>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setBookingMode("slot")}
              className={`min-h-11 rounded-xl px-3.5 py-2 font-label text-xs font-semibold transition-colors ${
                bookingMode === "slot"
                  ? "bg-primary-container text-on-primary"
                  : "border border-outline-variant/80 bg-surface-container-lowest text-on-surface-variant hover:text-primary"
              }`}
            >
              Session Block ({slots.length})
            </button>
            <button
              type="button"
              onClick={() => setBookingMode("walkin")}
              className={`min-h-11 rounded-xl px-3.5 py-2 font-label text-xs font-semibold transition-colors ${
                bookingMode === "walkin"
                  ? "bg-primary-container text-on-primary"
                  : "border border-outline-variant/80 bg-surface-container-lowest text-on-surface-variant hover:text-primary"
              }`}
            >
              Direct Walk-In (No Slot)
            </button>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-12">
          <div className="flex gap-1.5 md:col-span-4">
            <input
              type="text"
              value={patientSearch}
              onChange={(e) => setPatientSearch(e.target.value)}
              placeholder="Search patient name or code"
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2.5 text-xs text-on-surface focus:border-primary-container focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void handleSearchPatients()}
              aria-label="Search patients"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 text-on-surface hover:bg-surface-container-low"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="md:col-span-4">
            <select
              aria-label="Walk-in patient"
              value={selectedPatientId}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2.5 text-xs text-on-surface focus:border-primary-container focus:outline-none"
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

          <div className="md:col-span-4">
            {bookingMode === "slot" ? (
              <select
                aria-label="Available clinic slot"
                value={selectedSlotId}
                onChange={(e) => setSelectedSlotId(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2.5 text-xs text-on-surface focus:border-primary-container focus:outline-none"
              >
                {slots.length === 0 ? (
                  <option value="">No open session blocks</option>
                ) : (
                  slots.map((slot) => (
                    <option key={slot.id} value={slot.id}>
                      {slot.professional.fullName} &mdash;{" "}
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
                className="min-h-11 w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2.5 text-xs text-on-surface focus:border-primary-container focus:outline-none"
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

        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-6">
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason for visit"
              className="min-h-11 w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2.5 text-xs text-on-surface placeholder:text-outline focus:border-primary-container focus:outline-none"
            />
          </div>
          <div className="md:col-span-3">
            <select
              aria-label="Queue triage priority"
              value={priority}
              onChange={(e) =>
                setPriority(e.target.value as "NORMAL" | "PRIORITY" | "URGENT")
              }
              className="min-h-11 w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2.5 text-xs text-on-surface focus:border-primary-container focus:outline-none"
            >
              <option value="NORMAL">Normal</option>
              <option value="PRIORITY">Priority (Senior/PWD/Pregnant)</option>
              <option value="URGENT">Urgent</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={booking || patients.length === 0}
              className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-primary-container px-3 py-2 font-label text-xs font-semibold text-on-primary shadow-xs transition-colors hover:bg-primary disabled:opacity-60"
            >
              <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{booking ? "Queueing..." : "Add to Queue"}</span>
            </button>
          </div>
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
              className="space-y-2.5 py-3.5 first:pt-1 last:pb-0 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-on-surface">
                    {appt.queueNumber !== null ? `#${appt.queueNumber} ` : ""}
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
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded-full px-2 py-0.5 font-label text-[11px] font-semibold ${getPriorityBadge(
                      appt.priority
                    )}`}
                  >
                    {appt.priority}
                  </span>
                  {appt.arrivedAt ? (
                    <span className="rounded-full bg-tertiary-fixed px-2 py-0.5 font-label text-[11px] font-semibold text-on-tertiary-fixed">
                      ARRIVED
                    </span>
                  ) : null}
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-label text-xs font-semibold ${getBadgeClass(
                      appt.status
                    )}`}
                  >
                    {appt.status}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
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
                    className="min-h-9 rounded-xl border border-tertiary/30 bg-tertiary-fixed/70 px-3 py-1.5 font-label text-xs font-semibold text-on-tertiary-fixed"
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
                    className="min-h-9 rounded-xl bg-primary-container px-3 py-1.5 font-label text-xs font-semibold text-on-primary hover:bg-primary"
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
                    className="min-h-9 rounded-xl bg-primary-container px-3 py-1.5 font-label text-xs font-semibold text-on-primary hover:bg-primary"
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
                        className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-1.5 font-label text-xs font-semibold text-on-surface"
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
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
                      className="min-h-9 rounded-xl border border-secondary-fixed-dim bg-secondary-fixed px-3 py-1.5 font-label text-xs font-semibold text-on-secondary-fixed"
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
                      className="min-h-9 rounded-xl border border-error-container bg-error-container/70 px-3 py-1.5 font-label text-xs font-semibold text-on-error-container hover:bg-error-container"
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
                    className="min-h-9 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-2.5 py-1 text-xs text-on-surface"
                  >
                    <option value="NORMAL">Normal</option>
                    <option value="PRIORITY">Priority</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                ) : null}
              </div>

              {reschedulingId === appt.id ? (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-outline-variant/60 bg-surface-container-low/60 p-3">
                  <select
                    aria-label="New session block for reschedule"
                    value={rescheduleSlotId}
                    onChange={(e) => setRescheduleSlotId(e.target.value)}
                    className="min-w-48 flex-1 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2 text-xs text-on-surface"
                  >
                    {slots.map((slot) => (
                      <option key={slot.id} value={slot.id}>
                        {slot.professional.fullName} &mdash;{" "}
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
                    className="min-h-9 rounded-xl bg-primary-container px-3 py-1.5 font-label text-xs font-semibold text-on-primary hover:bg-primary"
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
