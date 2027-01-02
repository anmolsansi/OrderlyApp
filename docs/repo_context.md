# OrderlyApp repository context — updated 2026-10-05

This file describes the current stabilization architecture. The canonical implementation order and slice contracts live in [`development.md`](../development.md). This document was originally structured through ST-08; the ST-11 section below records the current C8 operational boundary without taking over ST-13's final cross-ticket guide reconciliation.

## Product and maturity

OrderlyApp is a portfolio voice-assisted food-ordering marketplace with mock checkout. The application is still in stabilization. It is not ready for real customer orders or payments.

ST-01 established reproducible baseline contracts and CI. ST-02 moved cart/order ownership to a private server-issued guest session. ST-03 replaced local password/account simulation with a browser-only demo profile that has no ownership authority. ST-04 made the backend catalog authoritative. ST-05 made `/v1/cart` a PostgreSQL-only, owner-scoped, revisioned compare-and-swap resource. ST-06 added deterministic `mock-v1` quotes and immutable receipt snapshots. ST-07 made C6 checkout atomic and idempotent. ST-08 cut discovery, menu customization, and basket review over to typed C3/C4 browser adapters. Later stabilization slices completed the checkout/recovery and UI-resilience work. ST-11 now adds C8 operational readiness: truthful live/readiness probes, non-mutating serving startup, serialized/checksummed migrations, bounded guest retention, checkout abuse limits, and recovery evidence. ST-13 still owns final release-guide reconciliation and public deployment acceptance.

## CI runner and dependency-audit troubleshooting (2026-11-21)

The shared stabilization workflow is `.github/workflows/ci.yml`. GitHub's `ubuntu-latest` runner resolved to Ubuntu 26.04 on November 21, 2026, while the locked Playwright 1.59.1 browser installer refused `playwright install --with-deps chromium` on that operating system. The browser-runtime, API E2E, and local-demo E2E jobs use the explicit supported `ubuntu-24.04` runner. This is a CI runner compatibility pin, not a change to the deployed application or its browser-test coverage. Reevaluate it when the project's Playwright version supports the newer image.

The dependency-security job installs with `npm ci --ignore-scripts` under Node 22 and npm 11.20.0, then runs strict `npm audit --audit-level=high` and `pip-audit --local --strict`. The November 21 run identified high/critical Node findings in Next.js, Vite and Zod; Python audit was clean. Resolve dependency advisories in the manifest and committed `package-lock.json`, never by disabling audits, changing the severity threshold, or relying on uncommitted runtime dependency updates.

To reproduce the JavaScript checks after a lockfile update on Node 22:

```bash
npm install --global npm@11.20.0
npm ci --ignore-scripts
npm audit --audit-level=high
npm run lint
npm run test:contracts
npm run test
npm run typecheck
npm run build
```

All browser suites remain mandatory, with real Chromium launch and positive Playwright test discovery; the release-evidence job must continue failing closed if any required job fails or is skipped. A working branch's CI results prove the branch, not a previously failed commit on `main`. Rollback is the tested repair commit revert, followed by another fully green CI run. See [the failure and repair tracker](https://github.com/anmolsansi/OrderlyApp/issues/58) for the exact affected run and completion evidence.

## Current architecture

