# PWA offline read-only mode

The app ships a Web App Manifest with 192x192 and 512x512 icons, caches Educational Resources in the Service Worker via stale-while-revalidate, caches the logged-in Citizen's own active prescriptions and schedule in IndexedDB, displays an offline read-only banner, and wipes IndexedDB on logout.

## Sub-features

- `pwa-manifest-sw`: `/manifest.webmanifest` and `/sw.js` precache `/` and `/resources` and cache `GET /api/v1/resources*` while bypassing mutations and sensitive PHI/admin APIs.
- `pwa-idb-offline`: Citizen schedule and prescriptions persist to IndexedDB (`healthcare-assistant-offline` / `citizenSnapshots`) keyed by `userId`.
- `pwa-offline-ux`: `OFFLINE — Read-Only Mode` banner (`[data-testid="offline-banner"]`) appears and mutating buttons disable when offline.
- `pwa-logout-wipe`: Clicking `Sign out` clears `citizenSnapshots` before redirecting to `/login`.

## How to get to it (user POV)

- Visit `/citizen` and `/resources` while online, then toggle offline in browser DevTools or Playwright `context.setOffline(true)`.

## Driving it with verify-app

Preconditions: Run `launch` and `doctor` for `verify-1`; note `internalCronSecret` from `state.json`.

1. Verify `/manifest.webmanifest`, `/icons/icon-192.png`, and `/sw.js` are served with `200`:
```bash
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --path /manifest.webmanifest --save pwa/manifest.json
node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id verify-1 --path /sw.js --save pwa/sw.json
```
2. Verify Service Worker offline caching, `[data-testid="offline-banner"]`, disabled mutating buttons, and IndexedDB logout wipe in headless Chromium via Playwright:
```bash
E2E_BASE_URL=http://127.0.0.1:3101 INTERNAL_CRON_SECRET=verify-internal-cron-secret-32chars npx playwright test tests/e2e/case3-educational-resources-offline.spec.ts
```

## Gotchas

- Service Worker registration and IndexedDB require a real browser context (Playwright Chromium); HTTP-only `verify-app.mjs request` checks manifest and SW asset availability only.
- On `http://127.0.0.1:<port>`, Chromium treats `127.0.0.1` as a secure context so `navigator.serviceWorker` is active.
