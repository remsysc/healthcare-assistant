# Changelog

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
