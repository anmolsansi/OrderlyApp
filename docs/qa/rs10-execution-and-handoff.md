# RS-10 Execution Report, W7-C/D ADR & Downstream Handoff Package (`2026-12-29`)

**Status:** **Implemented and locally verified on `feature/rs10-live-menu-management` (PR pending review & merge).** Not yet merged to `main`, `CON-10` **NOT FROZEN** (post-`RS-12` Cycle 02 independent security acceptance and formal contract freeze remain deferred, not waived).

## 1. Git Baseline & Synchronization Record

- **Repository:** `https://github.com/anmolsansi/OrderlyApp`
- **PR `#104` status:** Merged (`2026-12-29T07:24:13Z`) at `03cf50012960873749ee443d1f976590dd7a22f9`.
- **RS-08 accepted implementation revision:** `7e694c32ac5f8994786ef259cfa46f2005f66f0e` (`7e694c3..03cf500` contains only PR `#104`'s 6 docs files).
- **Authoritative `main` baseline CI:** Run `52472459739` — `success` (`Backend and recovery`, `Dependency security`, `Web quality`, `Chromium runtime`, `Local fixture preview E2E`, `API product E2E`, `Release candidate evidence` all `success`; `Read-only hosted migration preflight` `skipped`).
- **RS-10 branch / base SHA:** `feature/rs10-live-menu-management` branched from `03cf50012960873749ee443d1f976590dd7a22f9`.
- **Preserved untouched local files:** `M next-env.d.ts`, `AGENTS.md`, `docs/code-map.md`, `docs/designs/restaurant-service.md.review.z0WyXQ/`, `docs/qa/st10-main-2026-10-05/`, `docs/qa/stabilization-main-2026-10-05/`, `graphify-out/*`, `test-results/`, `.env.local` (untracked, gitignored).

## 2. Requirements & Acceptance Register

| ID | Requirement / Criterion | Files | Verification | Status |
| --- | --- | --- | --- | --- |
| `RS-10.01` | Strict canonical modifier validation and integer INR paise (`0..2147483647`), no silent `default_option_id` fill | `backend/app/live_menu.py` | `test_live_menu.py` unit + fixture tests | PASS (branch) |
| `RS-10.02` | Atomic `live_restaurants.catalog_version` bump in same transaction; availability route rejects pricing/modifier/extra fields | `backend/app/live_menu.py`, `backend/app/staff_routes.py` | `test_round_trip_*`, `test_max_version_*`, `test_concurrent_*` | PASS (branch) |
| `RS-10.03` | Every read/write scoped by `restaurant_id` + fresh post-lock membership check; foreign UUID collision returns `404` via `INSERT ... ON CONFLICT (id) DO NOTHING` | `backend/app/live_menu.py` | `test_authorization_tenant_isolation_and_foreign_uuid_collision` | PASS (branch) |
| `RS-10.04` | Owned + authorized regression/migration/grant tests, docs delta, diff & security review | `backend/tests/test_live_menu.py`, `test_live_settings.py`, `test_migration_preflight.py`, docs | `496/496` backend, `435/435` frontend, `2/2` contracts, backup/restore | PASS (branch) |
| `RS-10.05` | PR review/merge under governance, record merged SHA & CI, finalize handoff | GitHub PR | Pending PR review/merge | PENDING |
| AC-1 | Owner price edit changes next INR paise calculation while stored `live_receipts.snapshot` stays byte-identical | `live_menu.py`, `test_live_menu.py` | `test_price_edit_updates_next_calculation_preserves_receipt_and_mock_catalog` | PASS (branch) |
| AC-2 | `order_staff` toggles availability (`200`) but cannot edit price/modifiers (`403` full PUT, `422` extra fields) | `live_menu.py`, `staff_routes.py` | `test_round_trip_ordering_noop_and_availability_lifecycle` | PASS (branch) |
| AC-3 | Malformed modifier min/max/default rejected (`422`); concurrent stale edits return `409 version_conflict ["expected_catalog_version"]` | `live_menu.py`, `test_live_menu.py` | `test_strict_item_and_modifier_validation_*`, `test_concurrent_edits_*` | PASS (branch) |
| AC-4 | `CON-10` positive & negative fixtures (`CON-10-1`, `CON-10-2`, `unknown_mutation_field`, `foreign_restaurant`, `money_string`, `money_boolean`) match | `live_menu.py`, `tests/fixtures/restaurant-service/v1.json` | `test_con10_fixture_bundle_positive_and_negative_contracts` | PASS (branch) |
| AC-5 | Mock catalog, cart, checkout, receipt, identity, settings & migration regressions pass unchanged | `store.py`, `backend/tests/*`, `tests/*` | Full pytest (`496/496`), Vitest (`435/435`), contract fixtures (`2/2`) | PASS (branch) |

## 3. W7-C & W7-D Architecture Decision Record

Authoritative source: GitHub `#92` comment `7237873567` (authorized design scope expansion beyond `RS-10.md`'s initial 3-file list).

- **W7-C (least-privilege storage & grants):**
  - **Selected:** Additive `backend/migrations/011_live_menu_items.sql` (SHA-256 `cd57f30fd2db9b37bac939bb3ecf7654065e63d94fd62bacbe557351b6a21b92`) creating `public.live_menu_items` with `id UUID PRIMARY KEY`, `restaurant_id TEXT NOT NULL REFERENCES live_restaurants(restaurant_id) ON DELETE RESTRICT`, `price_cents INTEGER NOT NULL CHECK (price_cents >= 0)`, `modifier_groups JSONB` array check, index `(restaurant_id, id)`, and `REVOKE ALL ON live_menu_items FROM PUBLIC`.
  - **Exact grants (`backend/scripts/configure_staff_runtime.py`) & actual-login guard (`backend/app/staff_db_security.py`):**
    - `public.live_menu_items`: `SELECT`, column-only `INSERT` (`id, restaurant_id, name, description, price_cents, image_emoji, popular, available, modifier_groups`), column-only `UPDATE` (`name, description, price_cents, image_emoji, popular, available, modifier_groups, updated_at`). Denied: `INSERT (created_at, updated_at)`, `UPDATE (id, restaurant_id, created_at)`, table-wide `INSERT/UPDATE/DELETE/TRUNCATE/TRIGGER`, `PUBLIC`/inherited excess grants, ownership.
    - `public.live_restaurants`: adds `UPDATE (catalog_version)` alongside existing `version, brand_label, hours, updated_at`. Denied: `ordering_enabled`, `synthetic`, `pricing_version`, `pricing_profile`, `demo_owner_id`, table-wide `UPDATE/DELETE/TRUNCATE/TRIGGER`, `INSERT`.
    - `public.menu_items`: remains strictly `SELECT`-only; added to non-owner check in `assert_staff_runtime_role`.
    - Re-running `grant_staff_runtime` explicitly revokes accidental prior table-wide and per-column `INSERT`/`UPDATE` grants before reapplying the exact allowlist.
- **W7-D (money, IDs, roles & concurrency):**
  - **Rejected alternative:** Widening `public.menu_items` `CHECK (price_cents > 0)` or adding a currency discriminator. Mock `store.py` reads all `menu_items` rows unfiltered into USD `models.MenuItem(gt=0)` and `seed_postgres.py` deletes all `menu_items`; mixing live INR paise `0..2147483647` would leak currencies and break mock checkout.
  - **Selected:** Strict integer INR paise `0..2147483647` on `price_cents` and `price_delta_cents` (legacy field names retained per `CON-10`). Canonical lowercase UUID required on writes; `LiveMenuItem.id: str` stays opaque for DTO-level synthetic fixture `i-one`. Path/body mismatch -> `422 ["item.id"]`; malformed path `item_id` -> `422 ["item_id"]`; foreign UUID on create -> `404` via `INSERT ... ON CONFLICT (id) DO NOTHING`.
  - **Roles:** `owner` + `order_staff` for `GET .../menu` and `PUT .../menu/{item_id}/availability`; `owner` only for `PUT .../menu/{item_id}`; `cashier` denied (`403`).
  - **Concurrency:** `READ COMMITTED`, pre-lock role check -> `live_restaurants` lock (`FOR SHARE` read / `FOR UPDATE` write) -> post-lock role check -> compare `expected_catalog_version >= 1` even on no-op -> deterministic `ORDER BY id ASC` -> single `catalog_version` increment per create or changed edit; unchanged current-version PUT is a true no-op; stale or `MAX_VERSION` mutation returns `409 version_conflict ["expected_catalog_version"]`.
  - **Modifier rules:** Strict Pydantic (`extra="forbid"`, `strict=True`). Required `single` groups with `default_option_id=None` are accepted without silently auto-filling the first available option (unlike legacy mock `catalog.py`); any non-null `default_option_id` must reference an available option. C0, `DEL`, and C1 control characters (`0x00`–`0x1F` except `\n/\r/\t` in `description`, `0x7F`–`0x9F`) are rejected.

## 4. Architecture & Request Flow

```mermaid
flowchart LR
  UI["Client / Staff UI"] --> GW["Next.js Gateway\napp/api/orderly/[...path]/route.ts\n(already allowlists CON-10)"]
  GW --> API["FastAPI staff_routes.py\n/v1/live/staff/restaurants/{rid}/menu*"]
  API --> AUTH["staff_principal\nORDERLY_LIVE_ENABLED + Clerk RS256 JWT"]
  AUTH --> BODY["_read_update\n64 KiB cap + unique JSON keys + strict DTO"]
  BODY --> CONN["staff_connection\nREAD COMMITTED + timeouts + assert_staff_runtime_role"]
  CONN --> SVC["live_menu.py\npre-role -> lock live_restaurants -> post-role -> version check"]
  SVC --> DB[("PostgreSQL 16\nlive_restaurants + live_menu_items\n(isolated from mock menu_items)")]
```

No gateway changes were needed: `app/api/orderly/[...path]/route.ts` already allowlists `GET .../menu`, `PUT .../menu/{item_id}`, and `PUT .../menu/{item_id}/availability` with `authority: 'staff'`.

## 5. Migration Numbering Conflict Note (for Future Dispatch)

`backend/scripts/migrate.py` enforces contiguous numbering from `001`. Existing applied/branch migrations now occupy `001`–`011`, colliding with older proposed filenames in unimplemented packets:

| Proposed migration in packet | Owner | Conflict | Action when dispatched |
| --- | --- | --- | --- |
| `010_live_promotions.sql` | `RS-16` | Already taken by `010_staff_audit_truncate.sql` (`RS-06`) | Renumber to next contiguous slot (e.g. `012_live_promotions.sql`) in reviewed PR |
| `011_live_contacts.sql` | `RS-24` | Taken by `011_live_menu_items.sql` (`RS-10`) | Renumber to next contiguous slot (e.g. `013_live_contacts.sql`) in reviewed PR |
| `012_live_campaigns.sql` | `RS-27` | Downstream shift | Renumber to next contiguous slot (e.g. `014_live_campaigns.sql`) in reviewed PR |

Existing unimplemented ticket packets were left unedited outside RS-10's write scope.

## 6. Security Review Summary

- **BOLA / tenant isolation:** Every `live_menu_items` query and update includes `restaurant_id = %s`; foreign UUID insert collisions return `404` without lookup/update; parent `live_restaurants` excludes `synthetic = true`.
- **BFLA / role separation:** `owner` only for full item PUT; `owner`/`order_staff` for GET & availability PUT; `cashier` denied (`403`); unauthorized callers with malformed `item_id` receive `403`/`404` before `422`.
- **Mass assignment / strict validation:** `extra="forbid"`, `strict=True`, duplicate JSON key rejection, 64 KiB cap, canonical lowercase UUID, `bool`/`float`/`str` rejected on money/version fields, C0/DEL/C1 control chars rejected.
- **SQL injection:** Static parameterized SQL throughout; fixed column list constant `_ITEM_COLUMNS`.
- **DB privilege boundary:** Actual-login guard rejects owner/DDL/excess column/table/`PUBLIC`/inherited rights; `menu_items` stays `SELECT`-only; `pricing_profile`, `ordering_enabled`, `synthetic`, `demo_owner_id`, and `live_menu_items.{id,restaurant_id,created_at}` stay immutable.
- **Stale membership & locking:** Re-checks active membership after waiting on parent `live_restaurants FOR UPDATE`; lock order (`live_restaurants` -> `live_menu_items`) matches `staff_memberships` and `live_settings` to prevent deadlocks.
- **Error leakage & cache control:** Standard `{error:{code,message,fields,request_id}}` envelope; DB errors map to `503 storage_unavailable`; `Cache-Control: no-store` on all responses.
- **Known shared-role residual (documented in `#92`):** The runtime role is shared service authority, not per-tenant RLS; application principal + tenant predicates remain mandatory. Compromised runtime remains a distinct threat.
- **Downstream overflow note (`RS-15`/`RS-17`):** Both base `price_cents` and each option `price_delta_cents` allow `0..2147483647`. Downstream live quote/pricing (`RS-15`/`RS-17`) MUST enforce `<= 2147483647` on summed unit/line/order INR paise totals before persisting or returning DTOs.

## 7. Local Verification Evidence (`2026-12-29`)

- **Frontend unit tests:** `npm run test` — exit `0` (`23/23` files, `435/435` tests passed).
- **Contract fixtures (TS):** `npm run test:contracts` — exit `0` (`2/2` tests passed).
- **Typecheck & lint:** `npm run typecheck` — exit `0`; `npm run lint` — exit `0` (`0` errors, `19` pre-existing warnings).
- **Backend suite (isolated PG16.13 + Redis 8.8.0 + migrations `001`–`011`):** `python -m pytest backend/tests -q` — exit `0` (`496 passed, 1 warning in 29.26s`).
  - Covers `test_live_menu.py` (DTO/fixtures, strict validation, full lifecycle, authz/tenant isolation, foreign UUID collision, concurrency barriers, queued revocation, atomic rollback, `MAX_VERSION`, corrupt JSONB, DB CHECK constraints, least-privilege grants, `PUBLIC`/excess/missing-grant fail-closed guard, double re-grant idempotency, receipt byte-identity, mock catalog isolation, `001`–`010` -> `011` idempotent upgrade).
  - Covers `test_live_settings.py`, `test_staff_memberships.py`, `test_migration_preflight.py` (`11` migrations + `011` SHA-256), and all existing mock/Redis/security tests.
- **Backup/restore rehearsal:** `pg_dump --format=custom --no-owner --no-acl` -> `pg_restore --single-transaction --exit-on-error --no-owner --no-acl` verified complete synthetic receipt and all `11` migration checksums.
- **Cleanup:** Disposable PG16 cluster, Redis instance, Unix socket, dump, scratch venv, and `backend/orderlyapp_backend.egg-info` removed immediately by exit trap.
- **Not run locally:** `npm run build` (avoided overwriting pre-existing dirty `next-env.d.ts`; verified in PR CI). Hosted tests NOT run against production DBs.

## 8. Scoped Handoff Package (`RS-41` & `RS-12` — post-merge)

Once this PR merges to `main` with green CI:

- **Provided contract:** `CON-10` (scoped synthetic only, **NOT FROZEN** until post-`RS-12` Cycle 02 checkpoint):
  - `GET /v1/live/staff/restaurants/{rid}/menu` -> `200 Menu` (`owner`, `order_staff`)
  - `PUT /v1/live/staff/restaurants/{rid}/menu/{item_id}` -> `201` (create) / `200` (edit/no-op) `Menu` (`owner` only)
  - `PUT /v1/live/staff/restaurants/{rid}/menu/{item_id}/availability` -> `200 Menu` (`owner`, `order_staff`)
  - Strict integer INR paise `0..2147483647`, `expected_catalog_version >= 1`, `409 version_conflict ["expected_catalog_version"]`, canonical lowercase UUID for writes, opaque `id: str` in `Menu` reads.
- **`RS-41` (`CON-41`, typed live API adapter):** Consumes `CON-01` and `CON-07` (follows `RS-10` in serial Cycle 02 order); map snake_case `Menu`, `MenuItemUpdate`, `AvailabilityUpdate` to camelCase strictly, treat 5xx/network/malformed mutation responses as `uncertain`, never retry automatically or broaden `lib/api.ts`.
- **`RS-12` (`CON-12`, table links):** Consumes `CON-01`, `CON-09`, `CON-10`; follow the same `live_restaurants` parent lock order (`FOR SHARE` / `FOR UPDATE`) and actual-login guard rules; `live_tables` grants must be reviewed if added to runtime role.
- **`RS-13` / `RS-15` / `RS-17` / `RS-51` notes:** Read live items strictly from `public.live_menu_items` filtered by `restaurant_id` (never `public.menu_items`), validate summed INR paise totals `<= 2147483647`, and refresh `GET .../menu` on `409 version_conflict`.

## 9. Separate Status Summary (Do Not Collapse)

- **RS-10 implementation (branch):** COMPLETE & locally verified (`496/496` backend, `435/435` frontend).
- **RS-10 integration / PR merge:** PENDING PR review & merge.
- **RS-41 / RS-12 eligibility:** Pending RS-10 merge & handoff recording.
- **Hosted guest catalog operational acceptance (`#98` / Scope B):** OPEN (unchanged).
- **Hosted Neon database readiness (`#99` / `OPE-359`):** OPEN (once RS-10 merges, `#99` will expect `007`–`011` instead of `007`–`010`; production migrations NOT authorized).
- **Cycle 02 independent security acceptance & formal freeze:** DEFERRED until post-`RS-12` checkpoint (not waived).
- **Commercial production readiness (Scope C):** NOT APPROVED.
