---
name: verify-healthcare-assistant
description: Launch, check, drive, and verify the HealthCare Assistant Next.js web app and REST API against an isolated podman-compose PostgreSQL and Mailpit stack with durable proof artifacts. Use whenever verifying auth, RBAC, patient workflows, or regressions in this repo.
---

# Verify HealthCare Assistant

This skill drives an isolated production build of HealthCare Assistant against a fresh `podman-compose` stack (`postgres:16-alpine` and `mailpit`) and writes durable proof artifacts outside the scratch directory.

## Surface and isolation

- **Primary surface:** Next.js App Router web UI (`/`, `/login`, `/register`, `/citizen`, `/bhw`, `/professional`, `/admin`), `/api/v1/auth/*`, `/api/v1/patients/*`, and `/api/v1/health` JSON endpoints.
- **Isolation:** Each run uses its own `--run-id`, compose project (`hc-verify-<run-id>`), HTTP port (`--port`, default `3101`), PostgreSQL port (`--pg-port`, default `5501`), SMTP port (`--smtp-port`, default `1125`), and Mailpit UI port (`--mailpit-port`, default `8125`), with scratch state under `/tmp/hc-verify-<run-id>/`.
- **Refuse shared targets:** `verify-app.mjs launch` fails fast if any target port or `/tmp/hc-verify-<run-id>` is already in use. Never drive a user's dev server or shared database.

## Launch

Start a clean isolated `podman-compose` stack (`postgres:16-alpine` + `mailpit`), apply Prisma migrations, seed demo accounts (`ADMIN`, `BHW`, `PROFESSIONAL`, `CITIZEN`, and `BHC-2026-0001`), build Next.js, and wait until PostgreSQL, Mailpit, and `/api/v1/health` are ready:

```bash
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs launch \
  --run-id verify-1 \
  --port 3101 \
  --pg-port 5501 \
  --smtp-port 1125 \
  --mailpit-port 8125
```

Pass `--skip-build` only when `.next/BUILD_ID` already reflects your latest edits. Pass `--evidence-dir <path>` to override the default `/tmp/hc-verify-evidence/<run-id>`.

## Doctor

Run this read-only check before driving features or whenever a run behaves unexpectedly:

```bash
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs doctor --run-id verify-1
```

`doctor` exits `0` only when `nextPid` is alive, `pg_isready` passes on `127.0.0.1:<pgPort>`, Mailpit `/api/v1/info` returns `200`, `GET /api/v1/health` returns `200` with `service: "healthcare-assistant"`, unauthenticated `GET /api/v1/auth/me` returns `401`, and PostgreSQL has all 4 active seeded users plus `BHC-2026-0001`.

## Drive

Read [features/README.md](./features/README.md) first, then follow the matching feature recipe under `features/`:

- Drive HTTP routes and page responses with `verify-app.mjs request`, passing `--actor <name>` to isolate cookie jars per role (`citizen`, `bhw`, `professional`, `admin`).
- Inspect persisted database side effects (`Session`, `AuditLog`, `User`, `PatientProfile`) with `verify-app.mjs sql`.
- Never test private functions or mutate PostgreSQL directly to fake preconditions; drive through `/api/v1/*` or seeded accounts.

## Evidence

Save structured proof artifacts with `--save <relative-path>` on `request` and `sql` commands. Artifacts are written under `--evidence-dir` (default `/tmp/hc-verify-evidence/<run-id>/`) and survive `cleanup`.

Proof standards:

- Capture both the mutating action and a subsequent read or SQL query showing the persisted state (`Session`, `AuditLog`, or `PatientProfile`).
- Check response bodies explicitly to confirm `passwordHash` and `claimCodeHash` are absent.
- Report unreachable paths or unmet seed preconditions as failures with the exact command and output.

## Cleanup

Tear down only the Next.js process, `podman-compose` project (`down -v --remove-orphans`), and scratch files created by the run:

```bash
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs cleanup --run-id verify-1
```

`cleanup` stops `nextPid`, tears down the isolated `podman-compose` containers and volume, deletes `/tmp/hc-verify-<run-id>`, and leaves `/tmp/hc-verify-evidence/<run-id>` intact. Run `cleanup` after failed runs too.

## Helpers

- [verify-app.mjs](./scripts/verify-app.mjs) implements `launch`, `doctor`, `request`, `sql`, and `cleanup` using Node 26 built-ins, `podman-compose`, and `psql`/`pg_isready`. Supports `--help` per subcommand, `--dry-run` on `launch`/`cleanup`, and `-` for stdin on `request --body -` and `sql --query -`.

## Limitations and stand-in caveats

- **No headless browser binary:** `chromium`, `google-chrome`, and `playwright` are not installed in this environment, so `verify-app.mjs` verifies server-rendered HTML, HTTP redirects, JSON APIs, cookies, and PostgreSQL side effects rather than client-side React form submission in a browser DOM.
