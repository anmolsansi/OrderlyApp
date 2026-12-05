# Guest Catalog Cold-Start Recovery, Verification & RS-08 Closeout Packet

> [!IMPORTANT]
> **Unconditional guest catalog reliability cannot be marked passed** until the merged fix is deployed to Vercel/Render and passes the genuinely cold-start post-merge verification procedure below (without pre-warming `/health/*`).

## 1. Root Cause & Baseline Live Evidence (`2026-12-05`)

Measured read-only on `main` SHA `a90ff3862e8959cadfdef481364790c6a94a5329`:

| Probe (UTC) | Endpoint | Status | Elapsed | Observation / `request_id` |
| --- | --- | --- | --- | --- |
| `18:37:20 GMT` (Cold) | `GET https://orderly-app-eight.vercel.app/api/orderly/restaurants` | `504` | `6.022s` | `upstream_timeout` (`request_id: b8a50a25-5bab-466e-8661-01a53e0717db`, `x-vercel-id: bom1::iad1::jmwtr-1796495834852-0973412db72c`) |
| Cold (anon staff check) | `GET https://orderly-app-eight.vercel.app/api/orderly/live/staff/memberships` | `504` | `5.367s` | `upstream_timeout` (`request_id: 4ae5274-...` / `4ae15274-9b8d-4baf-b8d2-e7cd0480675f`) |
| Cold wake tail | `GET https://orderlyapp.onrender.com/health/live` | `200` | `6.461s` | Total wake across cold requests ~18s (`source_sha: a90ff3862e8959cadfdef481364790c6a94a5329`) |
| `18:37:34 GMT` (Warm) | `GET https://orderly-app-eight.vercel.app/api/orderly/restaurants` | `200` | `0.674s` | Rendered all 12 canonical restaurants |
| `18:46:24 GMT` (Warm) | `GET https://orderly-app-eight.vercel.app/api/orderly/restaurants` | `200` | `3.946s` | 12 restaurants (`Brooklyn Basil Works`..`Vegan Vinyl Pizza`) |
| Warm direct Render | `GET https://orderlyapp.onrender.com/v1/restaurants` | `200` | `0.381s` / `1.000s` | 12 restaurants directly from backend |
| Warm staff UI | `GET https://orderly-app-eight.vercel.app/staff/sign-in` | `200` | `0.332s` | Renders `"Staff sign-in is unavailable."` (PASS) |
| Warm anon membership | `GET https://orderly-app-eight.vercel.app/api/orderly/live/staff/memberships` | `503` | `0.724s` | Expected `storage_unavailable` (`ba65f126780c4ca9931ff41b69926b21`, `2b92e08d2e3e4b149f64d44847214797`) |
| Warm readiness | `GET https://orderlyapp.onrender.com/health/ready` | `503` | `0.961s` | `dependencies.schema: "missing_migrations"` (`b0cfab7641494f8fb776477a81c92d4bbf`) |

**Root Cause**: Render Free tier (`srv-d7sobtkm0tmc73dcb65g`) spins down after 15 minutes of inactivity and took ~18s across consecutive requests to become responsive, exceeding the flat `5,000 ms` upstream fetch timeouts previously hardcoded in both `app/api/orderly/[...path]/route.ts` and `lib/api.ts`.

## 2. Implemented Timeout & Recovery Policy

Implemented on branch `fix/guest-catalog-cold-start-recovery`:

1. **Same-Origin Gateway (`app/api/orderly/[...path]/route.ts`)**:
   - Exported `export const maxDuration = 30;` (verified within Vercel Hobby Plan 300s/60s limits).
   - `CATALOG_UPSTREAM_TIMEOUT_MS = 25_000` applies **strictly** to `isGuestCatalogRead(path, method)` (`GET restaurants` and `GET restaurants/{id}` only).
   - All protected guest reads/mutations (`/cart`, `/orders`, `/session`, `/checkout/quote`, `/session/reset`) and **all** `/live/*` endpoints preserve `DEFAULT_UPSTREAM_TIMEOUT_MS = 5_000`.
   - `request.signal` abort forwards to the upstream `AbortController`; existing route allowlists, origin checks, body caps, header filtering, error envelopes, and `Cache-Control: no-store` remain unchanged.

2. **Browser API Adapter (`lib/api.ts`)**:
   - `CATALOG_TIMEOUT_MS = 30_000`, `CATALOG_RETRY_BACKOFF_MS = 1_000`, `CATALOG_MIN_RETRY_BUDGET_MS = 5_000`.
   - `fetchRestaurants` and `fetchRestaurant` coalesce duplicate concurrent callers onto one shared ref-counted `inFlightCatalogReads` request (aborted upstream only when the last subscriber aborts).
   - `runCatalogRequest` allows at most **one** bounded retry after `1_000 ms` backoff **only** on transient `502`, `504`, or `network_error` AND **only** if remaining deadline budget after backoff is `>= 5_000 ms` (so a full `25s` gateway `504` does not trigger a wasteful late retry).
   - `503 storage_unavailable`, `4xx`, `invalid_response`, and caller `AbortSignal` (`request_aborted`) fail immediately with zero retries and zero fake catalog fallback.
   - Protected reads and mutations continue using `API_TIMEOUT_MS = 5_000`.

