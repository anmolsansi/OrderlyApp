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
   - The 25s timer remains active through bounded decoded response-body consumption; caller abort cancels the reader. Oversized catalog responses use the existing `502 upstream_unavailable` envelope. `request.signal` abort forwards to the upstream `AbortController`; existing route allowlists, origin checks, body caps, header filtering, error envelopes, and `Cache-Control: no-store` remain unchanged.

2. **Browser API Adapter (`lib/api.ts`)**:
   - `CATALOG_TIMEOUT_MS = 30_000`, `CATALOG_RETRY_BACKOFF_MS = 1_000`, `CATALOG_MIN_RETRY_BUDGET_MS = 5_000`.
   - `fetchRestaurants` and `fetchRestaurant` coalesce duplicate concurrent callers onto one shared ref-counted `inFlightCatalogReads` request (aborted upstream only when the last subscriber aborts).
   - `runCatalogRequest` allows at most **one** bounded retry after `1_000 ms` backoff **only** on transient `502`, `504`, or `network_error` AND **only** if remaining deadline budget after backoff is `>= 5_000 ms` (so a full `25s` gateway `504` does not trigger a wasteful late retry).
   - `503 storage_unavailable`, `4xx`, `invalid_response`, and caller `AbortSignal` (`request_aborted`) fail immediately with zero retries and zero fake catalog fallback.
   - The shared 30s deadline includes complete body consumption, JSON decoding and DTO validation, including error bodies; an elapsed-time check prevents late validation success. Caller cancellation is forwarded through the reader, and oversized browser responses are `invalid_response` without retry. Both layers cap decoded catalog bytes at 2 MiB (not just Content-Length); this bounds memory below the gateway platform payload limit and provides substantial headroom for the current 12-restaurant fixture. If the catalog grows, explicitly review pagination/contract and cap before changing it. The existing gateway 502 retry remains bounded by the original budget.
   - Protected reads and mutations continue using `API_TIMEOUT_MS = 5_000`.

3. **Slow-Startup UI Feedback (`app/components/CatalogLoadingNotice.tsx`)**:
   - After `SLOW_CATALOG_NOTICE_MS = 3_000`, catalog loading surfaces (`app/restaurants/page.tsx`, `app/page.tsx`, `app/restaurants/[restaurantId]/page.tsx`, `app/restaurants/[restaurantId]/items/[itemId]/page.tsx`) transition cleanly to `"Waking catalog service…"` (`"Initial backend startup can take up to 30 seconds after idle sleep. No placeholder catalog is loaded."`), without issuing duplicate requests or rendering mock restaurants.

## 3. Post-Merge Genuinely Cold Render Verification Procedure

Execute **after** the guest catalog recovery PR is reviewed, merged to `main`, and deployed to Vercel (`https://orderly-app-eight.vercel.app`) + Render (`https://orderlyapp.onrender.com`):

> [!WARNING]
> **Critical Ordering Rule**: Each cold test needs its own independently confirmed idle/spin-down window. Do not send health, catalog, staff, direct backend, uptime, preview or other requests during either window. A warmed browser run is not cold evidence. If traffic or a deployment interrupts either window, restart that window. Confirm actual integrated Vercel and Render revisions from deployment metadata without issuing backend requests; if revisions cannot be established, mark the evidence incomplete.

1. **Confirm Idle Window (>= 20 minutes zero traffic)**:
   - Wait at least 20 minutes after any deploy hook, manual test, or uptime ping so Render Free tier (`srv-d7sobtkm0tmc73dcb65g`) has spun down completely (> 15 min idle threshold).
2. **Cold Guest Catalog Request via Integrated Vercel Gateway (First Request)**:
   - Measure **one** request straight to the Vercel gateway and inspect status, duration, Vercel edge headers, and exact restaurant payload:
     ```bash
     curl -sS -D /tmp/cold-catalog-headers.txt -w '\nhttp_code=%{http_code} time_total=%{time_total}s\n' \
       https://orderly-app-eight.vercel.app/api/orderly/restaurants > /tmp/cold-catalog-body.json
     grep -iE '^(HTTP/|x-request-id:|x-vercel-id:|cache-control:|content-type:)' /tmp/cold-catalog-headers.txt
     python3 -c 'import json; d=json.load(open("/tmp/cold-catalog-body.json")); print("count=", len(d), "names=", [r["name"] for r in d[:3]])'
     ```
   - **Pass Criteria**: HTTP `200`, `time_total` within `30s` Vercel budget (`<= 25s` upstream gateway timeout), JSON array of 12 real backend restaurants (`Brooklyn Basil Works`..`Vegan Vinyl Pizza`). Record exact sanitized request IDs, `time_total`, payload count/names, gateway and backend deployment IDs/revisions. Do not retain cookies or credentials.
