# RS-10 — Dependency & Implementation Handoff Package (`2026-12-27`)

**Status:** **ELIGIBLE** to start isolated synthetic development (**implementation NOT started**).

## 1. Pinned baseline & prerequisite handoffs

- **Accepted base revision:** `main@7e694c32ac5f8994786ef259cfa46f2005f66f0e` (PR `#102` `d17da7a` + PR `#103` `7e694c3`; integrated CI `52177553741`).
- **Consumed contracts (scoped synthetic only; NOT frozen until post-`RS-12` checkpoint under PR `#95`):**
  - `CON-01` (`live-v1` envelopes & synthetic fixtures): merged (`RS-01`, PR `#61`).
  - `CON-08` (staff sign-in & restaurant selection): **APPROVED AND RECORDED** (`2026-12-27` at `7e694c32ac5f8994786ef259cfa46f2005f66f0e`; Scope A complete, Scope B `#98` / DB `#99` open).
  - `CON-09` (owner settings): merged (`RS-09`, PR `#90`, `54d6b52`; cycle-limited synthetic handoff via `#95`).
- **Contract produced by RS-10:** `CON-10` (`GET /v1/live/staff/restaurants/{rid}/menu`, owner `PUT .../menu/{item_id}`, `order_staff`/`owner` `PUT .../menu/{item_id}/availability`; `expected_catalog_version` optimistic concurrency; integer INR paise `0..2147483647`).

## 2. Owned files (per `docs/tickets/restaurant-service/RS-10.md`)

- **CREATE** `backend/app/live_menu.py`
- **EDIT** `backend/app/staff_routes.py`
- **CREATE** `backend/tests/test_live_menu.py`

Do not modify existing mock pricing/cart/receipt contracts, applied migrations `001`–`006`, fixture catalog data, real credentials, or hosted account settings without explicit authorization.

## 3. Architect decisions required at RS-10 kickoff (from `#92`)

1. **`W7-C` — Least-privilege DB grant expansion:** `backend/scripts/configure_staff_runtime.py` currently grants `SELECT` only on `menu_items`, and `backend/app/staff_db_security.py` rejects `live_restaurants.catalog_version` `UPDATE`. Before coding restricted-login writes, authorize the exact column/table grants (`menu_items` `INSERT`/`UPDATE`, `live_restaurants.catalog_version` `UPDATE`), matching actual-login guard rules, targeted security review, and file ownership outside the 3 files above.
2. **`W7-D` — Pricing & catalog compatibility rules:** Reconcile `live-v1` money range `0..2147483647` with `menu_items.price_cents CHECK (price_cents > 0)`, confirm mock USD vs live INR storage isolation, global text `id` collision / new UUID policy, `GET` role matrix, version/no-op & `409` conflict recovery semantics, and proof of next-quote calculation while keeping historical receipts byte-identical.

## 4. Mandatory verification boundary for RS-10

- Use an isolated disposable PostgreSQL 16 database migrated through `001`–`010` with a separate migration owner and restricted login (never `neondb_owner`, never production Neon).
- Verify all 5 numbered acceptance criteria in [RS-10.md](../tickets/restaurant-service/RS-10.md): owner price edit changes next quote without mutating preserved receipts; `order_staff` can toggle availability but cannot change price/modifiers; malformed modifier rules rejected & concurrent stale edits return `409`; contract fixture conformance; mock cart/checkout/receipt regressions unchanged.
- Verification command: `python -m pytest backend/tests/test_live_menu.py` + full CI.

## 5. Explicitly out of scope / still blocked independently

- Scope B hosted cold-start verification (`#98`), hosted DB readiness (`#99` / `OPE-359`), hosted Clerk/staff activation, Cycle 02 independent security acceptance & formal freeze (post-`RS-12`), and commercial production readiness remain **OPEN / NOT APPROVED** and must **not** be triggered during isolated `RS-10` work.
