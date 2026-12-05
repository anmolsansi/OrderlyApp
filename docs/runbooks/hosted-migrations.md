# Hosted Database Migration Readiness & Operations Runbook (`007`–`010`)

> [!IMPORTANT]
> **Status as of December 5, 2026**: Hosted database migrations have **NOT** been executed against the Render PostgreSQL instance. Owner authorization explicitly prohibits hosted database mutations, production migrations, hosted environment changes, or privilege alterations without separate approval. No readiness check has been bypassed.

## 1. Live Hosted Evidence (`2026-12-05`)

- Verified live API SHA: `a90ff3862e8959cadfdef481364790c6a94a5329` (observed via `GET https://orderlyapp.onrender.com/health/live`, HTTP `200` in `6.461s` after cold start).
- Verified hosted readiness failure (`GET https://orderlyapp.onrender.com/health/ready`, HTTP `503` in `0.961s`, `request_id: b0cfab7641494f8fb776477a81c92d4bbf`):
  ```json
  {
    "schema_version": 1,
    "ready": false,
    "mode": "api",
    "source_sha": "a90ff3862e8959cadfdef481364790c6a94a5329",
    "dependencies": {
      "configuration": "ok",
      "postgres": "ok",
      "schema": "missing_migrations",
      "rate_limit_configuration": "ok"
    },
    "error": {
      "code": "not_ready",
      "message": "Required application dependencies are not ready",
      "request_id": "b0cfab7641494f8fb776477a81c92d4bbf",
      "fields": ["schema_migrations"]
    }
  }
  ```
