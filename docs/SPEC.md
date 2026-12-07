# Technical Specification (SPEC): HealthCare Assistant App

> **Companion Docs:** [PRD.md](file:///home/rem/project/healthcare-assistant/docs/PRD.md) | [ARCHITECTURE.md](file:///home/rem/project/healthcare-assistant/docs/ARCHITECTURE.md)
> **Scope:** Single Barangay Health Center — TypeScript Modular Monolith

---

## 1. Technology Stack & Runtime Choices

| Layer | Choice | Purpose & Rationale |
| --- | --- | --- |
| **Framework & UI** | Next.js (App Router, TypeScript `strict: true`), Tailwind CSS, Lucide Icons | Single full-stack deployable for UI pages, Server Actions, and REST Route Handlers; compact icon-first UI. |
| **Database & ORM** | PostgreSQL 16 + Prisma ORM | ACID transactions for slot booking and claim-code linking; strong schema typing and migrations. |
| **Authentication** | Session table + HTTP-only cookies (`SameSite=Lax`), Argon2id (Node built-in `node:crypto`) | Explicit server-side session revocation when an Admin deactivates an account; zero JWT revocation gaps. |
| **Validation** | `zod` | Strict runtime schema validation at every HTTP Route Handler, Server Action, and env config boundary. |
| **PDF Generation** | `pdf-lib` (or `@react-pdf/renderer`) + `qrcode` | Deterministic server-side `application/pdf` generation for lost prescription retrieval (Case 1) with QR verification payload. |
| **Notifications** | In-App DB Inbox + `web-push` (VAPID) + `nodemailer` (SMTP / Mailpit in dev) | Multi-channel medication reminders and appointment alerts with zero paid SMS dependencies. |
| **PWA & Offline** | Custom Service Worker (`public/sw.js`) or `@serwist/next` + `idb` (IndexedDB) | App shell precache, stale-while-revalidate for Educational Resources, and offline read-only cache for active prescriptions. |
| **Testing** | Vitest + Testing Library + Playwright | Pure domain unit tests, PostgreSQL-backed API integration tests, and browser E2E verification across Cases 1–5. |
| **Local Infra** | Podman Compose / Docker Compose (`postgres:16-alpine`, `mailpit`) | Reproducible local database and email inspection without external services. |

---

## 2. Domain Model & Entity-Relationship Diagram

### 2.1 Entity-Relationship Diagram

```mermaid
erDiagram
    User ||--o| PatientProfile : "links to"
    User ||--o{ Session : "holds"
    User ||--o{ AvailabilitySlot : "defines (Professional)"
    User ||--o{ Appointment : "attends (Professional)"
    User ||--o{ Consultation : "conducts (Professional)"
    User ||--o{ Prescription : "issues (Professional)"
    User ||--o{ Notification : "receives"
    User ||--o{ PushSubscription : "registers"
    User ||--o{ EducationalResource : "authors"
    User ||--o{ AuditLog : "acts in"

    PatientProfile ||--o{ Appointment : "books"
    PatientProfile ||--o{ Consultation : "has"
    PatientProfile ||--o{ Referral : "receives"
    PatientProfile ||--o{ Prescription : "owns"
    PatientProfile ||--o{ MedicationDoseLog : "tracks"

    AvailabilitySlot ||--o| Appointment : "reserves"
    Appointment ||--o| Consultation : "results in"
    Consultation ||--o{ Prescription : "produces"
    Prescription ||--|{ PrescriptionItem : "contains"
    PrescriptionItem ||--o{ MedicationDoseLog : "schedules"
```

### 2.2 Table Definitions & Key Constraints

| Entity | Key Columns | Constraints & Indexes |
| --- | --- | --- |
| `User` | `id` (UUID), `email`, `passwordHash`, `fullName`, `role` (`CITIZEN` \| `BHW` \| `PROFESSIONAL` \| `ADMIN`), `status` (`ACTIVE` \| `DEACTIVATED`), `createdAt`, `updatedAt` | `UNIQUE(email)`; `INDEX(role, status)` |
| `Session` | `id` (hashed token), `userId`, `expiresAt`, `createdAt` | `FK(userId -> User.id)` ON DELETE CASCADE; `INDEX(userId)` |
| `PatientProfile` | `id`, `userId` (nullable), `patientCode`, `fullName`, `birthDate`, `sex`, `phone`, `address`, `bloodType`, `allergies` (text/array), `chronicConditions` (text/array), `emergencyContactName`, `emergencyContactPhone`, `claimCodeHash` (nullable), `claimCodeExpiresAt` (nullable), `createdById`, `createdAt`, `updatedAt` | `UNIQUE(userId)` (nullable); `UNIQUE(patientCode)`; `INDEX(fullName, birthDate)` for Case 1 search |
| `AvailabilitySlot` | `id`, `professionalId`, `startTime`, `endTime`, `capacity` (int, default `1`), `bookedCount` (int, default `0`), `allowWalkIns` (bool, default `true`), `label` (nullable), `isBooked` (derived `bookedCount >= capacity`), `createdAt` | `FK(professionalId -> User.id)`; `INDEX(professionalId, startTime, isBooked)`; `INDEX(endTime, isBooked)`; check `endTime > startTime` and `bookedCount <= capacity` |
| `Appointment` | `id`, `patientId`, `professionalId`, `slotId` (nullable), `status`, `priority` (`NORMAL` \| `PRIORITY` \| `URGENT`), `queueNumber` (nullable int, daily sequence), `arrivedAt` (nullable), `isWalkIn` (bool), `reason`, `notes`, `scheduledAt`, `createdById`, `createdAt`, `updatedAt` | `INDEX(slotId)`; `INDEX(patientId, scheduledAt)`; `INDEX(professionalId, status, scheduledAt)`; `INDEX(scheduledAt, priority, arrivedAt)` |
| `Consultation` | `id`, `appointmentId` (nullable), `patientId`, `professionalId`, `bpSystolic`, `bpDiastolic`, `tempC`, `heartRate`, `weightKg`, `heightCm`, `chiefComplaint`, `diagnosis`, `clinicalNotes`, `createdAt` | `UNIQUE(appointmentId)` (nullable); `INDEX(patientId, createdAt)` |
| `Referral` | `id`, `patientId`, `createdById`, `reason`, `targetFacility`, `status` (`OPEN` \| `COMPLETED` \| `CANCELLED`), `createdAt`, `updatedAt` | `INDEX(patientId, status)` |
| `Prescription` | `id`, `referenceCode`, `consultationId` (nullable), `patientId`, `professionalId`, `status` (`ACTIVE` \| `COMPLETED` \| `REVOKED`), `issuedAt`, `expiresAt` (nullable), `notes` | `UNIQUE(referenceCode)` (e.g., `RX-2026-000142`); `INDEX(patientId, status, issuedAt)` |
| `PrescriptionItem` | `id`, `prescriptionId`, `medicationName`, `dosage`, `frequency`, `scheduleTimes` (`string[]`, `HH:mm` 24h local clinic time), `startDate`, `endDate` (nullable), `instructions`, `reminderEnabled` (bool) | `FK(prescriptionId -> Prescription.id)`; `INDEX(reminderEnabled, startDate, endDate)` |
| `MedicationDoseLog` | `id`, `prescriptionItemId`, `patientId`, `scheduledFor` (DateTime), `status` (`PENDING` \| `TAKEN` \| `SKIPPED` \| `SNOOZED`), `actedAt` (nullable), `snoozeUntil` (nullable), `createdAt` | `UNIQUE(prescriptionItemId, scheduledFor)`; `INDEX(patientId, scheduledFor, status)` |
| `Notification` | `id`, `userId`, `type` (`MEDICATION_REMINDER` \| `APPOINTMENT_UPDATE` \| `SYSTEM`), `channel` (`IN_APP` \| `WEB_PUSH` \| `EMAIL`), `title`, `body`, `payloadJson`, `status` (`QUEUED` \| `SENT` \| `FAILED` \| `READ`), `idempotencyKey`, `sentAt` (nullable), `readAt` (nullable), `createdAt` | `UNIQUE(idempotencyKey)`; `INDEX(userId, status, createdAt)` |
| `PushSubscription` | `id`, `userId`, `endpoint`, `p256dh`, `auth`, `createdAt` | `UNIQUE(endpoint)`; `INDEX(userId)` |
| `EducationalResource` | `id`, `slug`, `category` (`FIRST_AID` \| `CPR` \| `EMERGENCY_RESPONSE` \| `GENERAL`), `title`, `summary`, `stepsJson` (ordered step titles & instructions), `isPublished` (bool), `authorId`, `createdAt`, `updatedAt` | `UNIQUE(slug)`; `INDEX(category, isPublished)` |
| `AuditLog` | `id`, `actorId` (nullable for failed anon auth), `actorRole`, `action`, `resourceType`, `resourceId`, `metadataJson`, `ipAddress`, `createdAt` | Append-only (`INDEX(createdAt)`, `INDEX(actorId, createdAt)`, `INDEX(resourceType, resourceId)`) |

---

## 3. State Machines & Domain Invariants

All transitions below live in `src/core/` as pure TypeScript functions returning typed results or domain errors.

### 3.1 Appointment Lifecycle

```mermaid
stateDiagram-v2
    [*] --> REQUESTED : "Citizen or BHW requests"
    REQUESTED --> CONFIRMED : "Professional/BHW confirms"
    REQUESTED --> IN_PROGRESS : "Immediate walk-in start"
    REQUESTED --> CANCELLED : "Citizen/Staff cancels"
    REQUESTED --> RESCHEDULED : "New slot/time proposed"
    REQUESTED --> NO_SHOW : "Patient missed visit"
    RESCHEDULED --> CONFIRMED : "New slot confirmed"
    RESCHEDULED --> IN_PROGRESS : "Consultation started"
    RESCHEDULED --> CANCELLED : "Cancelled"
    RESCHEDULED --> NO_SHOW : "Patient missed slot"
    CONFIRMED --> IN_PROGRESS : "Consultation started"
    CONFIRMED --> RESCHEDULED : "Slot/time changed"
    CONFIRMED --> CANCELLED : "Cancelled"
    CONFIRMED --> NO_SHOW : "Patient missed slot"
    IN_PROGRESS --> COMPLETED : "Consultation saved"
    IN_PROGRESS --> CONFIRMED : "Returned to queue"
    IN_PROGRESS --> CANCELLED : "Patient left mid-visit"
    NO_SHOW --> CONFIRMED : "Late arrival reinstated"
    NO_SHOW --> RESCHEDULED : "Late arrival rescheduled"
    COMPLETED --> [*]
    CANCELLED --> [*]
```

**Invariants:**
- Terminal states (`COMPLETED`, `CANCELLED`) allow zero outgoing transitions.
- Moving out of a reserved `AvailabilitySlot` via `CANCELLED`, `NO_SHOW`, or `RESCHEDULED` atomically decrements `bookedCount`, recomputes `isBooked = (bookedCount >= capacity)`, and clears or swaps `slotId`.
- Rescheduling into a `newSlotId` belonging to another `PROFESSIONAL` atomically updates `Appointment.professionalId` to match the target session.
- `IN_PROGRESS -> COMPLETED` requires an associated `Consultation` record.
- Active clinic queue ordering (`src/core/appointments/queue.ts`) sorts `IN_PROGRESS` first, then `priority` (`URGENT` > `PRIORITY` > `NORMAL`), then checked-in patients (`arrivedAt` ascending), then `scheduledAt` and `queueNumber`.

### 3.2 Medication Dose Lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING : "Generated by Reminder Service"
    PENDING --> TAKEN : "Patient marks taken"
    PENDING --> SKIPPED : "Patient marks skipped"
    PENDING --> SNOOZED : "Patient snoozes (+15/+30/+60m)"
    SNOOZED --> TAKEN : "Patient marks taken"
    SNOOZED --> SKIPPED : "Patient marks skipped"
    SNOOZED --> SNOOZED : "Re-snooze"
    TAKEN --> [*]
    SKIPPED --> [*]
```

**Invariants:**
- `TAKEN` and `SKIPPED` are terminal for that scheduled dose instance and record `actedAt`.
- `SNOOZED` requires `snoozeUntil > now` and schedules a follow-up reminder on the next tick.

### 3.3 Walk-In Patient Record Claiming

```mermaid
stateDiagram-v2
    [*] --> UNCLAIMED : "BHW creates walk-in profile (userId = null)"
    UNCLAIMED --> CLAIM_CODE_ACTIVE : "BHW generates 8-char code (hashed, 7d TTL)"
    CLAIM_CODE_ACTIVE --> CLAIM_CODE_ACTIVE : "BHW regenerates code (overwrites hash)"
    CLAIM_CODE_ACTIVE --> CLAIMED : "Citizen verifies patientCode + code"
    CLAIMED --> [*]
```

**Invariants:**
- Only profiles with `userId === null` can be claimed.
- Claiming executes inside a DB transaction: verifies `claimCodeHash`, verifies `claimCodeExpiresAt > now`, verifies the claiming `User` has role `CITIZEN` and no existing `PatientProfile`, sets `userId`, clears `claimCodeHash` and `claimCodeExpiresAt`, and writes an `AuditLog` entry.

---

## 4. RBAC Permission Matrix

Row-level rule: `CITIZEN` may only read/mutate records where `patient.userId === session.userId`. Staff (`BHW`, `PROFESSIONAL`) access to any patient PHI triggers a mandatory `AuditLog` write.

| Resource / Action | `CITIZEN` | `BHW` | `PROFESSIONAL` | `ADMIN` |
| --- | --- | --- | --- | --- |
| **Own User / Notifications / Push Sub** | Read, Update | Read, Update | Read, Update | Read, Update |
| **Patient Profile (Create Walk-In / Claim Code)** | Claim own | Create, Regenerate Claim Code | View | View |
| **Patient Profile & Clinical Profile (Read / Update)** | Own only | All patients (audited) | All patients (audited) | Metadata only (no clinical editing) |
| **Referrals** | View own | Create, View, Update | Create, View, Update | View |
| **Availability Slots** | View open slots | View open slots | CRUD own slots | View |
| **Appointments** | Request, Reschedule/Cancel own | Request, Confirm, Reschedule, Cancel, No-Show | Confirm, Start, Complete, Reschedule, Cancel, No-Show | View |
| **Consultations & Vitals** | View own | View (audited) | Create, View (audited) | None (metadata in AuditLog only) |
| **Prescriptions & PDF Copy** | View & PDF own | Search, View & PDF (audited) | Issue, Update, Revoke, View & PDF (audited) | None |
| **Medication Schedule & Dose Adherence** | View & Log own | View patient summary (audited) | View patient summary (audited) | None |
| **Educational Resources** | Read published | Read published | Read, Create, Update, Publish/Archive | Read, Create, Update, Publish/Archive |
| **Users, Roles & System Ops / Audit Logs** | None | None | None | Full Admin Console |

---

## 5. API Contract (`/api/v1/...`)

All endpoints validate input with `zod` and return JSON using a standard error envelope:
```json
{
  "error": {
    "code": "FORBIDDEN",
    "message": "Human-readable explanation",
    "details": {}
  }
}
```
Standard HTTP codes: `200`, `201`, `400` (validation), `401` (unauthenticated), `403` (forbidden), `404` (not found), `409` (conflict/double-book), `422` (invalid state transition).

### 5.1 Auth & Session
- `POST /api/v1/auth/register` — Register `CITIZEN` account; optionally create initial `PatientProfile`.
- `POST /api/v1/auth/login` — Authenticate email + password, set HTTP-only session cookie.
- `POST /api/v1/auth/logout` — Revoke session row and clear cookie.
- `GET /api/v1/auth/me` — Return current user, role, and linked `patientProfile` (if any).

### 5.2 Patients, Clinical Profiles & Referrals (Case 1 + Walk-in Claim)
- `GET /api/v1/patients?q=...` — (`BHW`, `PROFESSIONAL`) Search patients by `patientCode`, name, or birth date. Logs search/view in `AuditLog`.
- `POST /api/v1/patients` — (`BHW`) Register walk-in patient + clinical profile; returns profile and initial one-time `claimCode` (plaintext returned once, stored hashed).
- `GET /api/v1/patients/:id` — (`CITIZEN` own, `BHW`, `PROFESSIONAL`) Retrieve patient profile, clinical profile, consultations, prescriptions, and referrals; logs `PATIENT_RECORD_VIEWED`.
- `PATCH /api/v1/patients/:id` — (`CITIZEN` own contact/emergency fields, `BHW`, `PROFESSIONAL`) Update demographics/clinical profile; logs `PATIENT_RECORD_UPDATED`.
- `POST /api/v1/patients/:id/claim-code` — (`BHW`) Regenerate one-time claim code; logs `CLAIM_CODE_ISSUED`.
- `POST /api/v1/patients/claim` — (`CITIZEN`) Body `{ patientCode, claimCode }` binds walk-in profile to authenticated user.
- `POST /api/v1/referrals` — (`BHW`, `PROFESSIONAL`) Log referral for patient or walk-in case.

### 5.3 Appointments, Session Blocks & Clinic Queue (Case 4)
- `GET /api/v1/slots?from=...&to=...&includePast=true` — List upcoming open session blocks with `capacity`, `bookedCount`, `remainingCapacity`, `allowWalkIns`, and `label` (hides ended sessions by default).
- `POST /api/v1/slots` — (`PROFESSIONAL`) Create a single session block or bulk-generate blocks across `blockMinutes` and `repeatDays` (1 to 14).
- `PATCH /api/v1/slots/:id` — (`PROFESSIONAL`) Adjust own session `capacity` (`>= bookedCount`), `label`, `allowWalkIns`, or time window (when `bookedCount === 0`).
- `DELETE /api/v1/slots/:id` — (`PROFESSIONAL`) Delete own session block when `bookedCount === 0`.
- `GET /api/v1/appointments?scope=queue&mine=true` — List appointments scoped by role; `scope=queue` returns active queue statuses sorted by `IN_PROGRESS`, `priority`, `arrivedAt`, `scheduledAt`, and `queueNumber`.
- `POST /api/v1/appointments` — (`CITIZEN`, `BHW`) Request a session-backed or slot-optional walk-in appointment; atomically increments `bookedCount` when `slotId` is supplied, assigns a daily `queueNumber`, and supports staff `priority`, `isWalkIn`, and `checkInNow`.
- `PATCH /api/v1/appointments/:id/transition` — Transition appointment status and/or update staff queue metadata (`priority`, `checkIn`), syncing `professionalId` when rescheduling across clinicians.

### 5.4 Consultations & Prescriptions (Cases 1 & 4)
- `POST /api/v1/consultations` — (`PROFESSIONAL`) Create consultation (vitals, chief complaint, diagnosis, notes), optionally issue linked `Prescription` + `PrescriptionItem[]`, optionally mark linked appointment `COMPLETED`.
- `GET /api/v1/prescriptions` — List prescriptions (`?mine=true` for `CITIZEN`, `?patientId=...` for staff).
- `GET /api/v1/prescriptions/:id` — View single prescription + items (audited).
- `PATCH /api/v1/prescriptions/:id` — (`PROFESSIONAL`) Update/revoke prescription.
- `GET /api/v1/prescriptions/:id/pdf` — (`CITIZEN` own, `BHW`, `PROFESSIONAL`) Stream `application/pdf` prescription copy with QR verification URL; logs `PRESCRIPTION_PDF_EXPORTED`.
- `GET /api/v1/prescriptions/verify/:referenceCode` — (`BHW`, `PROFESSIONAL`, or authenticated `CITIZEN` own) Verify authenticity and status of a printed prescription QR code.

### 5.5 Medication Schedule, Adherence & Notifications (Case 2)
- `GET /api/v1/medications/schedule?date=YYYY-MM-DD` — (`CITIZEN` own, `BHW`/`PROFESSIONAL` via `?patientId=`) Returns active `PrescriptionItem` entries, scheduled doses for the day, and 7-day/30-day adherence percentage.
- `POST /api/v1/doses/:id/log` — (`CITIZEN` own) Body `{ action: "TAKEN" | "SKIPPED" | "SNOOZED", snoozeMinutes?: number }` transitions `MedicationDoseLog`.
- `GET /api/v1/notifications` — List current user's notifications (`IN_APP`) and unread count.
- `PATCH /api/v1/notifications/:id/read` — Mark notification read.
- `POST /api/v1/push/subscribe` / `DELETE /api/v1/push/subscribe` — Register/remove browser VAPID `PushSubscription`.

### 5.6 Educational Resources (Case 3)
- `GET /api/v1/resources?category=...&q=...` — (`BHW`, `CITIZEN`, `PROFESSIONAL`, `ADMIN`) List published guides (staff/admin may include drafts).
- `GET /api/v1/resources/:slug` — View full step-by-step guide (implemented alongside `PATCH /api/v1/resources/:id` in `[slugOrId]/route.ts`).
- `POST /api/v1/resources` / `PATCH /api/v1/resources/:id` — (`ADMIN`, `PROFESSIONAL`) Create, update, publish, or archive educational guides.

### 5.7 Admin Operations & Internal Reminder Tick (Case 5)
- `GET /api/v1/admin/users` / `POST /api/v1/admin/users` / `PATCH /api/v1/admin/users/:id` — (`ADMIN`) Manage accounts, roles, and `ACTIVE`/`DEACTIVATED` status (writes `AuditLog`, revokes sessions on deactivation).
- `GET /api/v1/admin/audit-logs?actorId=&action=&resourceType=&from=&to=` — (`ADMIN`) Paginated audit log viewer.
- `GET /api/v1/admin/health` — (`ADMIN`) DB ping, user/patient counts, active prescriptions, failed/queued notifications, last reminder tick timestamp.
- `POST /api/internal/reminders/dispatch` — Protected by `X-Internal-Secret` header; invoked every 60 seconds by the scheduler/worker.

---

## 6. Reminder Service & Idempotency Contract

1. **Schedule Evaluation:** Every minute, the dispatcher queries active `PrescriptionItem` rows (`prescription.status === 'ACTIVE'`, `reminderEnabled === true`, `startDate <= today <= endDate`).
2. **Time Window:** Computes due `scheduledFor` timestamps in the clinic timezone (`Asia/Manila`, UTC+8) falling within `[now - 5m, now]` plus any `MedicationDoseLog` rows in `SNOOZED` state where `snoozeUntil <= now`.
3. **Dose Creation:** Upserts `MedicationDoseLog` on `(prescriptionItemId, scheduledFor)` so concurrent or retried ticks never create duplicate dose logs.
4. **Notification Idempotency:** For each due dose and eligible channel (`IN_APP`, plus `WEB_PUSH` if subscribed, plus `EMAIL` if configured), inserts a `Notification` with deterministic `idempotencyKey`:
   - Initial due dose: `dose:<doseLogId>:<channel>:initial`
   - Snoozed wakeup: `dose:<doseLogId>:<channel>:snooze:<snoozeUntilIso>`
   Unique constraint violation (`P2002`) is treated as already-dispatched and skipped cleanly.
5. **Channel Delivery:** `IN_APP` is immediately marked `SENT`; `WEB_PUSH` and `EMAIL` attempt external delivery and update `status` to `SENT` or `FAILED` without throwing across other users' reminders.

---

## 7. PWA Offline Caching Contract

- **Manifest:** `public/manifest.webmanifest` defines app name, icons (`192x192`, `512x512`), `display: "standalone"`, and high-contrast theme color.
- **Service Worker (`public/sw.js`):**
  - Precaches core static shell and offline fallback UI.
  - `GET /api/v1/resources*`: **Stale-While-Revalidate** cache strategy so First Aid, CPR, and Emergency guides load instantly offline.
  - Never caches `POST/PATCH/DELETE` or admin/cross-patient endpoints in Cache Storage.
- **Client IndexedDB (`idb`):**
  - On successful online fetch of `GET /api/v1/medications/schedule` and `GET /api/v1/prescriptions?mine=true`, stores a snapshot scoped to `session.userId`.
  - On logout, IndexedDB patient snapshot is wiped immediately so shared clinic/family devices never leak PHI.
- **Offline UX:** Displays a persistent high-contrast `OFFLINE — Read-Only Mode` banner and disables mutating buttons with an explanatory tooltip.

---

## 8. Verification & Testing Strategy

| Level | Tooling | Scope & Pass Gate |
| --- | --- | --- |
| **Unit Tests** | Vitest | 100% of `src/core/`: Appointment state machine, Medication dose state machine, Claim-code hashing/expiry rules, RBAC policy matrix, Reminder time-window math & idempotency key builder. Runs with zero DB/HTTP. |
| **Integration Tests** | Vitest + Containerized Test PostgreSQL | Every `/api/v1/*` Route Handler: auth cookie validation, 401/403 RBAC checks, atomic slot double-booking rejection, walk-in claim transaction, `AuditLog` assertions on PHI reads/writes, PDF byte/header output, and reminder idempotency under double-invocation. |
| **End-to-End Tests** | Playwright (headless Chromium) | Full browser flows matching Cases 1–5: (1) BHW searches & exports lost prescription PDF + registers walk-in & referral; (2) Citizen claims walk-in record, views schedule, logs dose `TAKEN`; (3) BHW/Citizen reads CPR guide offline; (4) Citizen books slot → Professional completes consultation & issues prescription; (5) Admin changes role & inspects audit logs. |
| **Static Checks** | TypeScript (`tsc --noEmit`), ESLint, `next build` | Zero type errors, zero lint errors, clean production PWA build before any commit or demo. |
