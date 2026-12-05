# Citizen registration

Citizen registration creates an active `CITIZEN` account with an optional `PatientProfile`, issues a `bhc_session` cookie, records `AUTH_REGISTERED` (and `PATIENT_CREATED` when a profile is included) in `AuditLog`, and rejects duplicate emails with `409`.

## Sub-features

- `register-with-profile` creates a `CITIZEN` user and sequential `BHC-YYYY-NNNN` `PatientProfile`.
- `register-duplicate-reject` rejects an already-registered email with `409 Conflict`.
- `register-role-lock` ignores or rejects any attempt to self-assign a non-`CITIZEN` role.

## How to get to it (user POV)

- Open `/register` in a browser and submit the `Create citizen account` form.
- Send `POST /api/v1/auth/register` with JSON payload.

## Driving it with verify-app

Preconditions:

- Isolated instance is launched and `verify-app.mjs doctor --run-id <run-id>` exits `0`.
- Email `new-citizen@example.com` does not exist in `User`.

- **Register citizen with profile.** Post a valid payload (including an ignored `"role":"ADMIN"` field) using `--actor new-citizen`. Run `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id <run-id> --actor new-citizen --method POST --path /api/v1/auth/register --body '{"email":"new-citizen@example.com","password":"CitizenPass123!","fullName":"Liza Mabini","role":"ADMIN","patientProfile":{"birthDate":"1988-09-10","sex":"FEMALE","bloodType":"B+","allergies":["Ibuprofen"]}}' --save citizen-registration/01-register.json`. Status is `201`, `body.user.role` is `"CITIZEN"`, `body.patientProfile.patientCode` matches `BHC-YYYY-NNNN` (e.g. `BHC-2026-0002`), and `passwordHash` is absent.
- **Verify authenticated session.** Read `/api/v1/auth/me` as `--actor new-citizen`. Run `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id <run-id> --actor new-citizen --method GET --path /api/v1/auth/me --save citizen-registration/02-me.json`. Status is `200` and `body.user.email` is `"new-citizen@example.com"`.
- **Reject duplicate email.** Submit the same email again. Run `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id <run-id> --method POST --path /api/v1/auth/register --body '{"email":"new-citizen@example.com","password":"CitizenPass123!","fullName":"Liza Mabini"}' --save citizen-registration/03-duplicate.json`. Status is `409` with `error.code === "CONFLICT"`.
- **Verify audit rows.** Run `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs sql --run-id <run-id> --query 'SELECT action, "resourceType" FROM "AuditLog" WHERE action IN ('\''PATIENT_CREATED'\'','\''AUTH_REGISTERED'\'') ORDER BY "createdAt" ASC;' --save citizen-registration/04-audit.json`. Both `PATIENT_CREATED` and `AUTH_REGISTERED` appear.

## Gotchas

- `birthDate` must be a valid past date; future dates return `400 VALIDATION_ERROR`.
- Passwords shorter than 8 characters return `400 VALIDATION_ERROR`.
