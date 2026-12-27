# RS-08 Ingress Evidence Alternatives, Fallback Proposal, Containment & Owner Decision Package (`2026-12-27`)

Scope: execute all authorized RS-08 workstreams, document verified evidence and gaps, and present specific, evidence-backed owner decisions. **No hosted configuration, database, live flag, grant, or production change was made. No final RS-08 acceptance, `CON-08` handoff approval, or production readiness is claimed here.**

Current `main` (deployed Vercel + Render revision): `5cb511db2889e26a0f0f19f93873d204b2226635` (PR #101 merged `2026-12-07T11:43:17Z`).
Current unmerged tooling branch: `fix/rs08-closeout-verification-tooling` (adds verification runner v2, preflight v2, tests, workflow hardening, and docs; **zero RS-08 runtime code changes**). Note: merging to `main` may trigger Vercel/Render auto-deploy and reset any Render idle window or change `source_sha` from `5cb511d`.

## 1. Authoritative acceptance requirement (retained under D2)

[guest-catalog-cold-start-verification.md](guest-catalog-cold-start-verification.md#3-post-merge-genuinely-cold-render-verification-procedure) requires **two independent, positively confirmed zero-traffic idle windows (>= 20 minutes each)** on the public integrated deployment:

1. **Window A** → single first cold request through the Vercel gateway (`GET /api/orderly/restaurants`), HTTP `200`, all 12 canonical restaurants within `25s` upstream / `30s` gateway deadlines, sanitized request IDs recorded.
2. **Window B** (separate, after Window A) → fresh private Chromium session on `/restaurants`, HTTP `200`, all 12 canonical restaurants rendered within `30s`, slow notice (`"Waking catalog service…"`) if loading exceeds `3s`, zero placeholder catalog, no unexpected duplicate requests, zero console errors.
3. **Ordered warm follow-up** → warm catalog `200`, `/staff/sign-in` renders `"Staff sign-in is unavailable."`, anonymous `/api/orderly/live/staff/memberships` returns `503 storage_unavailable` with `no-store` and no private data leak, `/health/live` confirms exact `source_sha`, `/health/ready` recorded separately (`503 missing_migrations` under `#99` unless migrated).

## 2. Investigated Render access & ingress alternatives (updated `2026-12-27`)

| # | Mechanism | Availability / actual check | Observes all ingress? | Detects known probe? | Proves >=20m zero? | Satisfies contract? |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Render dashboard request metrics | No authenticated session; Chrome DevTools remote debugging unavailable (`DevToolsActivePort` missing). Dec 7 check returned **empty series even during known traffic** (`2026-12-06T07:30–07:40Z`). | No (proven gap) | No | No | No |
| 2 | Render application/request logs | Dec 7: 30m query `10:15–10:45Z` returned zero records; calibration interval returned catalog `200`. No authenticated Render connector/session available in this harness. | App-process requests only (cannot observe edge-rejected/pre-boot) | Yes | Closest free path if calibrated + no deploy/health events + platform-gap disclosure | Partially — needs owner access & explicit acceptance of app-log scope |
| 3 | Render platform logs | Dec 7: zero records during known-traffic interval | No (proven gap) | No | No | No |
| 4 | Render API / CLI / MCP / Marketplace | `render` CLI absent; no `RENDER_*` env vars; no Render config in `~/.render` or `~/.config/render`; no Render plugin in Marketplace; no connected Render account | N/A without token | Requires calibration | Potentially via logs/events | Only with calibrated logs/metrics |
| 5 | Deployment / service events | No spin-down event in Dec 7 dashboard check; no event exporter in repo | No | No | No | No |
| 6 | Vercel gateway logs & headers | `vercel` CLI absent; no `VERCEL_*` env vars; headers expose `x-vercel-id`/`x-request-id` only | Vercel path only (misses direct Render traffic) | Yes via IDs | No | Complement only |
| 7 | `guest-cleanup.yml` / uptime monitors | `guest-cleanup.yml` hits Neon DB only (`03:17Z` cron, observed ~`10:09–10:41Z`); no Render HTTP pings; no uptime monitor configured | No | No | No | No |
| 8 | Reverse proxy / LB logs | Render owns ingress; none available | No | N/A | No | Paid infra (rejected) |
| 9 | Second Render service | Free tier allows 1 free web service; second risks cost | Would own logs | Yes | Potentially | Not authorized |
| 10 | App-level request instrumentation | Not deployed; would require code change + redeploy + fresh idle window | Misses pre-app/edge rejections | Yes | Cannot prove zero platform ingress alone | Insufficient alone |
| 11 | Render support escalation | No support-ticket tool in this harness; draft prepared in §2.1 below | Yes if Render provides total ingress counts | Yes | **Yes, if count-only window covers direct + edge traffic** | **Yes** |
| 12 | Controlled isolated CI/local stack | Verified locally (`435` Vitest, `5/5` Playwright cold-start, PG16.13 rehearsal) and via GitHub Actions Postgres 16 + Redis | Full controlled stack | Yes | Deterministic | **Supplemental only unless D2 amendment approved (§3)** |

No Render API/CLI/token/connector or Chrome remote-debugging session exists here; **no application probes were issued during this continuation**, preserving any existing Render idle window.

### 2.1 Minimum steps for owner to grant read-only Render access (D1)
Do **not** paste private API tokens into chat. Choose the least-privileged option:
- **Option 1 (preferred, zero credentials shared):** Open Google Chrome (already signed into Render workspace `tea-d7so32sm0tmc73dc3cp0`), enable remote debugging at `chrome://inspect/#remote-debugging`, and ask this agent to run a read-only inspection of `https://dashboard.render.com/web/srv-d7sobtkm0tmc73dcb65g` (Logs, Metrics, Events, Support). Minimum permission: **Read-only / Viewer** workspace member. Cost: `$0`.
- **Option 2 (count-only support ticket, zero access shared):** Submit the draft below from the Render Dashboard → Support (`tea-d7so32sm0tmc73dc3cp0`) and share the sanitized reply counts. Cost: `$0`.
- **Option 3 (local env token, not pasted in chat):** Export a scoped Render read-only API key locally in your terminal (outside chat/repo), query `srv-d7sobtkm0tmc73dcb65g` logs/events, and write only sanitized JSON matching §4's ingress-evidence schema. Revoke immediately after verification.

### 2.2 Ready-to-submit count-only Render support request draft
> **Subject:** Count-only ingress & spin-down verification for free web service `srv-d7sobtkm0tmc73dcb65g`
>
> Workspace: `tea-d7so32sm0tmc73dc3cp0` · Service: `srv-d7sobtkm0tmc73dcb65g` (`orderlyapp.onrender.com`, Free Docker tier)
>
> Please provide **count-only** operational confirmation (no headers, query strings, payloads, or IP addresses):
> 1. Total HTTP/ingress request count (including direct Render URL requests, health checks, and edge/platform-rejected or queued requests) during our calibration intervals `2026-12-06T07:30:00Z–07:45:00Z` and `2026-12-27T20:10:00Z–20:20:00Z` (we observed successful traffic during both; please confirm why 60s HTTP request-count, instance-count, and CPU metric series and platform request logs returned empty during `2026-12-06T07:30–07:40Z`).
> 2. Whether Render Free Docker services emit observable spin-down / cold-start events or any zero-ingress metric distinguishing `0 requests` from `no data`.
> 3. Count-only total ingress (and whether an instance spin-down occurred) for two requested >=20-minute quiet windows once we reply with the exact UTC timestamps.

## 3. Decision D2 — Concrete Fallback Verification & Acceptance Amendment Proposal

**Status: PROPOSAL ONLY — NOT SUBSTITUTED, NOT APPROVED.** The genuine public Vercel + Render cold-start requirement remains in effect unless the owner explicitly approves the proposed contract amendment below.

- **Controlled environment configuration:** Node 22 / Next.js 16.4.6 production build + FastAPI backend + PostgreSQL 16 + Redis 7 (GitHub Actions CI `ubuntu-latest` service containers; plus local Chromium `1.59.1` Playwright against local Next.js server).
- **Exact tested source revision:** runtime identical to `main@5cb511db2889e26a0f0f19f93873d204b2226635` (tooling branch `fix/rs08-closeout-verification-tooling` changes zero runtime files).
- **Simulated/controlled backend startup behavior:** Playwright route interception delays `/api/orderly/restaurants` beyond `3_000 ms` (`Waking catalog service…`), injects transient `502` cold-start responses followed by `200`, injects `503 storage_unavailable`, and simulates caller navigation abort.
- **Gateway & browser deadline verification:** `tests/gateway.test.ts` (215 tests) + `tests/api.test.ts` (55 tests) + `tests/catalog-response.test.ts` (7 tests) + `tests/catalog-loading.test.ts` (3 tests) verify `CATALOG_UPSTREAM_TIMEOUT_MS = 25_000` (bounded body consumption, `maxDuration = 30`), `DEFAULT_UPSTREAM_TIMEOUT_MS = 5_000` on protected/`/live/*` routes, `CATALOG_TIMEOUT_MS = 30_000` across decode/validation, and 2 MiB decoded byte caps.
- **Request coalescing & retry verification:** `tests/api.test.ts` verifies ref-counted `inFlightCatalogReads` coalescing, single bounded `1_000 ms` retry only on transient `502`/`504`/`network_error` with `>= 5_000 ms` remaining budget, zero retries on `503`/`4xx`/`invalid_response`/abort, and zero mock fallback. `e2e/catalog-cold-start.spec.ts` (5/5 passed `2026-12-27`) verifies browser slow-start notice, single request completion, transient `502` recovery (`[502, 200]`), abort on navigation, and `503` Retry UI.
- **Staff fail-closed verification:** `e2e/catalog-cold-start.spec.ts` aborts `**/*clerk*` and confirms guest catalog still loads while `/staff/sign-in` renders `"Staff sign-in is unavailable."`; warm public probes (`2026-12-27 ~20:16Z`) confirmed hosted `/staff/sign-in` unavailable message and anonymous `/api/orderly/live/staff/memberships` HTTP `503 storage_unavailable`.
- **Differences from actual hosted environment:** (1) No real Render Free container spin-down, cold Docker image boot, or Render edge proxy queueing; (2) no real Vercel BOM1→IAD1 edge-to-Render TLS transit under `maxDuration = 30`; (3) synthetic single-restaurant fixture in `e2e/catalog-cold-start.spec.ts` vs real 12-restaurant Postgres catalog; (4) no real Neon cold compute wake latency.
- **Risks remaining unverified:** Real Render Free cold-boot duration could exceed `25s` under platform contention or Neon compute wake (note warm-tail diagnostic probes `2026-12-27 ~20:13Z` took `13.570s` on `/health/live` and `14.883s` on Vercel catalog, leaving ~`10s` margin to the `25s` upstream timeout); Vercel runtime `maxDuration` enforcement in production under stalled streaming bodies remains unmeasured on a proven-cold boot.
- **Evidence supporting technical equivalence:** Exact timeout, coalescing, retry, byte-cap, abort, and fail-closed state-machine behavior is exercised deterministically in unit + browser + CI tests, and warm hosted probes confirm the integrated Vercel→Render route, 12-restaurant payload, staff unavailable UI, and `503 storage_unavailable` denial on `5cb511d`.
- **Proposed acceptance contract amendment (requires explicit owner approval):** *"For RS-08 synthetic closeout only, because Render Free tier provides neither observable request metrics nor platform logs covering known traffic, accept (a) deterministic CI/Playwright cold-start recovery proof + (b) warm integrated public Vercel/Render verification on `main@5cb511d` (or reviewed successor SHA) in place of the two zero-ingress cold windows until Render confirms ingress telemetry or the service moves to a plan with observable cold-start metrics. Record hosted cold-start latency verification as a tracked follow-up under `#98` prior to any production readiness claim."*

## 4. Verification runner v2 (hardened `2026-12-27`)

`scripts/rs08-hosted-verification.mjs` (+ `.d.mts`, **15/15** unit tests in `tests/rs08-hosted-verification.test.ts`) enforces strict ordering and zero-ingress evidence before any cold probe. Hardening fixes applied on `fix/rs08-closeout-verification-tooling`:

1. Fixed Playwright `response`-before-`requestfinished` race in `runColdBrowser` (now keys exact pathname `/api/orderly/restaurants` on `request` object so HTTP status, `x-request-id`, `x-vercel-id`, and durations are actually recorded).
2. Asserted `consoleErrors.length === 0`, final HTTP `200`, at most 1 bounded transient `502`/`504` retry (`evaluateBrowserCatalogRequests`), and all **12 canonical restaurant names** rendered (removed brittle regex).
3. Asserted `"Waking catalog service…"` slow-start notice asynchronously during page wait when load takes `>= 4.5s`.
4. Validated all 12 canonical names and unique IDs in `evaluateCatalogPayload`.
5. Fixed anonymous membership leak-check bypass in `evaluateStaffMembershipDenial` (strictly allows only `error.{code,message,request_id,fields}` with `code === 'storage_unavailable'`, checks `cache-control: no-store`, adds 15s timeout to `/staff/sign-in`).
6. Enforced `evidenceKind` enum, `windowEnd > windowStart`, future-timestamp rejection in `validateColdWindowSeparation`, `redirect: 'manual'`, 2 MiB decoded response cap, and explicit `deploymentRevisionNotes.frontendShaVerifiedByRunner: false`.

Exact execution commands (unchanged interface; `cold-gateway`, then separate `>=20m` window for `cold-browser`, then `warm,staff,health`):

```bash
node scripts/rs08-hosted-verification.mjs --environment public-hosted --expected-frontend-sha 5cb511db2889e26a0f0f19f93873d204b2226635 --expected-backend-sha 5cb511db2889e26a0f0f19f93873d204b2226635 --idle-minutes 20 --ingress-evidence /private/gateway-ingress.json --state /private/rs08-state.json --run cold-gateway --out /private/rs08-cold-gateway.json
node scripts/rs08-hosted-verification.mjs --environment public-hosted --expected-frontend-sha 5cb511db2889e26a0f0f19f93873d204b2226635 --idle-minutes 20 --browser-ingress-evidence /private/browser-ingress.json --state /private/rs08-state.json --run cold-browser --out /private/rs08-cold-browser.json
node scripts/rs08-hosted-verification.mjs --environment public-hosted --expected-backend-sha 5cb511db2889e26a0f0f19f93873d204b2226635 --run warm,staff,health --out /private/rs08-warm.json
```

## 5. Containment & teardown evidence report (Decision D3, `#92`)

| Item | Status | Evidence / verification gap |
| --- | --- | --- |
| Disposable PG16 databases removed | Partially verified | Current-session local PG16.13 rehearsal DBs/data/socket/dump deleted (`teardown_complete: true`). PR #96 disposable DBs reported dropped in `RS-08.md` / `hosted-migrations.md` §6; **cannot retroactively verify prior host DBs**. |
| Temporary database roles removed | Partially verified | Current-session roles deleted with cluster. PR #96 temporary roles reported dropped; **prior host not retroactively auditable**. |
| Temporary Clerk dev identities removed | **Not independently verified** | Reported removed in PR #96 connected-verification record (`RS-08.md` Dec 7 note); Clerk Backend API was **not** queried here to avoid reading `.env.local` secret key. |
| Temporary memberships removed with DB | Partially verified | Tied to disposable DBs reported dropped; **prior host not retroactively auditable**. |
| Temporary certs & test artifacts removed | Verified on this workspace | Zero `*.dump`, `*.pem`, `*.key`, `*.crt`, `certificates/`, `*testing-token*` in repo or `/tmp/orderly*` / `/tmp/cold-catalog*`; `.env.local` (`487B`, mode `0600`) gitignored (`.gitignore:6`) and untracked; scratch venv/pgdata/dumps deleted. Note: `.env.local` remains present locally for dev Clerk config — owner decides retain/remove/rotate. |
| Temporary services stopped | Verified on this workstation | Zero listeners on ports `3000`, `8000`, `5432`, `6379`, `55432`, `55439`, `56379`, `56389` (`lsof`). |
| Production DB contents unmodified | Consistent, **not fully proven** | `52167467918` saw `restaurants=12`, `menu_items=48`, `guest_*=0`, `live_*` absent — but inspected `ORDERLY_CLEANUP_DATABASE_URL`, not Render's independently verified `DATABASE_URL`. No writes executed in this session. |
| Production credentials unexposed | Verified in repo/this session | Only `.env.example` tracked; `.env.local` ignored and unread; `migration_preflight.py` v2 redacts secrets/hostnames. Note: prior public CI artifact `rs08-readonly-migration-preflight-52167467918` exposed DB patch version, role flags, timestamps, and counts on a **PUBLIC** repo (fixed going forward via `--summary-only` + no artifact upload). |
| Hosted live flags unchanged | Verified read-only (`2026-12-27 ~20:16Z`) | `/staff/sign-in` shows `"Staff sign-in is unavailable."`; anonymous `/api/orderly/live/staff/memberships` returns `503 storage_unavailable`. No Render/Vercel dashboard mutation performed. |
| Hosted grants unchanged | **Not independently verified** | No authenticated Render/Neon production grant inspection available; no grants altered by any commit/run in this session. |

**Exact owner confirmation statement (D3 — NOT YET RECORDED):**
*"Based on PR #96's connected-verification record, the December 27 local audit (no leftover listeners, certs, dumps, or tracked secrets), and read-only fail-closed hosted checks — acknowledging that prior-host disposable DB/role teardown, deletion of the four temporary Clerk development identities, and hosted grant snapshots were not retroactively re-queried — I confirm that RS-08 isolated artifacts were contained and torn down with no production data, credentials, live flags, or hosted grants modified."*

## 6. Conditional `CON-08` synthetic handoff package (Decision D4 — NOT APPROVED)

**Final approval conditions (all required before handoff is recorded):**
1. All RS-08 technical acceptance requirements pass on exact integrated revision (verified; runtime unchanged from `5cb511d`).
2. Either (a) both genuine public cold-start windows pass via `scripts/rs08-hosted-verification.mjs` (D1) **or** (b) owner explicitly approves the D2 fallback amendment (§3).
3. Owner approves the D3 containment statement (§5).
4. Exact integrated source revision + green CI recorded (`fix/rs08-closeout-verification-tooling` PR reconciled; note auto-deploy impact if merged to `main`).
5. Documentation and tracking issues (`#92`, `#98`, `OPE-357`) reconciled.

**Non-circular governance boundary:** Independent Cycle 02 security acceptance and formal `CON-08` contract freeze remain **deferred (not waived)** until the post-`RS-12` checkpoint under PR `#95`. Hosted DB readiness (`#99`/`OPE-359`) is tracked separately and does **not** block isolated synthetic `RS-10`.

**Exact final approval statement template (for owner confirmation once conditions 1–5 pass):**
*"I approve the scoped synthetic `CON-08` handoff from RS-08 to isolated RS-10 development at exact reviewed revision `<INTEGRATED_SHA>` (PR `<PR_NUMBER>`), with Cycle 02 independent security acceptance and formal contract freeze remaining deferred until after RS-12, and with hosted Clerk/live activation remaining disabled."*

**`RS-10` status:** NOT ELIGIBLE to begin until the above approval is explicitly recorded.

## 7. Phase D — Production Migration Approval Package (Decision D5, `#99` / `OPE-359`)

**Production migration execution is NOT authorized yet.** This package is strictly separated from live Clerk / staff activation (`ORDERLY_LIVE_ENABLED` must stay disabled).

- **Target database identity (Phase A — GAP REMAINING):** CI `52167467918` inspected `secrets.ORDERLY_CLEANUP_DATABASE_URL` (`neondb` / `neondb_owner`, PG `17.12`, `is_superuser=false`, `can_create_db=true`, `can_create_role=true`). Historical docs (`docs/qa/st13-staging-2026-10-06.md`) record Neon project `steep-wind-13795315` (`OrderlyApp`), production branch `br-crimson-fog-aq0bxjod`. **Still unverified:** that Render's `DATABASE_URL` points to the exact same host/endpoint/branch (use `host_sha256_prefix` from `migration_preflight.py` privately against both DSNs without printing either URL).
- **Runtime role separation warning:** `neondb_owner` owns the DB and holds `CREATEDB`/`CREATEROLE`, so `assert_staff_runtime_role` **rejects it** (`503 storage_unavailable`). Use `neondb_owner` only for DDL migrations/maintenance; before any future live staff activation, create and configure a dedicated unprivileged runtime role via `backend/scripts/configure_staff_runtime.py`.
- **Exact migration files & SHA-256 checksums (`001`–`006` backfill + `007`–`010` apply):** Full table in [hosted-migrations.md §2](../runbooks/hosted-migrations.md#2-expected-migration-inventory--checksums).
  - `007_live_restaurants.sql`: `ae705e1b04e9c0f6acaa875e4aa651f4da5d648bb271843b00867984442ae799`
  - `008_live_orders.sql`: `b948cf572fbdbe484224be751e6d2ad785cc60366ea4970df4f27a8fb71c9982`
  - `009_staff_memberships.sql`: `b10605736fca64198d0ea09fd3e4ed61804e876c35741bc3f45e34b8a16fdf88`
  - `010_staff_audit_truncate.sql`: `7364c3cb3def01e289f62417ff545e022967fe7563dadd97e4500151df4614dd` (note: adds `BEFORE TRUNCATE` trigger and `REVOKE ALL FROM PUBLIC` on `live_membership_audit` only).
- **Pre-migration schema-drift gate (must run privately before backfill):**
  `DATABASE_URL="<verified-readonly-dsn>" python backend/scripts/migration_preflight.py --compare-baseline /private/baseline-001-006.json --out /private/pre-mig.json` (must exit `2` with `schema_clean_for_backfill: true`; exit `3` aborts backfill).
- **Backup & isolated restore proof (Phase C — operator-run on real Neon target):**
  1. Schedule outside `guest-cleanup.yml` execution (~`10:09–10:41Z` recently; cron `17 3 * * *`).
  2. `umask 077 && pg_dump --format=custom --no-owner --no-acl --file=/private/neondb-pre-007-010.dump "<verified-prod-dsn>"` + record SHA-256 + `pg_restore --list`. Never upload to GitHub/CI.
  3. Restore into a separate empty isolated recovery target using `pg_restore --single-transaction --exit-on-error --no-owner --no-acl --dbname="<isolated-recovery-dsn>" /private/neondb-pre-007-010.dump` (no `--clean`/`--if-exists`). Verify `restaurants=12`, `menu_items=48`, ledger `001`–`006`, constraints, and rehearsed `migrate.py` -> `ready=true`.
- **Exact production migration command (Gate C, ONLY after Phase A/B/C gates pass + explicit approval):**
  `DATABASE_URL="<verified-prod-owner-dsn>" PGOPTIONS="-c lock_timeout=5000 -c statement_timeout=30000" python backend/scripts/migrate.py`
- **Rehearsal evidence (`2026-12-27`, local PG16.13):** `178.4 ms` first run (backfill + `007`–`010`), `161.3 ms` idempotent rerun, atomic rollback verified on simulated failure, `restaurants=12`/`menu_items=48` SHA-256 unchanged, `/health/ready` `503` → `200`, `sim_owner` rejected / `sim_runtime` accepted with all 7 privilege denials (`SQLSTATE 42501`), checksum-drift rejected. Details: [hosted-migrations.md §6](../runbooks/hosted-migrations.md#additional-local-postgresql-1613-rehearsal-2026-12-27-legacy-no-checksum-001006--migration_preflightpy-v2).
- **Expected lock duration & impact:** Single transaction with `pg_advisory_xact_lock`; `ALTER TABLE schema_migrations` and FK creation from `live_*` to `restaurants(id)` and `guest_sessions(id)` hold brief `SHARE ROW EXCLUSIVE` locks (sub-second on 12/0 rows; bounded by `lock_timeout=5000`). Additive DDL only; zero existing-row mutation.
- **Rollback & recovery:** On error mid-transaction, PostgreSQL rolls back atomically. Post-commit, no destructive down-migration exists — keep original DB intact, reconcile post-backup writes into an isolated restored replacement, and require separate Gate D owner approval for cutover.
- **Post-migration verification:** Re-run `migration_preflight.py` (expect exit `0`, `ready: true`), verify `restaurants=12` / `menu_items=48` unchanged, check `GET /health/ready` returns `200 schema: ok`, verify `/staff/sign-in` remains unavailable and anonymous `/api/orderly/live/staff/memberships` remains `503 storage_unavailable`.
- **Unresolved risks:** (1) `ORDERLY_CLEANUP_DATABASE_URL` vs Render `DATABASE_URL` endpoint match unverified; (2) live `001`–`006` schema-vs-baseline diff unrun; (3) real Neon backup/restore not yet executed; (4) `neondb_owner` unsuitable for live staff runtime; (5) prior public artifact `rs08-readonly-migration-preflight-52167467918` still accessible on public run `52167467918` (owner decides deletion).
- **Expected cost:** `$0` for preflight, local encrypted backup, and `migrate.py`. Neon PITR/paid retention or extra compute branches require separate spend approval.