| Area | Source | Current behavior |
|---|---|---|
| Frontend | `app/**` | Next.js marketplace UI. Stabilized product flows consume the typed browser/API boundaries established by ST-08 through ST-10. |
| Same-origin API gateway | `app/api/orderly/[...path]/route.ts` | Fixed upstream, explicit path/method allowlist, origin checks, 64 KiB body cap, timeout, safe header/cookie forwarding. C6 `Idempotency-Key` forwards only on order POST. |
| Browser API client | `lib/api.ts` | Typed catalog/cart/checkout results, strict normalization, abortable reads, serialized C4 writes, explicit `api|local_demo` selection, and no API-error-to-fixture fallback. |
| Cart helpers | `lib/cart.ts` | Catalog-source-aware validation/pricing helpers plus separate local-preview, API-draft, and accepted-cart namespaces. Browser storage never becomes C4 API authority. |
| Marketplace helpers | `lib/marketplace.ts` | Discovery/filter/sort/default-modifier behavior accepts an explicit catalog source. |
| Demo profile | `lib/auth.ts`, sign-in/account pages | Password-free C2 presentation profile and fixed synthetic addresses in versioned local storage. Never server authentication. |
| API | `backend/app/main.py` | Public catalog plus versioned `/v1` guest session, revisioned cart, C5 quote, atomic C6 order submit, immutable receipt read, C8 live/readiness probes, and checkout abuse enforcement. |
| Cart service | `backend/app/cart_service.py` | C4 PostgreSQL boundary with row lock/CAS revision checks, whole-cart atomic mutation, typed conflict/validation/storage failures. |
| Order service | `backend/app/order_service.py` | C6 strict UUID idempotency key, canonical validated-body SHA-256, replay checks, quote revalidation, receipt/key/cart single transaction, and C8 guest-row coordination with retention cleanup. |
| Canonical catalog | `backend/app/catalog.py`, `backend/app/store.py` | Coherent snapshots with explicit availability/modifier rules and canonical item/option pricing. C4/C6 reuse C3 validation. |
| Pricing/receipt domain | `backend/app/pricing.py` | Deterministic integer `mock-v1` quote rules, half-up tax, promotion policy, catalog fingerprint, canonical receipt lines, immutable snapshots. |
| Guest identity / retention | `backend/app/identity.py`, `backend/scripts/cleanup_guests.py` | Opaque HMAC-signed token, hashed lookup, 30-day expiry, reset/revocation, exact-origin enforcement, and explicit bounded cleanup batches using `FOR UPDATE SKIP LOCKED`. |
| Persistence | `backend/app/store.py`, `backend/app/database.py` | PostgreSQL is API-mode catalog, C4 cart, C5 receipt, and C6 checkout authority. Redis is ephemeral only and is not an order/cart/receipt correctness fallback. |
| Migrations / seed lifecycle | `backend/scripts/migrate.py`, `backend/scripts/seed*.py` | Migrations are explicit, single-writer, checksum-verified deploy work. Fixture seed is explicit non-production work and never normal serving startup. |
| Contract fixtures | `tests/fixtures/contracts/*.json` | C1-C7 are frozen by their provider slices; C8 is frozen by ST-11 for readiness, startup lifecycle, retention, and checkout-abuse behavior. |
| Browser tests | `e2e/**` | API-backed product regression coverage plus independent Chromium runtime proof. |
| Deployment manifests | `backend/Dockerfile`, `docker-compose.yml`, `infra/render.yaml` | API serving start is application-only. Docker/Compose use C8 readiness; Compose uses a one-shot migration prerequisite; Render declares pre-deploy migration and scheduled guest cleanup. |
| CI | `.github/workflows/ci.yml` | Node 22, npm 11.20.0, Python 3.12, PostgreSQL + Redis integration, C8 readiness, Chromium/E2E proof, and transaction-consistent PostgreSQL receipt backup/restore rehearsal. |

## ST-02 ownership boundary

The browser receives `orderly_guest`, an opaque signed token. It never receives the internal guest owner ID. PostgreSQL stores a hash of the token nonce and a separate guest ID. Protected ownership is derived only from the verified cookie.

The backend cookie path is `/v1`. The Next.js gateway rewrites it to `/api/orderly` so the browser sends it only to the same-origin gateway. Caller-provided owner headers, URL session IDs, and order-body `session_id` fields are not ownership sources.

See [`docs/ST02_GUEST_SESSIONS.md`](ST02_GUEST_SESSIONS.md).

## ST-03 presentation-profile boundary

The demo profile is local presentation data only. Its stored shape is `{schemaVersion:1,id,name,defaultAddressId}`. It has no password, auth token, server guest ID, owner ID, or session ID.

C2 uses:

- `orderlyapp.marketplace.demoProfile.v1`
- `orderlyapp.marketplace.demoAddresses.v1`

Changing the local profile does not rotate the server guest cookie. **Forget local profile** clears presentation data only. **Start fresh guest session** is the explicit C1 ownership reset.

See [`docs/ST03_DEMO_PROFILES.md`](ST03_DEMO_PROFILES.md).

## ST-04 canonical catalog boundary

C3 makes the backend catalog authoritative for names, item prices, modifier option deltas, delivery fees, explicit availability, and modifier selection rules.

Each logical catalog/cart/pricing/order operation builds one coherent `CatalogSnapshot`. Cart writes and checkout validate submitted IDs against C3 and rebuild canonical labels/prices before persistence. Malformed authoritative catalog data fails closed.

