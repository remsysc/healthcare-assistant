# Role workspace isolation

Role workspace isolation ensures unauthenticated visitors to protected dashboards redirect to `/login`, while signed-in users visiting another role's workspace redirect to their own role home path (`/citizen`, `/bhw`, `/professional`, or `/admin`).

## Sub-features

- `workspace-unauth-redirect` redirects unauthenticated requests to `/citizen`, `/bhw`, `/professional`, and `/admin` to `/login` with `307`.
- `workspace-cross-role-redirect` redirects a signed-in `CITIZEN` visiting `/admin` back to `/citizen` with `307`.
- `workspace-own-render` renders `200` HTML for the user's matching role workspace.

## How to get to it (user POV)

- Navigate to `/citizen`, `/bhw`, `/professional`, or `/admin` in a browser.
- Request `/citizen` or `/admin` via `verify-app.mjs request` with or without an actor cookie.

## Driving it with verify-app

Preconditions:

- Isolated instance is launched and `verify-app.mjs doctor --run-id <run-id>` exits `0`.

- **Unauthenticated redirect.** Request `/citizen` with no actor. Run `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id <run-id> --method GET --path /citizen --save role-workspace-isolation/01-unauth-citizen.json`. Status is `307` and `location` ends with `/login`.
- **Sign in as citizen.** Run `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id <run-id> --actor citizen --method POST --path /api/v1/auth/login --body '{"email":"citizen@barangay-health.local","password":"HealthCare123!"}' --save role-workspace-isolation/02-citizen-login.json`. Status is `200`.
- **Cross-role guard.** Request `/admin` as `--actor citizen`. Run `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id <run-id> --actor citizen --method GET --path /admin --save role-workspace-isolation/03-citizen-to-admin.json`. Status is `307` and `location` ends with `/citizen`.
- **Own workspace render.** Request `/citizen` as `--actor citizen`. Run `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id <run-id> --actor citizen --method GET --path /citizen --save role-workspace-isolation/04-citizen-home.json`. Status is `200` and `body` contains `BHC-2026-0001` and `Penicillin`.
- **Admin workspace render.** Sign in as `--actor admin` and request `/admin`. Run `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id <run-id> --actor admin --method POST --path /api/v1/auth/login --body '{"email":"admin@barangay-health.local","password":"HealthCare123!"}' --save role-workspace-isolation/05-admin-login.json` and `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id <run-id> --actor admin --method GET --path /admin --save role-workspace-isolation/06-admin-home.json`. Status is `200` and `body` contains `System Operations` and `Access Control`.

## Gotchas

- `verify-app.mjs request` uses `redirect: "manual"`; if you test with `curl`, omit `-L` so `307` redirects are visible instead of followed silently.
- Protected pages export `dynamic = "force-dynamic"` so role checks always execute per request.