3. **Slow-Startup UI Feedback (`app/components/CatalogLoadingNotice.tsx`)**:
   - After `SLOW_CATALOG_NOTICE_MS = 3_000`, catalog loading surfaces (`app/restaurants/page.tsx`, `app/page.tsx`, `app/restaurants/[restaurantId]/page.tsx`, `app/restaurants/[restaurantId]/items/[itemId]/page.tsx`) transition cleanly to `"Waking catalog service…"` (`"Initial backend startup can take up to 30 seconds after idle sleep. No placeholder catalog is loaded."`), without issuing duplicate requests or rendering mock restaurants.

## 3. Post-Merge Genuinely Cold Render Verification Procedure

Execute **after** the guest catalog recovery PR is reviewed, merged to `main`, and deployed to Vercel (`https://orderly-app-eight.vercel.app`) + Render (`https://orderlyapp.onrender.com`):

> [!WARNING]
> **Critical Ordering Rule**: Do **NOT** hit `/health/live`, `/health/ready`, or `orderlyapp.onrender.com` before Step 2. Pre-warming Render invalidates the cold-start measurement.

1. **Confirm Idle Window (>= 20 minutes zero traffic)**:
   - Wait at least 20 minutes after any deploy hook, manual test, or uptime ping so Render Free tier (`srv-d7sobtkm0tmc73dcb65g`) has spun down completely (> 15 min idle threshold).
2. **Cold Guest Catalog Request via Integrated Vercel Gateway (First Request)**:
   - Measure **one** request straight to the Vercel gateway and inspect status, duration, Vercel edge headers, and exact restaurant payload:
     ```bash
     curl -sS -D /tmp/cold-catalog-headers.txt -w '\nhttp_code=%{http_code} time_total=%{time_total}s\n' \
       https://orderly-app-eight.vercel.app/api/orderly/restaurants > /tmp/cold-catalog-body.json
     head -n 20 /tmp/cold-catalog-headers.txt
     python3 -c 'import json; d=json.load(open("/tmp/cold-catalog-body.json")); print("count=", len(d), "names=", [r["name"] for r in d[:3]])'
     ```
   - **Pass Criteria**: HTTP `200`, `time_total` within `30s` Vercel budget (`<= 25s` upstream gateway timeout), JSON array of 12 real backend restaurants (`Brooklyn Basil Works`..`Vegan Vinyl Pizza`). Record exact `x-vercel-id` and `time_total`.
3. **Cold UI Smoke Verification (Optional Browser Reload After Another >= 20 min Sleep)**:
   - Open `https://orderly-app-eight.vercel.app/restaurants` in an un-warmed private browser window with DevTools Network open: verify `"Waking catalog service…"` appears if startup > 3s, only expected catalog request completes, and all 12 restaurants render with zero console errors or placeholder items.
4. **Warm Backend Parity & Security Verification (Immediate Follow-up)**:
   ```bash
   curl -sS -w '\nwarm_catalog_http=%{http_code} time=%{time_total}s\n' -o /dev/null https://orderly-app-eight.vercel.app/api/orderly/restaurants
   curl -sS https://orderly-app-eight.vercel.app/staff/sign-in | grep -o 'Staff sign-in is unavailable\.'
   curl -i -sS https://orderly-app-eight.vercel.app/api/orderly/live/staff/memberships
   curl -i -sS https://orderlyapp.onrender.com/health/live
   curl -i -sS https://orderlyapp.onrender.com/health/ready
   ```
   - **Pass Criteria**:
     - Warm catalog returns HTTP `200` (`12` restaurants).
     - `/staff/sign-in` returns HTTP `200` with `"Staff sign-in is unavailable."`.
     - Anonymous `/api/orderly/live/staff/memberships` fails closed with HTTP `503` `storage_unavailable` and leaks zero private data.
     - `/health/live` confirms exact deployed merge commit `source_sha`.
     - Record `/health/ready` as HTTP `503` `missing_migrations` separately until owner authorizes hosted migrations (`docs/runbooks/hosted-migrations.md`).

## 4. Tracking Issue & Closeout Update Payloads

*Note: Automated GitHub/Linear write tools were unavailable in this environment (`gh` proxy TLS interception, GitHub MCP missing `owner` header, Linear plugin unconnected). Use the copy-ready payloads below:*

### Guest Catalog Reliability Tracking Issue (`Task 2`)

