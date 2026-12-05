# HealthCare Assistant verification map

This directory is the maintained source for verifying user-facing behavior in HealthCare Assistant. Read this index before driving the app, then follow the matching feature recipe.

## Baseline preconditions

- Launch an isolated `podman-compose` stack and Next.js server with `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs launch --run-id <run-id> --port <port> --pg-port <pg-port> --smtp-port <smtp-port> --mailpit-port <mailpit-port>`.
- Confirm `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs doctor --run-id <run-id>` exits `0` with `ok: true`.
- Seeded demo accounts (`HealthCare123!`) are `admin@barangay-health.local`, `bhw@barangay-health.local`, `doctor@barangay-health.local`, and `citizen@barangay-health.local` (linked to `BHC-2026-0001`).
- Never drive an instance or database not started by this verification run.

## Driving conventions

- Pass `--actor <name>` on `verify-app.mjs request` whenever an action sets or uses `bhc_session` cookies so role sessions stay isolated.
- Keep `redirect: "manual"` semantics in `verify-app.mjs request` and assert exact `307` `location` headers for server-side auth and role redirects.
- Use `verify-app.mjs sql` only for read-only verification of `AuditLog`, `Session`, `User`, and `PatientProfile` side effects.
- Save every required proof artifact with `--save <relpath>` under the run's `--evidence-dir`.

## Proof and skip reporting

- Capture the mutating action, the follow-up read, and the PostgreSQL `AuditLog` or `Session` row.
- Assert that `passwordHash` and `claimCodeHash` never appear in JSON or HTML responses.
- Report unmet preconditions or unreachable paths with the exact command and observed output.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the user-visible behavior, followed by four H2 sections in order:

1. `Sub-features` lists short IDs with one line per behavior.
2. `How to get to it (user POV)` lists every user entry point.
3. `Driving it with verify-app` starts with `Preconditions:` and pairs each action with an exact command and observable result.
4. `Gotchas` lists traps that can waste or invalidate a run.

## Features

- [Role login and logout](./role-login-and-logout.md) covers unauthenticated rejection, invalid credentials, citizen login, `/api/v1/auth/me`, logout revocation, and `AuditLog` entries.
- [Citizen registration](./citizen-registration.md) covers citizen signup with optional patient profile creation, duplicate email `409` rejection, and `BHC-YYYY-NNNN` code generation.
- [Role workspace isolation](./role-workspace-isolation.md) covers unauthenticated `/login` redirects, cross-role redirect isolation, and role-specific workspace HTML rendering.
- [Walk-in patient registration and profile](./walk-in-patient-registration-and-profile.md) covers BHW walk-in creation, patient detail and profile updates, role/field-level RBAC, and `AuditLog` entries.
- [Walk-in claim-code linking](./walk-in-claim-code-linking.md) covers BHW claim-code regeneration, unlinked citizen claim UI, transactional binding, and `400`/`403`/`409` guards.
- [System health](./system-health.md) covers `/api/v1/health` JSON output and public overview page `/` rendering.
