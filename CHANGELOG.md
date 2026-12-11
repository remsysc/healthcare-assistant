# Changelog

## 1.1.2

- Removed `docs/SPEC.md` and `docs/ARCHITECTURE_REVIEW.md` and cleaned up all live documentation links across `README.md`, `docs/PRD.md`, `docs/ARCHITECTURE.md`, and `docs/SPRINTS.md`.
- Updated `docs/PRD.md` to document Clinic Board (`FR-10`, medicine/vaccine availability status and public health advisories) and clarify the qualitative status board boundary against pharmacy inventory counting.
- Synced `docs/ARCHITECTURE.md` directory tree and cross-cutting concerns with the current implementation (`clinic-clock`, `patient-scope`, `clinic-board`, `notifications/transport`, `api-client`, `db-errors`, top-level `/resources`, and E2E Cases 1–6).

## 1.1.1

- Added shared `Asia/Manila` clinic clock (`src/core/time/clinic-clock.ts`), consolidated pure appointment transition planning, moved pre-mutation slot and appointment reads inside transactions (fixing 08:00 AM Manila queue resets and slot-capacity TOCTOU races), and exposed transactional appointment completion for consultations.
- Consolidated multi-channel reminder delivery behind a `NotificationTransport` seam (`src/modules/notifications/transport.ts`) and `src/modules/notifications/service.ts` with idempotent outbox persistence, deterministic Web Push 404/410 subscription pruning, and removal of unused `calculateAdherenceRate`.
- Added shared Prisma unique-constraint retry helpers (`src/lib/db-errors.ts`), removed standalone `src/modules/prescriptions/code-generator.ts`, and folded sequential code allocation, P2002 retries, and audit writes into transactional helpers in Patients and Prescriptions.
- Extracted pure patient ownership policy (`src/core/auth/patient-scope.ts`) and unified single-record PHI ownership guards and staff target resolution in `src/modules/patients/scope.ts`.
- Introduced a shared typed client API transport (`src/lib/api-client.ts`), unified appointment DTOs, badges, and reschedule controls, replaced untyped `window` events with React-managed workspace state, fixed stale BHW patient dropdown state, and moved Tailwind classes out of `src/core/clinic-board/registry.ts` into `src/components/clinic-board/styles.ts`.
- Consolidated integration tests onto a shared harness (`tests/integration/harness.ts`, `tests/integration/setup.ts`) with full-schema database resets, cached Argon2id fixture hashing, and new Clinic Board stock/advisory integration and RBAC coverage.

## 1.1.0

- Upgraded `AvailabilitySlot` to flexible multi-capacity clinic session blocks (`capacity`, `bookedCount`, `allowWalkIns`, `label`) with shift splitting (`blockMinutes`), multi-day publishing (`repeatDays`), live capacity editing (`PATCH /api/v1/slots/:id`), and default hiding of ended sessions.
- Added real clinic queue support on `Appointment` (`QueuePriority`, daily `queueNumber`, `arrivedAt` check-in, `isWalkIn`), pure priority-and-arrival sorting (`src/core/appointments/queue.ts`), and scoped queue queries (`?scope=queue&mine=true`).
- Enabled slot-optional BHW walk-in booking with live patient search, staff rescheduling with cross-doctor `professionalId` synchronization, `IN_PROGRESS` return-to-queue, and `NO_SHOW` reinstatement.
- Updated `docs/SPEC.md`, `docs/PRD.md`, and `docs/ARCHITECTURE.md` and expanded unit (30 passing) and PostgreSQL integration (24 passing) test suites.

## 1.0.0

- Completed all 14 P0 and P1 vertical sprints matching `docs/PRD.md`, `docs/SPEC.md`, and `docs/ARCHITECTURE.md`.
- Implemented patient search, referrals, printable PDF prescriptions with embedded QR verification codes, availability slots, full appointment lifecycle, clinical consultations with vitals, and e-prescription issuance.
- Added clinic-timezone (`Asia/Manila`) medication schedule, idempotent reminder dispatcher, In-App inbox, Mailpit SMTP email delivery, Web Push (VAPID) notifications, and `scripts/reminder-worker.ts`.
- Added Educational Resources catalog and authoring, Admin user governance with session revocation, append-only AuditLog viewer, System Operations Health, staff 7d/30d adherence summaries, and PWA offline read-only cache with IndexedDB logout wipe.
- Verified with 26 Vitest unit tests, 23 PostgreSQL integration tests, NFR performance benchmarks, and 5 Playwright Chromium E2E regression specs.

## 0.1.0

- Initial modular monolith skeleton matching `docs/PRD.md`, `docs/SPEC.md`, and `docs/ARCHITECTURE.md`.
- Complete 14-model Prisma schema (`prisma/schema.prisma`) and baseline educational resource seed (`prisma/seed.ts`).
- Pure domain core (`src/core/`) for RBAC, appointment lifecycle, medication dose adherence, idempotency keys, and walk-in claim validation with Vitest unit tests.
- Thin Next.js App Router shell (`src/app/`) with `/api/v1/health` and PWA manifest/service worker skeleton.