With `DATABASE_URL` configured, PostgreSQL is catalog authority. API mode does not silently switch to JSON when configured storage fails. JSON remains an explicit local fixture/seed source.

See [`docs/ST04_CANONICAL_CATALOG.md`](ST04_CANONICAL_CATALOG.md).

## ST-05 revisioned cart boundary

C4 makes PostgreSQL the only `/v1/cart` API authority. A guest cart begins at revision 0. PUT and DELETE require a strict non-negative `expected_revision`. Each mutation locks the owner row, compares revisions, and either commits the complete new basket at revision +1 or returns HTTP 409 `cart_conflict` with `current_cart` unchanged.

C4 write input contains line IDs, restaurant/item IDs, quantity, modifier IDs, and optional instructions. Item labels and prices are output-only authority from C3.

Redis and JSON are not consulted by C4. Storage failure returns `storage_unavailable`, not a successful alternate-store cart.

See [`docs/ST05_REVISIONED_CARTS.md`](ST05_REVISIONED_CARTS.md).

## ST-06 deterministic quote and immutable receipt boundary

C5 makes quote money deterministic and receipt reads historical. `POST /v1/checkout/quote` reads the verified guest's C4 cart and C3 catalog in one transaction, requires `expected_revision`, validates the canonical cart, and returns the revision plus catalog/pricing fingerprint.

`mock-v1` uses integer money rules and half-up tax. New receipts in `guest_orders` contain immutable canonical line details, checkout fields, totals, creation time, and pricing version. Receipt reads do not join current menu/profile data and do not reprice.

See [`docs/ST06_DETERMINISTIC_RECEIPTS.md`](ST06_DETERMINISTIC_RECEIPTS.md).

## ST-07 atomic idempotent checkout boundary

C6 requires a UUID `Idempotency-Key`, strict body, quoted cart revision, and C5 fingerprint. A new request locks the verified guest ownership row and the C4 cart, rechecks the idempotency ledger, revalidates C3/C5 inputs, writes one immutable receipt plus the guest-scoped idempotency record, and clears/revisions the cart in one PostgreSQL transaction.

Exact owner/key/body replay returns the stored receipt. Reusing the key with a different body returns `idempotency_conflict`. Different keys against one stale cart revision serialize on the cart row. ST-11's guest-row lock additionally coordinates checkout with retention cleanup without changing the C6 public contract.

See [`docs/ST07_ATOMIC_CHECKOUT.md`](ST07_ATOMIC_CHECKOUT.md).

## ST-08 typed web adapter boundary

C7 is the browser boundary established for discovery, customization, and basket state.

### Explicit data mode

Browser behavior is selected with:

```text
NEXT_PUBLIC_ORDERLY_DATA_MODE=api|local_demo
```

The default is `api` for existing environments. Any other explicit value is invalid.

In `api` mode, restaurant/menu data comes only from C3 and cart state comes only from C4. An API failure remains a typed failure and never activates fixtures.

In `local_demo`, restaurant/menu data comes from bundled fixtures and the basket is stored only in `orderlyapp.marketplace.localDemoCart.v1`. ST-08 pages show a persistent **Local fixture preview** label, make no guest bootstrap/API call, and do not expose checkout entry.

### Typed results and strict mapping

The browser adapter exposes:

```ts
{ ok: true, data: T }

{
  ok: false,
  kind: 'validation' | 'conflict' | 'session' | 'network' | 'server',
  error: { code, message, requestId?, fields?, currentCart? }
}
```

C3/C4 snake_case payloads are normalized into browser camelCase only after shape checks. A malformed 2xx payload becomes `server / invalid_response`. C4 top-level `current_cart` is normalized to `error.currentCart`.

### Honest cart mutation behavior

The cart UI distinguishes:

1. accepted server basket and revision
2. attempted next basket
3. optional recovery draft

A failed mutation does not optimistically replace the accepted basket. The attempted items are kept under `orderlyapp.marketplace.apiCartDraft.v1` as recovery intent only.

On `409 cart_conflict`, the UI shows the server-provided `current_cart` and preserves the attempted change separately. **Reapply my change** sends the attempted list against the conflict-provided current revision. Cross-restaurant replacement also requires an explicit user confirmation.

Within one browser tab, C4 mutations are serialized. Reads support `AbortSignal`, and page effects suppress obsolete responses.

