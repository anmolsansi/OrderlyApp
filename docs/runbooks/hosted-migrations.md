# Hosted Database Migration Readiness & Operations Runbook (`007`–`012`)

> [!IMPORTANT]
> **Status as of December 29, 2026**: No hosted database migrations were executed. **A server-enforced read-only inspection of `ORDERLY_CLEANUP_DATABASE_URL`** (CI run `52167467918`, artifact deleted `2026-12-27`) previously returned: PostgreSQL 17.12 `neondb` / `neondb_owner` (`is_superuser=false`, `can_create_db=true`, `can_create_role=true`), `schema_migrations` columns `version, applied_at` only (no `checksum_sha256` column), applied `001_initial.sql`–`006_order_idempotency.sql` with `NULL` stored checksums, and **four missing migrations at that snapshot: `007_live_restaurants.sql`–`010_staff_audit_truncate.sql`**. Following **RS-10 PR `#105` merge at `main@f40677e3602cd1840e59748544677d7e34d327c7`**, the expected repository migration inventory now includes **`011_live_menu_items.sql` (`007`–`011` pending)** — `011` has **not** yet been independently re-verified against hosted Neon, and production deployment must stay on the existing Render **Free** tier (do **not** upgrade to a paid plan or apply `infra/render.yaml` whose `preDeployCommand: python scripts/migrate.py` runs on paid web services) until `#99` Gates A–D are approved. Existing counts at the `52167467918` snapshot: `restaurants=12`, `menu_items=48`, `guest_sessions=0`, `guest_carts=0`, `guest_orders=0`, `order_idempotency=0`; `live_*` tables absent. **Phase A caveat:** `52167467918` inspected `ORDERLY_CLEANUP_DATABASE_URL`, not Render's `DATABASE_URL` directly; private endpoint/project/branch binding verification and actual `001`–`006` schema-drift comparison (`--compare-baseline`) remain required before authorizing `migrate.py` checksum backfill. `neondb_owner` is **rejected** as a staff runtime role by `assert_staff_runtime_role`. Production migration still requires separate explicit owner approval under Gates A–D. No readiness check has been bypassed.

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
- Warm guest catalog (`GET https://orderly-app-eight.vercel.app/api/orderly/restaurants` -> `0.674s` / `3.946s`, and direct `GET https://orderlyapp.onrender.com/v1/restaurants` -> `0.381s` / `1.000s`) returns HTTP `200` with 12 restaurants, confirming only that the catalog query succeeds against populated catalog data, not which migration ledger entries are applied.
- Hosted `GET https://orderly-app-eight.vercel.app/api/orderly/live/staff/memberships` returns HTTP `503` (`code: "storage_unavailable"`, `message: "Try later"`, `request_id: ba65f126780c4ca9931ff41b69926b21` and `2b92e08d2e3e4b149f64d44847214797`) while Clerk & live ordering remain disabled.
- Direct hosted `schema_migrations` inspection was performed read-only on `2026-12-27` (CI run `52167467918`, sanitized artifact `rs08-readonly-migration-preflight-52167467918`); see the status banner and Section 2 for the exact verified ledger. The December 5 readiness failure was not itself evidence of which subset was missing; the read-only inventory is.

## 2. Expected Migration Inventory & Checksums

Verified locally against `backend/migrations/*.sql` and PostgreSQL `schema_migrations`:

