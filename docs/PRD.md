# Product Requirements Document (PRD): HealthCare Assistant App

> **Context:** 1-Semester Software Engineering Subject (Solo Developer)
> **Scope:** Single Barangay Health Center (Responsive Web App / PWA)
> **Baseline Diagrams:** [HealthCare_Assistant_App_Diagrams.pdf](file:///home/rem/project/healthcare-assistant/docs/HealthCare_Assistant_App_Diagrams.pdf)

---

## 1. Product Overview & Problem Statement

### 1.1 Problem Statement
Barangay Health Centers rely heavily on paper logbooks, handwritten prescriptions, and manual appointment tracking. This creates four recurring failure modes:
1. **Lost Prescriptions:** Walk-in citizens—especially senior citizens—frequently misplace paper prescriptions and cannot remember their prescribed medications or dosages.
2. **Missed Medication Doses:** Registered patients lack structured, timely dosage reminders and a simple way to track whether a dose was taken.
3. **Disconnected Walk-In & Online Records:** Barangay Health Workers (BHWs) register walk-in patients who do not yet have online accounts, leaving no safe way for those patients to claim and view their own records later.
4. **Slow Access to Emergency Guidance & Auditability:** BHWs and citizens need instant, even offline, access to verified First Aid, CPR, and Emergency Response procedures, while administrators need visibility into system health, role access changes, and sensitive medical record access.

### 1.2 Product Vision
A single-center, responsive **HealthCare Assistant Progressive Web App (PWA)** that unifies patient records, consultations, printable prescriptions, timed medication reminders with adherence tracking, emergency educational guides, and auditable role-based access control (RBAC) in an icon-first, high-contrast interface usable on both desktop clinic PCs and mobile browsers.

---

## 2. Actors & Personas

| Role Code | Actor | Primary Responsibilities & Jobs-to-be-Done |
| --- | --- | --- |
| `CITIZEN` | **Citizen / Patient** (Registered or Walk-In Senior Citizen) | View personal medical records, clinical profile, and prescriptions; view medication schedule, receive timed reminders, and log dose adherence (`TAKEN` / `SKIPPED` / `SNOOZED`); book/manage appointments; read educational guides, clinic medicine/vaccine availability, and public health advisories; claim an existing walk-in record created by a BHW. |
| `BHW` | **Barangay Health Worker** | Assist walk-in patients by searching/retrieving lost prescriptions and generating printable PDF copies; register new walk-in patients and issue one-time claim codes; log referrals when no record exists; manage patient demographics/clinical profiles; manage clinic queue check-ins, public medicine/vaccine availability status, and health advisories; access educational guides (online or offline). |
| `PROFESSIONAL` | **Healthcare Professional** | Manage availability slots; conduct scheduled or walk-in consultations; record vitals, complaints, diagnoses, and clinical notes; issue/update prescriptions (with optional medication reminder schedules); view patient adherence; author/update educational resources. |
| `ADMIN` | **System Administrator** | Create, update, and deactivate user accounts; assign and update RBAC roles/permissions; oversee system health metrics; inspect append-only audit logs (both access-control changes and medical record read/write events); manage educational resources, public medicine/vaccine availability status, and health advisories. |

---

## 3. Goals & Explicit Non-Goals

### 3.1 Goals
- Deliver all **5 core use-case flows** from [HealthCare_Assistant_App_Diagrams.pdf](file:///home/rem/project/healthcare-assistant/docs/HealthCare_Assistant_App_Diagrams.pdf) plus the **7 confirmed functional additions** within a 1-semester solo schedule.
- Enforce strict server-side RBAC and data-privacy audit logging (aligned with Philippine Data Privacy Act / RA 10173 principles).
- Provide an icon-first, compact, high-contrast responsive UI accessible to senior citizens, clinic workers, and mobile users.
- Keep core business rules in a pure TypeScript domain core with automated unit, integration, and end-to-end verification.

### 3.2 Explicit Non-Goals (Out of Scope for 1 Semester)
To protect delivery quality for a solo developer within one semester, the following are **explicitly excluded**:
- **Telemedicine Video/Audio Calls:** Consultations are in-person/clinic workflows supported by digital booking and clinical notes.
- **Paid SMS Gateways:** Medication reminders use In-App Notifications, Web Push (VAPID), and Email (SMTP/Mailpit in dev)—no Twilio/Semaphore integration.
- **External Government/EHR Integrations:** No live PhilHealth eKonsulta, HL7/FHIR external exchange, or national ID API integration.
- **Pharmacy Inventory Counting & Billing/Payments:** No unit-level medicine stock counting, batch expiry tracking, POS, invoicing, or online payment processing. Public qualitative availability statuses (`AVAILABLE`, `LIMITED`, `RESTOCKING`, `OUT_OF_STOCK`) on the Clinic Board are in scope.
- **Multi-Barangay / Multi-Tenant Isolation:** Designed cleanly for a single Barangay Health Center.
- **Native Mobile Binaries:** Delivered as an installable Web PWA rather than separate iOS/Android native apps.

---

## 4. Phased Delivery Scope (1-Semester Solo Roadmap)

| Phase | Target Window | Included Scope |
| --- | --- | --- |
| **P0 — Core MVP (Demo-Critical)** | Weeks 1–9 | Authentication & RBAC (`CITIZEN`, `BHW`, `PROFESSIONAL`, `ADMIN`); Patient & Basic Clinical Profile; Walk-in Registration + Claim Code linking; **Case 1** Lost Prescription Search, Referral Logging & Printable PDF Prescription Export; **Case 4** Appointment Availability Slots, Full Appointment Lifecycle, Consultation Notes, Vitals & Prescription Issuance; **Case 2** Medication Schedule, In-App Reminder Dispatch & Dose Adherence Logging (`TAKEN`/`SKIPPED`/`SNOOZED`); **Case 3** Educational Resources (Read for BHW/Citizen; CRUD for Admin/Professional); **Case 5** Admin User/Role Management, System Operations Health & Append-Only Audit Logs (access-control + medical record read/write). |
| **P1 — Polish & Resilience** | Weeks 10–14 | Web Push (VAPID) + Email (SMTP) reminder channels; PWA Service Worker + IndexedDB offline read-only cache (Educational Resources + logged-in patient's active prescriptions/schedule); QR verification code/lookup on printed PDF prescriptions; Patient adherence summary metrics; Clinic Board (public medicine/vaccine availability status and health advisories); full Playwright E2E regression suite. |

---

## 5. Functional Requirements

### FR-1: Authentication & Role-Based Access Control (RBAC)
- **Source:** Use Case Diagram (`Authenticate User`, `Manage Authorized Access`), Case 5.
- **Priority:** P0
- **Requirements:**
  - Users authenticate with email and password via HTTP-only, secure session cookies.
  - Every user has one active role: `CITIZEN`, `BHW`, `PROFESSIONAL`, or `ADMIN`, plus account status (`ACTIVE` or `DEACTIVATED`).
  - Deactivated users cannot log in or use existing sessions.
  - Every API endpoint and server action enforces RBAC and row-level ownership server-side (`CITIZEN` can only access their own patient profile, appointments, prescriptions, doses, and notifications).
- **Acceptance Criteria:**
  - Unauthenticated requests to protected routes return `401 Unauthorized`.
  - Cross-role or cross-patient access attempts return `403 Forbidden`.

### FR-2: Patient Registration, Basic Clinical Profile & Walk-In Claiming
- **Source:** Case 1 (`Registers patient`), Addition #3 (Basic Clinical Profile), Addition #5 (Walk-in Claiming).
- **Priority:** P0
- **Requirements:**
  - Every patient is represented by a `PatientProfile` with a unique `patientCode` (e.g., `BHC-YYYY-NNNN`), demographics (`fullName`, `birthDate`, `sex`, `phone`, `address`), and **Basic Clinical Profile** (`bloodType`, `allergies`, `chronicConditions`, `emergencyContactName`, `emergencyContactPhone`).
  - A self-registered `CITIZEN` creates or links their `PatientProfile`.
  - A `BHW` can register an offline/walk-in patient without a user account (`userId = null`) and generate a one-time expiring **Claim Code** (stored hashed, valid for a bounded window, e.g. 7 days, regenerable by BHW).
  - A logged-in `CITIZEN` with no linked profile can enter `patientCode` + `claimCode` to bind their `User` account to the walk-in `PatientProfile`, gaining access to historical consultations and prescriptions.
- **Acceptance Criteria:**
  - Claiming with a valid, unexpired code links `userId`, invalidates the claim code, and writes an `AuditLog` entry.
  - Expired, already-used, or mismatched claim codes are rejected with `400`/`409` and never link the profile.

### FR-3: Retrieving a Lost Medical Prescription & Referral Logging (Case 1)
- **Source:** Case 1 Sequence Diagram, Addition #1 (Printable PDF Prescription).
- **Priority:** P0 (PDF) / P1 (QR verification endpoint)
- **Requirements:**
  - `BHW` can search patient records by `patientCode`, full name, or birth date.
  - When found, the app displays the patient's stored clinical profile, medical history, and prescriptions, and records a `READ` event in `AuditLog`.
  - `BHW` (and the owning `CITIZEN` or `PROFESSIONAL`) can download/print a formatted **PDF Prescription Copy** containing clinic header, patient details, prescribing professional, prescription `referenceCode`, medications, dosages, frequencies, instructions, and issue date (with QR verification link in P1).
  - When no record is found, `BHW` can register a new walk-in `PatientProfile` and/or log a **Referral** (`reason`, `targetFacility`, `status`) for consultation.
- **Acceptance Criteria:**
  - Searching an existing patient returns matching records and logs `PATIENT_RECORD_VIEWED` in `AuditLog`.
  - Downloading a PDF returns `application/pdf` with non-empty binary content matching the stored prescription items.
  - Logging a referral persists a `Referral` record linked to the patient and creating BHW.

### FR-4: Healthcare Professional Session Availability & Clinic Queue Lifecycle (Case 4)
- **Source:** Case 4 Sequence Diagram, Addition #2 (Full Appointment Lifecycle), and Barangay Clinic Queue Flexibility Upgrade.
- **Priority:** P0
- **Requirements:**
  - `PROFESSIONAL` defines flexible `AvailabilitySlot` session blocks (`startTime`, `endTime`, `capacity`, `allowWalkIns`, `label`) either individually or via shift splitting (`blockMinutes`) and multi-day repeat (`repeatDays`), and can adjust live capacity (`>= bookedCount`).
  - `CITIZEN` books into open session blocks; `BHW` queues walk-in patients either into an open session block or directly to an active `PROFESSIONAL` without requiring a pre-published slot.
  - Each appointment receives a daily `queueNumber`, triage `priority` (`NORMAL`, `PRIORITY`, `URGENT`), and optional check-in timestamp (`arrivedAt`), ordered in active staff queues by `IN_PROGRESS`, `priority`, `arrivedAt`, `scheduledAt`, and `queueNumber`.
  - Supported lifecycle states: `REQUESTED`, `CONFIRMED`, `IN_PROGRESS`, `COMPLETED`, `RESCHEDULED`, `CANCELLED`, `NO_SHOW`. Workers can start walk-ins directly, revert an `IN_PROGRESS` visit back to `CONFIRMED`, or reinstate a late-arriving `NO_SHOW`.
  - Confirmed, rescheduled, or cancelled appointments notify the patient.
- **Acceptance Criteria:**
  - Over-capacity booking on an `AvailabilitySlot` is rejected atomically (`409 Conflict`), and cancelling or rescheduling releases capacity atomically.
  - State transitions match `src/core/appointments/state-machine.ts`, and invalid transitions fail with `422 Unprocessable Entity`.

### FR-5: Clinical Consultation, Vitals & Prescription Issuance (Case 4)
- **Source:** Case 4 Sequence Diagram, Addition #3 (Consultation Vitals).
- **Priority:** P0
- **Requirements:**
  - When opening an appointment (or conducting a walk-in consultation), `PROFESSIONAL` views the patient's clinical profile, allergies, past consultations, and past prescriptions.
  - `PROFESSIONAL` records a `Consultation` with structured vitals (`bpSystolic`, `bpDiastolic`, `tempC`, `heartRate`, `weightKg`, `heightCm`), `chiefComplaint`, `diagnosis`, and `clinicalNotes`.
  - `PROFESSIONAL` issues or updates a `Prescription` containing one or more `PrescriptionItem` entries (`medicationName`, `dosage`, `frequency`, `scheduleTimes[]`, `startDate`, `endDate`, `instructions`, `reminderEnabled`).
  - Saving a prescription with `reminderEnabled = true` automatically registers/updates the patient's medication reminder schedule.
  - Completing the consultation transitions the linked `Appointment` to `COMPLETED`.
- **Acceptance Criteria:**
  - Issued prescriptions immediately appear in the patient's Personal Medical Records & Medication Schedule.
  - Allergies and chronic conditions are prominently surfaced during consultation entry.

### FR-6: Medication Schedule, Timed Reminders & Adherence Tracking (Case 2)
- **Source:** Case 2 Sequence Diagram, Addition #6 (Medication Adherence Tracking).
- **Priority:** P0 (Schedule, In-App Reminders, Adherence) / P1 (Web Push & Email)
- **Requirements:**
  - Registered `CITIZEN` views active prescriptions, daily dosage timeline, and adherence rate.
  - The **Reminder Service** evaluates active `PrescriptionItem` schedules periodically, creates due `MedicationDoseLog` records (`PENDING`), and dispatches notifications via configured channels:
    - **P0:** In-App Notification inbox with unread badge.
    - **P1:** Web Push (VAPID) to subscribed browsers and Email (SMTP / Mailpit).
  - Dispatch uses deterministic idempotency keys so retries never duplicate notifications or dose logs.
  - `CITIZEN` can mark each due dose as `TAKEN`, `SKIPPED`, or `SNOOZED` (with a new `snoozeUntil` timestamp).
  - `BHW` and `PROFESSIONAL` can view patient adherence summaries during follow-ups.
- **Acceptance Criteria:**
  - Repeatedly triggering the reminder dispatcher for the same minute produces zero duplicate `Notification` or `MedicationDoseLog` rows.
  - Marking a dose `TAKEN` updates `actedAt` and recalculates the patient's adherence summary.

### FR-7: Healthcare Educational Resources (Case 3)
- **Source:** Case 3 Sequence Diagram, Confirmed Educational Resource Access decision.
- **Priority:** P0
- **Requirements:**
  - Seeded with baseline step-by-step guides for **First Aid**, **CPR**, and **Emergency Response** (plus `GENERAL`).
  - Both `BHW` and `CITIZEN` can browse categories, search guides, and view step-by-step instructions.
  - `ADMIN` and `PROFESSIONAL` can create, edit, publish/unpublish, and archive educational resources.
- **Acceptance Criteria:**
  - `BHW` and `CITIZEN` can read published guides (`200 OK`) and receive `403 Forbidden` on write endpoints.
  - `ADMIN` and `PROFESSIONAL` can create and update guides, reflected immediately in the catalog.

### FR-8: Admin User Accounts, Operations & Audit Logging (Case 5)
- **Source:** Case 5 Sequence Diagram, Addition #4 (Medical Record Read/Write Audit Logging).
- **Priority:** P0
- **Requirements:**
  - `ADMIN` can list users, create staff/citizen accounts, update roles/account status, and deactivate accounts.
  - Every role/status/access-control change is recorded in the append-only `AuditLog`.
  - Every medical record read (`PATIENT_RECORD_VIEWED`, `PRESCRIPTION_PDF_EXPORTED`) and write (`PATIENT_CREATED`, `CONSULTATION_CREATED`, `PRESCRIPTION_ISSUED`) is recorded in `AuditLog` with `actorId`, `actorRole`, `action`, `resourceType`, `resourceId`, and timestamp.
  - `ADMIN` has a System Operations Dashboard showing DB connectivity health, active user counts by role, recent reminder dispatch job status, and filterable audit logs.
- **Acceptance Criteria:**
  - No API or service method exposes `UPDATE` or `DELETE` on `AuditLog`.
  - Viewing a patient's record as `BHW`/`PROFESSIONAL` creates an inspectable `AuditLog` row visible in the Admin console.

### FR-9: PWA Offline Read-Only Cache
- **Source:** Addition #7 (Offline Read-Only Cache).
- **Priority:** P1
- **Requirements:**
  - App is installable as a PWA with valid Web App Manifest and Service Worker.
  - Educational Resources (`GET /api/v1/resources`) are cached via stale-while-revalidate for offline emergency reference.
  - A logged-in `CITIZEN`'s active prescriptions and medication schedule are cached in IndexedDB for read-only offline viewing.
  - While offline, the UI displays a clear high-contrast offline status indicator and disables mutating actions (booking, prescribing, profile edits) with clear feedback rather than failing silently.
- **Acceptance Criteria:**
  - Going offline after visiting Educational Resources and Medication Schedule still renders both views without crashing.

### FR-10: Clinic Board (Medicine & Vaccine Availability Status and Health Advisories)
- **Source:** Public-service Barangay Health Center Clinic Board addition.
- **Priority:** P1
- **Requirements:**
  - Public landing page and `GET /api/v1/stock` display published `ClinicStockItem` entries grouped by `MEDICINE` and `VACCINE` with qualitative status (`AVAILABLE`, `LIMITED`, `RESTOCKING`, `OUT_OF_STOCK`), optional `statusNote`, and `sortOrder`.
  - Public landing page and `GET /api/v1/advisories` display published `HealthAdvisory` notices categorized by `IMMUNIZATION`, `MATERNAL_CHILD`, `CLINIC_SCHEDULE`, and `PUBLIC_HEALTH`.
  - `BHW` and `ADMIN` (`stock:manage`, `advisory:manage`) can list unpublished items (`includeUnpublished=true`) and create, update, publish/unpublish, and delete stock items and health advisories.
  - Every create, update, and delete writes an append-only `AuditLog` entry (`CLINIC_STOCK_*`, `HEALTH_ADVISORY_*`).
- **Acceptance Criteria:**
  - Public callers see only `isPublished = true` items; requesting `includeUnpublished=true` without authentication returns `401 Unauthorized`.
  - `CITIZEN`, `PROFESSIONAL`, and `DEACTIVATED` accounts receive `403 Forbidden` on write and unpublished-read endpoints.

---

## 6. Non-Functional Requirements

| Category | Requirement |
| --- | --- |
| **Security & Privacy (RA 10173)** | Passwords hashed with Argon2id; HTTP-only `SameSite=Lax` session cookies; server-side Zod validation at all boundaries; strict RBAC + row-level checks; append-only audit trail for PHI reads/writes and RBAC changes; no secrets or PHI leaked in logs/errors. |
| **UX & Accessibility** | Icon-first, compact layout (`rem-mode`); minimum WCAG AA contrast on status badges, dose states, and clinical alerts (especially allergies); responsive across mobile (`360px+`) and desktop (`1280px+`) viewports; keyboard-navigable controls. |
| **Performance** | P95 page/API response `< 300ms` for standard single-center queries on local/containerized PostgreSQL; PDF generation `< 1.5s`; reminder tick completes `< 5s` for clinic scale. |
| **Reliability & Idempotency** | Reminder dispatching is idempotent by `(prescriptionItemId, scheduledFor, channel)`; slot booking uses database uniqueness/transactions to prevent double booking. |
| **Maintainability & Testing** | Pure domain logic (`src/core/`) has zero framework/DB dependencies and high unit test coverage in Vitest; route handlers covered by integration tests; all 5 use-case flows covered by Playwright E2E tests. |
