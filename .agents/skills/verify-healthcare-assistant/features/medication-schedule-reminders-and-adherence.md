# Medication schedule, reminders, and adherence

Citizens view daily medication schedules in `Asia/Manila` time, receive idempotent In-App, Email (Mailpit), and Web Push reminders, log doses as `TAKEN`, `SKIPPED`, or `SNOOZED`, and staff inspect 7-day and 30-day adherence rates.

## Sub-features

- `med-schedule`: `GET /api/v1/medications/schedule` returns daily doses and 7d/30d adherence metrics.
- `reminder-dispatch`: `POST /api/internal/reminders/dispatch` (requires `X-Internal-Secret`) idempotently creates dose logs and dispatches `IN_APP`, `EMAIL`, and `WEB_PUSH` notifications.
- `dose-log`: `POST /api/v1/doses/:id/log` transitions `PENDING`/`SNOOZED` doses to `TAKEN`, `SKIPPED`, or `SNOOZED`.
- `staff-adherence`: `GET /api/v1/patients/:id` returns 7d/30d adherence metrics for BHW/Professional and logs `ADHERENCE_SUMMARY_VIEWED`.

## How to get to it (user POV)

- Citizen workspace `/citizen#schedule` and top-bar `Inbox` notification bell.
- BHW patient detail `/bhw#search-rx` and Professional consultation `/professional#consultations`.

## Driving it with verify-app

Preconditions: Run `launch` and `doctor` for `verify-1`; note `internalCronSecret` from `launch` output.

1. Read Citizen schedule and verify `X-Internal-Secret` guard on dispatcher:
```bash
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --actor citizen --method POST --path /api/v1/auth/login --body '{"email":"citizen@barangay-health.local","password":"HealthCare123!"}'
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --actor citizen --path /api/v1/medications/schedule --save reminders/schedule.json
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --method POST --path /api/internal/reminders/dispatch --header 'X-Internal-Secret: wrong' --save reminders/dispatch-401.json
```
2. Trigger reminder dispatch with the run's `internalCronSecret` and inspect Mailpit:
```bash
SECRET=$(node -e 'console.log(JSON.parse(require("fs").readFileSync("/tmp/hc-verify-verify-1/state.json","utf8")).internalCronSecret)')
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --method POST --path /api/internal/reminders/dispatch --header "X-Internal-Secret: ${SECRET}" --save reminders/dispatch-ok.json
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs mailpit --run-id verify-1 --save reminders/mailpit.json
```

## Gotchas

- `POST /api/internal/reminders/dispatch` rejects `now` overrides when `NODE_ENV=production` (`next start`), so `verify-app` drives real clinic wall-clock time.
- Unauthenticated or wrong-secret calls to `/api/internal/reminders/dispatch` must return `401`.
