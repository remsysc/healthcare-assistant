# Walk-in patient registration and profile

Barangay Health Workers register walk-in patients without user accounts (`POST /api/v1/patients`), generating sequential `BHC-YYYY-NNNN` codes and a one-time 8-character claim code, while staff (`BHW`, `PROFESSIONAL`) and owning `CITIZEN` users read (`GET /api/v1/patients/:id`) and update (`PATCH /api/v1/patients/:id`) profiles within role and field-level RBAC boundaries.

## Sub-features

- `walkin-create-bhw-only` creates an unclaimed `PatientProfile`, returns an 8-character `claimCode` once, omits `claimCodeHash`, and writes `PATIENT_CREATED` and `CLAIM_CODE_ISSUED` audit rows.
- `patient-detail-rbac` allows `BHW`, `PROFESSIONAL`, and the owning `CITIZEN` to read `GET /api/v1/patients/:id` (logging `PATIENT_RECORD_VIEWED`), while rejecting other citizens, unclaimed reads by citizens, and `ADMIN` with `403`.
- `patient-update-field-rbac` allows `BHW` and `PROFESSIONAL` to update clinical and contact fields, restricts `CITIZEN` to own contact/emergency fields (`403` on clinical fields), and writes `PATIENT_RECORD_UPDATED`.
- `bhw-workspace-render` renders registered walk-in patient codes, `"Claim code active"` / `"Unclaimed"` badges, and the `"Unclaimed walk-ins"` count on `/bhw`.

## How to get to it (user POV)

- Sign in as `BHW` and open `/bhw` to submit `Register walk-in & issue claim code` or edit an existing patient profile.
- Sign in as `CITIZEN` with a linked profile and open `/citizen` to submit `Save contact info`.
- Send `POST /api/v1/patients`, `GET /api/v1/patients/:id`, and `PATCH /api/v1/patients/:id` via `verify-app.mjs request`.

## Driving it with verify-app

Preconditions:

- Isolated instance is launched and `verify-app.mjs doctor --run-id <run-id>` exits `0`.
- `BHW` (`bhw@barangay-health.local`) and `CITIZEN` (`citizen@barangay-health.local`) are signed in via `--actor bhw` and `--actor citizen`.

- **Register walk-in patient.** Post as `--actor bhw`: `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id <run-id> --actor bhw --method POST --path /api/v1/patients --body '{"fullName":"Rosa Mendoza","birthDate":"1958-08-21","sex":"FEMALE","bloodType":"A+","allergies":["Aspirin"]}' --save walkin-profile/01-create-walkin.json`. Status is `201`, `body.patient.patientCode` matches `BHC-YYYY-NNNN`, `body.claimCode` is 8 alphanumeric characters, and `claimCodeHash` is absent.
- **Reject citizen walk-in creation.** Post as `--actor citizen` to `/api/v1/patients` and save `walkin-profile/02-citizen-create-denied.json`. Status is `403`.
- **Read and update walk-in record as BHW.** Request `GET /api/v1/patients/<walkinId>` (`200`) and `PATCH /api/v1/patients/<walkinId>` with `{"allergies":["Aspirin","Sulfa"]}` (`200`) as `--actor bhw`. Both omit `claimCodeHash`.
- **Enforce citizen field-level RBAC.** Request `PATCH /api/v1/patients/<ownId>` as `--actor citizen` with `{"phone":"+639170001122"}` (`200`), then with `{"bloodType":"AB-"}` (`403`), and `GET /api/v1/patients/<walkinId>` (`403`).
- **Verify BHW workspace HTML and audit rows.** Request `GET /bhw` as `--actor bhw` (`200`, body contains the new walk-in `patientCode`) and query `AuditLog` via `verify-app.mjs sql` confirming `PATIENT_CREATED`, `CLAIM_CODE_ISSUED`, `PATIENT_RECORD_VIEWED`, and `PATIENT_RECORD_UPDATED`.

## Gotchas

- `claimCode` is returned in plaintext only on creation (`POST /api/v1/patients`) and regeneration (`POST /api/v1/patients/:id/claim-code`); subsequent `GET` calls never expose it.
- Empty `PATCH /api/v1/patients/:id` payloads (`{}`) return `400 VALIDATION_ERROR`.