- **Title**: `[Bug] Guest catalog fails with 504 upstream_timeout on Render Free cold start (~18s wake vs 5s timeout)`
- **Labels**: `bug`, `guest-catalog`, `reliability`, `rs-08`
- **Body**:
  - **Measured Failure**: `2026-12-05T18:37:20Z` cold `GET https://orderly-app-eight.vercel.app/api/orderly/restaurants` returned HTTP `504` (`upstream_timeout`, `6.022s`, `request_id: b8a50a25-5bab-466e-8661-01a53e0717db`); warm follow-up succeeded in `0.674s` (`12` restaurants). Cold `/health/live` tail completed in `6.461s` (~18s total wake).
  - **Root Cause**: Flat `5_000 ms` timeouts in `app/api/orderly/[...path]/route.ts` and `lib/api.ts` aborting read-only guest catalog requests during Render Free cold start.
  - **Scope**: Extend deadline (`25s` gateway / `30s` browser + `maxDuration = 30`) strictly for `GET restaurants` and `GET restaurants/{id}`; add `3s` slow-startup notice without placeholder data; add bounded cancellation-aware coalescing and max 1 retry (`502`/`504`/`network_error` only when `>= 5s` budget remains). Preserve `5s` timeouts on protected/live/mutation endpoints and preserve existing security/no-store contracts.
  - **Regression & Acceptance**: Deterministic gateway/API/UI mocked-timing unit tests + Chromium Playwright tests (`tests/gateway.test.ts`, `tests/api.test.ts`, `tests/catalog-loading.test.ts`, `e2e/catalog-cold-start.spec.ts`), full CI checks passing, plus post-merge genuinely cold Render probe (`Section 3`).

### Addendum for PR #97, Issue #92 & Linear `OPE-357` (`Task 1`)

- Reconciled December 5, 2026 evidence (distinguishing December 2 historical Clerk/PostgreSQL evidence from December 5 hosted read-only probes on `a90ff3862e8959cadfdef481364790c6a94a5329`):
  - Warm guest catalog: HTTP `200` (`0.674s` / `3.946s` Vercel; `0.381s` / `1.000s` Render), `12` restaurants.
  - Cold guest catalog: HTTP `504` `upstream_timeout` (`6.022s`, `request_id: b8a50a25-5bab-466e-8661-01a53e0717db`) — **unconditional guest catalog reliability NOT marked passed pending post-merge cold verification**.
  - Hosted `/staff/sign-in`: PASS (`"Staff sign-in is unavailable."`).
  - Anonymous `/api/orderly/live/staff/memberships`: PASS (`503 storage_unavailable`, `ba65f126780c4ca9931ff41b69926b21` / `2b92e08d2e3e4b149f64d44847214797`; cold tail `504` `4ae15274-9b8d-4baf-b8d2-e7cd0480675f`).
  - Hosted `/health/ready`: HTTP `503` `missing_migrations` (separate ops blocker; hosted DB untouched).
  - Pre-fix `main` (`a90ff3862e8959cadfdef481364790c6a94a5329`) CI passed 7/7; local verification passed 378 frontend tests, 2/2 contract tests, lint (0 errors), typecheck, npm audit, and 442 PostgreSQL-backed pytest tests.

## 5. Exact-Version `CON-08` Handoff Packet & `RS-10` Determination (`Task 6`)

- **Target Contract / Ticket Scope**: `CON-08` synthetic closeout handoff for RS-08 (reconciled docs on `docs/rs-08-closeout-reconciliation` + guest catalog cold-start recovery fix on `fix/guest-catalog-cold-start-recovery`), pending owner review & merge of both PRs + integrated deployment verification.
- **Explicit Deferred Items under Governance PR #95**:
  - Formal contract freeze and independent security acceptance remain **deferred** (not waived) until synthetic verification milestone.
  - Hosted Clerk authentication and live restaurant ordering remain disabled.
  - Hosted PostgreSQL migrations `007`–`010` remain an open production readiness blocker (`docs/runbooks/hosted-migrations.md`).
- **Explicit Determination — Can `RS-10` Proceed?**:
  - **Technical compatibility**: Isolated synthetic `RS-10` development runs against disposable local and CI PostgreSQL databases migrated cleanly through `001`–`010` (plus `RS-10`'s planned additive migration), so the missing hosted `007`–`010` migrations do **not** break isolated synthetic `RS-10` development.
  - **Governance gate**: `RS-10` **must NOT start yet** until: (1) PR #97 and the guest catalog reliability PR merge cleanly, (2) the integrated cold-start Render probe passes on the deployed `main` SHA, (3) owner explicitly approves the `CON-08` synthetic handoff packet and authorizes starting `RS-10`. Hosted production readiness and live staff activation remain separately blocked until the hosted migration ops runbook is approved and executed.