In `local_demo`, the fixture basket remains isolated from API-owned C4 state and is never an outage fallback.

See [`docs/ST08_WEB_ADAPTER.md`](ST08_WEB_ADAPTER.md) for detailed mappings, state transitions, storage namespaces, tests, and rollback.

## ST-11 C8 operational boundary

C8 distinguishes process liveness from application readiness.

- `GET /health/live` proves only that the API process can answer. It does not claim PostgreSQL or migration readiness.
- `GET /health/ready` uses bounded probes and returns 200 only when required API identity configuration is valid, PostgreSQL is reachable, the migration ledger exists, all repository migrations are recorded, and checkout-abuse configuration is valid. Dependency failures return a redacted 503 envelope with no connection strings, tokens, cookies, or secrets.
- Legacy `/health` is retained for compatibility but is not deployment readiness evidence.

Serving startup is non-mutating. Uvicorn starts the API. Migration is a separate serialized operation, and fixture seed requires `ORDERLY_ALLOW_FIXTURE_SEED=1` in an explicitly non-production environment. The migration runner validates the ordered migration set, takes a PostgreSQL advisory transaction lock, stores SHA-256 checksums in the ledger, and fails closed on drift.

Anonymous retention is explicit scheduled work, not a side effect of session bootstrap. Each SQL batch handles at most 100 expired/revoked guests and locks candidates with `FOR UPDATE SKIP LOCKED`. New C6 checkout locks the same guest row before durable work, so cleanup skips an in-flight checkout rather than deleting its ownership record.

Checkout abuse counters are ephemeral Redis state. Defaults are a 60-second window, 10 attempts per guest, and 120 aggregate attempts. Exceeding either limit returns HTTP 429 with `Retry-After`. If required counter enforcement is unavailable, new checkout writes return 503 rather than bypassing the boundary. Redis never becomes order/cart/receipt authority.

### Durability and recovery evidence

Catalog edits and accepted immutable receipts live in PostgreSQL and must survive ordinary application process restarts. CI proves that importing/starting the API does not reseed catalog fixtures. Migration rehearsal proves an idempotent rerun leaves legacy data intact and checksum drift fails closed.

The backend CI also performs a transaction-consistent recovery rehearsal: it inserts a synthetic immutable C5 receipt, runs `pg_dump`, restores into a fresh database with `pg_restore --single-transaction --exit-on-error`, and verifies the restored receipt ID, canonical 1192-cent fixture total, and migration ledger.

Operational commands and rollback sequencing are documented in [`docs/runbooks/stabilization.md`](runbooks/stabilization.md).

### Deployment boundary

`backend/Dockerfile` and the Compose API start command run the application only. Compose uses a one-shot migration service and an opt-in seed profile. `infra/render.yaml` declares a pre-deploy migration, `/health/ready`, and scheduled guest cleanup.

The currently connected integration Render service is on a free plan, so ST-11 does not silently purchase/enable paid pre-deploy or cron capabilities. The manifest records the intended production lifecycle. ST-13/INT-02 owns public deployment activation and release acceptance.

## Known intentional limitations after ST-11

- The product remains mock-checkout only. No real payment authorization, real customer account system, or production voice-payment behavior is claimed.
- Redis is required for checkout abuse enforcement, but PostgreSQL remains the sole durable order/cart/receipt authority.
- Render's checked-in pre-deploy and cron lifecycle may require a paid service tier. ST-11 does not change billing or silently create paid infrastructure.
- `development.md` and release-gate bookkeeping are intentionally left for ST-13 final reconciliation.
- Voice capture is outside the current stabilization release scope.

## Required local configuration

API-mode development requires at least:

```text
ORDERLY_DATA_MODE=api
NEXT_PUBLIC_ORDERLY_DATA_MODE=api
ORDERLY_SESSION_SECRET=<private random value of at least 32 bytes>
ORDERLY_ALLOWED_ORIGINS=http://localhost:3000
ORDERLY_API_ORIGIN=http://127.0.0.1:8000
DATABASE_URL=postgresql://...
REDIS_URL=redis://...
ORDERLY_CHECKOUT_RATE_WINDOW_SECONDS=60
ORDERLY_CHECKOUT_RATE_LIMIT_PER_GUEST=10
ORDERLY_CHECKOUT_RATE_LIMIT_AGGREGATE=120
```