- Warm guest catalog (`GET https://orderly-app-eight.vercel.app/api/orderly/restaurants` -> `0.674s` / `3.946s`, and direct `GET https://orderlyapp.onrender.com/v1/restaurants` -> `0.381s` / `1.000s`) returns HTTP `200` with 12 restaurants, confirming baseline catalog tables (`001`–`006`) are present and populated.
- Hosted `GET https://orderly-app-eight.vercel.app/api/orderly/live/staff/memberships` returns HTTP `503` (`code: "storage_unavailable"`, `message: "Try later"`, `request_id: ba65f126780c4ca9931ff41b69926b21` and `2b92e08d2e3e4b149f64d44847214797`) while Clerk & live ordering remain disabled.
- Direct hosted `schema_migrations` row inspection was **not** performed because no hosted `DATABASE_URL` or Render database credential is available in the developer workspace. Based on deployed `source_sha: a90ff3862e8959cadfdef481364790c6a94a5329` (where RS-08 PR #96 added `007`–`010` while `001`–`006` guest catalog routes succeed warm), the hosted database is inferred to have `001`–`006` applied and `007`–`010` pending; the pre-flight step of the runbook below confirms the exact hosted `schema_migrations` rows read-only before applying changes.

## 2. Expected Migration Inventory & Checksums

Verified locally against `backend/migrations/*.sql` and PostgreSQL `schema_migrations`:

| Order | Version | SHA-256 Checksum (`checksum_sha256`) | Hosted State |
| --- | --- | --- | --- |
| 1 | `001_initial.sql` | `ba789aee0e188be2264cf54ffd2a5a48c7b53feded6805e6c487c3f74e1eeaa3` | Inferred applied (`v1/restaurants` serves 12 items) |
| 2 | `002_guest_sessions.sql` | `6c2540a34457a29822673cdb918ce8ba1ddad324187c87149563269bffd6e2f0` | Inferred applied |
| 3 | `003_catalog_validation.sql` | `4dc5706a6a0fe405f7ece66da64bb2c20f6d6c0f5dad11828448c2a637572ada` | Inferred applied |
| 4 | `004_guest_carts.sql` | `6dda54170ccc508e3b60622fb1077de036950b0e1018e0896571ef90f95d9da0` | Inferred applied |
| 5 | `005_order_snapshots.sql` | `efed067398655a7a7da7f3cd0feb26c70444b29cd758222f5e181032fa2ad60b` | Inferred applied |
| 6 | `006_order_idempotency.sql` | `7ee058504d62b1008e349c9207fc9065cd211be91e8828dff590b33d0ecb399e` | Inferred applied |
| 7 | `007_live_restaurants.sql` | `ae705e1b04e9c0f6acaa875e4aa651f4da5d648bb271843b00867984442ae799` | Missing (`missing_migrations` on `/health/ready`) |
| 8 | `008_live_orders.sql` | `b948cf572fbdbe484224be751e6d2ad785cc60366ea4970df4f27a8fb71c9982` | Missing (`missing_migrations` on `/health/ready`) |
| 9 | `009_staff_memberships.sql` | `b10605736fca64198d0ea09fd3e4ed61804e876c35741bc3f45e34b8a16fdf88` | Missing (`missing_migrations` on `/health/ready`) |
| 10 | `010_staff_audit_truncate.sql` | `7364c3cb3def01e289f62417ff545e022967fe7563dadd97e4500151df4614dd` | Missing (`missing_migrations` on `/health/ready`) |

## 3. Dependency & Schema Review (`007`–`010`)

Inspected against a freshly upgraded PostgreSQL 16 schema during isolated rehearsal:

1. **`007_live_restaurants.sql`** creates `live_restaurants` and `live_tables`:
   - `live_restaurants.restaurant_id` -> `FOREIGN KEY` referencing `restaurants(id) ON DELETE RESTRICT` (depends on `001_initial.sql`).
   - `live_restaurants.demo_owner_id` -> `FOREIGN KEY` referencing `guest_sessions(id) ON DELETE SET NULL` (depends on `002_guest_sessions.sql`).
   - Check constraints: `catalog_version > 0`, `version > 0`, `timezone = 'Asia/Kolkata'`.
   - `live_tables.restaurant_id` -> `FOREIGN KEY` referencing `live_restaurants(restaurant_id) ON DELETE RESTRICT`, `UNIQUE (restaurant_id, label)`, label length `1..30`.
2. **`008_live_orders.sql`** creates `live_carts`, `live_orders`, `live_order_events`, `live_payment_events`, `live_receipts`, `live_commands`, `live_guest_access` (depends on `002_guest_sessions.sql` and `007_live_restaurants.sql`):
   - `live_carts` and `live_guest_access` reference `guest_sessions(id) ON DELETE CASCADE` and `live_restaurants` / `live_orders` `ON DELETE RESTRICT`.
   - Append-only history tables `live_order_events`, `live_payment_events`, and `live_receipts` enforce immutability via `DELETE`/`UPDATE` triggers executing `live_reject_history_mutation()`.
   - Strict constraints cover valid order statuses, currency `'INR'`, payment method (`'cash' | 'upi' | 'card' | 'other'`), payment reversal foreign/unique constraints, and receipt JSON snapshot consistency.
3. **`009_staff_memberships.sql`** creates `live_memberships` and `live_membership_audit` (depends on `007_live_restaurants.sql`):
   - Both reference `live_restaurants(restaurant_id) ON DELETE RESTRICT`.
   - `live_memberships` restricts `role` to `'owner' | 'order_staff' | 'cashier'` with `version > 0`.
   - `live_membership_audit` attaches immutable trigger `live_membership_audit_immutable` on `DELETE, UPDATE` executing `live_reject_history_mutation()`.
4. **`010_staff_audit_truncate.sql`** depends on `008` and `009` tables and hardens `TRUNCATE` privileges on immutable history/audit tables.

All four migrations are purely additive (`live_*` tables and permission hardening) and depend sequentially on `001` -> `002` -> `007` -> `008` -> `009` -> `010`.

## 4. Identity, Privilege Separation & Render Free-Tier Constraints

### Database Identity & Privilege Model

- `backend/scripts/migrate.py` requires schema-owner/DDL privileges to create tables, functions, triggers, and insert into `schema_migrations`, and fails closed if any previously applied migration file has checksum drift (`Applied migration checksum drift detected: <version>`).
- `backend/scripts/configure_staff_runtime.py --role <role>` (requiring explicit `ORDERLY_ENVIRONMENT` and `DATABASE_URL`) configures a **restricted API runtime role** (`LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`) with minimal table grants verified in rehearsal:
  - `guest_sessions`: `SELECT, INSERT, UPDATE, DELETE`
  - `guest_carts`: `SELECT, INSERT, UPDATE, DELETE`
  - `guest_orders`: `SELECT, INSERT` (no `UPDATE`, no `DELETE`)
  - `order_idempotency`: `SELECT, INSERT`
  - `restaurants`, `menu_items`, `live_restaurants`, `schema_migrations`: `SELECT`
  - `live_memberships`: `SELECT, INSERT, UPDATE` (no `DELETE`)
  - `live_membership_audit`: `INSERT` only (no `SELECT`, `UPDATE`, `DELETE`, or `TRUNCATE`)
  - `TRUNCATE` blocked across `live_membership_audit`, `live_order_events`, and `live_payment_events`; DDL (`CREATE TABLE`) blocked in `public`.
- `backend/app/staff_db_security.py` (`assert_staff_runtime_role`) explicitly rejects superuser/table-owner/privileged runtime roles with `MembershipError` (HTTP `503 storage_unavailable`, `"Try later"`).

### Render Free-Tier Platform Constraints (Verified against Render Docs)

- **No `preDeployCommand` on Free Web Services**: Render restricts `preDeployCommand` in `render.yaml` Blueprints to paid compute plans; Free web services cannot execute pre-deploy migration hooks automatically before cutover.
- **Restricted Shell Access**: Interactive dashboard SSH/shell tooling is restricted on Free instances, so manual operator migrations typically require running `pg_dump` and `migrate.py` from an authorized operator workstation over TLS using the external PostgreSQL connection string (`?sslmode=require`).
- **Idle Spin-Down & Ephemeral Storage**: Free web services spin down after 15 minutes of inactivity and take ~18s–60s to cold-start on inbound requests; container filesystems are ephemeral.
- **Free PostgreSQL Expiration & Backup Absence**: Render Free PostgreSQL instances have 1 GB SSD storage, max 100 connections, **expire 30 days after creation** (+14-day grace period), and **do not provide automated backups or Point-in-Time Recovery (PITR)**. A manual `pg_dump --format=custom` backup **must** be taken and verified before every hosted migration.

## 5. Impact on Existing Data & Guest Operations

- Existing `001`–`006` data (`restaurants`, `menu_items`, `guest_sessions`, `guest_carts`, `guest_orders`, `order_idempotency`, legacy `carts`/`orders`) is untouched by `007`–`010` (all new foreign keys point outward from `live_*` to existing tables, adding zero destructive `ALTER`/`DROP` operations to existing tables).
- Until hosted migrations `007`–`010` are applied with owner authorization:
  - Guest catalog browsing remains functional once the backend wakes (`12` restaurants).
  - `GET /health/ready` remains HTTP `503` (`schema: "missing_migrations"`).
  - Live routes and `GET /api/orderly/live/staff/memberships` remain fail-closed (`503 storage_unavailable` when live mode is off, or unready).

## 6. Isolated PostgreSQL 16 Rehearsal Evidence (`2026-12-05`)

Executed against a disposable local PostgreSQL 16 cluster (`127.0.0.1:55432`) and Redis (`127.0.0.1:56379`) simulating pre-RS-08 hosted state (`001`–`006` + 12 restaurants + synthetic session, cart, receipt, and idempotency rows):

1. **Pre-migration state**:
   - `GET /health/ready` returned HTTP `503` with `dependencies.schema: "missing_migrations"` and `error.fields: ["schema_migrations"]` (matching live Render behavior).
   - `GET /v1/restaurants` returned HTTP `200` with `12` restaurants.
2. **Pre-migration backup**:
   - `pg_dump --format=custom --no-owner --no-acl` succeeded (`22,045` bytes).
3. **Migration execution & idempotency**:
   - `python backend/scripts/migrate.py` applied `007_live_restaurants.sql`, `008_live_orders.sql`, `009_staff_memberships.sql`, `010_staff_audit_truncate.sql` cleanly (`Migrations complete`).
   - Immediate second `migrate.py` run completed with zero changes (`Migrations complete`).
   - All 10 `schema_migrations` checksums matched Section 2 verbatim; baseline counts `(12 restaurants, 1 guest_session, 1 guest_cart, 1 guest_order, 1 order_idempotency)` remained intact; `GET /health/ready` transitioned to HTTP `200` (`dependencies.schema: "ok"`).
4. **Privilege separation verification**:
   - Created non-privileged role (`NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`) and ran `configure_staff_runtime.py --role ...` (`ORDERLY_ENVIRONMENT=test`).
   - Verified `TRUNCATE` on `live_membership_audit`, `live_order_events`, `live_payment_events`, `SELECT`/`DELETE` on `live_membership_audit`, `DELETE` on `guest_orders`/`live_memberships`, and `CREATE TABLE` all failed with `permission denied`.
   - Verified `assert_staff_runtime_role` rejected owner/superuser connections (`MembershipError`, HTTP `503 storage_unavailable`) and accepted the restricted runtime role.
5. **Checksum-drift fail-closed test**:
   - Mutating a stored checksum in `schema_migrations` on a disposable database caused `migrate.py` to abort (`exit=1`, `RuntimeError: Applied migration checksum drift detected: 001_initial.sql`).
6. **Recovery test**:
   - Restored the pre-migration `.dump` into a clean disposable database via `pg_restore --single-transaction --exit-on-error --no-owner --no-acl`, verified restoration of `503 missing_migrations` + `12` catalog items, and verified re-running `migrate.py` cleanly recovered to `200 ready: true`.

All temporary databases, roles, and dump files were dropped immediately after verification.

## 7. Operator Runbook (Execute Only After Explicit Owner Authorization)

> [!CAUTION]
> Do not execute these commands without explicit owner approval, verified PostgreSQL maintenance credentials, and an off-Render local storage destination for the encrypted/protected backup artifact.

### Pre-Flight Checklist

1. Confirm owner authorization covers: target Render service/PostgreSQL instance, maintenance window (note Render Free PostgreSQL 30-day expiry date), and whether restricted runtime role provisioning is also authorized.
2. Export temporary read/migration credentials in a local shell session only (never log or commit):
   - Owner/migration DSN (`ADMIN_DATABASE_URL` with `?sslmode=require`)
   - Service URL (`https://orderlyapp.onrender.com`)
3. Record current live state read-only:
   - `curl -sS https://orderlyapp.onrender.com/health/ready` (expect `503`, `schema: "missing_migrations"`).
   - Inspect applied rows:
     `psql "$ADMIN_DATABASE_URL" -c "SELECT version, checksum_sha256, applied_at FROM schema_migrations ORDER BY version;"`
   - Verify rows match `001`–`006` and verify all existing `restaurants`, `guest_sessions`, `guest_carts`, `guest_orders` counts.

### Step 1 — Mandatory Pre-Migration Backup (Free Tier Has No PITR)

1. Capture a binary custom backup locally:
   `pg_dump --format=custom --no-owner --no-acl --file orderly-pre-007-$(date -u +%Y%m%dT%H%M%SZ).dump "$ADMIN_DATABASE_URL"`
2. Verify the archive table of contents before proceeding:
   `pg_restore --list orderly-pre-007-*.dump | head -n 40`

### Step 2 — Apply Additive Migrations `007`–`010`

1. Check out verified target `main` SHA (`git rev-parse HEAD`) containing matching `backend/migrations/001..010`.
2. Run migrations once, then verify idempotency with a second run:
   ```bash
   DATABASE_URL="$ADMIN_DATABASE_URL" python backend/scripts/migrate.py
   DATABASE_URL="$ADMIN_DATABASE_URL" python backend/scripts/migrate.py
   ```
3. Verify `schema_migrations` contains all 10 entries matching Section 2 checksums verbatim and confirm baseline table row counts did not change.

### Step 3 — Verify Live Health & Guest Safety

1. Run `curl -i https://orderlyapp.onrender.com/health/ready` and confirm HTTP `200`, `"ready": true`, `"schema": "ok"`.
2. Confirm `/v1/restaurants` returns 12 items and `/api/orderly/live/staff/memberships` continues returning `503 storage_unavailable` while live staff mode remains unapproved/disabled.
3. Verify (if authorized to provision runtime DB roles before future live staff activation) that runtime `DATABASE_URL` uses a restricted non-owner login created outside migrations and configured via `configure_staff_runtime.py --role <runtime_role>`, NOT the owner/superuser role.

### Step 4 — Rollback Procedure (If `007`–`010` Causes Unexpected Issues)

1. Since `007`–`010` are purely additive to `001`–`006`, either:
   - Restore clean snapshot into a replacement/clean database via `pg_restore --clean --if-exists --single-transaction --exit-on-error --no-owner --no-acl --dbname "$ADMIN_DATABASE_URL" orderly-pre-007-*.dump` during a brief maintenance window, OR
   - Roll back application code while restoring pre-migration snapshot so `/health/ready` accurately reflects schema state.
2. Delete local `.dump` backups once retention/verification window closes if containing any session/order records.

## 8. Tracking Issue Payload (`ops` / Production Readiness Blocker)

*Note: Automated GitHub CLI (`gh`) and MCP issue creation were blocked in this environment (`x509` proxy TLS error / missing server `owner` header), and Linear MCP was not connected. Create the GitHub operations issue and matching Linear item with the text below:*

- **Title**: `[Ops] Hosted PostgreSQL schema missing RS-08 migrations (007–010) and lacks automated PITR backups`
- **Labels**: `operations`, `database`, `blocker`, `rs-08`
- **Body**:
  - **Observed Failure**: `GET https://orderlyapp.onrender.com/health/ready` returns HTTP `503` (`code: "not_ready"`, `dependencies.schema: "missing_migrations"`, `fields: ["schema_migrations"]`) on `source_sha: a90ff3862e8959cadfdef481364790c6a94a5329`, while warm guest catalog returns 12 restaurants.
  - **Root Cause**: RS-08 (#96) added `backend/migrations/007_live_restaurants.sql` through `010_staff_audit_truncate.sql`, and Render deployed code without running `migrate.py` against hosted PostgreSQL (Render Free web services do not support `preDeployCommand`, and Free PostgreSQL has no PITR/backups + 30-day expiry).
  - **Rehearsal Evidence**: Isolated PostgreSQL 16 rehearsal (`docs/runbooks/hosted-migrations.md`) verified `001`–`006` -> `pg_dump` -> `007`–`010` -> `200 ok`, idempotency, checksum-drift fail-closed exit, restricted runtime role privilege separation, and `pg_restore` recovery with zero data loss to catalog/guest tables.
  - **Acceptance Criteria**:
    1. Owner explicitly authorizes maintenance window and provides migration execution path.
    2. Manual `pg_dump --format=custom` backup completed and verified.
    3. `migrate.py` applies `007`–`010` with matching SHA-256 checksums.
    4. `https://orderlyapp.onrender.com/health/ready` returns HTTP `200` (`schema: "ok"`) without bypassing readiness checks or weakening least-privilege runtime role boundaries.
  - **Impact on RS-10**: Isolated synthetic RS-10 development uses disposable local/CI PostgreSQL (`001`–`010` + planned `011`) and is not blocked by hosted schema lag, though hosted production readiness and live staff activation remain blocked until resolved.
