# HealthCare Assistant App

Single-center Barangay Health Center web application (PWA) built as a TypeScript modular monolith for a 1-semester Software Engineering project.

## Documentation

- [Product Requirements Document (PRD)](./docs/PRD.md)
- [Technical Specification (SPEC)](./docs/SPEC.md)
- [Architecture Layout](./docs/ARCHITECTURE.md)
- [System Diagrams](./docs/HealthCare_Assistant_App_Diagrams.pdf)

## Tech Stack

- **Framework:** Next.js (App Router, TypeScript strict) + Tailwind CSS + Lucide Icons
- **Database:** PostgreSQL 16 + Prisma ORM
- **Validation & Testing:** Zod + Vitest
- **Local Services:** Docker Compose (PostgreSQL + Mailpit)

## Local Setup

```bash
cp .env.example .env
docker compose up -d
npm install
npx prisma generate
npx prisma migrate dev
npm run db:seed
npm run dev
```

## Verification Commands

```bash
npx prisma validate
npm run typecheck
npm test
npm run build
```