`ORDERLY_SESSION_SECRET` must never be committed. A secret rotation invalidates existing guest cookies.

Fixture seeding is opt-in only:

```text
ORDERLY_ENVIRONMENT=development ORDERLY_ALLOW_FIXTURE_SEED=1 python backend/scripts/seed_postgres.py
```

Do not put `ORDERLY_ALLOW_FIXTURE_SEED=1` in production serving configuration.

For an explicit isolated browser preview:

```text
NEXT_PUBLIC_ORDERLY_DATA_MODE=local_demo
```

That browser mode must remain labelled and must not be used as outage recovery.

## Validation expectations

Before merging a stabilization slice, run the applicable contract, frontend, backend, typecheck/build, browser runtime, and E2E suites. GitHub Actions is the authoritative shared record.

ST-11 specifically requires proof that:

- liveness remains process-only while readiness returns 503 during required PostgreSQL/config/schema failure and recovers to 200 when the dependency returns;
- live/readiness evidence contains no secret connection material;
- serving startup does not run migrations or fixture seed and preserves edited catalog data;
- migration reruns are serialized/idempotent and checksum drift fails closed;
- guest retention is bounded to at most 100 rows per batch, preserves active guests, and skips ownership locked by checkout;
- per-guest and aggregate checkout attempts are bounded, 429 includes retry guidance, and counter unavailability fails closed;
- a transaction-consistent backup restores an immutable receipt and migration ledger into a fresh database;
- C8 contract fixtures validate in both backend and TypeScript contract suites.

The PR must not merge with required CI failures.

## Historical assessment

The initial repository assessment remains under [`docs/audit-2026-10-04`](audit-2026-10-04/). It is historical evidence, not a description of the post-ST-01 stabilization architecture. The local graph report remains at [`graphify-out/GRAPH_REPORT.md`](../graphify-out/GRAPH_REPORT.md) as historical evidence only. Current review requirements are in [engineering review governance](review-governance.md).

---

# Repo context — OrderlyApp

Audited 2026-10-11 at `81f799687c2bbb9ab45951393f1255823840d636`. This is source inspection, not runtime acceptance. Scope: restaurant-service ticket planning. New paths in development.md are proposals, not existing features.

## Stack and commands
- Next 16.3.8 / React 19.2.4, TypeScript, native CSS (`package.json`). No Clerk or theme library installed.
- FastAPI >=0.115, Pydantic >=2.8, psycopg >=3.2, Redis >=5 (`backend/pyproject.toml`). Python >=3.9 declared; CI uses Python 3.12. No JWT verifier installed.
- `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`, `npm run test:contracts`, `npm run test:e2e`, `npm run test:e2e:list` are real package scripts. `npm run test -- tests/api.test.ts` selects a Vitest file.
- `python -m pytest backend/tests` is the backend runner. `python -m pytest backend/tests/test_checkout.py` is a valid focused invocation.
- `python backend/scripts/migrate.py` is the migration command. Use only an isolated test database for ticket verification. Never silently use a developer's production DATABASE_URL.
- `python -m pip install -e ./backend` and `python -m pip install -r backend/requirements-test.lock` are documented setup commands.
- `docker compose up -d postgres redis`, then the migration command with an explicitly selected local DATABASE_URL, supplies local stores. Existing Compose pins PostgreSQL 16 and Redis 7.

## Folder map and conventions
- `app/`: Next App Router, page.tsx route entrypoints; native controls and React hooks. Read examples `app/checkout/page.tsx`, `app/orders/page.tsx`, `app/restaurants/[restaurantId]/page.tsx`.
- `app/api/orderly/[...path]/route.ts`: same-origin gateway; fixed upstream, method/path allowlist, 64 KiB body cap, no-store responses, timeout and redirect rejection.
- `lib/`: browser adapters/types, storage guard and fixture/demo helpers. Server JSON uses snake_case; browser types use camelCase through explicit adapters.
- `backend/app/main.py`: FastAPI routes, safe error envelope, request IDs, rate-limit guards. New live router is additive, not a replacement for these mock routes.
- `backend/app/models.py`: Pydantic models; mutation inputs use extra=forbid, strict bounded integers. Read CartItemInput, CartUpsertRequest and OrderSubmissionRequest.
- `backend/app/catalog.py`, `pricing.py`, `order_service.py`: domain validation/calculation/transaction logic; `store.py` owns current SQL reads/writes.
- `backend/migrations/001_initial.sql` through `006_order_idempotency.sql`: existing ordered migrations. Runner validates contiguous numbers, checksums and serializes application with a PostgreSQL advisory lock. Do not edit applied migrations.
- `tests/`: Vitest; `tests/fixtures/contracts/c0.json` through c8.json are current fixture contracts. `e2e/`: Playwright. `backend/tests/`: pytest plus actual PostgreSQL fixtures.
- `infra/render.yaml`, `infra/vercel.json`, Dockerfiles and `.github/workflows/ci.yml`: existing runtime/build boundaries. Blueprint currently has web/API, no campaign worker.

