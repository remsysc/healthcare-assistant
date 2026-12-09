# Architecture Review: HealthCare Assistant

> **Date:** 2026-12-09 | **Companion Docs:** [ARCHITECTURE.md](./ARCHITECTURE.md) | [SPEC.md](./SPEC.md)
> **Scope:** Deepening opportunities prioritized by recent git churn, testability, and locality.

## Top Recommendation

**1. Deepen Appointment transitions and clinic-day clock** — Appointments is the repository's highest-churn domain, and deepening this module first fixes live correctness bugs (8:00 AM Manila queue resets and slot-capacity races) while delivering immediate in-process locality across five callers.

---

## Deepening Candidates

### 1. Deepen Appointment transitions and clinic-day clock
- **Strength:** `Strong` | **Category:** `in-process` | **ADR check:** Aligns with ADR-01 and ADR-06
- **Files:**
  - `src/modules/appointments/service.ts` (`153-174`, `272-372`, `410-418`, `529-620`)
  - `src/core/appointments/state-machine.ts`
  - `src/core/appointments/queue.ts`
  - `src/modules/consultations/service.ts` (`92-118`, `138-143`)
  - `src/core/medications/schedule-calc.ts` (`3`, `29-56`)
  - `src/app/page.tsx` (`41-56`)
  - `src/lib/mailer.ts` (`19-23`)
- **Problem:** Appointment transition rules split across four modules (`core/auth/rbac`, `core/appointments/state-machine`, inline role sets in `appointments/service`, and direct `tx.appointment.update` inside `consultations/service`), pre-mutation reads in `transitionAppointment` / `updateAvailabilitySlot` / `deleteAvailabilitySlot` sit outside transactions (TOCTOU), and `setUTCHours(0, 0, 0, 0)` in `assignNextQueueNumber` and `todayBounds` resets Manila clinic queues at 08:00 AM local time.
- **Solution:** Consolidate role-and-status transition planning into a pure core planner, move pre-mutation reads inside transactions, expose transactional completion from the Appointment module for Consultation, and extract one shared `Asia/Manila` Clinic Clock module used across all five callers.
- **Wins:**
  - Locality: transition bugs stay in one module
  - Leverage: one clinic clock serves 5 modules
  - Closes slot-capacity TOCTOU and 08:00 AM Manila queue split
  - Pure tests cover full role-transition matrix

---

### 2. Consolidate Notification delivery behind a transport seam
- **Strength:** `Strong` | **Category:** `ports & adapters` | **ADR check:** Aligns with ADR-04
- **Files:**
  - `src/modules/reminders/service.ts` (`233-558`)
  - `src/modules/notifications/service.ts` (`8-39`)
  - `src/modules/push/service.ts`
  - `src/lib/mailer.ts`
  - `src/lib/web-push.ts`
  - `src/core/medications/idempotency.ts` (`14-23`)
  - `tests/integration/multi-channel-reminders.test.ts` & `tests/integration/reminders.test.ts`
- **Problem:** `dispatchDueReminders` (325 lines) triplicates `QUEUED -> deliver -> SENT | FAILED` + P2002 deduplication across `IN_APP`, `EMAIL`, and `WEB_PUSH`, bypasses the Notification and Push modules to write tables directly, hard-wires SMTP/VAPID I/O (leaving Web Push success, multi-device partial delivery, and 404/410 subscription pruning untested), and leaves `calculateAdherenceRate` unused.
- **Solution:** Make Notification Delivery own idempotent outbox persistence, Manila-formatted appointment alerts, and dead-subscription pruning behind one Transport seam with production (`mailer` + `web-push`) and in-memory test adapters; shrink `reminders` to schedule calculation, dose logging, adherence, and due-dose intents.
- **Wins:**
  - Two real adapters justify the seam
  - Locality: one outbox state machine
  - Tests prove push delivery and 404/410 pruning deterministically
  - Delete unused `calculateAdherenceRate` duplicate

---

### 3. Consolidate Patient & Prescription provisioning and conflict retries
- **Strength:** `Strong` | **Category:** `in-process` | **ADR check:** Strengthens ADR-01 and ADR-05
- **Files:**
  - `src/modules/patients/code-generator.ts` (`40-56`)
  - `src/modules/prescriptions/code-generator.ts`
  - `src/modules/patients/service.ts` (`50-112`)
  - `src/modules/prescriptions/service.ts`
  - `src/modules/auth/service.ts` (`62-93`, `114-122`)
  - `src/modules/consultations/service.ts` (`159-200`)
- **Problem:** Auth and Consultation bypass Patient and Prescription modules via shallow code-generator files without P2002 retry loops (so concurrent prescription issuance can 500 and `patientCode` collisions misreport as duplicate email), while five unrelated modules import generic `isUniqueConstraintError` from `patients/code-generator.ts`.
- **Solution:** Move `isUniqueConstraintError` + a shared retry helper into `src/lib/db.ts` (or `src/lib/db-errors.ts`), delete standalone `src/modules/prescriptions/code-generator.ts`, and fold sequential code allocation, retry, and audit writes into transactional helpers on the Patient and Prescription modules.
- **Wins:**
  - Delete shallow `prescriptions/code-generator` module
  - Severs 4 cross-module imports into Patients
  - Locality: code collision retry lives inside owners
  - Fixes concurrent prescription 500 and email misattribution

