# Sprint plan for HealthCare Assistant App

This plan sequences the requirements from [PRD.md](file:///home/rem/project/healthcare-assistant/docs/PRD.md), [SPEC.md](file:///home/rem/project/healthcare-assistant/docs/SPEC.md), and [ARCHITECTURE.md](file:///home/rem/project/healthcare-assistant/docs/ARCHITECTURE.md) into 14 weekly vertical slices. Capacity is provisional for a solo developer over one semester, with no fixed calendar dates or assigned owners.

## Baseline status (v0.1.0)

The repository starts with the `0.1.0` modular monolith skeleton.

- **Database schema and seed.** `prisma/schema.prisma` defines 14 models, and `prisma/seed.ts` seeds an initial admin placeholder and three published guides.
- **Pure domain core.** `src/core/` implements `rbac.ts`, `state-machine.ts`, `dose-machine.ts`, `idempotency.ts`, `claim-policy.ts`, and `errors.ts`.
- **Unit tests.** 13 Vitest unit tests pass across three files under `tests/unit/`.
- **Shell.** `src/app/api/v1/health/route.ts` serves `/api/v1/health`, and `public/manifest.webmanifest` and `public/sw.js` provide the PWA skeleton.

## Master status table

| Sprint | Phase | Requirement IDs | Demoable outcome | Planned | Implemented | Tested |
| --- | --- | --- | --- | --- | --- | --- |
| Week 1 | P0 | FR-1, FR-8 | Login, register, session RBAC, append-only audit writer, role shell | Yes | Done | Verified (17 unit, 3 integration, live HTTP) |
| Week 2 | P0 | FR-2 | Patient profiles, BHW walk-in registration, and claim-code linking | Yes | Done | Verified (19 unit, 6 integration, live HTTP) |
| Week 3 | P0 | FR-3 (P0) | Lost prescription search, referral logging, and PDF prescription export | Yes | Done | Verified (21 unit, 9 integration) |
| Week 4 | P0 | FR-4 | Professional availability slots and full appointment lifecycle | Yes | Done | Verified (21 unit, 12 integration) |
| Week 5 | P0 | FR-5 | Clinical consultations, vitals entry, and prescription issuance | Yes | Done | Verified (21 unit, 14 integration) |
| Week 6 | P0 | FR-6 (P0) | Medication schedule, in-app reminder dispatcher, and dose adherence | Yes | Done | Verified (24 unit, 16 integration) |
| Week 7 | P0 | FR-7 | Educational resources catalog and staff/admin authoring | Yes | Done | Verified (24 unit, 17 integration) |
| Week 8 | P0 | FR-8 | Admin user management, system operations health, and audit log viewer | Yes | Done | Verified (24 unit, 18 integration) |
| Week 9 | P0 | FR-1 to FR-8 | P0 cross-flow integration, accessibility, and RBAC hardening | Yes | Done | Verified (24 unit, 20 integration, build) |
| Week 10 | P1 | FR-6 (P1) | Web Push (VAPID), email (SMTP/Mailpit) reminders, and worker loop | Yes | Done | Verified (24 unit, 21 integration, Mailpit SMTP) |
| Week 11 | P1 | FR-3 (P1) | Printed prescription QR codes and verification endpoint | Yes | Done | Verified (24 unit, 22 integration) |
| Week 12 | P1 | FR-9 | PWA offline read-only cache with IndexedDB and logout wipe | Yes | Done | Verified (26 unit, build) |
| Week 13 | P1 | FR-6 (P1) | Patient adherence summary metrics and NFR performance checks | Yes | Done | Verified (26 unit, 23 integration, NFR bench) |
| Week 14 | P1 | FR-1 to FR-9 | Full Playwright E2E regression suite and release readiness | Yes | Done | Verified (26 unit, 23 integration, 5 E2E, NFR bench) |

## P0 core MVP sprints (Weeks 1 to 9)

### Week 1. Authentication, RBAC session boundary, and role shell

- **Requirements.** `FR-1`, `FR-8` (append-only `AuditLog` foundation).
- **Dependencies.** Baseline `0.1.0` schema and `src/core/auth/rbac.ts`.
- **Implementation.**
  - Run the initial Prisma migration and seed active demo accounts for `CITIZEN`, `BHW`, `PROFESSIONAL`, and `ADMIN`, plus one linked sample `PatientProfile`.
  - Implement Argon2id password hashing and HTTP-only cookie session management (`src/modules/auth/`).
  - Implement the append-only `recordAuditEvent` helper (`src/modules/audit/service.ts`).
  - Expose `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, and `GET /api/v1/auth/me`.
  - Build login, citizen registration, and role-protected workspace shell pages (`/citizen`, `/bhw`, `/professional`, `/admin`).
- **Validation and security.** Reject deactivated users and unauthenticated requests with `401`, enforce server-side session lookup via `requireSession()`, validate payloads with Zod, and omit `passwordHash` from all responses.
- **Demoable outcome.** Each seeded role logs in to its protected workspace, citizens self-register, and auth events appear in `AuditLog`.
- **Acceptance criteria.** See `FR-1` in [PRD.md](file:///home/rem/project/healthcare-assistant/docs/PRD.md#L64-L75) and Section 5.1 in [SPEC.md](file:///home/rem/project/healthcare-assistant/docs/SPEC.md#L174-L179).

### Week 2. Patient profiles, walk-in registration, and claim-code linking

- **Requirements.** `FR-2`.
- **Dependencies.** Week 1 session authentication, `AuditLog` writer, and `src/core/patients/claim-policy.ts`.
- **Implementation.**
  - Build `src/modules/patients/` for walk-in registration (`POST /api/v1/patients`), patient detail/update (`GET/PATCH /api/v1/patients/:id`), claim-code regeneration (`POST /api/v1/patients/:id/claim-code`), and citizen claiming (`POST /api/v1/patients/claim`).
  - Hash one-time claim codes with a 7-day expiry and run claim binding inside a Prisma transaction.
  - Add BHW walk-in registration UI and citizen claim-code UI.
- **Validation and security.** Enforce `CITIZEN` ownership checks, restrict walk-in creation and code generation to `BHW`, and log `PATIENT_CREATED`, `PATIENT_RECORD_VIEWED`, `PATIENT_RECORD_UPDATED`, `CLAIM_CODE_ISSUED`, and `PATIENT_CLAIMED`.
- **Demoable outcome.** A BHW registers a walk-in patient and issues an 8-character claim code, then a citizen uses it to bind the record to their account.
- **Acceptance criteria.** See `FR-2` in [PRD.md](file:///home/rem/project/healthcare-assistant/docs/PRD.md#L76-L87) and Section 3.3 and 5.2 in [SPEC.md](file:///home/rem/project/healthcare-assistant/docs/SPEC.md#L123-L137).

### Week 3. Lost prescription search, referral logging, and PDF export (Case 1)

- **Requirements.** `FR-3` (P0 scope).
- **Dependencies.** Week 2 patient records and audit logging.
- **Implementation.**
  - Implement `GET /api/v1/patients?q=...` search by `patientCode`, full name, or birth date (`BHW`, `PROFESSIONAL`).
  - Implement `POST /api/v1/referrals` for walk-in or patient referrals.
  - Implement `GET /api/v1/prescriptions`, `GET /api/v1/prescriptions/:id`, and `GET /api/v1/prescriptions/:id/pdf` (`src/lib/pdf.ts`) returning `application/pdf`.
  - Build BHW patient search, referral form, and prescription PDF download UI.
- **Validation and security.** Log `PATIENT_RECORD_VIEWED` on patient reads and `PRESCRIPTION_PDF_EXPORTED` on PDF downloads, and reject cross-patient citizen PDF requests with `403`.
- **Demoable outcome.** A BHW locates a patient by code or name, exports a printable PDF prescription copy, or logs a referral when no record exists.
- **Acceptance criteria.** See `FR-3` in [PRD.md](file:///home/rem/project/healthcare-assistant/docs/PRD.md#L88-L100) and Section 5.2 and 5.4 in [SPEC.md](file:///home/rem/project/healthcare-assistant/docs/SPEC.md#L180-L203).

### Week 4. Availability slots and full appointment lifecycle (Case 4 part 1)

- **Requirements.** `FR-4`.
- **Dependencies.** Week 1 RBAC, Week 2 patient profiles, and `src/core/appointments/state-machine.ts`.
- **Implementation.**
  - Implement `GET /api/v1/slots`, `POST /api/v1/slots`, and `DELETE /api/v1/slots/:id` for `PROFESSIONAL` slot management.
  - Implement `GET /api/v1/appointments`, `POST /api/v1/appointments`, and `PATCH /api/v1/appointments/:id/transition`.
  - Reserve `slotId` transactionally on booking and release slots when transitioning to `CANCELLED`, `NO_SHOW`, or `RESCHEDULED`.
  - Emit `APPOINTMENT_UPDATE` in-app notifications when appointments are confirmed, rescheduled, or cancelled.
  - Build slot management UI for professionals and appointment booking/management UI for citizens and staff.
- **Validation and security.** Return `409 Conflict` on double-booking and `422 Unprocessable Entity` on invalid state transitions.
- **Demoable outcome.** A professional publishes open slots, a citizen requests a slot, and staff confirm, reschedule, or cancel it through the state machine.
- **Acceptance criteria.** See `FR-4` in [PRD.md](file:///home/rem/project/healthcare-assistant/docs/PRD.md#L101-L113) and Section 3.1 and 5.3 in [SPEC.md](file:///home/rem/project/healthcare-assistant/docs/SPEC.md#L79-L103).

### Week 5. Clinical consultations, vitals, and prescription issuance (Case 4 part 2)

- **Requirements.** `FR-5`.
- **Dependencies.** Week 3 prescription read/PDF modules and Week 4 appointment workflow.
- **Implementation.**
  - Implement `POST /api/v1/consultations` and `PATCH /api/v1/prescriptions/:id` (`src/modules/consultations/` and `src/modules/prescriptions/`).
  - Record structured vitals, `chiefComplaint`, `diagnosis`, `clinicalNotes`, and optional linked `Prescription` with `PrescriptionItem` schedules.
  - Transition linked appointments to `COMPLETED` inside the same transaction when the consultation finishes.
  - Build the professional consultation workspace surfacing patient allergies and chronic conditions prominently.
- **Validation and security.** Restrict consultation creation and prescription issuance/revocation to `PROFESSIONAL`, validate vitals ranges with Zod, and log `CONSULTATION_CREATED` and `PRESCRIPTION_ISSUED`.
- **Demoable outcome.** A professional completes an `IN_PROGRESS` appointment, records vitals and diagnosis, and issues a prescription with reminder schedules.
- **Acceptance criteria.** See `FR-5` in [PRD.md](file:///home/rem/project/healthcare-assistant/docs/PRD.md#L114-L126) and Section 5.4 in [SPEC.md](file:///home/rem/project/healthcare-assistant/docs/SPEC.md#L196-L203).

### Week 6. Medication schedule, in-app reminders, and dose adherence (Case 2)

- **Requirements.** `FR-6` (P0 scope).
- **Dependencies.** Week 5 prescription items and `src/core/medications/dose-machine.ts` and `idempotency.ts`.
- **Implementation.**
  - Implement `src/core/medications/schedule-calc.ts` for clinic-timezone (`Asia/Manila`) due-window calculations.
  - Implement `GET /api/v1/medications/schedule`, `POST /api/v1/doses/:id/log`, `GET /api/v1/notifications`, `PATCH /api/v1/notifications/:id/read`, and `POST /api/internal/reminders/dispatch`.
  - Use deterministic `idempotencyKey` constraints so repeated dispatcher runs never duplicate `MedicationDoseLog` or `Notification` rows.
  - Build the citizen medication timeline, dose action controls (`TAKEN`, `SKIPPED`, `SNOOZED`), and notification inbox badge.
- **Validation and security.** Protect `/api/internal/reminders/dispatch` with `X-Internal-Secret` (`INTERNAL_CRON_SECRET`) and restrict dose logging to the owning `CITIZEN`.
- **Demoable outcome.** Triggering the dispatcher creates due doses and in-app reminders idempotently, and a citizen logs doses as taken, skipped, or snoozed.
- **Acceptance criteria.** See `FR-6` in [PRD.md](file:///home/rem/project/healthcare-assistant/docs/PRD.md#L127-L141) and Section 3.2, 5.5, and 6 in [SPEC.md](file:///home/rem/project/healthcare-assistant/docs/SPEC.md#L224-L234).

### Week 7. Educational resources catalog and authoring (Case 3)

- **Requirements.** `FR-7`.
- **Dependencies.** Week 1 RBAC session checks and baseline seeded guides.
- **Implementation.**
  - Implement `GET /api/v1/resources`, `GET /api/v1/resources/:slug`, `POST /api/v1/resources`, and `PATCH /api/v1/resources/:id` (`src/modules/resources/`).
  - Build category filtering (`FIRST_AID`, `CPR`, `EMERGENCY_RESPONSE`, `GENERAL`), search, step-by-step guide viewer, and `ADMIN`/`PROFESSIONAL` editor UI.
- **Validation and security.** Allow `BHW` and `CITIZEN` to read published guides and return `403` on draft reads or write endpoints.
- **Demoable outcome.** Citizens and BHWs browse and read step-by-step emergency guides while professionals and admins publish or archive guides.
- **Acceptance criteria.** See `FR-7` in [PRD.md](file:///home/rem/project/healthcare-assistant/docs/PRD.md#L142-L152) and Section 5.6 in [SPEC.md](file:///home/rem/project/healthcare-assistant/docs/SPEC.md#L211-L215).

### Week 8. Admin user accounts, system operations health, and audit console (Case 5)

- **Requirements.** `FR-8`.
- **Dependencies.** Week 1 `AuditLog` writer and session revocation, plus Week 6 reminder dispatch metrics.
- **Implementation.**
  - Implement `GET/POST /api/v1/admin/users`, `PATCH /api/v1/admin/users/:id`, `GET /api/v1/admin/audit-logs`, and `GET /api/v1/admin/health` (`src/modules/admin/`).
  - Revoke active `Session` rows transactionally when deactivating a user account.
  - Build the Admin Console UI for user/role management, filterable audit logs, and system health metrics.
- **Validation and security.** Restrict all admin routes to `ADMIN`, record `ADMIN_USER_CREATED`, `ADMIN_USER_UPDATED`, `ADMIN_USER_ROLE_CHANGED`, and `ADMIN_USER_DEACTIVATED`, and expose zero update or delete APIs for `AuditLog`.
- **Demoable outcome.** An admin creates or deactivates an account, updates a role, inspects system health, and filters PHI and RBAC audit events.
- **Acceptance criteria.** See `FR-8` in [PRD.md](file:///home/rem/project/healthcare-assistant/docs/PRD.md#L153-L164) and Section 5.7 in [SPEC.md](file:///home/rem/project/healthcare-assistant/docs/SPEC.md#L216-L221).

### Week 9. P0 cross-flow integration, accessibility, and RBAC hardening

- **Requirements.** `FR-1` to `FR-8`.
- **Dependencies.** Weeks 1 to 8 complete.
- **Implementation.**
  - Close any cross-flow UI gaps across the Citizen, BHW, Professional, and Admin workspaces.
  - Verify WCAG AA contrast on status badges, dose states, and allergy alerts across `360px` mobile and `1280px` desktop viewports.
  - Expand API integration tests to cover cross-role and cross-patient `403` denials across all P0 routes.
- **Validation and security.** Run `tsc --noEmit`, unit tests, full PostgreSQL integration tests, and `next build` with zero errors.
- **Demoable outcome.** All five core use-case flows operate end to end on a single clean database seed.
- **Acceptance criteria.** See Section 4 (P0) and Section 6 in [PRD.md](file:///home/rem/project/healthcare-assistant/docs/PRD.md#L55-L58).

## P1 polish and resilience sprints (Weeks 10 to 14)

### Week 10. Web Push (VAPID), email (SMTP/Mailpit) reminders, and worker loop

- **Requirements.** `FR-6` (P1 multi-channel scope).
- **Dependencies.** Week 6 reminder dispatcher and local Mailpit SMTP service.
- **Implementation.**
  - Implement `POST/DELETE /api/v1/push/subscribe`, `src/lib/web-push.ts`, `src/lib/mailer.ts`, and `scripts/reminder-worker.ts`.
  - Extend the dispatcher to send `WEB_PUSH` and `EMAIL` notifications using `(doseLogId, channel)` idempotency keys and record `SENT` or `FAILED` per channel.
  - Update `public/sw.js` to display incoming push notifications.
- **Validation and security.** Isolate channel failures so one failed push or email never blocks other users' reminders, and verify email delivery in Mailpit.
- **Demoable outcome.** Due medication reminders deliver simultaneously to the in-app inbox, subscribed browser push, and Mailpit SMTP.
- **Acceptance criteria.** See `FR-6` in [PRD.md](file:///home/rem/project/healthcare-assistant/docs/PRD.md#L127-L141) and Section 6 in [SPEC.md](file:///home/rem/project/healthcare-assistant/docs/SPEC.md#L224-L234).

### Week 11. Printed prescription QR verification

- **Requirements.** `FR-3` (P1 QR scope).
- **Dependencies.** Week 3 PDF prescription export.
- **Implementation.**
  - Embed a QR code linking to the prescription `referenceCode` verification route inside `src/lib/pdf.ts`.
  - Implement `GET /api/v1/prescriptions/verify/:referenceCode` and a verification view for staff and owning citizens.
- **Validation and security.** Restrict verification details to `BHW`, `PROFESSIONAL`, or the owning `CITIZEN`, and log verification lookups in `AuditLog`.
- **Demoable outcome.** Scanning or opening a printed prescription QR code confirms whether the prescription is `ACTIVE`, `COMPLETED`, or `REVOKED`.
- **Acceptance criteria.** See `FR-3` in [PRD.md](file:///home/rem/project/healthcare-assistant/docs/PRD.md#L88-L100) and Section 5.4 in [SPEC.md](file:///home/rem/project/healthcare-assistant/docs/SPEC.md#L202).

### Week 12. PWA offline read-only cache

- **Requirements.** `FR-9`.
- **Dependencies.** Week 6 medication schedule, Week 7 educational resources, and `public/sw.js`.
- **Implementation.**
  - Implement `src/lib/offline-cache.ts` (IndexedDB snapshot scoped to `session.userId` for active prescriptions and schedule).
  - Wipe IndexedDB snapshots on logout to prevent shared-device PHI leakage.
  - Add PWA app icons (`192x192`, `512x512`) and an `OFFLINE — Read-Only Mode` banner that disables mutating actions cleanly when offline.
- **Validation and security.** Never cache `POST/PATCH/DELETE` requests or admin/cross-patient routes in Service Worker Cache Storage.
- **Demoable outcome.** Going offline after visiting guides and medication schedules renders both views read-only without crashing.
- **Acceptance criteria.** See `FR-9` in [PRD.md](file:///home/rem/project/healthcare-assistant/docs/PRD.md#L165-L175) and Section 7 in [SPEC.md](file:///home/rem/project/healthcare-assistant/docs/SPEC.md#L237-L248).

### Week 13. Patient adherence summary metrics and NFR performance verification

- **Requirements.** `FR-6` (P1 adherence summaries), Section 6 NFRs.
- **Dependencies.** Week 6 dose logs and Week 10 multi-channel delivery.
- **Implementation.**
  - Surface 7-day and 30-day patient adherence summaries in `BHW` and `PROFESSIONAL` follow-up views.
  - Benchmark P95 query latency (`< 300ms`), PDF generation (`< 1.5s`), and clinic-scale reminder tick duration (`< 5s`) against PostgreSQL.
- **Validation and security.** Log `AuditLog` entries when staff view patient adherence summaries, and add indexes if any query exceeds budget.
- **Demoable outcome.** Staff inspect patient 7-day and 30-day adherence rates during follow-ups and benchmark outputs meet NFR targets.
- **Acceptance criteria.** See Section 6 in [PRD.md](file:///home/rem/project/healthcare-assistant/docs/PRD.md#L178-L186).

### Week 14. Playwright E2E regression suite and release readiness

- **Requirements.** `FR-1` to `FR-9` (Cases 1 to 5 plus offline PWA).
- **Dependencies.** Weeks 1 to 13 complete.
- **Implementation.**
  - Build Playwright headless Chromium specs (`tests/e2e/`) covering all five use-case flows and offline PWA behavior from [SPEC.md](file:///home/rem/project/healthcare-assistant/docs/SPEC.md#L257).
  - Verify clean `next build && next start` production run, database seed, and reminder worker execution.
- **Validation and security.** Confirm zero type errors, zero passing-test skips, and zero console/server errors across the full E2E run.
- **Demoable outcome.** Automated Playwright E2E suite passes all five core cases and offline PWA verification against the production build.
- **Acceptance criteria.** See Section 8 in [SPEC.md](file:///home/rem/project/healthcare-assistant/docs/SPEC.md#L251-L258).