## Auth and API
`backend/app/identity.py` verifies a server-issued signed HttpOnly guest cookie; browser IDs are not authority. `lib/auth.ts` is a synthetic demo profile, not staff authentication. No staff membership implementation exists in the inspected source.
Existing routes: POST /v1/session and /v1/session/reset; GET /v1/restaurants and /v1/restaurants/{id}; GET/PUT/DELETE /v1/cart; POST /v1/checkout/quote; POST /v1/orders; GET /v1/orders and /v1/orders/{id}.
Example current cart request: PUT /v1/cart with {"expected_revision":0,"items":[]}; current response shape is {"schema_version":1,"revision":1,"items":[]} after an accepted mutation. This example is derived from models/service, not a live request made in this audit.
`ApiContractError` in main.py owns status/code/message/fields. Middleware adds X-Request-ID. Follow that safe structured-error convention; never expose database/provider details.

## Database and reuse
`backend/app/database.py:get_connection` yields psycopg dict-row connections. SQL parameters, explicit transactions, snake_case columns; no ORM.
Existing mock tables include restaurants/menu_items, guest_sessions, guest_carts, guest_orders and order_idempotency. Guest deletion cascades into mock carts/receipts/replay rows. Live records must not inherit those cascades.
`order_service.py:107 submit_order` locks guest and cart, checks replay before checking the cleared cart, validates canonical catalog and atomically writes receipt/replay/cart clear. Preserve it.
`pricing.py:261 quote_current_cart` uses mock-v1 totals. Reuse canonical item validation/integer money, not the delivery/service/tax assumptions.
`identity.py:221 cleanup_expired_guests` deletes expired/revoked guest rows in bounded skip-locked batches. New live access can disappear with the guest; restaurant-owned history must survive.
`lib/api.ts:saveCheckoutRecovery` must succeed before submit; optional theme storage may fail without that mandatory recovery rule becoming permissive.
`lib/voice.ts:parseVoiceIntent` imports mock restaurants. Live proposals must use only the selected server catalog.

## Testing and evidence
Read tests/api.test.ts, tests/contract-fixtures.test.ts and e2e/checkout-recovery.spec.ts for assertion conventions. Backend conftest.py supplies postgres_database_url/postgres_connection and fails CI on skips. A local pytest pass with skipped database tests is not concurrency evidence.
Playwright currently has one desktop Chromium project, one worker and screenshots only on failure. Real microphone/phone acceptance needs separate U4 evidence.
CI runs dependency security, web quality, backend/recovery and Chromium runtime. Existing tests are not evidence that new live/auth/provider behavior exists.

## Landmines and unknowns
- Preserve mock-v1 routes, fixture data, receipt bytes and guest reset behavior.
- Current development.md section 17 is an earlier mock-product roadmap. Section 18 must become the execution entrypoint for the newly approved restaurant direction, without marking old tickets completed.
- U1 pricing/tax/receipt, U2 retention/deletion/export policy, U3 provider account/budget/configuration/support and U4 actual pilot/device/language inputs remain open. No invented production settings.
- MSG91 callback authenticity is not established by the inspected public documentation; a callback claiming delivered is not trusted proof. U3 must settle authenticated reconciliation before SMS live activation.
- Working tree contains unrelated QA/graph artifacts. Never stage those as ticket implementation.


## RS-05/06 synthetic staff boundary (2026-11-26)

Implementation merged in PR #87 at `3d138f817ff4eaee3ef98a4d3a1758259c76fdeb`; the owner-supplied independent review passed exact head `99bcc29a7a7d35009cc7b4fbbc491f5899a75819` for synthetic scope. [Post-merge CI](https://github.com/anmolsansi/OrderlyApp/actions/runs/45863431986) passed all seven jobs (420 backend tests, no skips, one warning). The documentation-only closeout becomes effective upon owner acceptance and merge; live activation remains disabled.