---

### 4. Deepen Patient ownership scoping
- **Strength:** `Worth exploring` | **Category:** `in-process` | **ADR check:** Preserves `AGENTS.md` `@/modules/patients/scope` rule
- **Files:**
  - `src/core/auth/rbac.ts` (`140-179`)
  - `src/modules/patients/scope.ts`
  - `src/modules/patients/service.ts`, `src/modules/prescriptions/service.ts`, `src/modules/reminders/service.ts`, `src/modules/appointments/service.ts`, `src/modules/consultations/service.ts`, `src/modules/referrals/service.ts`
  - `tests/unit/patient-scope.test.ts`
- **Problem:** Patient scoping stops halfway at list queries, forcing six single-record PHI functions to repeat fragile two-step `if (actor.role !== "CITIZEN") assertAuthorized(...)` checks, leaving `reminders` to hand-roll staff `patientId` lookups, and forcing the sole `vi.mock("@/lib/db")` inside `tests/unit/`.
- **Solution:** Extract pure role-capability and scope evaluation into `src/core/auth/` and absorb single-record ownership guards and staff target resolution into `src/modules/patients/scope.ts`.
- **Wins:**
  - Interface shrinks across 10 PHI call sites
  - Delete last `vi.mock` from pure tests
  - Leverage: uniform 403-before-404 enforcement

---

### 5. Consolidate Appointment UI state and client transport
- **Strength:** `Worth exploring` | **Category:** `in-process` | **ADR check:** Restores ADR-01 pure core seam
- **Files:**
  - `src/components/appointments/bhw-appointments-panel.tsx` (`50-95`)
  - `src/components/appointments/professional-slots-and-appointments.tsx` (`57-65`, `123`, `256`)
  - `src/components/appointments/citizen-appointments-panel.tsx`
  - `src/components/consultations/professional-consultation-panel.tsx` (`109`, `285`)
  - `src/components/clinic-board/clinic-board-manager.tsx` (`134-165`)
  - `src/core/clinic-board/registry.ts` (`39-87`)
- **Problem:** Three 420–771 LOC appointment panels duplicate fetch plumbing, DTOs, and divergent status badge maps; `BhwAppointmentsPanel` keeps stale `initialPatients` state after walk-in refreshes; Professional panels sync via untyped `window` events; and `src/core/clinic-board/registry.ts` leaks Tailwind classes into pure core.
- **Solution:** Introduce one typed Client Transport module (`src/lib/api-client.ts`), unify appointment DTOs, status/priority badges, and reschedule controls, replace untyped window events and fix BHW `initialPatients` sync, and move Tailwind badge classes out of `src/core/`.
- **Wins:**
  - Leverage: one transport handles 50+ calls
  - Fixes stale BHW patient dropdown bug
  - Restores pure core seam (ADR-01)
  - Eliminates status badge drift across roles

---

### 6. Consolidate integration test harness and Clinic Board coverage
- **Strength:** `Worth exploring` (`Strong` for harness) | **Category:** `local-substitutable` | **ADR check:** Respects `AGENTS.md` `vitest.integration.config.ts` DB env rule
- **Files:**
  - `tests/integration/*.test.ts` (12 files)
  - `tests/integration/rbac-matrix.test.ts`
  - `src/modules/stock/service.ts`
  - `src/modules/advisories/service.ts`
- **Problem:** Twelve integration suites duplicate `cookieJar`, `next/headers` mocks, Argon2id hashing per test, and drifting `TRUNCATE` lists (0/12 reset `ClinicStockItem` or `HealthAdvisory`), while Stock and Health Advisory RBAC have zero integration test coverage.
- **Solution:** Extract `tests/integration/harness.ts` owning full-schema database reset, cached password hash fixtures, and `actAs`/`clearSession` helpers, then add Stock and Health Advisory integration and RBAC tests.
- **Wins:**
  - Leverage: 1 reset covers every schema table
  - Faster suites via cached Argon2id fixture
  - Closes Clinic Board RBAC test gap

---

## Well-Factored Areas (Leave Alone)

- `src/app/api/v1/**` + `src/lib/api-response.ts`: consistently thin route handlers delegating directly to modules and one shared error mapper.
- `src/modules/auth/password.ts` & `src/modules/auth/session.ts`: deep, cohesive Argon2id and DB-session implementations.
- `src/lib/pdf.ts`: self-contained server-side PDF/QR renderer behind a pure data-in / `Uint8Array`-out seam.
- `src/modules/audit/service.ts`: narrow append-only audit writer.
- `src/core/medications/dose-machine.ts`, `src/core/patients/claim-policy.ts`, `src/core/pwa/cache-policy.ts`, `src/lib/offline-cache.ts`: tight interfaces with direct test coverage.