3. **Mandatory Independent Cold Browser Verification (After Another >= 20 min Zero Traffic)**:
   - Start a fresh independently verified idle window after Step 2. Open `https://orderly-app-eight.vercel.app/restaurants` in a new private browser session with DevTools Network open and cache disabled. Require HTTP 200 and validated 12 real restaurant entries within the 30s browser budget, slow notice if loading exceeds 3s, no placeholder fallback, no unexpected duplicate requests, and no console errors. Record request timings, status, sanitized request IDs, UI evidence and actual deployed revisions. If either cold test fails, the gate remains open; no warm substitute.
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
     - Record the actual `/health/ready` result separately; the last observed result was HTTP `503` `missing_migrations`, with exact ledger inventory unknown. Keep readiness blocked until verified (`docs/runbooks/hosted-migrations.md`).

## 4. Tracking and evidence

**December 7, 2026 integrated verification (partial).** PR #97 merged at `70f4d3473e9d316c4b519823ee7c0c9611fba7c5`; PR #100 merged at `19bfea2ae77529e1e162ee74020dadf7ab4a40e4`. Both candidate CI runs [47565088607](https://github.com/anmolsansi/OrderlyApp/actions/runs/47565088607) and [47565635748](https://github.com/anmolsansi/OrderlyApp/actions/runs/47565635748) and the [integrated push CI 47619016858](https://github.com/anmolsansi/OrderlyApp/actions/runs/47619016858) passed all seven jobs. Production Vercel alias resolved to READY deployment `dpl_Esavi9YCWKY2FdCcDyVGFd3cyNM9` at `19bfea2ae77529e1e162ee74020dadf7ab4a40e4`. Render revision and idle history remain unverified because the connector requires explicit workspace confirmation. No application requests were issued in this verification session. Independent cold gateway and browser checks, warm catalog and staff fail-closed checks, backend source SHA and readiness observation remain pending. The owner's Dec 7 request to complete verification and approve CON-08 is conditional on the gates passing and containment being confirmed; it does not establish an accepted handoff. RS-10 remains gated. Hosted migration remediation remains separate (#99/OPE-359), no activation or hosted mutations, independent review/freeze deferred (not waived).

**December 7 Render verification follow-up (10:05 UTC).** Owner confirmed workspace `tea-d7so32sm0tmc73dc3cp0` for read-only checks. Render Free service `srv-d7sobtkm0tmc73dcb65g` live deployment `dep-dcag6ccipgvc73abseig` finished Dec 6 06:40:10 UTC, Git SHA `19bfea2ae77529e1e162ee74020dadf7ab4a40e4`, matching current main and READY Vercel `dpl_Esavi9YCWKY2FdCcDyVGFd3cyNM9`. Render app/request log query 2026-12-07 09:34:00–10:04:41 UTC returned zero records, no more pages; HTTP request-count and instance-count metrics returned empty series, not numerical zero. Last app records returned for Dec 6 07:39:55 onward were catalog 200 at 07:39:55.022 UTC; no independent instance spin-down proof. Historical Dec 6 logs include catalog 200, staff membership 503 and readiness 503, without response bodies or browser evidence. A single gateway curl attempt at Dec 7 10:05:36 UTC failed before connection (exit 6 DNS resolution, HTTP 000, 0.001463s); this is runner failure, not a hosted HTTP result, and no application request reached the service. No health, browser or warm probes issued. Next: network-enabled runner, verify fresh zero-traffic window, execute first cold gateway request, then separate independently verified >=20-minute idle window and cold browser check, then warm/staff/readiness probes. Confirm containment and exact-version owner handoff only after all technical gates pass. No production mutations or acceptance; RS-10 remains gated.

