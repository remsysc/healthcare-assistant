"use client";

import type { SlotDto } from "@/components/appointments/types";

export function RescheduleControls({
  slots,
  selectedSlotId,
  onSelectSlot,
  onConfirm,
  onCancel,
  ariaLabel,
  confirmLabel,
  cancelLabel,
  includeProfessionalName = true,
}: {
  slots: SlotDto[];
  selectedSlotId: string;
  onSelectSlot: (slotId: string) => void;
  onConfirm: () => void;
  onCancel?: () => void;
  ariaLabel: string;
  confirmLabel: string;
  cancelLabel?: string;
  includeProfessionalName?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-outline-variant/60 bg-surface-container-low/60 p-3">
      <select
        aria-label={ariaLabel}
        value={selectedSlotId}
        onChange={(e) => onSelectSlot(e.target.value)}
        className="min-w-48 flex-1 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2 text-xs text-on-surface"
      >
        {slots.map((slot) => (
          <option key={slot.id} value={slot.id}>
            {includeProfessionalName ? `${slot.professional.fullName} — ` : ""}
            {slot.label ? `${slot.label} ` : ""}
            {new Date(slot.startTime).toLocaleString()} (
            {slot.remainingCapacity} left)
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={onConfirm}
        className="min-h-9 rounded-xl bg-primary-container px-3.5 py-1.5 font-label text-xs font-semibold text-on-primary hover:bg-primary"
      >
        {confirmLabel}
      </button>
      {onCancel ? (
        <button
          type="button"
          onClick={onCancel}
          className="min-h-9 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-1.5 font-label text-xs font-semibold text-on-surface-variant"
        >
          {cancelLabel ?? "Close"}
        </button>
      ) : null}
    </div>
  );
}
