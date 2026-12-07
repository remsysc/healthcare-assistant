# System health

System health reports application liveness at `/api/v1/health` and renders the public overview page `/` with the resident sign-in form, registration link, public `/resources` link, live Medicine & Vaccine Availability, and live Barangay Health Advisories.

## Sub-features

- `health-api-ok` returns `200` JSON with `status: "ok"`, `service: "healthcare-assistant"`, `version`, and ISO `timestamp`.
- `home-public-render` returns `200` HTML at `/` showing `Barangay San Isidro Health Center`, `/register`, `/resources`, seeded stock items, and seeded weekly advisories when unauthenticated.

## How to get to it (user POV)

- Open `/` or `/api/v1/health` in a browser.
- Request `GET /api/v1/health` and `GET /` via `verify-app.mjs request`.

## Driving it with verify-app

Preconditions:

- Isolated instance is launched and `verify-app.mjs doctor --run-id <run-id>` exits `0`.

- **Health JSON endpoint.** Run `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id <run-id> --method GET --path /api/v1/health --save system-health/01-health.json`. Status is `200`, `body.status` is `"ok"`, and `body.service` is `"healthcare-assistant"`.
- **Public landing page.** Run `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id <run-id> --method GET --path / --save system-health/02-home.json`. Status is `200` and `body` contains `Barangay San Isidro Health Center`, `/register`, `/resources`, `Amlodipine 5mg`, and `Free Flu &amp; Senior Vaccines`.

## Gotchas

- `/api/v1/health` checks the Next.js process only; use `verify-app.mjs doctor` to verify PostgreSQL readiness and seeded data.
