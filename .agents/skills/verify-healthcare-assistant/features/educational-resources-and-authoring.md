# Educational resources and authoring

Citizens and BHWs browse and search published First Aid, CPR, and Emergency Response guides, while Healthcare Professionals and Admins author, publish, and archive guides.

## Sub-features

- `resources-read`: `GET /api/v1/resources` and `GET /api/v1/resources/:slug` return published guides (`403` on drafts for Citizens/BHWs).
- `resources-write`: `POST /api/v1/resources` and `PATCH /api/v1/resources/:id` (`PROFESSIONAL`, `ADMIN`) create/update guides and write `RESOURCE_CREATED`/`RESOURCE_UPDATED` audit logs.

## How to get to it (user POV)

- Authenticated emergency guide catalog `/resources` with category tabs (`FIRST_AID`, `CPR`, `EMERGENCY_RESPONSE`, `GENERAL`), search input, and authoring panel for Professionals and Admins.

## Driving it with verify-app

Preconditions: Run `launch` and `doctor` for `verify-1`; 3 published guides are seeded.

1. Read published CPR guides as Citizen:
```bash
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --actor citizen --method POST --path /api/v1/auth/login --body '{"email":"citizen@barangay-health.local","password":"HealthCare123!"}'
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --actor citizen --path '/api/v1/resources?category=CPR' --save resources/cpr-list.json
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --actor citizen --path /api/v1/resources/adult-cpr-basic-life-support --save resources/cpr-detail.json
```
2. Confirm Citizen receives `403` on `includeDrafts=true` and `POST /api/v1/resources`:
```bash
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --actor citizen --path '/api/v1/resources?includeDrafts=true' --save resources/drafts-403.json
```

## Gotchas

- `GET /api/v1/resources/:slug` and `PATCH /api/v1/resources/:id` share one Next.js `[slugOrId]` route handler; pass a slug on `GET` and a UUID `id` on `PATCH`.
