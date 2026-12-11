# Walk-in claim-code linking

Barangay Health Workers can regenerate expiring 7-day claim codes (`POST /api/v1/patients/:id/claim-code`), invalidating prior codes, and an unlinked `CITIZEN` uses `patientCode` plus `claimCode` (`POST /api/v1/patients/claim`) to bind the walk-in `PatientProfile` to their account inside a transaction.

## Sub-features

- `claim-code-regenerate` allows `BHW` to issue a fresh 8-character claim code for an unclaimed profile (invalidating the previous code) and rejects claimed profiles with `409`.
- `citizen-claim-ui` renders the `Claim patient record` form on `/citizen` when the signed-in citizen has no linked `PatientProfile`.
- `citizen-claim-bind` verifies `patientCode` and `claimCode`, binds `userId`, clears `claimCodeHash` and `claimCodeExpiresAt`, and logs `PATIENT_CLAIMED`.
- `citizen-claim-guards` rejects wrong or superseded codes with `400`, non-`CITIZEN` callers with `403`, and already-linked citizens or already-claimed profiles with `409`.

## How to get to it (user POV)

- Sign in as `BHW` and click `Reissue claim code` on an unclaimed walk-in record at `/bhw`.
- Sign in as an unlinked `CITIZEN` at `/citizen` and submit `Claim patient record`.
- Send `POST /api/v1/patients/:id/claim-code` and `POST /api/v1/patients/claim` via `verify-app.mjs request`.

## Driving it with verify-app

Preconditions:

- Isolated instance is launched and `verify-app.mjs doctor --run-id <run-id>` exits `0`.
- An unclaimed walk-in profile (`<walkinId>`, `<walkinCode>`, `<initialClaimCode>`) exists from `BHW` creation.

- **Create unlinked citizen.** Register a citizen without `patientProfile` using `--actor claimer` via `POST /api/v1/auth/register` (`201`) and request `GET /citizen` as `--actor claimer` (`200`, HTML contains `Claim patient record`).
- **Regenerate claim code as BHW.** Post `POST /api/v1/patients/<walkinId>/claim-code` as `--actor bhw` (`200`, returns `<rotatedClaimCode>`).
- **Verify claim rejections.** Attempt `POST /api/v1/patients/claim` with `<initialClaimCode>` as `--actor claimer` (`400`), as `--actor bhw` (`403`), and as already-linked `--actor citizen` (`409`).
- **Claim walk-in record.** Post `POST /api/v1/patients/claim` as `--actor claimer` with `{"patientCode":"<walkinCode>","claimCode":"<rotatedClaimCode>"}` (`200`, `body.patient.userId` is set and `claimCodeHash` is absent).
- **Verify post-claim state and audit.** Confirm re-claiming returns `409`, `BHW` reissuing on the claimed record returns `409`, `GET /citizen` as `--actor claimer` renders `<walkinCode>`, and `verify-app.mjs sql` confirms `claimCodeHash IS NULL`, `claimCodeExpiresAt IS NULL`, and `PATIENT_CLAIMED` in `AuditLog`.

## Gotchas

- Hyphens, spaces, and lowercase letters in `claimCode` are normalized server-side before Argon2id verification.
- A `CITIZEN` who already owns a `PatientProfile` cannot claim a second walk-in profile (`409 CONFLICT`).
