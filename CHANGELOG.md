# Changelog

## 0.2.0

- Added 14-week vertical-slice sprint plan (`docs/SPRINTS.md`) grounded in `docs/PRD.md`, `docs/SPEC.md`, and `docs/ARCHITECTURE.md`.
- Applied initial PostgreSQL Prisma migration (`20261205042218_init`) and idempotent demo role seed (`ADMIN`, `BHW`, `PROFESSIONAL`, `CITIZEN`, and `BHC-2026-0001`).
- Implemented Argon2id password hashing, HTTP-only cookie session management, append-only `AuditLog` writer (`recordAuditEvent`), and `/api/v1/auth/{register,login,logout,me}` routes.
- Built `/login`, `/register`, and role-protected workspace shell pages (`/citizen`, `/bhw`, `/professional`, `/admin`) with unit and PostgreSQL integration tests.

## 0.1.0

- Initial modular monolith skeleton matching `docs/PRD.md`, `docs/SPEC.md`, and `docs/ARCHITECTURE.md`.
- Complete 14-model Prisma schema (`prisma/schema.prisma`) and baseline educational resource seed (`prisma/seed.ts`).
- Pure domain core (`src/core/`) for RBAC, appointment lifecycle, medication dose adherence, idempotency keys, and walk-in claim validation with Vitest unit tests.
- Thin Next.js App Router shell (`src/app/`) with `/api/v1/health` and PWA manifest/service worker skeleton.
