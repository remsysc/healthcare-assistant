# System health

System health reports application liveness at `/api/v1/health` and renders the public overview page `/` with the resident sign-in form, registration link, public `/resources` link, live Medicine & Vaccine Availability, live Barangay Health Advisories, and local WebP civic/community imagery (zero third-party image hotlinks).

## Sub-features

- `health-api-ok` returns `200` JSON with `status: "ok"`, `service: "healthcare-assistant"`, `version`, and ISO `timestamp`.
- `home-public-render` returns `200` HTML at `/` showing `Barangay San Isidro Health Center`, `/register`, `/resources`, seeded stock items, seeded weekly advisories, and local `/images/*.webp` assets when unauthenticated.

## How to get to it (user POV)

- Open `/` or `/api/v1/health` in a browser.
- Request `GET /api/v1/health` and `GET /` via `verify-app.mjs request`.

## Driving it with verify-app

Preconditions:

- `npm run check` exits `0` (verifies WCAG token contrast, brand sync, and local image assets).
- Isolated instance is launched and `verify-app.mjs doctor --run-id <run-id>` exits `0`.

- **Health JSON endpoint.** Run `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id <run-id> --method GET --path /api/v1/health --save system-health/01-health.json`. Status is `200`, `body.status` is `"ok"`, and `body.service` is `"healthcare-assistant"`.
- **Public landing page.** Run `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id <run-id> --method GET --path / --save system-health/02-home.json`. Status is `200`, `body` contains `Barangay San Isidro Health Center`, `/register`, `/resources`, `Amlodipine 5mg`, `Free Flu &amp; Senior Vaccines`, and `/images/cabuyao-city-seal.webp`, and does not reference `upload.wikimedia.org` or `images.pexels.com`.

## Gotchas

- `/api/v1/health` checks the Next.js process only; use `verify-app.mjs doctor` to verify PostgreSQL readiness and seeded data.
