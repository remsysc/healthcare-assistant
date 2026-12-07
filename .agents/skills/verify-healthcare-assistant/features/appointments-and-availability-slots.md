# Appointments and availability slots

Healthcare Professionals publish open availability slots, Citizens or BHWs request appointments atomically, and staff transition appointments through the state machine with automatic slot release and notifications.

## Sub-features

- `slot-crud`: `POST /api/v1/slots` and `DELETE /api/v1/slots/:id` allow Professionals to manage own unbooked slots (`409` on overlap or booked delete).
- `appt-book`: `POST /api/v1/appointments` reserves `slotId` transactionally and returns `409 Conflict` on double booking.
- `appt-transition`: `PATCH /api/v1/appointments/:id/transition` enforces the state machine (`422` on invalid transitions), releases slots on `CANCELLED`/`NO_SHOW`/`RESCHEDULED`, and creates `APPOINTMENT_UPDATE` notifications.

## How to get to it (user POV)

- Professional workspace `/professional#slots`.
- Citizen workspace `/citizen#appointments`.
- BHW workspace `/bhw#appointments`.

## Driving it with verify-app

Preconditions: Run `launch` and `doctor` for `verify-1`; seeded `doctor@barangay-health.local` has 2 upcoming open slots.

1. List open slots as Citizen and request an appointment:
```bash
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --actor citizen --method POST --path /api/v1/auth/login --body '{"email":"citizen@barangay-health.local","password":"HealthCare123!"}'
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --actor citizen --path /api/v1/slots --save appts/open-slots.json
```
2. Book the first open slot, confirm as Professional, and verify `APPOINTMENT_UPDATE` notification in PostgreSQL:
```bash
SLOT_ID=$(node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs sql --run-id verify-1 --query 'SELECT id FROM "AvailabilitySlot" WHERE "isBooked"=false ORDER BY "startTime" ASC LIMIT 1;' | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log(d.rows[0])')
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --actor citizen --method POST --path /api/v1/appointments --body "{\"slotId\":\"${SLOT_ID}\",\"reason\":\"BP follow-up\"}" --save appts/booked.json
```

## Gotchas

- Transitioning directly to `COMPLETED` via `/transition` without an associated `Consultation` returns `422`.
- Citizens can only transition their own appointments to `CANCELLED` or `RESCHEDULED`.
