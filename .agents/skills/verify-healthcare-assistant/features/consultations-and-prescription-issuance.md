# Consultations and prescription issuance

Healthcare Professionals record structured vitals, clinical complaints, diagnoses, and notes, optionally completing an `IN_PROGRESS` appointment and issuing a new `Prescription` with reminder schedules atomically.

## Sub-features

- `consult-create`: `POST /api/v1/consultations` (`PROFESSIONAL` only) records vitals, completes `IN_PROGRESS` appointments, generates `RX-YYYY-NNNNNN`, and logs `CONSULTATION_CREATED` and `PRESCRIPTION_ISSUED`.
- `rx-update`: `PATCH /api/v1/prescriptions/:id` updates prescription status (`ACTIVE`, `COMPLETED`, `REVOKED`) and logs `PRESCRIPTION_UPDATED`.

## How to get to it (user POV)

- Professional workspace `/professional#consultations` form with high-contrast allergy and chronic-condition alerts.

## Driving it with verify-app

Preconditions: Run `launch` and `doctor` for `verify-1`; `doctor@barangay-health.local` and `BHC-2026-0001` exist.

1. Log in as Professional and create a walk-in consultation with a prescription item:
```bash
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --actor doctor --method POST --path /api/v1/auth/login --body '{"email":"doctor@barangay-health.local","password":"HealthCare123!"}'
PAT_ID=$(node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs sql --run-id verify-1 --query 'SELECT id FROM "PatientProfile" WHERE "patientCode"='\''BHC-2026-0001'\'';' | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log(d.rows[0])')
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --actor doctor --method POST --path /api/v1/consultations --body "{\"patientId\":\"${PAT_ID}\",\"bpSystolic\":130,\"bpDiastolic\":85,\"chiefComplaint\":\"Checkup\",\"diagnosis\":\"Controlled HTN\",\"clinicalNotes\":\"Continue regimen\",\"prescription\":{\"items\":[{\"medicationName\":\"Vitamin C\",\"dosage\":\"500mg\",\"frequency\":\"Once daily\",\"scheduleTimes\":[\"08:00\"],\"startDate\":\"2026-12-01T00:00:00.000Z\",\"reminderEnabled\":true}]}}" --save consultations/created.json
```

## Gotchas

- `BHW`, `CITIZEN`, and `ADMIN` receive `403` on `POST /api/v1/consultations` and `PATCH /api/v1/prescriptions/:id`.
- Vitals outside physiological Zod bounds (for example `tempC: 99`) return `400`.
