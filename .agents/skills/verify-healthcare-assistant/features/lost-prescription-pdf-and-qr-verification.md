# Lost prescription PDF and QR verification

BHWs and Healthcare Professionals search patient records by code, name, or birth date, download printable PDF prescription copies with embedded QR codes, log referrals, and verify prescription authenticity by reference code.

## Sub-features

- `rx-search`: `GET /api/v1/patients?q=...` matches `patientCode`, `fullName`, or `YYYY-MM-DD` birth date and logs `PATIENT_SEARCHED`.
- `rx-referral`: `POST /api/v1/referrals` logs a referral for a patient and writes `REFERRAL_CREATED`.
- `rx-pdf`: `GET /api/v1/prescriptions/:id/pdf` streams `application/pdf` with `%PDF-` header, embedded QR image, and `PRESCRIPTION_PDF_EXPORTED` audit log.
- `rx-qr-verify`: `GET /api/v1/prescriptions/verify/:referenceCode` returns authenticity and status for BHW, Professional, or owning Citizen and logs `PRESCRIPTION_VERIFIED`.

## How to get to it (user POV)

- BHW workspace `/bhw#search-rx` search box, patient detail view, `Download PDF`, `Verify`, and `Log patient referral` form.
- Citizen workspace `/citizen#prescriptions` list and `PDF Copy` button.
- Direct verification page `/prescriptions/verify/[referenceCode]`.

## Driving it with verify-app

Preconditions: Run `launch` and `doctor` for `verify-1`; `bhw@barangay-health.local` and `citizen@barangay-health.local` exist with seeded `BHC-2026-0001` and `RX-2026-000001`.

1. Log in as BHW and search `BHC-2026-0001` -> returns `200` with matching patient:
```bash
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --actor bhw --method POST --path /api/v1/auth/login --body '{"email":"bhw@barangay-health.local","password":"HealthCare123!"}'
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --actor bhw --path '/api/v1/patients?q=BHC-2026-0001' --save rx/search-bhc-2026-0001.json
```
2. Export PDF for the seeded prescription -> returns `200`, `contentType: "application/pdf"`, `isPdfMagic: true`, and saves `.pdf`:
```bash
RX_ID=$(node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs sql --run-id verify-1 --query 'SELECT id FROM "Prescription" WHERE "referenceCode"='\''RX-2026-000001'\'';' | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log(d.rows[0])')
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --actor bhw --path "/api/v1/prescriptions/${RX_ID}/pdf" --save rx/rx-2026-000001.json
```
3. Verify QR reference code and confirm `AuditLog` rows:
```bash
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --actor bhw --path /api/v1/prescriptions/verify/RX-2026-000001 --save rx/verify-rx.json
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs sql --run-id verify-1 --query 'SELECT action, "resourceType" FROM "AuditLog" WHERE action IN ('\''PATIENT_SEARCHED'\'','\''PRESCRIPTION_PDF_EXPORTED'\'','\''PRESCRIPTION_VERIFIED'\'') ORDER BY "createdAt" DESC LIMIT 5;' --save rx/audit.json
```

## Gotchas

- Citizens receive `403` on `GET /api/v1/patients?q=...` and on `GET /api/v1/prescriptions/verify/:referenceCode` for another patient's prescription.
- `ADMIN` receives `403` on all prescription and QR verification routes.
