# Agent Instructions

Run `npm run check` before committing. CI runs the exact same command (`.github/workflows/ci.yml`).

Exceptions to lint or architecture rules require an inline reason, an expiry date, and human approval.

## Rule Table

| Rule | Enforced by |
| --- | --- |
| Citizen patient-scoped reads and writes must go through `@/modules/patients/scope` (`resolvePatientReadScope` / `resolveRequiredCitizenPatientId`), never hand-rolled `patientProfile.findUnique({ where: { userId } })` | Architecture (`src/modules/patients/scope.ts`), ESLint `no-restricted-syntax` (`eslint.config.mjs`), unit test (`tests/unit/patient-scope.test.ts`), integration test (`tests/integration/rbac-matrix.test.ts`) |
| Integration tests must inherit `DATABASE_URL`, `APP_URL`, and `SESSION_SECRET` from `vitest.integration.config.ts` (TCP `127.0.0.1:5432` default), never override `process.env.DATABASE_URL` or hardcode `postgresql://` per file | Architecture (`vitest.integration.config.ts`), ESLint `no-restricted-syntax` (`eslint.config.mjs`) |
| `src/app/` and `src/components/` must not import `@/lib/db` or `@prisma/client`; call use-cases in `@/modules/*` | Architecture (`src/modules/*/service.ts`), ESLint `no-restricted-imports` (`eslint.config.mjs`) |
| `src/core/` must remain pure TypeScript with zero framework, Prisma, filesystem, mailer, web-push, `@/lib/*`, `@/modules/*`, or `process.env` access | ESLint `no-restricted-imports` + `no-restricted-syntax` (`eslint.config.mjs`) |
| Zero code comments across `src/`, `tests/`, `scripts/`, `prisma/`, and verification scripts | `npm run check:comments` (`scripts/check-no-comments.mjs`), included in `npm run check` |
| Keep `.agents/skills/verify-healthcare-assistant/features/` synced when adding or changing routes, roles, or seeded data | Judgment call (verify-healthcare-assistant skill) |
