# HealthCare Assistant App

Single-center Barangay Health Center web application (PWA) built as a TypeScript modular monolith for a 1-semester Software Engineering project.

## Documentation

- [Product Requirements Document (PRD)](./docs/PRD.md)
- [Technical Specification (SPEC)](./docs/SPEC.md)
- [Architecture Layout](./docs/ARCHITECTURE.md)
- [Sprint Plan](./docs/SPRINTS.md)
- [System Diagrams](./docs/HealthCare_Assistant_App_Diagrams.pdf)

## Tech Stack

- **Framework:** Next.js (App Router, TypeScript strict) + Tailwind CSS + Lucide Icons
- **Database:** PostgreSQL 16 + Prisma ORM
- **Validation & Testing:** Zod + Vitest
- **Local Services:** Podman Compose (PostgreSQL 16 + Mailpit)

## Local Setup

```bash
cp .env.example .env
podman-compose up -d
npm install
npx prisma generate
npx prisma migrate dev
npm run db:seed
npm run dev
```

## Verification Commands

```bash
npx prisma validate
npm run lint
npm run typecheck
npm test
npm run test:integration
npm run build
```

## Local Dev Seed Accounts

`npm run db:seed` creates four local development accounts with password `HealthCare123!` (override via `SEED_DEFAULT_PASSWORD`):

- `admin@barangay-health.local` (`ADMIN`)
- `bhw@barangay-health.local` (`BHW`)
- `doctor@barangay-health.local` (`PROFESSIONAL`)
- `citizen@barangay-health.local` (`CITIZEN`, linked to `BHC-2026-0001`)
