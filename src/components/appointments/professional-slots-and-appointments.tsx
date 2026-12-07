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

function getPriorityBadge(priority: string): string {
  if (priority === "URGENT") {
    return "bg-error-container text-on-error-container border border-error/30";
  }
  if (priority === "PRIORITY") {
    return "bg-secondary-fixed text-on-secondary-fixed border border-secondary-fixed-dim";
  }
  return "bg-surface-container-low text-on-surface-variant border border-outline-variant/60";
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
      className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-6 shadow-xs space-y-5"
    >
      <div className="flex items-center gap-3 border-b border-outline-variant/50 pb-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed/60 text-primary">
          <CalendarClock className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h2 className="font-display text-lg font-bold text-on-surface">
            Session Availability &amp; Clinic Queue
          </h2>
          <p className="text-xs text-on-surface-variant">
            Publish flexible multi-capacity clinic blocks and manage priority-sorted patient queues.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleCreateSlot}
        className="space-y-3 rounded-xl border border-outline-variant/60 bg-surface-container-low/40 p-4"
      >
        <div className="grid gap-3 sm:grid-cols-3">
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
              className="mt-1.5 w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface focus:border-primary-container focus:outline-none focus:ring-2 focus:ring-primary-container/30"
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
              className="mt-1.5 w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface focus:border-primary-container focus:outline-none focus:ring-2 focus:ring-primary-container/30"
            />
          </div>
          <div>
            <label
              className="block font-label text-xs font-semibold text-on-surface-variant"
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
              className="mt-1.5 w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface focus:border-primary-container focus:outline-none focus:ring-2 focus:ring-primary-container/30"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <div>
            <label
              className="block font-label text-xs font-semibold text-on-surface-variant"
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
              className="mt-1.5 w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface tabular-nums focus:border-primary-container focus:outline-none"
            />
          </div>
          <div>
            <label
              className="block font-label text-xs font-semibold text-on-surface-variant"
              htmlFor="slot-split"
            >
              Split shift every
            </label>
            <select
              id="slot-split"
              value={blockMinutes}
              onChange={(e) => setBlockMinutes(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface focus:border-primary-container focus:outline-none"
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
              className="block font-label text-xs font-semibold text-on-surface-variant"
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
              className="mt-1.5 w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface tabular-nums focus:border-primary-container focus:outline-none"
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
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 font-label text-xs font-medium text-on-surface-variant">
          <input
            type="checkbox"
            checked={allowWalkIns}
            onChange={(e) => setAllowWalkIns(e.target.checked)}
            className="h-4 w-4 accent-primary-container"
          />
          <span>Allow walk-ins during this session</span>
        </label>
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
            My session blocks ({slots.length})
          </h3>
          {slots.length === 0 ? (
            <p className="text-xs text-on-surface-variant">No upcoming sessions published yet.</p>
          ) : (
            <div className="space-y-2.5">
              {slots.map((slot) => (
                <div
                  key={slot.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-outline-variant/60 bg-surface-container-low/50 px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-on-surface tabular-nums">
                      {slot.label ? `${slot.label} · ` : ""}
                      {new Date(slot.startTime).toLocaleString()}
                    </p>
                    <p className="mt-0.5 text-on-surface-variant tabular-nums">
                      Until {new Date(slot.endTime).toLocaleTimeString()} &middot;{" "}
                      {slot.bookedCount}/{slot.capacity} booked ({slot.remainingCapacity} open)
                      {slot.allowWalkIns ? " · Walk-ins OK" : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Decrease session capacity"
                      disabled={slot.capacity <= Math.max(1, slot.bookedCount)}
                      onClick={() => void handleAdjustCapacity(slot, -1)}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-outline-variant/80 bg-surface-container-lowest text-on-surface hover:bg-surface-container-low disabled:opacity-40"
                    >
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label="Increase session capacity"
                      disabled={slot.capacity >= 100}
                      onClick={() => void handleAdjustCapacity(slot, 1)}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-outline-variant/80 bg-surface-container-lowest text-on-surface hover:bg-surface-container-low disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </button>
                    {slot.bookedCount === 0 ? (
                      <button
                        type="button"
                        onClick={() => void handleDeleteSlot(slot.id)}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-error-container bg-error-container/60 px-3.5 py-2 font-label text-xs font-semibold text-on-error-container hover:bg-error-container"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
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
                  className={`rounded-lg px-2.5 py-1 font-label text-xs font-semibold transition-colors ${
                    queueView === key
                      ? "bg-primary-container text-on-primary"
                      : "border border-outline-variant/80 bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low"
                  }`}
                >
                  {text}
                </button>
              ))}
            </div>
          </div>

          {appointments.length === 0 ? (
            <p className="text-xs text-on-surface-variant">No appointments in this view.</p>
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
                        {appt.queueNumber !== null ? `#${appt.queueNumber} ` : ""}
                        {appt.patient.fullName}{" "}
                        <span className="font-mono text-on-surface-variant tabular-nums">
                          ({appt.patient.patientCode})
                        </span>
                      </p>
                      <p className="mt-0.5 text-on-surface-variant tabular-nums">
                        {new Date(appt.scheduledAt).toLocaleString()} &middot; {appt.reason}
                        {queueView !== "mine" ? ` · ${appt.professional.fullName}` : ""}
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
                      {appt.isWalkIn ? (
                        <span className="rounded-full bg-surface-container-high px-2 py-0.5 font-label text-[11px] font-semibold text-on-surface-variant">
                          WALK-IN
                        </span>
                      ) : null}
                      {appt.arrivedAt ? (
                        <span className="rounded-full bg-tertiary-fixed px-2 py-0.5 font-label text-[11px] font-semibold text-on-tertiary-fixed">
                          ARRIVED
                        </span>
                      ) : null}
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-label text-xs font-semibold ${getStatusBadge(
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
                          void handleUpdateAppointment(
                            appt.id,
                            { checkIn: true },
                            "Patient checked in to queue."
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
                          void handleUpdateAppointment(
                            appt.id,
                            { status: "CONFIRMED" },
                            "Appointment marked CONFIRMED."
                          )
                        }
                        className="min-h-9 rounded-xl bg-primary-container px-3 py-1.5 font-label text-xs font-semibold text-on-primary hover:bg-primary"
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
                        className="min-h-9 rounded-xl bg-on-surface px-3 py-1.5 font-label text-xs font-semibold text-surface-container-lowest hover:bg-on-surface/90"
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
                        className="min-h-9 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-1.5 font-label text-xs font-semibold text-on-surface"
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
                        className="min-h-9 rounded-xl bg-primary-container px-3 py-1.5 font-label text-xs font-semibold text-on-primary hover:bg-primary"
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
                            className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-1.5 font-label text-xs font-semibold text-on-surface"
                          >
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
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
                          className="min-h-9 rounded-xl border border-secondary-fixed-dim bg-secondary-fixed px-3 py-1.5 font-label text-xs font-semibold text-on-secondary-fixed"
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
                          void handleUpdateAppointment(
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
                    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-3">
                      <select
                        aria-label="Target session block"
                        value={rescheduleSlotId}
                        onChange={(e) => setRescheduleSlotId(e.target.value)}
                        className="min-w-48 flex-1 rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3 py-2 text-xs text-on-surface"
                      >
                        {openSlots.map((slot) => (
                          <option key={slot.id} value={slot.id}>
                            {slot.professional?.fullName ?? "Clinician"} &mdash;{" "}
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
        </div>
      </div>
    </section>
  );
}