Staff principal contains only the verified Clerk subject, with fresh DB role checks, separate enrollment and version-bound reactivation approvals, restricted runtime role and READ COMMITTED locked mutations. Migration 010 extends append-only audit protection. Future downstream writers must preserve the accepted transaction boundary and obtain explicit settings-write grant approval; existing mock authority remains separate. See the [maintained acceptance record](contracts/restaurant-service-v1.md#final-synthetic-acceptance-record--2026-11-26).


## RS-41 typed live adapter (2027-01-01)

`lib/live-api.ts`, `lib/live-types.ts`, and `tests/live-api.test.ts` define the scoped CON-41 synthetic client boundary at `d4f9ded3d2d5eaacdaecbb6d3e7d63f30d0b60dd`. See [execution/handoff](qa/rs41-execution-and-handoff.md). Existing mock API remains separate; no configuration or backend changes. CON-41 NOT FROZEN.

## RS-12 versioned owner table provider (2027-01-01)

`backend/app/live_tables.py` and scoped staff routes provide CON-12 at `9dabf41d22159762f111b85793b2df9400547dd1`; explicit grant/guard expansion (SELECT plus four insert and three update columns) and actual-login tests. Existing migration 007 composite table schema unchanged. Context URL is never authority; future guest quote and checkout must validate active restaurant/table within their own authorized transaction. [Provider evidence and independent review package](qa/rs12-execution-and-handoff.md). CON-12 NOT FROZEN; downstream dispatch blocked until Cycle 02 independently passes.

## Cycle 02 independent acceptance and guard correction

**Independent Cycle 02 synthetic/provider checkpoint PASS at `00754665dde212e1216751ce8b8b74988f5db57a` after remediation C02-F01 (PR #113); CON-12 scoped provider accepted, NOT FROZEN.** Downstream full live consumer evidence, formal freeze/owner dispatch decision, hosted and commercial readiness remain separate. [Review record](qa/cycle02-independent-review.md). Previous provider checkpoint pending statements superseded by this explicit decision; no real grant, schema change or user activation.


## RS-40 shared role shell and feedback — 2027-01-02

`app/components/LiveShell.tsx` and `FormErrors.tsx` implement CON-40 at `3ba5cfd533b23258456b866d860973d10f785975` (PR #115); selected workspace uses existing CON-08 membership and scope boundary, theme reused from CON-39. [Scoped acceptance evidence](qa/rs40-execution-and-handoff.md). No authorization or live provider behavior changed. CON-40 NOT FROZEN; future consumers and hosted operation remain gated.


## RS-13 scoped public catalog — 2027-01-02

`backend/app/live_catalog.py` and `backend/app/live_routes.py` implement CON-13 at `d470265a50eca28242c0eab921e1d21b1bd83007` (PR #117); mounted separately in main.py. Read-only REPEATABLE READ, actual restricted login, scoped indexed live_menu_items, strict CON-10 DTO and CON-09 hours. Operator JSON `ORDERLY_LIVE_DISCOVERABLE_RESTAURANTS` defaults deny; synthetic rows constrained to verified signed active guest owner. Live flag default off unchanged. [Acceptance and handoff](qa/rs13-execution-and-handoff.md); CON-13 NOT FROZEN, future consumer and hosted operation gated.


### RS-16 promotion provider

`backend/app/live_promotions.py`, restricted staff routes and migrations `012_live_promotions.sql` / `013_live_offer_audit_guard.sql` implement owner-only CON-16 offer rules, version/counter integrity, bounded cursor and minimal atomic edit audit. Implementation and corrective PRs #121/#123/#125 integrated at `271519ce147784dff812579937abd4bb76834fa5` ([integrated CI 53281480446](https://github.com/anmolsansi/OrderlyApp/actions/runs/53281480446) 7/7); scoped synthetic provider acceptance COMPLETE following independent security review and the owner-authorized RS-16-only Graphify exception (not a Graphify PASS); CON-16 NOT FROZEN; downstream runtime dispatch not authorized. [Evidence and downstream requirements](qa/rs16-execution-and-handoff.md). No redemption execution or hosted grant/activation.
