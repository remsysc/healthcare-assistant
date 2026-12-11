# Role login and logout

Role login and logout authenticates a registered user with email and password, sets an HTTP-only `bhc_session` cookie, exposes the active user and linked patient profile at `/api/v1/auth/me`, and revokes the session on logout.

## Sub-features

- `auth-unauth-reject` returns `401` when `/api/v1/auth/me` is requested without a valid session cookie.
- `auth-invalid-login` returns `401` on wrong password and writes an `AUTH_LOGIN_FAILED` audit row.
- `auth-login-session` returns `200`, sets `bhc_session`, and creates `Session` and `AUTH_LOGIN_SUCCEEDED` rows.
- `auth-me-read` returns the authenticated user and linked `PatientProfile` without `passwordHash`.
- `auth-logout-revoke` revokes the session row, clears the cookie, logs `AUTH_LOGOUT`, and rejects subsequent `/api/v1/auth/me` calls with `401`.

## How to get to it (user POV)

- Open `/login` in a browser and submit the `Sign in` form.
- Send `POST /api/v1/auth/login`, `GET /api/v1/auth/me`, and `POST /api/v1/auth/logout` against the app server.

## Driving it with verify-app

Preconditions:

- Isolated instance is launched and `verify-app.mjs doctor --run-id <run-id>` exits `0`.
- Seeded citizen `citizen@barangay-health.local` (`HealthCare123!`) exists and is linked to `BHC-2026-0001`.

- **Unauthenticated read.** Request `/api/v1/auth/me` with no actor. Run `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id <run-id> --method GET --path /api/v1/auth/me --save role-login-and-logout/01-unauth-me.json`. Status is `401` with `error.code === "UNAUTHORIZED"`.
- **Invalid password.** Attempt login with a wrong password. Run `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id <run-id> --method POST --path /api/v1/auth/login --body '{"email":"citizen@barangay-health.local","password":"WrongPassword1!"}' --save role-login-and-logout/02-bad-login.json`. Status is `401`.
- **Valid citizen login.** Log in as the seeded citizen using `--actor citizen`. Run `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id <run-id> --actor citizen --method POST --path /api/v1/auth/login --body '{"email":"citizen@barangay-health.local","password":"HealthCare123!"}' --save role-login-and-logout/03-login.json`. Status is `200`, `setCookieCount` is `1`, `body.user.role` is `"CITIZEN"`, and `passwordHash` is absent.
- **Session read.** Read `/api/v1/auth/me` with `--actor citizen`. Run `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id <run-id> --actor citizen --method GET --path /api/v1/auth/me --save role-login-and-logout/04-me.json`. Status is `200`, `body.patientProfile.patientCode` is `"BHC-2026-0001"`, and `passwordHash` is absent.
- **Verify DB session and audit rows.** Query `Session` and `AuditLog`. Run `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs sql --run-id <run-id> --query 'SELECT COUNT(*) FROM "Session";' --save role-login-and-logout/05a-sessions-after-login.json` and `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs sql --run-id <run-id> --query 'SELECT action, "actorRole" FROM "AuditLog" ORDER BY "createdAt" ASC;' --save role-login-and-logout/05-audit-after-login.json`. Active session count is at least `1` and audit rows include `AUTH_LOGIN_FAILED` and `AUTH_LOGIN_SUCCEEDED`.
- **Logout.** Sign out `--actor citizen`. Run `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id <run-id> --actor citizen --method POST --path /api/v1/auth/logout --save role-login-and-logout/06-logout.json`. Status is `200` and `body.ok` is `true`.
- **Confirm session revoked.** Re-read `/api/v1/auth/me` with `--actor citizen`. Run `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs request --run-id <run-id> --actor citizen --method GET --path /api/v1/auth/me --save role-login-and-logout/07-post-logout-me.json`. Status is `401`.
- **Verify audit and zero active sessions.** Run `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs sql --run-id <run-id> --query 'SELECT COUNT(*) FROM "Session";' --save role-login-and-logout/08-sessions-after-logout.json` and `node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs sql --run-id <run-id> --query 'SELECT action FROM "AuditLog" ORDER BY "createdAt" ASC;' --save role-login-and-logout/09-audit-after-logout.json`. Session count is `0` and `AUTH_LOGOUT` is present.

## Gotchas

- `bhc_session` sets `Secure` when `APP_URL` starts with `https://`. `verify-app.mjs launch` sets `APP_URL=http://127.0.0.1:<port>` so local HTTP cookie jars work.
- Always pass the same `--actor` name across login, `/me`, and logout so `verify-app.mjs` uses the same cookie jar.
