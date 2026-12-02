# Changelog

## 0.1.0

- Initial modular monolith skeleton matching `docs/PRD.md`, `docs/SPEC.md`, and `docs/ARCHITECTURE.md`.
- Complete 14-model Prisma schema (`prisma/schema.prisma`) and baseline educational resource seed (`prisma/seed.ts`).
- Pure domain core (`src/core/`) for RBAC, appointment lifecycle, medication dose adherence, idempotency keys, and walk-in claim validation with Vitest unit tests.
- Thin Next.js App Router shell (`src/app/`) with `/api/v1/health` and PWA manifest/service worker skeleton.
