# Architecture Layout: HealthCare Assistant App

> **Companion Docs:** [PRD.md](file:///home/rem/project/healthcare-assistant/docs/PRD.md)
> **Architecture Style:** Modular Monolith with Pure Domain Core & Thin Framework Shell

---

## 1. Architecture Style & Rationale

For a **solo developer shipping within 1 semester** for a **single Barangay Health Center**, the optimal architecture is a **TypeScript Modular Monolith** powered by Next.js App Router + PostgreSQL + Prisma, structured internally with **Pure Domain Core vs. Thin Framework Shell** boundaries:

1. **Single Deployable, Zero Distributed Overhead:** UI pages, REST API Route Handlers, PDF export, and auth live in one Next.js process backed by one PostgreSQL database—no service-mesh, message-broker, or cross-repo version drift.
2. **Strict Internal Module Boundaries:** Business rules (appointment transitions, dose adherence, RBAC policy, claim-code verification, reminder scheduling math) are isolated in pure TypeScript under `src/core/` with zero framework or database imports, making them trivial to unit-test in milliseconds.
3. **Pragmatic Background Tick:** The Reminder Service executes as a lightweight internal worker/cron trigger hitting an idempotent service module, rather than introducing Redis/BullMQ infrastructure unless scale demands it later.

---

## 2. System Context & Container Diagram

```mermaid
flowchart TD
    Citizen["Citizen / Patient (Desktop or Mobile PWA)"]
    BHW["Barangay Health Worker (Clinic PC / Tablet)"]
    Prof["Healthcare Professional (Clinic PC)"]
    Admin["System Administrator (Admin Console)"]

    subgraph Browser["Browser / Installable PWA"]
        UI["Next.js React UI (Icon-First & Responsive)"]
        SW["Service Worker (App Shell + Resource Cache)"]
        IDB["IndexedDB (Own Active Rx Offline Snapshot)"]
    end

    subgraph AppServer["Next.js Modular Monolith (Node.js)"]
        Routes["App Router Pages & /api/v1 Route Handlers"]
        Modules["Application Modules & Prisma Repositories"]
        Core["Pure Domain Core (State Machines, RBAC, Scheduling)"]
        PDF["Server PDF & QR Generator"]
        Dispatcher["Reminder Dispatcher Service"]
    end

    DB[("PostgreSQL 16 (Clinic Records, AuditLog, Sessions)")]
    Push["Browser Web Push Service (VAPID)"]
    SMTP["SMTP Server / Mailpit (Dev)"]
    Cron["Scheduler / Worker Tick (60s interval)"]

    Citizen --> UI
    BHW --> UI
    Prof --> UI
    Admin --> UI

    UI <--> SW
    UI <--> IDB
    UI <-->|"HTTPS JSON & PDF"| Routes

    Routes --> Modules
    Modules --> Core
    Modules --> PDF
    Modules <--> DB

    Cron -->|"POST /api/internal/reminders/dispatch"| Dispatcher
    Dispatcher --> Core
    Dispatcher <--> DB
    Dispatcher -->|"VAPID Push"| Push
    Dispatcher -->|"Email Alerts"| SMTP
    Push -.-> SW
```

---

## 3. Layered Dependency Rule (Pure Core vs. Thin Shell)

Dependencies flow strictly inward. Outer adapters know about inner modules; the pure core knows nothing about Next.js, HTTP, or Prisma.

```mermaid
flowchart LR
    Shell["src/app & src/components (Thin Shell: HTTP, Cookies, React UI)"]
    Modules["src/modules (Use-Cases, Transactions, Audit, Prisma Repos)"]
    Core["src/core (Pure TS: Domain Types, State Machines, RBAC, Math)"]
    Infra["prisma & src/lib (DB Client, PDF, Mailer, WebPush, Env)"]

    Shell --> Modules
    Shell --> Core
    Modules --> Core
    Modules --> Infra
```

### Layer Contracts
- **`src/core/` (Pure Domain Core):**
  - **Allowed imports:** TypeScript standard library and pure domain utilities only.
  - **Forbidden imports:** `next/*`, `react`, `@prisma/client`, `fs`, `nodemailer`, `web-push`, or `process.env`.
  - **Contains:** Role & permission policies, Appointment & Dose state machines, Walk-in claim validation rules, Reminder schedule calculation, Adherence percentage calculation, Typed domain error classes.
- **`src/modules/` (Application Use-Cases & Repositories):**
  - Orchestrates Zod-validated inputs, `src/core/` policy & transition checks, Prisma `$transaction` boundaries, and mandatory `AuditLog` writes.
- **`src/app/` (Thin Delivery Shell):**
  - App Router pages/layouts + `/api/v1/*` Route Handlers. Responsible only for reading session cookies, parsing request bodies via Zod, calling a module use-case, and mapping domain errors to HTTP status codes.

---

## 4. Repository Directory Layout

```text
healthcare-assistant/
├── .agents/
│   └── skills/
│       └── verify-healthcare-assistant/   # Verification skill, CLI runner, and 13 feature maps
├── docs/
│   ├── HealthCare_Assistant_App_Diagrams.pdf
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   └── SPRINTS.md
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts                        # Dev/demo users + Case 3 First Aid/CPR/Emergency guides
├── public/
│   ├── manifest.webmanifest           # PWA install metadata
│   ├── sw.js                          # Offline read-only cache + Web Push handler
│   └── icons/                         # PWA app icons (192x192, 512x512)
├── src/
│   ├── core/                          # Pure TypeScript domain core (zero framework imports)
│   │   ├── appointments/
│   │   │   ├── queue.ts               # Triage priority & arrival-order queue sorting
│   │   │   └── state-machine.ts       # Pure appointment transition planner & invariants
│   │   ├── auth/
│   │   │   ├── patient-scope.ts       # Pure patient read/write ownership scope policy
│   │   │   ├── rbac.ts                # Role-permission matrix & ownership predicates
│   │   │   └── routes.ts              # Role home path mapping
│   │   ├── clinic-board/
│   │   │   └── registry.ts            # Stock & advisory categories, statuses, labels
│   │   ├── medications/
│   │   │   ├── dose-machine.ts        # PENDING / TAKEN / SKIPPED / SNOOZED transitions
│   │   │   ├── idempotency.ts         # Deterministic Notification idempotency keys
│   │   │   └── schedule-calc.ts       # Clinic-timezone due time window & adherence math
│   │   ├── patients/
│   │   │   ├── claim-policy.ts        # Walk-in claim expiry & state checks
│   │   │   └── patient-code.ts        # BHC-YYYY-NNNN formatting & validation
│   │   ├── prescriptions/
│   │   │   └── reference-code.ts      # RX-YYYY-NNNNNN formatting & validation
│   │   ├── pwa/
│   │   │   └── cache-policy.ts        # Service Worker route cacheability rules
│   │   ├── resources/
│   │   │   └── slug.ts                # Resource slug normalization & validation
│   │   ├── time/
│   │   │   └── clinic-clock.ts        # Shared Asia/Manila clinic day & date formatting
│   │   ├── brand.ts                   # Clinic identity & manifest-synced brand constants
│   │   └── errors.ts                  # Typed DomainError hierarchy
│   ├── modules/                       # Use-cases, Prisma transactions & AuditLog recording
│   │   ├── admin/                     # User management, system health, audit log queries
│   │   ├── advisories/                # Public health advisories catalog & BHW/Admin CRUD
│   │   ├── appointments/              # Slot CRUD, atomic booking, transactional transitions
│   │   ├── audit/                     # Append-only AuditLog writer
│   │   ├── auth/                      # Register, login, logout, Argon2id, session lookup
│   │   ├── consultations/             # Consultation + vitals + prescription issuance
│   │   ├── health/                    # Public health check service
│   │   ├── notifications/             # Inbox, appointment alerts, multi-channel transport
│   │   ├── patients/                  # Walk-in reg, claim flow, search, scope & code gen
│   │   ├── prescriptions/             # Retrieval, verification, PDF export, code allocation
│   │   ├── push/                      # Browser VAPID push subscription management
│   │   ├── referrals/                 # Patient referral creation, listing, and status updates
│   │   ├── reminders/                 # Dose logging + 60s idempotent reminder dispatcher
│   │   ├── resources/                 # Educational resources catalog & authoring
│   │   └── stock/                     # Clinic medicine/vaccine availability board CRUD
│   ├── lib/                           # Infrastructure adapters
│   │   ├── api-client.ts              # Shared typed client-side fetch transport
│   │   ├── api-response.ts            # Zod parsing & DomainError HTTP mapping
│   │   ├── db.ts                      # Prisma client singleton
│   │   ├── db-errors.ts               # Shared Prisma P2002 detection & retry helper
│   │   ├── env.ts                     # Zod-validated environment configuration
│   │   ├── mailer.ts                  # Nodemailer SMTP / Mailpit transport
│   │   ├── offline-cache.ts           # Client IndexedDB wrapper (PHI wiped on logout)
│   │   ├── pdf.ts                     # Prescription PDF + QR generator
│   │   ├── use-online-status.ts       # Browser online/offline status hook
│   │   └── web-push.ts                # VAPID push sender
│   ├── components/                    # Compact, icon-first responsive UI components
│   │   ├── admin/
│   │   ├── appointments/              # Shared DTOs, badges, reschedule & role panels
│   │   ├── auth/
│   │   ├── clinic-board/              # Stock & advisory manager + semantic badge styles
│   │   ├── consultations/
│   │   ├── layout/                    # App shell, role nav, PWA banner, notification bell
│   │   ├── medications/
│   │   ├── patients/
│   │   ├── prescriptions/
│   │   └── resources/
│   └── app/                           # Next.js App Router pages & /api/v1 Route Handlers
│       ├── (auth)/                    # Login, register
│       ├── (dashboard)/               # Role-aware workspace views
│       │   ├── admin/                 # Users & RBAC, audit logs, system health
│       │   ├── bhw/                   # Patient search, lost Rx PDF, walk-in reg, board
│       │   ├── citizen/               # Schedule, prescriptions, appointments, guides
│       │   ├── prescriptions/verify/[referenceCode]/  # QR verification view
│       │   └── professional/          # Slots, consultation queue, Rx editor, guides
│       ├── resources/                 # Emergency guides catalog & authoring
│       └── api/
│           ├── v1/                    # Authenticated & public REST APIs
│           └── internal/reminders/    # Secret-protected reminder dispatch endpoint
├── tests/
│   ├── unit/                          # Vitest tests for src/core/, db-errors, design tokens
│   ├── integration/                   # Vitest + shared harness against test PostgreSQL
│   └── e2e/                           # Playwright specs for Cases 1–6 + offline PWA
├── scripts/
│   ├── check-no-comments.mjs          # AST-based zero-comment enforcement check
│   ├── benchmark-nfr.ts               # Clinic-scale NFR latency & throughput benchmark
│   └── reminder-worker.ts             # Local 60s polling loop calling dispatcher
├── docker-compose.yml                 # Local PostgreSQL 16 + Mailpit
├── playwright.config.ts               # Playwright E2E runner configuration
├── package.json
└── tsconfig.json
```

---

## 5. Cross-Cutting Concerns

### 5.1 Authentication, Server-Side RBAC & Patient Scoping
1. **Session Resolution:** Every protected Route Handler and Server Component resolves the HTTP-only session cookie via `requireSession()`, checking both `session.expiresAt > now` and `user.status === 'ACTIVE'`.
2. **Authorization & Ownership Enforcement:** Modules check capabilities via `assertAuthorized(actor, action, target)` from `src/core/auth/rbac.ts` and enforce citizen row-level patient scoping exclusively through `src/modules/patients/scope.ts` (backed by `src/core/auth/patient-scope.ts` and enforced by ESLint). Client UI hides unauthorized navigation items for UX, while the server remains the sole security boundary.

### 5.2 Mandatory PHI & Access-Control Audit Logging
- An internal helper `recordAuditEvent(tx, event)` runs inside the same Prisma transaction (for mutations) or immediately alongside reads of Protected Health Information (`PATIENT_RECORD_VIEWED`, `PRESCRIPTION_PDF_EXPORTED`, `ADMIN_USER_ROLE_CHANGED`, `CLAIM_CODE_ISSUED`, `CLINIC_STOCK_*`, `HEALTH_ADVISORY_*`).
- `AuditLog` exposes only `create` and `findMany` in repository code—no update or delete pathways exist.

### 5.3 Boundary Validation, Timezone & Error Mapping
- All external inputs (JSON bodies, query parameters, env vars) are parsed with `zod` at entry, and client panels call API routes through the shared `src/lib/api-client.ts` transport.
- Clinic-day bounds, queue resets, reminder windows, and formatted timestamps share one `Asia/Manila` clock module (`src/core/time/clinic-clock.ts`).
- Multi-channel reminder delivery and dead Web Push subscription pruning (`404`/`410`) run behind the `NotificationTransport` seam (`src/modules/notifications/transport.ts`), while Prisma `P2002` retries live in `src/lib/db-errors.ts`.
- Use-cases throw typed `DomainError` subclasses (`UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`, `InvalidTransitionError`), mapped deterministically in one shared API error handler to `{ error: { code, message, details? } }`.

### 5.4 Local Development & Demo Topology
- **Podman Compose / Docker Compose** runs `postgres:16-alpine` (port `5432`) and `mailpit` (SMTP `1025`, Web UI `8025`) so email reminders are inspectable live during defense/demo with zero external credentials.
- **Next.js App** runs locally via `npm run dev` / `npm run start` alongside `npm run worker:reminders` (or system cron hitting `/api/internal/reminders/dispatch`).
- **PWA Verification:** Tested via production build (`next build && next start`) in Chromium so Service Worker caching and offline read-only mode can be verified live.

---

## 6. Architecture Decision Records (ADRs)

| ID | Decision | Alternatives Considered | Rationale |
| --- | --- | --- | --- |
| **ADR-01** | **Next.js Modular Monolith with Pure `src/core/`** | Separate Express/FastAPI backend + React SPA; Microservices | Eliminates CORS, duplicate DTOs, and multi-service deployment overhead for a solo 1-semester project while keeping domain logic framework-independent. |
| **ADR-02** | **PostgreSQL + Prisma with DB-backed Sessions** | MongoDB; Stateless JWTs | Relational integrity is critical for prescriptions, atomic session-capacity counters, queue ordering, and audit logs; DB sessions allow immediate admin deactivation of compromised/removed accounts. |
| **ADR-03** | **Server-Side PDF Generation (`pdf-lib`) + QR Code** | Browser `window.print()` CSS only | `window.print()` varies wildly across browsers/mobile; server-side `application/pdf` guarantees identical, archival-grade prescription copies with verifiable QR codes. |
| **ADR-04** | **Idempotent Cron/Worker + In-App / Web Push / Email** | Redis + BullMQ; Paid SMS Gateway | Single-clinic throughput does not justify Redis queue ops; deterministic `idempotencyKey` on `Notification` prevents duplicate alerts cleanly without external paid SMS costs. |
| **ADR-05** | **Append-Only `AuditLog` for Both Admin & PHI Events** | Admin-only logs or console text logs | Matches Case 5 requirements while closing the real-world RA 10173 privacy gap by recording who read or exported sensitive patient prescriptions. |
| **ADR-06** | **Capacity-Based Session Blocks & Priority Queue on `Appointment`** | Strict 1-to-1 slots; Separate Queue Table | Barangay clinics run multi-patient morning/afternoon blocks and frequent walk-ins. Keeping `capacity`/`bookedCount` on `AvailabilitySlot` and `priority`/`queueNumber`/`arrivedAt` on `Appointment` avoids dual-table sync while giving workers atomic capacity control and triage-first queue sorting. |
