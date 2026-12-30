# SIRI GLASSES Verification Report

## Result

**Database/authentication status: PASS on the new per-user development cluster.** The previous PostgreSQL service and its database have not been modified. The application now uses a separate PostgreSQL 16 cluster at `127.0.0.1:5433`, initialized under the current Windows user with SCRAM-SHA-256.

Existing records from the previous PostgreSQL instance were not copied into the isolated cluster. Its sample catalog and configured accounts were created using the project seed scripts.

## Acceptance status

| Requirement | Status | Evidence |
| --- | --- | --- |
| PostgreSQL running without Windows elevation | **PASS** | User-owned cluster started through `pg_ctl`; no UAC or service registration. |
| Existing PostgreSQL Windows service preserved | **PASS** | `postgresql-x64-16` remained running on its original port 5432. |
| Database authentication | **PASS** | Real `SELECT 1` and identity queries succeeded using `siri_glasses_user`. |
| P1000 for active application database | **PASS** | App config now points to the working local cluster at port 5433. |
| Prisma migrations | **PASS** | Initial migration deployed; `migrate status` reports schema up to date. |
| Database seeding | **PASS** | Admin/customer seed and full sample catalog seed completed. Repeated seed runs preserved accounts and catalog. |
| Administrator account | **PASS** | One configured `ADMIN` with a password hash verified. |
| Administrator login and dashboard API | **PASS** | Correct password created a session; protected overview returned HTTP 200. |
| Invalid administrator password | **PASS** | Rejected with HTTP 401. |
| Admin logout and session invalidation | **PASS** | Logout succeeded; subsequent protected overview returned HTTP 401. |
| Customer registration | **PASS** | A unique test account registered, received a session, logged in, and was cleaned up afterward. |
| Customer login and authorization | **PASS** | Customer session persisted; admin overview returned HTTP 403; logout succeeded. |
| Product data from PostgreSQL | **PASS** | `/api/products` returned `source=postgres` and 60 products. |
| Persistence after database restart | **PASS** | Stopped and restarted only the project cluster; admin, 60 products, 8 categories, and 10 brands remained. |
| `npm run dev` auto-starts local database | **PASS** | Stopped project cluster, then `npm run dev` started it before Next.js. |
| No Windows administrator permissions required | **PASS** | `db:setup`, `db:start`, `db:stop`, and the development startup hook ran as the normal user. |
| Typecheck, lint, unit tests, production build | **PASS** | Typecheck/lint/build passed; 4 existing unit tests passed. |
| Login page availability | **PASS** | `http://localhost:3001/admin/login` returned HTTP 200. |

## Administrator password mismatch diagnosis

The configured administrator row existed, had the `ADMIN` role, and contained a valid scrypt hash, but a login attempt using the then-current `ADMIN_PASSWORD` returned HTTP 401. The authentication seed intentionally leaves existing account hashes unchanged, so changing `ADMIN_PASSWORD` alone does not reset a seeded administrator. Added `npm run admin:reset-password`, which securely prompts twice (hidden input), updates only the configured ADMIN account, and synchronizes the ignored `.env`. The reset command was run in local random-password mode, and its password was not printed.

After reset, the admin seed was rerun and correctly left the existing account unchanged. The configured credentials then passed admin login, invalid-password rejection, session persistence, protected overview/dashboard access, and logout tests.

## Database design and protection

- The project-owned cluster is under `%LOCALAPPDATA%\SiriGlasses\PostgreSQL\data`, bound to `127.0.0.1:5433`.
- The existing PostgreSQL Windows service on port 5432 was not stopped, reconfigured, or used for the new app connection.
- Application role `siri_glasses_user` and migration role `siri_glasses_migrator` are separate non-superusers. Prisma migrations use `MIGRATION_DATABASE_URL`; the app and seed scripts use `DATABASE_URL`.
- The cluster-owner credential is stored DPAPI-protected for the current Windows user. `.env` contains local connection and app bootstrap credentials and remains ignored.
- The original `.env` was preserved once as the ignored, user-restricted `.env.postgres-backup`. No passwords or full connection strings are included in this report.
- `db:check` and `db:verify` print status and record counts, not passwords or password hashes.

## Commands executed

Passed:

- `npm run db:setup`
- `npm run db:start`
- `npm run db:stop`
- `npm run db:check`
- `npm run db:verify`
- `npm run db:seed-auth`
- `npm run admin:reset-password -- -Generate` — reset configured admin password locally without printing it
- `npx prisma validate`
- `npx prisma generate`
- `npx prisma migrate status`
- `npx prisma migrate deploy`
- `npx prisma db seed`
- `npm run typecheck`
- `npm run lint`
- `npm test` — 4 passed
- `npm run build`
- API checks for admin login/session/dashboard/logout, invalid admin password, customer login/session/role denial/logout, and customer registration/login.
- HTTP checks for `/`, `/admin/login`, and the PostgreSQL-backed product listing.
- Database stop/start persistence and `npm run dev` automatic startup checks.

## Files changed for local database setup

- `.env` — active local database URLs and a secure local admin bootstrap password; ignored.
- `.env.postgres-backup` — original environment configuration; ignored and user-restricted.
- `.env.example`
- `README.md`
- `package.json`
- `prisma.config.ts`
- `scripts/check-database.ts`
- `scripts/setup-local-postgres.ps1`
- `scripts/start-local-postgres.ps1`
- `scripts/stop-local-postgres.ps1`
- `scripts/verify-database.ts`
- `scripts/reset-admin-password.ps1`
- `scripts/reset-admin-password.ts`

Previous storefront fixes and tests remain in place. The former scripts for modifying/recovering the Windows-service PostgreSQL instance were removed in favor of the requested per-user cluster.

## Remaining limitations

- The old PostgreSQL instance’s records are intentionally not migrated or copied; it remains untouched.
- Checkout/payment, lens wizard, and appointments remain incomplete. Camera/MediaPipe try-on coverage and limits are documented in `AR_TRYON_TEST_REPORT.md`.
- Full browser automation via Playwright was not run because it is not installed in the project; authentication was verified through real HTTP/API calls against the running Next.js server.

## Start the application

From the project directory:

```powershell
npm run dev
```

The `predev` hook starts the project-owned PostgreSQL cluster if needed. Current routes: `http://localhost:3001` and `http://localhost:3001/admin/login`. Admin and customer credentials are stored locally in the ignored `.env`; do not share that file or its values in chat.
