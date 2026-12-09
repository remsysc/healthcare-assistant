# HealthCare Assistant App

Version: `1.1.1`

Single-center Barangay Health Center web application (PWA) built as a TypeScript modular monolith for a 1-semester Software Engineering project.

## Documentation

- [Product Requirements Document (PRD)](./docs/PRD.md)
- [Technical Specification (SPEC)](./docs/SPEC.md)
- [Architecture Layout](./docs/ARCHITECTURE.md)
- [Architecture Review](./docs/ARCHITECTURE_REVIEW.md)
- [Sprint Plan](./docs/SPRINTS.md)
- [System Diagrams](./docs/HealthCare_Assistant_App_Diagrams.pdf)

## Tech Stack

- **Framework:** Next.js (App Router, TypeScript strict) + Tailwind CSS + Lucide Icons
- **Database:** PostgreSQL 16 + Prisma ORM
- **Validation & Testing:** Zod + Vitest + Playwright
- **Local Services:** Podman Compose / Docker Compose (PostgreSQL + Mailpit)

## Local Setup

```bash
cp .env.example .env
podman-compose up -d
npm install
npx prisma generate
npx prisma migrate deploy
npm run db:seed
npm run dev
```

## Verification Commands

```bash
npx prisma validate
npm run check:comments
npm run typecheck
npm run lint
npm test
npm run test:integration
npm run bench:nfr
npm run build
npm run test:e2e
```

## Reminder Worker & Verification Skill

- Run the reminder polling worker locally with `npm run worker:reminders` (or `-- --once` for a single tick).
- Use `.agents/skills/verify-healthcare-assistant/` (`scripts/verify-app.mjs`) to launch an isolated `podman-compose` + `next start` stack and capture durable verification evidence.