- [Guest catalog reliability #98](https://github.com/anmolsansi/OrderlyApp/issues/98) tracks the runtime fix and both mandatory cold tests.
- [Hosted schema readiness #99](https://github.com/anmolsansi/OrderlyApp/issues/99) tracks production readiness separately; individual applied migrations are unknown.
- [RS-08 closeout #92](https://github.com/anmolsansi/OrderlyApp/issues/92), [PR #97](https://github.com/anmolsansi/OrderlyApp/pull/97) and OPE-357 track the owner handoff. Historical December 5 read-only evidence is in Section 1; it is not new post-fix evidence.

### December 7 follow-up — BLOCKED at the first cold-window gate

| Gate | Result | Evidence |
| --- | --- | --- |
| Current main and integrated CI | PASS | GitHub `main` was `19bfea2ae77529e1e162ee74020dadf7ab4a40e4`. [Integrated push CI 47619016858](https://github.com/anmolsansi/OrderlyApp/actions/runs/47619016858) passed all seven jobs. |
| Vercel production revision | PASS | The production alias resolved through deployment metadata to READY `dpl_Esavi9YCWKY2FdCcDyVGFd3cyNM9` at the same SHA. |
| Render live revision | PASS | Service `srv-d7sobtkm0tmc73dcb65g`, workspace `tea-d7so32sm0tmc73dc3cp0`, live deployment `dep-dcag6ccipgvc73abseig` at the same SHA. The deploy finished `2026-12-06T06:40:10.115248Z`. |
| First zero-traffic window | BLOCKED | The unfiltered Render service query for `2026-12-07T10:15:00Z`–`10:45:00Z` returned no application or platform request logs, with no further pages. The 60-second HTTP request count, instance count and CPU metric series were empty. Service events supplied no spin-down evidence. |
| Telemetry coverage check | Gap confirmed | For `2026-12-06T07:30:00Z`–`07:40:00Z`, Render application logs show `GET /v1/restaurants` HTTP 200 at `07:39:54.119091761Z`. All three metric series were empty and platform request logs contained zero records for that interval. The dashboard exposed an outbound-bandwidth graph and no request-volume chart in its 12-hour and two-day views. |
| First cold gateway request | BLOCKED, unrun | Requires the first confirmed 20-minute window. HTTP status, 12-restaurant payload, 25s upstream and 30s gateway budgets, and sanitized request IDs remain unmeasured. |
| Independent cold browser window | BLOCKED, unrun | Starts after the first cold gateway request. |
| Cold Playwright Chromium | BLOCKED, unrun | Requires the second confirmed window. HTTP status, response time, rendered restaurant count, slow-start notice if loading exceeds 3s, console errors, duplicate requests and sanitized request IDs remain unmeasured. |
| Warm gateway catalog and staff sign-in | BLOCKED, unrun | Requires the ordered cold checks. HTTP 200 with 12 restaurants and HTTP 200 with the staff-unavailable message remain unverified on this run. |
| Warm anonymous membership | BLOCKED, unrun | Requires the ordered cold checks. HTTP 503 `storage_unavailable` and the absence of private data remain unverified on this run. |
| Backend liveness | BLOCKED, unrun | Requires the ordered cold checks. Render deployment metadata matched the integrated SHA. The liveness payload still needs to confirm `source_sha`. |
| Hosted readiness | Current probe unrun | Historical Render application logs on December 6 recorded HTTP 503 without a response body. The December 5 response reported `missing_migrations`. Current readiness and the migration inventory remain open under [#99](https://github.com/anmolsansi/OrderlyApp/issues/99) / OPE-359. |
| Isolated containment and teardown | Partial evidence | The [RS-08 ticket](../tickets/restaurant-service/RS-08.md) records a loopback-only stack, restricted disposable PostgreSQL 16, disabled fictional restaurants and temporary Clerk development identities. The prior execution report records removal of the temporary identities and disposable services. Explicit owner confirmation of containment and teardown remains open. |
| Scoped CON-08 handoff and RS-10 | BLOCKED | Approval was conditional on passing the required gates. RS-10 remains ineligible. Independent security acceptance and formal contract freeze remain pending at the cycle 02 checkpoint. |

No OrderlyApp application requests were sent in this follow-up. The earlier DNS failure remains a runner observation with no hosted HTTP result. Resumption requires existing read-only Render ingress coverage that can positively account for at least 20 consecutive minutes of zero traffic, including any direct service traffic. Recheck coverage against an interval with known traffic before starting the first probe. Repeat the proof for the browser window, then run the warm probes and record sanitized timings, response IDs and payload assertions. No hosted changes or plan upgrade were made.

## 5. Exact-Version `CON-08` Handoff Packet & `RS-10` Determination (`Task 6`)

- **Target Contract / Ticket Scope**: `CON-08` synthetic closeout handoff for RS-08 (reconciled docs on `docs/rs-08-closeout-reconciliation` + guest catalog cold-start recovery fix on `fix/guest-catalog-cold-start-recovery`), pending owner review & merge of both PRs + integrated deployment verification.
- **Explicit Deferred Items under Governance PR #95**:
  - Formal contract freeze and independent security acceptance remain **deferred** (not waived) until synthetic verification milestone.
  - Hosted Clerk authentication and live restaurant ordering remain disabled.
  - Hosted PostgreSQL schema readiness remains an open production blocker; the exact ledger is now known read-only (`001`–`006` applied without checksums, `007`–`010` missing; `docs/runbooks/hosted-migrations.md`).
- **Explicit Determination — Can `RS-10` Proceed?**:
  - **Technical compatibility**: Isolated synthetic `RS-10` development runs against disposable local and CI PostgreSQL databases migrated cleanly through `001`–`010` (plus `RS-10`'s planned additive migration), so the separate hosted readiness failure does **not** block isolated synthetic `RS-10` development.
  - **Governance gate**: `RS-10` **must NOT start yet** until: (1) PR #97 and the guest catalog reliability PR merge cleanly, (2) both independent cold gateway and browser tests plus warm catalog and staff fail-closed checks pass on the actual integrated deployment revisions, (3) owner explicitly approves the `CON-08` synthetic handoff packet and authorizes starting `RS-10`. Hosted production readiness and live staff activation remain separately blocked until the hosted migration ops runbook is approved and executed.

## 6. `2026-12-27` execution record — automation, fresh CI, controlled checks, warm probes

Source revision verified: `main` = `5cb511db2889e26a0f0f19f93873d204b2226635`; branch `fix/rs08-closeout-verification-tooling` (`a88abb1`) adds tooling/tests/docs only, no RS-08 runtime change.

### Implemented repeatable runner (v2 hardened `2026-12-27`)
`scripts/rs08-hosted-verification.mjs` (+ `scripts/rs08-hosted-verification.d.mts`, `tests/rs08-hosted-verification.test.ts`, **15/15 passing**) implements the full ordered sequence with explicit `PASS` / `FAIL` / `BLOCKED` / `INVALID` / `NOT_EXECUTED` semantics. It refuses cold probes without calibrated zero-ingress evidence (explicit numerical zero, allowed `evidenceKind`, coverage of direct traffic, known-probe validation, fresh window), refuses to reuse a warmed window for the browser check (`--state` + `validateColdWindowSeparation`), never issues health checks before a cold probe, only records a gateway probe anchor for an actually executed probe, fixes the Playwright `response`-before-`requestfinished` capture race, verifies all 12 canonical restaurant names + zero console errors + slow-start notice + strict anonymous denial envelope, uses `redirect: 'manual'` and 2 MiB caps, and sanitizes headers/request IDs. Exact commands and ingress/fallback details: [rs08-ingress-alternatives-and-approval-package.md](rs08-ingress-alternatives-and-approval-package.md).

### Controlled behavioral checks (local, verified `2026-12-27`)
- `npm run test`: 23 files / 435 tests passed (includes 15 runner v2 tests, 273+ gateway/API/catalog-loading tests).
- `npx playwright test e2e/catalog-cold-start.spec.ts`: 5/5 passed in 24.1s (3s slow notice, transient 502 recovery, abort on navigation, 503 fail-closed with zero fake restaurants, Clerk independence).
- `npm run typecheck` and `npm run lint`: passed (0 errors, 19 pre-existing warnings).
- Local disposable PostgreSQL 16.13 rehearsal passed (`migration_preflight.py` v2, schema-drift exit `3`, `pg_dump`/`pg_restore`, atomic rollback, `migrate.py` `178.4 ms` / `161.3 ms` idempotency, `sim_owner` rejection, `sim_runtime` 7/7 `SQLSTATE 42501` denials, checksum-drift fail-closed, teardown complete). Backend preflight/guard unit tests: 8/8 passed (`test_compose_staff_credentials.py` requires Docker config access outside sandbox; covered by CI).
- Public-repo security hardening: `.github/workflows/ci.yml` (`readonly-migration-preflight`) and `.github/workflows/migration-preflight.yml` now run `--summary-only` with no uploaded DB metadata artifact; prior artifact `rs08-readonly-migration-preflight-52167467918` remains on run `52167467918` pending owner retention/deletion decision.

### Read-only hosted probes actually performed (warm only — these invalidate a cold window)
These were diagnostic probes **without** admissible zero-ingress windows; they are **not** cold-start acceptance evidence:

| UTC | Endpoint | Status | Elapsed | Recorded result |
| --- | --- | --- | --- | --- |
| ~20:13 | `GET https://orderlyapp.onrender.com/health/live` | `200` | `13.570s` | `source_sha=5cb511db2889e26a0f0f19f93873d204b2226635` |
| ~20:13 | `GET https://orderly-app-eight.vercel.app/api/orderly/restaurants` | `200` | `14.883s` | 12 restaurants |
| ~20:15 | `GET https://orderlyapp.onrender.com/health/ready` | `503` | `0.470s` | `schema: missing_migrations` (#99 / OPE-359) |
| ~20:16 | Runner `--run warm,staff,health` | `PASS` (warm), `PASS` (staff), `PASS` (live), readiness `503` observed | see `/private` report | Warm catalog 12 restaurants; `/staff/sign-in` 200 with `"Staff sign-in is unavailable."`; anonymous `/api/orderly/live/staff/memberships` 503 `storage_unavailable`; live SHA matched; readiness 503 `missing_migrations` |

### Ingress alternatives investigated (actual tools)
No Render/Linear MCP resources are exposed in this harness (`opencode.list_mcp_resources` empty); `render` and `vercel` CLIs and `RENDER_*`/`VERCEL_*` tokens are absent; `dashboard.render.com/web/tea-d7so32sm0tmc73dc3cp0` redirects to `/login-next`. Empty Render metric series cannot prove zero (known-traffic coverage gap). Calibrated read-only Render application/request logs + owner count-only confirmation remain the only free admissible path; application-level logging alone cannot observe pre-app/platform-rejected ingress; controlled CI rehearsal provides strong behavioral evidence but cannot replace the public-deployment contract without owner approval. Full 12-option matrix and consolidated decisions D1–D5: [rs08-ingress-alternatives-and-approval-package.md](rs08-ingress-alternatives-and-approval-package.md).

## 7. Fresh GitHub Actions execution (`2026-12-27`, work branch)

RS-08 runtime source is unchanged from `main@5cb511d`; only tooling, tests, workflows and docs were added on `fix/rs08-closeout-verification-tooling`.

| Run | Head SHA | Purpose | Outcome |
| --- | --- | --- | --- |
| [`52166749418`](https://github.com/anmolsansi/OrderlyApp/actions/runs/52166749418) | `1df22514` | Fresh backend/Postgres/Redis + web + E2E after runner/preflight/doc additions | Success (7/7) |
| [`52167467918`](https://github.com/anmolsansi/OrderlyApp/actions/runs/52167467918) | `c7aee555` | Same gates **plus** opt-in server-enforced read-only hosted migration ledger preflight | Success (8/8); sanitized artifact `rs08-readonly-migration-preflight-52167467918` (`comparison.missing = [007, 008, 009, 010]`, `ready = false`, exit 2) |
| [`52168009332`](https://github.com/anmolsansi/OrderlyApp/actions/runs/52168009332) | `a88abb11` | Final branch state after runner state-anchor safety fix | Success (7/7, preflight skipped by default) |

Exact counts from [`52167467918`](https://github.com/anmolsansi/OrderlyApp/actions/runs/52167467918): backend `447 passed` with PostgreSQL 16 + Redis, all 10 migrations applied and `Backup/restore verified complete receipt and 10 migration checksums`; frontend `2 passed` (shared contract) + `23 test files / 431 tests passed`, typecheck and lint 0 errors; Chromium runtime, local fixture preview E2E `2 passed`, API product E2E `63 passed`, and release candidate evidence all succeeded. Final run `52168009332` repeated all 7 standard gates successfully on the exact final branch head (with 12/12 runner tests locally).

### Current gate status
Cold gateway (Window A), independent cold browser (Window B), owner containment/teardown confirmation (D3), and exact-version `CON-08` synthetic handoff (D4) remain **BLOCKED / pending external owner action**. Hosted schema remediation (#99 / OPE-359) remains separate and awaits owner decision D5 (Gates B/C). No hosted mutation, hosted acceptance, or RS-10 start.

## 8. Owner-approved scoped acceptance contract amendment (`2026-12-27`, D2)

- **Original acceptance requirement:** Section 3 required two independent `>=20m` positively verified zero-ingress idle windows on the public Vercel + Render Free deployment (`cold-gateway`, separate `cold-browser`, then `warm`/`staff`/`health`) before RS-08 closeout or `CON-08` handoff.
- **Approved amendment:** Split RS-08 acceptance into three strictly separated scopes. **Section 3 is preserved unchanged** as Scope B and is **not** marked passed, waived, or deleted.
- **Reason for amendment:** Render Free tier (`srv-d7sobtkm0tmc73dcb65g`) returned empty HTTP request-count, instance-count, and CPU metric series plus zero platform request logs even during intervals with known HTTP `200` application-log traffic (`2026-12-06T07:30–07:40Z`), and no authenticated Render connector or support count-only confirmation exists in this harness. Continuing to block isolated synthetic development on an unobservable free-tier hosting metric creates an unnecessary bottleneck without improving synthetic test rigor.

| Scope | What it authorizes / proves | Evidence required | Current status (`2026-12-27`) |
| --- | --- | --- | --- |
| **Scope A — RS-08 synthetic development acceptance** | Allows scoped `CON-08` synthetic handoff to isolated `RS-10` development only | Merged RS-08 + PR #102 (`d17da7a`), CI `7/7`, 19-point Scope A matrix (unit/integration/E2E/security/tenant isolation/fail-closed/guest independence/timeout/retry/coalescing/contracts/isolated PG16 migrations), containment evidence & residual acceptance, exact-revision owner handoff | **Technical checks passed; awaiting owner D3 residual confirmation & final `CON-08` sign-off** (matrix in [rs08-ingress-alternatives-and-approval-package.md](rs08-ingress-alternatives-and-approval-package.md#3-scope-a-verification-matrix-19-required-items)) |
| **Scope B — Hosted guest catalog operational acceptance** | Proves real public Vercel + Render Free cold-start reliability | All Section 3 items unchanged: authoritative ingress evidence, independent cold gateway (Window A), independent cold browser (Window B), warm catalog, hosted staff fail-closed, exact deployed revisions, applicable hosted DB readiness (`#98`, `#99`) | **OPEN / BLOCKED** (no authoritative Render ingress evidence; warm probes only) |
| **Scope C — Commercial production readiness** | Authorizes real restaurant onboarding, live data, or commercial release | All Scope B gates + `#99`/`OPE-359` production DB migration + restricted runtime role + independent Cycle 02 security acceptance + formal contract freeze (post-`RS-12`) + privacy/pilot/commercial gates | **NOT READY / PROHIBITED** |

- **Permitted downstream activities (once Scope A owner handoff is recorded):** isolated `RS-10` development using synthetic data, disposable local/CI PostgreSQL databases, authorized dev authentication, and `live-v1` contracts.
- **Prohibited downstream activities:** real restaurant onboarding, live customer data processing, hosted Clerk/staff activation, production restaurant ordering, production DB migrations, commercial release, waiving Cycle 02 independent security acceptance, waiving formal contract freeze, or waiving Scope B hosted cold-start verification.
- **Remaining hosted risks (tracked in `#98` / `#99`):** Render Free cold-boot duration under contention or Neon wake could exceed `25s` upstream gateway timeout (warm-tail diagnostic `2026-12-27 ~20:13Z`: `13.570s` live, `14.883s` Vercel catalog); Vercel production `maxDuration=30` enforcement on stalled cold streaming bodies remains unmeasured on a proven-cold boot; hosted `/health/ready` remains `503 missing_migrations` (`#99`).
