# Clinic stock and weekly advisories

Public visitors view live Medicine & Vaccine Availability and Weekly Health Advisories on `/`, while BHWs and System Administrators create, update, publish, hide, and delete entries from `/bhw` and `/admin` with append-only audit logging.

## Sub-features

- `stock-public-read`: `GET /api/v1/stock` returns published `MEDICINE` and `VACCINE` rows without authentication; `includeUnpublished=true` returns `401` unauthenticated and `403` for `CITIZEN` or `PROFESSIONAL`.
- `stock-staff-crud`: `POST /api/v1/stock`, `PATCH /api/v1/stock/:id`, and `DELETE /api/v1/stock/:id` (`BHW`, `ADMIN`) mutate `ClinicStockItem`, update `/` immediately, and write `CLINIC_STOCK_CREATED`, `CLINIC_STOCK_UPDATED`, and `CLINIC_STOCK_DELETED` audit logs.
- `advisories-public-read`: `GET /api/v1/advisories` returns published weekly advisories without authentication; `includeUnpublished=true` returns `401` unauthenticated and `403` for `CITIZEN` or `PROFESSIONAL`.
- `advisories-staff-crud`: `POST /api/v1/advisories`, `PATCH /api/v1/advisories/:id`, and `DELETE /api/v1/advisories/:id` (`BHW`, `ADMIN`) mutate `HealthAdvisory`, update `/` immediately, and write `HEALTH_ADVISORY_CREATED`, `HEALTH_ADVISORY_UPDATED`, and `HEALTH_ADVISORY_DELETED` audit logs.

## How to get to it (user POV)

- Public landing page `/#availability` for Medicine & Vaccine Availability and the Barangay Health Advisories section below it.
- Staff controls at `/bhw#stock-manager`, `/bhw#advisory-manager`, `/admin#stock-manager`, and `/admin#advisory-manager`.
- REST endpoints `GET/POST /api/v1/stock`, `PATCH/DELETE /api/v1/stock/:id`, `GET/POST /api/v1/advisories`, and `PATCH/DELETE /api/v1/advisories/:id`.

## Driving it with verify-app

Preconditions: Run `launch` and `doctor` for `verify-1`; 8 published stock items and 2 published weekly advisories are seeded.

1. Confirm public reads and unauthenticated hidden-item guards:
```bash
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --method GET --path /api/v1/stock --save clinic-board/01-public-stock.json
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --method GET --path /api/v1/advisories --save clinic-board/02-public-advisories.json
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --method GET --path '/api/v1/stock?includeUnpublished=true' --save clinic-board/03-unauth-hidden-stock.json
```
2. Confirm `CITIZEN` and `PROFESSIONAL` receive `403` on writes, while `BHW` and `ADMIN` succeed:
```bash
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --actor bhw --method POST --path /api/v1/auth/login --body '{"email":"bhw@barangay-health.local","password":"HealthCare123!"}'
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --actor bhw --method POST --path /api/v1/stock --body '{"category":"MEDICINE","name":"Cetirizine 10mg","description":"Allergy relief","status":"AVAILABLE","isPublished":true}' --save clinic-board/04-bhw-create-stock.json
```
3. Update status or visibility with `PATCH`, confirm `/` reflects the change, delete the test record, and verify `AuditLog` rows:
```bash
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs sql --run-id verify-1 --query 'SELECT action, "resourceType", COUNT(*) FROM "AuditLog" WHERE action LIKE '\''CLINIC_STOCK_%'\'' OR action LIKE '\''HEALTH_ADVISORY_%'\'' GROUP BY action, "resourceType" ORDER BY action;' --save clinic-board/05-audit-sql.json
```

## Gotchas

- `statusNote` overrides the default `STOCK_STATUS_META` badge text on `/` when non-empty (for example, `Restocking Thu` on `RESTOCKING`).
- `PROFESSIONAL` is intentionally excluded from `stock:manage` and `advisory:manage` (`403 Forbidden`); only `BHW` and `ADMIN` manage the clinic board.
