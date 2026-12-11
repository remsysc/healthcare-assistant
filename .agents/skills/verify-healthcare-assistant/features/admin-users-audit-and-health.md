# Admin users, audit, and health

System Administrators manage user accounts and RBAC roles, revoke active sessions upon deactivation, inspect system operations health, and filter append-only audit logs.

## Sub-features

- `admin-users`: `GET/POST /api/v1/admin/users` and `PATCH /api/v1/admin/users/:id` manage accounts (`409` duplicate email, `400` self-deactivation) and omit `passwordHash`.
- `admin-session-revoke`: Deactivating a user deletes all rows in `Session` transactionally so existing cookies immediately return `401`.
- `admin-audit`: `GET /api/v1/admin/audit-logs` filters append-only PHI and RBAC audit events.
- `admin-health`: `GET /api/v1/admin/health` reports DB ping latency, user/patient/Rx counts, notification status counts, and `lastReminderTickAt`.

## How to get to it (user POV)

- Admin console `/admin#health`, `/admin#users`, and `/admin#audit`.

## Driving it with verify-app

Preconditions: Run `launch` and `doctor` for `verify-1`; `admin@barangay-health.local` exists.

1. Log in as Admin and inspect system health and audit logs:
```bash
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --actor admin --method POST --path /api/v1/auth/login --body '{"email":"admin@barangay-health.local","password":"HealthCare123!"}'
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --actor admin --path /api/v1/admin/health --save admin/health.json
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --actor admin --path '/api/v1/admin/audit-logs?pageSize=10' --save admin/audit-logs.json
```
2. Confirm `BHW` receives `403` on `/api/v1/admin/health` and `/api/v1/admin/users`.

## Gotchas

- `AuditLog` has no `UPDATE` or `DELETE` endpoints.
- Check `admin/users` response bodies to verify `passwordHash` is never serialized.
