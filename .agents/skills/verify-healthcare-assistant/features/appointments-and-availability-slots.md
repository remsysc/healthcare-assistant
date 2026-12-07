# Appointments and availability slots

Healthcare Professionals publish flexible single or multi-capacity clinic session blocks (`AvailabilitySlot`), Citizens book into open sessions, BHWs queue walk-ins into sessions or directly to a clinician without a slot, and staff manage a priority-sorted active clinic queue through the flexible state machine.

## Sub-features

- `slot-crud`: `POST /api/v1/slots` creates single or bulk shift blocks (`capacity`, `allowWalkIns`, `label`, `blockMinutes`, `repeatDays`, `409` on overlap); `PATCH /api/v1/slots/:id` adjusts live capacity (`>= bookedCount`), label, walk-in flag, or unbooked time window; `DELETE /api/v1/slots/:id` deletes unbooked sessions (`bookedCount === 0`); `GET /api/v1/slots` hides ended sessions by default unless `includePast=true`.
- `appt-book`: `POST /api/v1/appointments` atomically increments `bookedCount` when `slotId` is supplied (`409` at full capacity), supports slot-optional BHW walk-in booking via `professionalId` and `scheduledAt`, assigns a daily `queueNumber`, and records staff `priority` (`NORMAL`, `PRIORITY`, `URGENT`), `isWalkIn`, and `arrivedAt`.
- `queue-read`: `GET /api/v1/appointments?scope=queue&mine=true` returns active queue statuses (`REQUESTED`, `RESCHEDULED`, `CONFIRMED`, `IN_PROGRESS`) sorted by `IN_PROGRESS`, `priority`, `arrivedAt`, `scheduledAt`, and `queueNumber`.
- `appt-transition`: `PATCH /api/v1/appointments/:id/transition` validates transitions (`422` on invalid states), supports direct walk-in start, `IN_PROGRESS` return to `CONFIRMED`, `NO_SHOW` reinstatement, staff `priority` and `checkIn` updates, atomic capacity release, cross-doctor `professionalId` sync on `newSlotId` reschedule, and `APPOINTMENT_UPDATE` notifications.

## How to get to it (user POV)

- Professional workspace `/professional#slots` (`Session Availability & Clinic Queue`).
- Citizen workspace `/citizen#appointments` (`Appointments & Clinic Booking`).
- BHW workspace `/bhw#appointments` (`Clinic appointment queue`).

## Driving it with verify-app

Preconditions: Run `launch` and `doctor` for `verify-1`; seeded `doctor@barangay-health.local` has 2 upcoming multi-capacity session blocks (`Morning Clinic` capacity 10, `Afternoon Follow-up` capacity 5).

1. Publish bulk multi-capacity session blocks and adjust capacity as Professional:
```bash
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --actor doctor --method POST --path /api/v1/auth/login --body '{"email":"doctor@barangay-health.local","password":"HealthCare123!"}'
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --actor doctor --method POST --path /api/v1/slots --body '{"startTime":"2026-12-25T01:00:00.000Z","endTime":"2026-12-25T02:00:00.000Z","capacity":3,"label":"Morning Clinic","blockMinutes":30,"repeatDays":2}' --save appts/bulk-slots.json
SLOT_ID=$(node -e 'const d=JSON.parse(require("fs").readFileSync("/tmp/hc-verify-evidence/verify-1/appts/bulk-slots.json","utf8")); console.log(d.body.slot.id)')
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --actor doctor --method PATCH --path "/api/v1/slots/${SLOT_ID}" --body '{"capacity":4}' --save appts/patched-slot.json
```
2. Book into the session as Citizen, queue a slot-optional `URGENT` walk-in as BHW, and verify priority queue ordering and flexible transitions as Professional:
```bash
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --actor citizen --method POST --path /api/v1/auth/login --body '{"email":"citizen@barangay-health.local","password":"HealthCare123!"}'
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --actor citizen --method POST --path /api/v1/appointments --body "{\"slotId\":\"${SLOT_ID}\",\"reason\":\"BP follow-up\"}" --save appts/booked.json
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --actor doctor --path "/api/v1/appointments?scope=queue&mine=true" --save appts/doctor-queue.json
```

## Gotchas

- Transitioning directly to `COMPLETED` via `/transition` without an associated `Consultation` returns `422`.
- Citizens can only transition their own appointments to `CANCELLED` or `RESCHEDULED` and receive `403` if passing `priority` or `checkIn`.
- `GET /api/v1/slots` excludes ended sessions (`endTime < now`) by default; pass `includePast=true` when inspecting historical slots.