| Order | Version | SHA-256 Checksum (`checksum_sha256`) | Hosted State (read-only preflight `52167467918`, `2026-12-27`) |
| --- | --- | --- | --- |
| 1 | `001_initial.sql` | `ba789aee0e188be2264cf54ffd2a5a48c7b53feded6805e6c487c3f74e1eeaa3` | Applied; legacy ledger has no `checksum_sha256` column, stored checksum `NULL` |
| 2 | `002_guest_sessions.sql` | `6c2540a34457a29822673cdb918ce8ba1ddad324187c87149563269bffd6e2f0` | Applied; stored checksum `NULL` |
| 3 | `003_catalog_validation.sql` | `4dc5706a6a0fe405f7ece66da64bb2c20f6d6c0f5dad11828448c2a637572ada` | Applied; stored checksum `NULL` |
| 4 | `004_guest_carts.sql` | `6dda54170ccc508e3b60622fb1077de036950b0e1018e0896571ef90f95d9da0` | Applied; stored checksum `NULL` |
| 5 | `005_order_snapshots.sql` | `efed067398655a7a7da7f3cd0feb26c70444b29cd758222f5e181032fa2ad60b` | Applied; stored checksum `NULL` |
| 6 | `006_order_idempotency.sql` | `7ee058504d62b1008e349c9207fc9065cd211be91e8828dff590b33d0ecb399e` | Applied; stored checksum `NULL` |
| 7 | `007_live_restaurants.sql` | `ae705e1b04e9c0f6acaa875e4aa651f4da5d648bb271843b00867984442ae799` | **Missing** |
| 8 | `008_live_orders.sql` | `b948cf572fbdbe484224be751e6d2ad785cc60366ea4970df4f27a8fb71c9982` | **Missing** |
| 9 | `009_staff_memberships.sql` | `b10605736fca64198d0ea09fd3e4ed61804e876c35741bc3f45e34b8a16fdf88` | **Missing** |
| 10 | `010_staff_audit_truncate.sql` | `7364c3cb3def01e289f62417ff545e022967fe7563dadd97e4500151df4614dd` | **Missing** |
| 11 | `011_live_menu_items.sql` | `cd57f30fd2db9b37bac939bb3ecf7654065e63d94fd62bacbe557351b6a21b92` | **Expected missing (merged in RS-10 PR `#105` `f40677e`; not yet independently re-verified against hosted Neon)** — `#99` pending plan now expects `007`–`011` |
| 12 | `012_live_promotions.sql` | `30a6c5d6cf315abb74a71d1ac5dfba0b7b62fddbe0f81b5c815a40e3ff3b70ab` | **Expected missing (RS-16 PR #121 merged; no hosted verification or application)** — checked-in inventory extends to `012`; all #99 Gates A–D and separate production approval remain mandatory. |
| 13 | `013_live_offer_audit_guard.sql` | `08e3cf8e7152142d4014eadf5d7eb3ead7ed8a7ee92477c33129277b2db50a04` | **Pending separate hosted authorization** — synthetic-only audit integrity hardening; no hosted application or verification. |

`001`–`006` stored checksums are `NULL` because the ledger pre-dates the checksum column, not because drift was detected: `migrate.py` backfills them from the exact reviewed files on the first authorized run and aborts if any non-null checksum differs.

Migration origin verified against main file history: 007 first appeared in RS-02 commit [22cb817](https://github.com/anmolsansi/OrderlyApp/commit/22cb8172733c91678c553b7ffbcc3c8ab76b17e8); 008 in RS-03 [20f2c03](https://github.com/anmolsansi/OrderlyApp/commit/20f2c03c5f578e803259a446edc85e2566879287); 009 in RS-04 [4f4430e](https://github.com/anmolsansi/OrderlyApp/commit/4f4430e51e1b6584e429a7fa6f0a0c3f75b3d79b); 010 in RS-06 [32ebd26](https://github.com/anmolsansi/OrderlyApp/commit/32ebd2624d52171d814269b38180b1e6cb7f0e74). They did not originate in PR #96.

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
4. **`010_staff_audit_truncate.sql`** depends on `009_staff_memberships.sql` and hardens **only `live_membership_audit`** by creating `BEFORE TRUNCATE` statement trigger `live_membership_audit_no_truncate` (executing `live_reject_history_mutation()`) and executing `REVOKE ALL ON live_membership_audit FROM PUBLIC`. (`live_order_events` and `live_payment_events` have no `BEFORE TRUNCATE` trigger; `TRUNCATE` is blocked on them for the restricted runtime role solely by missing table privileges.)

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
- `backend/app/staff_db_security.py` (`assert_staff_runtime_role`) explicitly rejects superuser/table-owner/privileged runtime roles (including a `neondb_owner`-style role with `CREATEDB`/`CREATEROLE` or database ownership) with `MembershipError` (HTTP `503 storage_unavailable`, `"Try later"`). A migration owner role must **not** be used as the live staff API runtime role.

### Least-privilege role separation matrix (`#99` / `OPE-359`)

| Role purpose | Current observed / configured state | Minimum required privileges | Suitable for `neondb_owner`? |
| --- | --- | --- | --- |
| **Migration execution** (`migrate.py`) | Owner DSN (`neondb_owner`: `NOSUPERUSER`, `CREATEDB`, `CREATEROLE`, DB owner) | DDL in `public`, `CREATE`/`ALTER` tables/triggers/functions, `INSERT`/`UPDATE` on `schema_migrations`, `pg_advisory_xact_lock` | Yes (separate migration-only credential; never run in serving API) |
| **Application runtime — guest/mock & live staff** | Current Render runtime role **unverified privately**; if `neondb_owner`, `assert_staff_runtime_role` fails closed (`503`) | Dedicated login role via `configure_staff_runtime.py --role <role>`: `SELECT` on `schema_migrations`/`restaurants`/`menu_items`/`live_restaurants`, `SELECT/INSERT/UPDATE/DELETE` on `guest_sessions`/`guest_carts`, `SELECT/INSERT` on `guest_orders`/`order_idempotency`, column-only `UPDATE` on `restaurants(name,is_open)` & `live_restaurants(version,brand_label,hours,updated_at)`, `SELECT/INSERT/UPDATE` on `live_memberships`, `INSERT`-only on `live_membership_audit` | **No** (`assert_staff_runtime_role` explicitly rejects `CREATEDB`/`CREATEROLE`/DB owner/table owner) |
| **Guest cleanup** (`cleanup_guests.py`) | `ORDERLY_CLEANUP_DATABASE_URL` currently connects as `neondb_owner` (`52167467918`) | Only `SELECT`, `DELETE` on `guest_sessions` (cascades to `guest_carts`/`guest_orders`/`order_idempotency`) and `DELETE` on legacy `carts`, `orders` (per `backend/app/identity.py:234-253`); no DDL, no `live_membership_audit`, no `restaurants`/`menu_items` write | Over-privileged today; scope to a dedicated cleanup role under future hardening (requires separate owner authorization) |
| **Staff operations** (hosted UI/API) | Disabled (`ORDERLY_LIVE_ENABLED` off, Clerk keys absent) | Uses restricted application runtime role above + verified Clerk JWT + active `live_memberships` row | **No** |
| **Administrative / recovery access** | Separate operator dashboard / break-glass owner credential | Full backup (`pg_dump`), isolated restore, grant management via `configure_staff_runtime.py` | Operator-only, never stored in serving runtime env |

### Pooled vs direct endpoint verification (`normalized_endpoint_sha256_prefix`)

Neon pooled DSNs append `-pooler` to the first DNS label (e.g. `ep-xxx-pooler.<region>.aws.neon.tech`), whereas direct DSNs omit it (`ep-xxx.<region>.aws.neon.tech`). `migration_preflight.py` emits both `host_sha256_prefix` (exact host:port SHA-256 prefix) and `normalized_endpoint_sha256_prefix` (strips `-pooler` on `*.neon.tech` before hashing) strictly in private `--out` reports (`0600`). Compare `normalized_endpoint_sha256_prefix` privately between Render's `DATABASE_URL` and `ORDERLY_CLEANUP_DATABASE_URL` (and verify project/branch in the Neon console). Note: Neon pooled endpoints may reject startup `options=` parameters (`default_transaction_read_only=on`); use a direct endpoint for `migration_preflight.py` and `pg_dump`.

### Hosting and database provider identity

Render hosts the web API. The repository's [stabilization runbook](stabilization.md) identifies the production Neon PostgreSQL connection, and [October staging evidence](../qa/st13-staging-2026-10-06.md) identifies the Neon OrderlyApp project and historical production branch. These records identify the documented provider as Neon, not Render PostgreSQL; the current production DSN-to-project/branch/database binding and current Neon plan/recovery capabilities remain unverified. An authorized operator must verify them privately before planning any migration. Do not expose connection strings or passwords.

Render Free **web service** constraints (idle spin-down, ephemeral filesystem, paid-only pre-deploy command and limited interactive shell) explain the manual execution path; they do not establish database backup, expiration, or PITR policy. Render Free PostgreSQL documentation applies only if that database product is actually in use. Obtain current provider-specific backup and recovery capabilities for the verified Neon target; do not assume a retention window, PITR, or free replacement capacity. Stop if safe recovery would require unapproved spending.

## 5. Impact on Existing Data & Guest Operations

- Existing `001`–`006` data (`restaurants`, `menu_items`, `guest_sessions`, `guest_carts`, `guest_orders`, `order_idempotency`, legacy `carts`/`orders`) is untouched by `007`–`010` (all new foreign keys point outward from `live_*` to existing tables, adding zero destructive `ALTER`/`DROP` operations to existing tables).
- Until the actual hosted ledger is inspected and the schema readiness gap is resolved with owner authorization:
  - Guest catalog browsing remains functional once the backend wakes (`12` restaurants).
  - `GET /health/ready` remains HTTP `503` (`schema: "missing_migrations"`).
  - Live routes and `GET /api/orderly/live/staff/memberships` remain fail-closed (`503 storage_unavailable` when live mode is off, or unready).

## 6. Isolated PostgreSQL 16 Rehearsal Evidence (`2026-12-05`)

Executed against a disposable local PostgreSQL 16 cluster (`127.0.0.1:55432`) and Redis (`127.0.0.1:56379`) simulating a 001–006-only state with 12 restaurants (which the `2026-12-27` read-only hosted preflight subsequently confirmed is the actual hosted ledger state) + synthetic session, cart, receipt, and idempotency rows:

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

### Additional local PostgreSQL 16.13 rehearsal (`2026-12-27`, legacy no-checksum `001`–`006` + `migration_preflight.py` v2)

Executed locally against a disposable PostgreSQL 16.13 cluster simulating the exact observed `52167467918` state (`schema_migrations(version, applied_at)` with no `checksum_sha256`, `12` canonical restaurants, `48` menu items, owner role `sim_owner` with `NOSUPERUSER CREATEDB CREATEROLE` mirroring `neondb_owner` flags):

- **Pre-migration preflight v2 & schema-drift check**: exit `2` (`missing=[007..010]`, `null_checksum=[001..006]`, `legacy_ledger_missing_checksum_column=true`); `--compare-baseline` passed on clean `001`–`006` (`schema_clean_for_backfill=true`, exit `2`) and failed closed with exit `3` (`schema_clean_for_backfill=false`) when an unexpected column was added to `restaurants`. `--summary-only` stripped DB identity, server patch version, role flags, timestamps, host hash, and row counts.
- **Pre-migration readiness**: `GET /health/ready` returned HTTP `503` (`dependencies.schema: "missing_migrations"`).
- **Backup & isolated restore**: `pg_dump --format=custom --no-owner --no-acl` produced `21,515` bytes (`sha256: 3968908b30935f5571cba380c7a4873a6f5124f1448638001f371a5b316f17da`, `40` TOC entries); `pg_restore --single-transaction --exit-on-error --no-owner --no-acl` into empty `sim_restore` matched pre-migration SHA-256 digests verbatim for all `12` restaurants (`f79b300d...`), `48` menu items (`5a81d195...`), and `6` ledger rows.
- **Atomic failure rollback**: simulated error mid-transaction after `007_live_restaurants.sql` rolled back completely (`live_restaurants` absent, `schema_migrations.checksum_sha256` absent).
- **Migration execution & idempotency**: `migrate.py` applied checksum backfill + `007`–`010` in `178.4 ms` wall-clock (including Python startup/connect); second run completed in `161.3 ms` with zero changes; post-migration preflight exited `0` (`ready=true`); `GET /health/ready` returned HTTP `200` (`schema: "ok"`); restaurant and menu-item SHA-256 digests remained identical.
- **`010` trigger verification**: only `live_membership_audit.live_membership_audit_no_truncate` exists as a `BEFORE TRUNCATE` trigger; `live_order_events`/`live_payment_events` denied `TRUNCATE` with `SQLSTATE 42501` via missing runtime privilege.
- **Runtime role separation**: `assert_staff_runtime_role` **rejected** `sim_owner` (`503 storage_unavailable`) and **accepted** `sim_runtime` after `configure_staff_runtime.py --role sim_runtime`; all 7 denial checks (`TRUNCATE` on audit/order_events/payment_events, `SELECT` on audit, `DELETE` on guest_orders/live_memberships, `CREATE TABLE`) returned `SQLSTATE 42501`.
- **Checksum drift**: mutating `001_initial.sql` checksum caused `migrate.py` to exit non-zero with `Applied migration checksum drift detected: 001_initial.sql`.
- **Teardown**: PostgreSQL 16 stopped; temporary `pgdata`, Unix socket, dump, baseline JSON, `pg.log`, and scratch venv deleted (`teardown_complete: true`).

## 7. Operator Runbook (not executed; explicit owner approval required)

### Gate A — identify targets and inspect read-only

Record the API deployment revision, provider, project, branch, database, endpoint, current role and maintenance/recovery capability. Inspect the configured production binding privately in the operator dashboard. Use an authorized read-only session to inspect `current_database()`, `current_user`, the exact migration ledger (versions/checksums/timestamps), relevant row counts, object owners, grants, role memberships, default privileges, and restricted API role behavior. Compare the ledger to the reviewed migration files; do not assume 001–006 or 007–010 status. If drift or unexpected inventory exists, stop and escalate.

**Read-only ledger preflight (executed `2026-12-27` via CI run `52167467918`; authorized-operator re-run command below):** after the operator verifies the private DSN binding in the provider dashboard, run:

```bash
DATABASE_URL="<authorized-operator-readonly-dsn>" python backend/scripts/migration_preflight.py --compare-baseline /private/baseline-001-006.json --out /private/rs08-migration-preflight.json
```

The script enforces `default_transaction_read_only=on` and `statement_timeout=10000` in PostgreSQL, executes only static whitelisted metadata/aggregate-count/schema queries, compares the exact `schema_migrations` ledger (versions, SHA-256 checksums, NULL checksums, missing/extra/drift) against `backend/migrations/*.sql`, emits a non-reversible `host_sha256_prefix` (for private comparison against Render's `DATABASE_URL` host without printing credentials or hostnames), and optionally diffs `columns`, `constraints`, `indexes`, `triggers`, and `functions` against a clean local `001`–`006` baseline (allowing the legacy missing `schema_migrations.checksum_sha256` column). Output file mode is `0600`. Exit code `0` means ledger ready, `2` means ledger incomplete or drifted, and `3` means schema drift vs baseline (do **not** blindly backfill checksums on exit `3`).

**Public-repository security remediation (`2026-12-27`):** because `anmolsansi/OrderlyApp` is public, `.github/workflows/ci.yml` (`readonly-migration-preflight`) and `.github/workflows/migration-preflight.yml` now pass `--summary-only` and upload **no** database metadata artifact (omitting exact PostgreSQL patch version, role privilege flags, timestamps, host hashes, and row counts from public logs). Historical artifact `rs08-readonly-migration-preflight-52167467918` (ID `17998028923`) was **deleted** via GitHub API on `2026-12-27`; failed-run artifact `rs08-readonly-migration-preflight-52167105147` (ID `17998676821`) contains only a 0-byte file; raw job log `161314466757` masks `DATABASE_URL: ***` and contains no DB metadata. Residual disclosure: run `52167467918`'s GitHub Actions `$GITHUB_STEP_SUMMARY` HTML page still displays that non-credential metadata (no API exists to edit a single job summary without deleting the whole run); zero credentials, DSNs, tokens, raw hostnames, or customer data were exposed. Deleting the artifact does not reverse prior disclosure.

**Write-safety note for Gate B/C:** `.github/workflows/guest-cleanup.yml` runs daily on `main` (cron `17 3 * * *`; observed execution window ~`10:09–10:41 UTC` in Dec 23–27 due to GitHub schedule lag) against `ORDERLY_CLEANUP_DATABASE_URL`. **Avoiding the cleanup window alone does NOT guarantee a write-free migration interval**: public guest endpoints (`/v1/session`, `/v1/cart`, `/v1/orders`) may still write concurrently unless ingress is quiesced or post-snapshot writes are explicitly reconciled. Seven unit tests cover checksums, ledger comparison, legacy adaptation, schema-drift detection, direct/pooled endpoint fingerprinting, and public-summary redaction (`backend/tests/test_migration_preflight.py`).

Record two distinct verified targets: **MIGRATION_TARGET** (the approved existing hosted database) and **RECOVERY_TARGET** (a separate empty replacement database/branch, preferably isolated locally for rehearsal). Verify provider/project/branch/database identifiers independently against the dashboard and connection identity, not just environment-variable names. Reject identical or ambiguous targets; never use migration credentials as recovery credentials. Use separate, least-privilege connections. No credential is printed, committed, or placed in a shared log.

### Gate B — protected backup and recovery proof

Obtain owner approval for the maintenance/write-safety plan before backup or migration. Agree on retention, encrypted storage, access, recovery point and recovery time objectives. Quiesce writes (including scheduled cleanup) only with separate approval, or design and test a consistent change-capture/reconciliation plan that preserves every committed write after the snapshot. If neither is possible, stop.

Choose one exact absolute backup filename in an access-restricted encrypted directory on the authorized workstation. Set restrictive permissions (umask 077). Record that filename, timestamp, source identity, source revision, archive size and SHA-256 in a protected manifest; never use a glob. Use pg_dump custom format with the verified source connection. Preserve ownership/ACL metadata in the archive and separately record roles, grants, default privileges, ownership and required extensions without secrets. A logical dump does not automatically capture cluster-wide role definitions.

Verify the SHA-256 and archive TOC. Restore the exact verified file **only** into the independently verified empty recovery target, using pg_restore single-transaction and exit-on-error, without --clean or --if-exists. If provider restrictions require --no-owner/--no-acl, explicitly reconstruct the reviewed ownership/grant mapping in the isolated target and verify it; never silently omit it. Validate schema ledger/checksums, catalog, session/cart/order/receipt counts and representative data integrity, constraints, immutability, and actual restricted-login guard and denial tests. Record results and the recovery target identity. Do not proceed on a failed rehearsal.

### Gate C — production migration (separate explicit owner approval)

Owner must approve the exact migration target, reviewed application SHA, ledger-derived migration set, backup manifest, successful isolated recovery evidence, maintenance window and write preservation plan. Recheck target identity and checksum immediately before execution. Run the existing migrate.py against the approved migration target only, with the reviewed migration files; verify idempotence and exact ledger/checksums afterward. No privilege changes unless separately authorized. Verify readiness 200/schema ok, guest data parity, and staff fail-closed behavior without enabling Clerk or live ordering. If any check fails, stop and preserve the existing database and incident evidence.

### Gate D — recovery and cutover (separate explicit owner approval)

Never restore into the existing hosted database by default. Never use destructive restore flags, DROP, or TRUNCATE on it. Retain the original database, capture post-backup changes and reconcile them into a separately verified replacement before cutover; prove consistency and obtain owner acceptance of recovery point/data preservation. If data cannot be preserved, stop. Reverify ownership/grants, actual restricted login, readiness, and catalog/receipt parity on the replacement. Only the owner may authorize the separate production connection cutover and write resumption. Keep the prior database protected until reconciliation and rollback/retention criteria pass. A code rollback alone is not database recovery.

## 8. Tracking

[Hosted schema readiness operations issue #99](https://github.com/anmolsansi/OrderlyApp/issues/99) tracks verified readiness failure, unknown applied inventory, provider verification, recovery and authorization gates. This is a production blocker, not a mandatory dependency of isolated synthetic RS-10. RS-10 remains gated by explicit CON-08 technical handoff under #92 / OPE-357. No hosted migration, restore, privilege change, credential change, activation or spending was performed or authorized by this document.
