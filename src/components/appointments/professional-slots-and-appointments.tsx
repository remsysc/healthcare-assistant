"use client";

import { CalendarClock, Minus, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";

interface SlotItem {
  id: string;
  startTime: string;
  endTime: string;
  capacity: number;
  bookedCount: number;
  remainingCapacity: number;
  allowWalkIns: boolean;
  label: string | null;
  isBooked: boolean;
  professional?: {
    id: string;
    fullName: string;
  };
}

interface AppointmentItem {
  id: string;
  status: string;
  priority: "NORMAL" | "PRIORITY" | "URGENT";
  queueNumber: number | null;
  arrivedAt: string | null;
  isWalkIn: boolean;
  reason: string;
  scheduledAt: string;
  patient: {
    id: string;
    patientCode: string;
    fullName: string;
  };
  professional: {
    id: string;
    fullName: string;
  };
}

type QueueView = "mine" | "clinic" | "all";

function getPriorityBadgeClass(priority: string): string {
  if (priority === "URGENT") {
    return "bg-red-100 text-red-900 border border-red-300";
  }
  if (priority === "PRIORITY") {
    return "bg-amber-100 text-amber-900 border border-amber-300";
  }
  return "bg-slate-100 text-slate-700 border border-slate-200";
}

export function ProfessionalSlotsAndAppointments() {
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [openSlots, setOpenSlots] = useState<SlotItem[]>([]);
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [queueView, setQueueView] = useState<QueueView>("mine");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [capacity, setCapacity] = useState("1");
  const [label, setLabel] = useState("");
  const [blockMinutes, setBlockMinutes] = useState("");
  const [repeatDays, setRepeatDays] = useState("1");
  const [allowWalkIns, setAllowWalkIns] = useState(true);
  const [reschedulingId, setReschedulingId] = useState<string | null>(null);
  const [rescheduleSlotId, setRescheduleSlotId] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const apptQuery =
        queueView === "mine"
          ? "/api/v1/appointments?scope=queue&mine=true"
          : queueView === "clinic"
            ? "/api/v1/appointments?scope=queue"
            : "/api/v1/appointments?scope=all";

      const [mySlotsRes, openSlotsRes, apptsRes] = await Promise.all([
        fetch("/api/v1/slots?includeBooked=true"),
        fetch("/api/v1/slots"),
        fetch(apptQuery),
      ]);
      const mySlotsData = (await mySlotsRes.json()) as { slots?: SlotItem[] };
      const openSlotsData = (await openSlotsRes.json()) as { slots?: SlotItem[] };
      const apptsData = (await apptsRes.json()) as {
        appointments?: AppointmentItem[];
      };
      if (mySlotsRes.ok) {
        setSlots(mySlotsData.slots ?? []);
      }
      if (openSlotsRes.ok) {
        setOpenSlots(openSlotsData.slots ?? []);
      }
      if (apptsRes.ok) {
        setAppointments(apptsData.appointments ?? []);
      }
    } catch {
      setError("Network error while loading schedule.");
    }
  }, [queueView]);

  useEffect(() => {
    void loadData();
    const handleRefresh = () => {
      void loadData();
    };
    window.addEventListener("bhc:appointments-updated", handleRefresh);
    return () => {
      window.removeEventListener("bhc:appointments-updated", handleRefresh);
    };
  }, [loadData]);

  async function handleCreateSlot(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFeedback(null);
    setBusy(true);

    try {
      const payload: Record<string, unknown> = {
        startTime: new Date(startTime).toISOString(),
        endTime: new Date(endTime).toISOString(),
        capacity: Number(capacity) || 1,
        allowWalkIns,
        repeatDays: Number(repeatDays) || 1,
      };
      if (label.trim()) {
        payload.label = label.trim();
      }
      if (blockMinutes) {
        payload.blockMinutes = Number(blockMinutes);
      }

      const response = await fetch("/api/v1/slots", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as {
        slots?: SlotItem[];
        error?: { message?: string };
      };
      if (!response.ok) {
        setError(data.error?.message ?? "Unable to create slot.");
        return;
      }
      const createdCount = data.slots?.length ?? 1;
      setStartTime("");
      setEndTime("");
      setLabel("");
      setBlockMinutes("");
      setRepeatDays("1");
      setFeedback(
        createdCount > 1
          ? `Availability slot published (${createdCount} session blocks created).`
          : "Availability slot published."
      );
      await loadData();
    } catch {
      setError("Network error while creating slot.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAdjustCapacity(slot: SlotItem, delta: number) {
    const nextCapacity = slot.capacity + delta;
    if (nextCapacity < Math.max(1, slot.bookedCount) || nextCapacity > 100) {
      return;
    }
    setError(null);
    setFeedback(null);
    try {
      const response = await fetch(`/api/v1/slots/${slot.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ capacity: nextCapacity }),
      });
      const data = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) {
        setError(data.error?.message ?? "Unable to update capacity.");
        return;
      }
      setFeedback(`Session capacity updated to ${nextCapacity}.`);
      await loadData();
    } catch {
      setError("Network error while updating capacity.");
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

  async function handleUpdateAppointment(
    appointmentId: string,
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
      const response = await fetch(
        `/api/v1/appointments/${appointmentId}/transition`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) {
        setError(data.error?.message ?? "Unable to update appointment.");
        return;
      }
      setReschedulingId(null);
      setRescheduleSlotId("");
      setFeedback(successMessage);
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
            Session availability &amp; clinic queue
          </h2>
          <p className="text-xs text-slate-600">
            Publish single or multi-capacity clinic blocks and manage priority-sorted patient queues.
          </p>
        </div>
      </div>

      <form onSubmit={handleCreateSlot} className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
        <div className="grid gap-2 sm:grid-cols-3">
          <div>
            <label
              className="block text-[11px] font-semibold uppercase text-slate-600"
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
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
            />
          </div>
          <div>
            <label
              className="block text-[11px] font-semibold uppercase text-slate-600"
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
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
            />
          </div>
          <div>
            <label
              className="block text-[11px] font-semibold uppercase text-slate-600"
              htmlFor="slot-label"
            >
              Session label (optional)
            </label>
            <input
              id="slot-label"
              type="text"
              placeholder="e.g. Morning Clinic"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
            />
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-4">
          <div>
            <label
              className="block text-[11px] font-semibold uppercase text-slate-600"
              htmlFor="slot-capacity"
            >
              Capacity per block
            </label>
            <input
              id="slot-capacity"
              type="number"
              min={1}
              max={100}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
            />
          </div>
          <div>
            <label
              className="block text-[11px] font-semibold uppercase text-slate-600"
              htmlFor="slot-split"
            >
              Split shift every
            </label>
            <select
              id="slot-split"
              value={blockMinutes}
              onChange={(e) => setBlockMinutes(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
            >
              <option value="">Whole session block</option>
              <option value="15">15 minutes</option>
              <option value="20">20 minutes</option>
              <option value="30">30 minutes</option>
              <option value="60">60 minutes</option>
            </select>
          </div>
          <div>
            <label
              className="block text-[11px] font-semibold uppercase text-slate-600"
              htmlFor="slot-repeat"
            >
              Repeat days
            </label>
            <input
              id="slot-repeat"
              type="number"
              min={1}
              max={14}
              value={repeatDays}
              onChange={(e) => setRepeatDays(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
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
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-700">
          <input
            type="checkbox"
            checked={allowWalkIns}
            onChange={(e) => setAllowWalkIns(e.target.checked)}
            className="h-3.5 w-3.5 accent-teal-700"
          />
          <span>Allow walk-ins during this session</span>
        </label>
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
            My session blocks ({slots.length})
          </h3>
          {slots.length === 0 ? (
            <p className="text-xs text-slate-600">No upcoming sessions published yet.</p>
          ) : (
            <div className="space-y-2">
              {slots.map((slot) => (
                <div
                  key={slot.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {slot.label ? `${slot.label} · ` : ""}
                      {new Date(slot.startTime).toLocaleString()}
                    </p>
                    <p className="text-slate-600">
                      Until {new Date(slot.endTime).toLocaleTimeString()} ·{" "}
                      {slot.bookedCount}/{slot.capacity} booked (
                      {slot.remainingCapacity} open)
                      {slot.allowWalkIns ? " · Walk-ins OK" : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Decrease session capacity"
                      disabled={slot.capacity <= Math.max(1, slot.bookedCount)}
                      onClick={() => void handleAdjustCapacity(slot, -1)}
                      className="rounded border border-slate-300 bg-white p-1 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <Minus className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label="Increase session capacity"
                      disabled={slot.capacity >= 100}
                      onClick={() => void handleAdjustCapacity(slot, 1)}
                      className="rounded border border-slate-300 bg-white p-1 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" />
                    </button>
                    {slot.bookedCount === 0 ? (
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
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase text-slate-700">
              Queue ({appointments.length})
            </h3>
            <div className="flex items-center gap-1">
              {(
                [
                  ["mine", "My Queue"],
                  ["clinic", "All Clinic"],
                  ["all", "History"],
                ] as const
              ).map(([key, text]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setQueueView(key)}
                  className={`rounded px-2 py-1 text-[11px] font-semibold ${
                    queueView === key
                      ? "bg-teal-700 text-white"
                      : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {text}
                </button>
              ))}
            </div>
          </div>

          {appointments.length === 0 ? (
            <p className="text-xs text-slate-600">No appointments in this view.</p>
          ) : (
            <div className="space-y-2">
              {appointments.map((appt) => (
                <div
                  key={appt.id}
                  className={`rounded-lg border p-3 text-xs space-y-2 ${
                    appt.status === "IN_PROGRESS"
                      ? "border-teal-600 bg-teal-50/40"
                      : "border-slate-200 bg-slate-50"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {appt.queueNumber !== null ? `#${appt.queueNumber} ` : ""}
                        {appt.patient.fullName} ({appt.patient.patientCode})
                      </p>
                      <p className="text-slate-600">
                        {new Date(appt.scheduledAt).toLocaleString()} · {appt.reason}
                        {queueView !== "mine" ? ` · ${appt.professional.fullName}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold ${getPriorityBadgeClass(
                          appt.priority
                        )}`}
                      >
                        {appt.priority}
                      </span>
                      {appt.isWalkIn ? (
                        <span className="rounded bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-800">
                          WALK-IN
                        </span>
                      ) : null}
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
                          void handleUpdateAppointment(
                            appt.id,
                            { checkIn: true },
                            "Patient checked in to queue."
                          )
                        }
                        className="rounded border border-emerald-400 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100"
                      >
                        Check in
                      </button>
                    ) : null}

                    {appt.status === "REQUESTED" || appt.status === "RESCHEDULED" ? (
                      <button
                        type="button"
                        onClick={() =>
                          void handleUpdateAppointment(
                            appt.id,
                            { status: "CONFIRMED" },
                            "Appointment marked CONFIRMED."
                          )
                        }
                        className="rounded bg-teal-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-800"
                      >
                        Confirm
                      </button>
                    ) : null}

                    {appt.status === "REQUESTED" ||
                    appt.status === "CONFIRMED" ||
                    appt.status === "RESCHEDULED" ? (
                      <button
                        type="button"
                        onClick={() =>
                          void handleUpdateAppointment(
                            appt.id,
                            { status: "IN_PROGRESS" },
                            "Appointment marked IN_PROGRESS."
                          )
                        }
                        className="rounded bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
                      >
                        Start consultation
                      </button>
                    ) : null}

                    {appt.status === "IN_PROGRESS" ? (
                      <button
                        type="button"
                        onClick={() =>
                          void handleUpdateAppointment(
                            appt.id,
                            { status: "CONFIRMED" },
                            "Appointment returned to CONFIRMED."
                          )
                        }
                        className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        Return to queue
                      </button>
                    ) : null}

                    {appt.status === "NO_SHOW" ? (
                      <button
                        type="button"
                        onClick={() =>
                          void handleUpdateAppointment(
                            appt.id,
                            { status: "CONFIRMED", checkIn: true },
                            "No-show reinstated to queue."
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
                        {openSlots.length > 0 ? (
                          <button
                            type="button"
                            onClick={() => {
                              setReschedulingId((prev) =>
                                prev === appt.id ? null : appt.id
                              );
                              setRescheduleSlotId(openSlots[0]?.id ?? "");
                            }}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <RefreshCw className="h-3 w-3" aria-hidden="true" />
                            <span>Reschedule</span>
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() =>
                            void handleUpdateAppointment(
                              appt.id,
                              { status: "NO_SHOW" },
                              "Appointment marked NO_SHOW."
                            )
                          }
                          className="rounded border border-amber-400 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
                        >
                          No-show
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleUpdateAppointment(
                              appt.id,
                              { status: "CANCELLED" },
                              "Appointment marked CANCELLED."
                            )
                          }
                          className="rounded border border-red-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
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
                          void handleUpdateAppointment(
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
                        aria-label="Target session block"
                        value={rescheduleSlotId}
                        onChange={(e) => setRescheduleSlotId(e.target.value)}
                        className="min-w-48 flex-1 rounded border border-slate-300 px-2 py-1 text-xs text-slate-900"
                      >
                        {openSlots.map((slot) => (
                          <option key={slot.id} value={slot.id}>
                            {slot.professional?.fullName ?? "Clinician"} —{" "}
                            {slot.label ? `${slot.label} ` : ""}
                            {new Date(slot.startTime).toLocaleString()} (
                            {slot.remainingCapacity} left)
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          void handleUpdateAppointment(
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
        </div>
      </div>
    </section>
  );
}
