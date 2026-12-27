# RS-08 Ingress Evidence Alternatives, Controlled Environments, Instrumentation & Owner Decision Package (`2026-12-27`)

Scope: resolve the remaining RS-08 hosted-verification gates with actual tool investigation and prepare specific, evidence-backed owner decisions. **No hosted configuration, database, or production changes were made. No acceptance or CON-08 handoff is claimed here.**

Current verified source revision: `main` = `5cb511db2889e26a0f0f19f93873d204b2226635`. Current work branch: `fix/rs08-closeout-verification-tooling` (runner + tests + manual CI dispatch + read-only migration preflight).

## 1. What the acceptance requirement actually is

The authoritative procedure in [guest-catalog-cold-start-verification.md](guest-catalog-cold-start-verification.md#3-post-merge-genuinely-cold-render-verification-procedure) requires **two independent, positively confirmed zero-traffic idle windows (>= 20 minutes each)** on the public integrated deployment:

1. Window A -> single first cold request through the Vercel gateway (`GET /api/orderly/restaurants`), HTTP 200, 12 real restaurants within the 25s upstream / 30s gateway deadlines, sanitized request IDs recorded.
2. Window B (separate, after Window A) -> fresh private Chromium session on `/restaurants`, HTTP 200, 12 real restaurants within the 30s browser budget, slow notice after 3s if loading is slow, no placeholder catalog, no duplicate requests, no console errors.
3. Ordered warm follow-up -> catalog 200, `/staff/sign-in` unavailable message, anonymous `/api/orderly/live/staff/memberships` 503 `storage_unavailable`, backend `/health/live` exact SHA, `/health/ready` observed (currently 503 `missing_migrations` under #99).

The zero-traffic proof exists specifically to prevent a warm service or a DNS/runner failure from being mislabeled as a genuine cold-start pass, and to prevent pre-warming `/health/*` from masking the cold boot.

## 2. Investigated ingress evidence alternatives (actual tool checks, 2026-12-27)

| # | Mechanism | Availability / actual check | Observes all ingress? | Distinguishes app vs platform/health requests? | Detects known test request? | Establishes >=20m idle? | Self-invalidating? | Satisfies acceptance contract? | Owner approval? |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Render dashboard request metrics | Not accessible in this harness: opening `dashboard.render.com/web/tea-d7so32sm0tmc73dc3cp0` redirected to `/login-next` (no logged-in session). Dec 7 owner-assisted check returned **empty series even for an interval with known traffic** (`07:30–07:40Z` with app log 200 at `07:39:54.119Z`). | No (proven coverage gap) | No | No | No | No | No | Workspace sign-in / read-only access |
| 2 | Render application/request logs (owner-assisted connector) | Dec 7: 30-min query `10:15–10:45Z` returned zero records, no further pages; calibration interval returned real catalog 200 records. | Requests reaching app process only; cannot observe requests rejected/queued before app starts | Yes (path + status visible) | Yes (known catalog 200 observed) | Yes, when combined with calibration + no deploy/health events and no platform-level rejection gap | Read-only queries do not hit service | **Closest free-tier mechanism**, if accepted as calibrated zero-app-ingress proof plus explicit platform-rejection check | Owner read-only Render connector/sign-in, or Render API token |
| 3 | Render platform logs | Dec 7: zero records even during known-traffic calibration interval | No (proven coverage gap) | No | No | No | No | No | Same as #2 |
| 4 | Render API / Render CLI | `render` CLI not installed; no `RENDER_*` token in environment; no Render MCP resources exposed in this harness (`opencode.list_mcp_resources` returned empty). | Requires authenticated API token | Depends on endpoint | Would require calibration | Potentially via logs/events | No (read-only) | Only if token provides calibrated request logs/metrics | Owner supplies scoped read-only API token or uses connector |
| 5 | Deployment events / service events | Dec 7 owner-assisted check supplied no spin-down proof; repo has no Render event exporter. | No | N/A | No | No | No | No | Owner/dashboard |
| 6 | Existing gateway (Vercel) logs & response headers | Public gateway responses expose `x-vercel-id` and `x-request-id`; no Vercel CLI/token in environment (`vercel` not installed, no `VERCEL_*` env). | Vercel function ingress only, not direct Render traffic | Yes for gateway path | Yes via response IDs | Partial (gateway only) | Read-only observation does not hit service | Necessary complement, not sufficient alone | Owner Vercel read-only access if function logs needed |
| 7 | Frontend request telemetry / uptime monitors | Repo has no client telemetry or paid uptime probe; `guest-cleanup.yml` runs daily at 03:17Z against Neon DB only (no Render HTTP request). | No | No | No | No | No | No | N/A |
| 8 | Infrastructure counters / reverse proxy logs | Render owns ingress; no owner-controlled reverse proxy or load balancer in front of `orderlyapp.onrender.com`. | Not available | N/A | N/A | N/A | N/A | No | Paid infra change (not authorized) |
| 9 | Dedicated verification deployment on Render (exact SHA, no public traffic) | No Render API token/CLI and no approval for a new service; free-tier allows one free web service in workspace, creating a second may incur charges. | Could observe own service logs | Yes | Yes | Potentially | No | **Equivalent behavioral evidence, but does not satisfy the public-deployment-specific contract without owner approval** | Explicit owner approval (paid/new service risk) |
| 10 | Temporary application-level ingress instrumentation | Gateway route code (`app/api/orderly/[...path]/route.ts`) can emit count-only structured request records; backend FastAPI can do the same. Implemented? **Not deployed** (would change production code and require redeploy, which itself starts a new window). | Only requests that reach the function/process; **cannot observe platform-rejected, queued, or pre-boot traffic** | Yes for app paths; health checks if logged | Yes | Cannot prove zero *platform* ingress by itself | Redeploy warms service; periodic logging must not wake it | **Insufficient alone**; useful as complement to calibrated platform/app logs | Owner approval for production code change + deploy |
| 11 | Render support escalation | No support ticket tool exposed here; Dec 7 escalation pending per #98. | If support supplies count-only ingress confirmation, yes | Support can distinguish health checks | Support can validate known probe | Yes | No | **Yes, if count-only confirmation covers the exact window** | Owner/support interaction |
| 12 | Controlled isolated CI/local stack (exact integrated source, Postgres 16 + Redis, Playwright) | Actually executed: local `npm run test` 420/420, `npx playwright test e2e/catalog-cold-start.spec.ts` 5/5, plus fresh GitHub Actions runs on `fix/rs08-closeout-verification-tooling` with Postgres/Redis service containers. | Full stack under test | Yes | Yes | Deterministic | No | **Strong behavioral evidence for the fix, but not a substitute for public hosted cold proof without owner approval** | Owner decision to accept as supplemental/equivalent |

### Conclusion on ingress mechanisms
Empty metric series are **not** numerical zero and cannot support a cold PASS. The only free, already-available path to admissible hosted evidence is **calibrated, read-only Render application/request logs** (proving telemetry sees a known calibration request, then zero records across the idle window, plus no deployment or health-check events and no evidence of platform-level rejections), optionally corroborated by Render support count-only confirmation. That requires owner-assisted Render read-only access/token — **not** a code change or paid plan.

Application-level logging is explicitly **not sufficient by itself** to prove zero ingress: requests rejected at the Render edge, queued before the container starts, or answered by platform health machinery may never reach application code. It can only corroborate requests that reach the app. Instrumentation is therefore intentionally **not** added to production code; adding it would also require a redeploy and a fresh idle window.

## 3. Controlled isolated verification environment proposal

A controlled verification environment can reproduce the exact integrated frontend/backend source, equivalent deadlines (`25s` upstream / `30s` gateway and browser), the same 12-restaurant catalog, fail-closed staff configuration, and synthetic-only data (CI already runs the full stack with Postgres 16 + Redis and Playwright). It cannot reproduce Render Free's proprietary spin-down latency or platform ingress accounting unless hosted on Render itself.

Because [the acceptance procedure](guest-catalog-cold-start-verification.md#3-post-merge-genuinely-cold-render-verification-procedure) specifically names the public Vercel + Render deployment, an isolated environment **must not be silently substituted**. Decision D2 below asks the owner whether to (a) keep the public-deployment requirement and supply calibrated Render access, or (b) explicitly approve the controlled CI rehearsal as an equivalent/supplemental acceptance mechanism for this cycle.

## 4. Repeatable verification runner (implemented and tested)

`scripts/rs08-hosted-verification.mjs` (with TypeScript declarations `scripts/rs08-hosted-verification.d.mts` and 11 automated tests in `tests/rs08-hosted-verification.test.ts`):

- Supports `--frontend-url`, `--backend-url`, `--expected-frontend-sha`, `--expected-backend-sha`, `--environment`, `--idle-minutes`, `--ingress-evidence`, `--browser-ingress-evidence`, `--run`, `--out`, `--state`, `--dry-run`.
- **Never** issues a health probe before a cold probe; checks are executed strictly in the order passed to `--run`.
- Blocks any cold probe (`BLOCKED`) unless ingress evidence has `evidenceKind`, explicit `observedRequestCount: 0` (empty metric series is rejected), `zeroIngressConfirmed: true`, `coversDirectServiceTraffic: true`, `includesKnownProbeValidation: true`, and a fresh `>= idleMinutes` window.
- Persists the gateway probe timestamp via `--state` and blocks a cold browser probe unless a **separate** idle window starts after that timestamp (`validateColdWindowSeparation`), preventing reuse of one warmed window.
- Emits `PASS`, `FAIL`, `BLOCKED`, `INVALID`, `NOT_EXECUTED`; sanitizes headers to an allowlist; records sanitized request IDs, durations, timestamps, payload assertions, console errors, and deployment SHA assertions; never prints cookies/tokens/bodies with secrets.

Exact execution procedure once D1 supplies ingress evidence:

```bash
# 1. Window A (>=20m calibrated zero-ingress) -> write gateway-ingress.json with observedRequestCount: 0
node scripts/rs08-hosted-verification.mjs \
  --environment public-hosted \
  --expected-backend-sha 5cb511db2889e26a0f0f19f93873d204b2226635 \
  --idle-minutes 20 \
  --ingress-evidence gateway-ingress.json \
  --state /private/rs08-verification-state.json \
  --run cold-gateway \
  --out /private/rs08-cold-gateway.json

# 2. Start a NEW >=20m calibrated zero-ingress window AFTER step 1 -> browser-ingress.json
node scripts/rs08-hosted-verification.mjs \
  --environment public-hosted \
  --idle-minutes 20 \
  --browser-ingress-evidence browser-ingress.json \
  --state /private/rs08-verification-state.json \
  --run cold-browser \
  --out /private/rs08-cold-browser.json

# 3. Ordered warm sequence (only after both independent cold checks)
node scripts/rs08-hosted-verification.mjs \
  --environment public-hosted \
  --expected-backend-sha 5cb511db2889e26a0f0f19f93873d204b2226635 \
  --run warm,staff,health \
  --out /private/rs08-warm.json
```

Evidence files must be stored outside the repository (or sanitized before attachment). Example ingress evidence shape:

```json
{
  "evidenceKind": "calibrated-app-logs",
  "source": "render-app-logs + owner count-only confirmation",
  "windowStart": "2026-12-28T10:00:00Z",
  "windowEnd": "2026-12-28T10:22:00Z",
  "zeroIngressConfirmed": true,
  "observedRequestCount": 0,
  "coversDirectServiceTraffic": true,
  "includesKnownProbeValidation": true
}
```

## 5. Fresh backend / CI execution (Stream B)

Local environment has neither Docker daemon nor `psql`/`psycopg`, so `pytest backend/tests` cannot collect locally. Fresh GitHub Actions execution with `postgres:16-alpine` and `redis:7-alpine` service containers was prepared by adding `workflow_dispatch` to `.github/workflows/ci.yml` and executed on branch `fix/rs08-closeout-verification-tooling` (RS-08 runtime source unchanged from `main@5cb511d`). Exact run links and counts are recorded in [the cold-start verification doc §7](guest-catalog-cold-start-verification.md#7-fresh-github-actions-execution-2026-12-27-work-branch).

## 6. Hosted migration approval package (Stream C, #99 / OPE-359)

New read-only script `backend/scripts/migration_preflight.py` (+ 5 unit tests in `backend/tests/test_migration_preflight.py`) resolved the "exact applied inventory unknown" blocker without touching production. **Executed `2026-12-27` in CI run `52167467918`** (sanitized artifact `rs08-readonly-migration-preflight-52167467918`, exit 2 = incomplete):

```bash
# Run by authorized operator with read-only production DSN only; no writes, no secrets printed
DATABASE_URL="<read-only-or-existing-operator-dsn>" python backend/scripts/migration_preflight.py --out /private/rs08-migration-preflight.json
```

Or, within existing repository permissions and without disclosing any credential to a local shell, the opt-in CI job in `.github/workflows/ci.yml` runs the same read-only script using the existing `ORDERLY_CLEANUP_DATABASE_URL` Actions secret (masked by GitHub Actions, `PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=10000'`, sanitized artifact only):

```bash
gh workflow run ci.yml --ref <reviewed-branch-or-main> -f run_migration_preflight=true
```

A standalone manual workflow `.github/workflows/migration-preflight.yml` is also provided for use once merged to `main`. Neither path applies migrations or changes grants.

Safety properties: `default_transaction_read_only=on` and `statement_timeout=10000` enforced in PostgreSQL; static whitelisted queries; expected 001–010 SHA-256 checksums from `backend/scripts/migrate.py`; reports `missing`, `extra`, `null_checksum`, `drift`, `ready`, identity (`current_database`, `current_user`, superuser/createdb/createrole flags, replica state), and aggregate row counts for catalog/guest/live tables; prints no DSN, credentials, or personal data; output file mode `0600`; exit code 2 when not ready.

Existing [hosted migrations runbook](../runbooks/hosted-migrations.md) already contains Gates A–D (target verification, protected backup + isolated recovery proof, separate explicit production-migration approval, separate cutover approval), expected checksums, additive-only compatibility assessment for 007–010, restricted runtime role model, and rehearsal evidence. Fresh CI applies all 10 migrations and runs the complete backend suite + backup/restore rehearsal on every run.

**Verified read-only result (`52167467918`):** Neon PostgreSQL 17.12, database `neondb`, role `neondb_owner` (`is_superuser=false`, `can_create_db=true`, `can_create_role=true`), `schema_migrations` columns `version, applied_at` only. Applied with stored checksum `NULL`: `001_initial.sql`–`006_order_idempotency.sql`. **Missing exactly:** `007_live_restaurants.sql`, `008_live_orders.sql`, `009_staff_memberships.sql`, `010_staff_audit_truncate.sql`. `extra=[]`, `drift=[]`, `ready=false`. Row counts: `restaurants=12`, `menu_items=48`, all guest/live tables `0` or absent. This matches the isolated rehearsal in [hosted-migrations.md §6](../runbooks/hosted-migrations.md#6-isolated-postgresql-16-rehearsal-evidence-2026-12-05); `migrate.py` adds the checksum column, backfills 001–006, and applies 007–010 additively.

**Still required (owner/operator only):** verify the private DSN's provider/project/branch binding matches the documented Neon production target; approve protected backup + isolated recovery proof (Gate B) and the exact migration target/window (Gate C) before any `python backend/scripts/migrate.py` execution. No production migration is authorized by this package.

## 7. Containment & teardown evidence package (#92)

Established from RS-08 ticket and PR #96 connected-verification record ([RS-08.md](../tickets/restaurant-service/RS-08.md#198)):

- **Isolated environment:** loopback-only Next HTTPS (`--experimental-https`, loopback binding) + disposable local API process with `ORDERLY_LIVE_ENABLED=1` scoped to that process only; no public ingress; Chromium pinned only to temporary local HTTPS certificate key; `.env.local` ignored and never committed.
- **Synthetic data:** disposable PostgreSQL 16 (`001`–`010`), separate migration role and restricted API login; three fictional restaurants with ordering disabled; initial owners via operator bootstrap, two enrollment approvals scoped to exact restaurants; four temporary Clerk development identities using reserved no-delivery email addresses.
- **Teardown already reported:** removal of the four temporary Clerk identities and disposable services, dropping of temporary databases/roles/dump files after rehearsal, no hosted Clerk credentials or `ORDERLY_LIVE_ENABLED` flags enabled, hosted JWT verifier and settings unchanged.
- **Current hosted state verified 2026-12-27:** `/staff/sign-in` renders `"Staff sign-in is unavailable."`, anonymous `/api/orderly/live/staff/memberships` returns 503 `storage_unavailable`, `/health/ready` fails closed 503 `missing_migrations`, no temporary credentials in environment.

**Exact owner confirmation statement required (D3):** *"I confirm that the RS-08 isolated loopback stack, disposable PostgreSQL 16 databases/roles, temporary Clerk development identities, temporary certificate and local test artifacts were contained to the isolated environment and torn down, with no production data, credentials, live flags or hosted grants changed."* This statement is not self-certified by the engineering agent.

## 8. Governance boundary (no circular dependencies)

| Item | Status | Gate for RS-10? |
| --- | --- | --- |
| RS-08 implementation (PR #96, #97, #100, #101) | Merged on `main@5cb511d` | Satisfied |
| RS-08 scoped acceptance (cold gateway + cold browser + warm/staff checks) | Pending two valid hosted idle windows | **Yes** |
| Explicit owner containment/teardown confirmation | Pending owner statement (D3) | **Yes** |
| Explicit exact-version `CON-08` synthetic handoff approval | Pending owner decision (D4), conditional on gates above | **Yes** |
| Hosted database readiness (#99 / OPE-359) | Separate operational blocker; exact ledger now known read-only (001–006 applied without checksums, 007–010 missing); Gate B/C approval pending | No (isolated RS-10 uses disposable/CI Postgres) |
| Full hosted staff/Clerk activation | Disabled; separate scope | No |
| Independent Cycle 02 security acceptance & formal contract freeze | Deferred to checkpoint after RS-12 by owner-approved governance; **not waived** | No (not a circular prerequisite for earlier scoped CON-08 handoff) |

## 9. Consolidated owner decision package

### D1 — Authorize calibrated read-only ingress evidence (recommended)
- **Exact decision:** Provide read-only Render workspace `tea-d7so32sm0tmc73dc3cp0` / service `srv-d7sobtkm0tmc73dcb65g` access (dashboard session, scoped API token, or Render support count-only confirmation) covering two >=20-minute windows with calibration proving the log source sees known traffic.
- **Why approval required:** No Render credentials/connector are available in this harness; dashboard is at login; all metrics series are empty even under known traffic.
- **Recommended:** Calibrated app/request log windows + support count-only confirmation if obtainable. **Alternatives:** D2 isolated rehearsal; paid plan/pre-deploy cron (rejected, unapproved cost and warms service).
- **Cost:** $0 (read-only existing free tier). **Security:** read-only, no secrets logged. **Operational risk:** none; read-only queries do not wake the service. **Reversibility:** immediate (revoke token).
- **Next action after approval:** Operator supplies two fresh evidence JSON files; execute the runner sequence in §4 and record sanitized results.

### D2 — Public hosted requirement vs controlled isolated equivalent (fallback decision)
- **Exact decision:** Keep the public Vercel + Render cold requirement (recommended), or explicitly approve the controlled CI/isolated rehearsal as equivalent/supplemental acceptance for this cycle.
- **Why approval required:** Acceptance contract explicitly names the public integrated deployment; substituting an isolated environment changes acceptance semantics.
- **Cost:** $0 for CI rehearsal; creating a second Render service may incur charges and is not recommended. **Security:** synthetic data only. **Operational risk:** isolated rehearsal cannot prove Render Free cold-boot latency. **Reversibility:** decision only.
- **Next action:** If option 1, proceed with D1. If option 2, record explicit contract amendment and run the controlled rehearsal with documented deadlines and synthetic data.

### D3 — Confirm isolated containment and teardown (recommended: approve exact statement in §7)
- **Why approval required:** Only the owner can confirm the isolated stack/Clerk identity teardown recorded in PR #96 evidence. **Cost/risk:** none; evidence-based statement. **Next action:** record confirmation in #92 and RS-08 ticket.

### D4 — Exact-version `CON-08` synthetic handoff to RS-10 (only after D1/D2 evidence + D3)
- **Exact decision:** Approve the scoped synthetic `CON-08` handoff for exact source revision `5cb511db2889e26a0f0f19f93873d204b2226635` (or the exact reviewed successor SHA), authorizing RS-10 isolated development only.
- **Why approval required:** Governance requires explicit owner handoff; engineering agent cannot self-approve. **Security:** no hosted Clerk/live activation; independent security acceptance and formal contract freeze remain deferred to the post-RS-12 checkpoint, not waived. **Reversibility:** handoff is scoped and recorded; no production change.
- **Next action:** Update RS-08.05 / #92 / `development.md`, then RS-10 may begin in isolation.

### D5 (separate, #99 / OPE-359) — Authorize protected backup + isolated recovery proof, then the exact four-migration production run
- **Exact decision:** (a) Confirm that the already-executed opt-in read-only CI preflight (`gh workflow run ci.yml -f run_migration_preflight=true`, existing masked `ORDERLY_CLEANUP_DATABASE_URL`, server-enforced `default_transaction_read_only=on`) is authorized for ledger diagnostics and that its reported target (Neon `neondb`, database `neondb_owner`) is the intended production database; then (b) approve Gate B (protected pre-migration `pg_dump` + isolated `pg_restore` recovery proof) and Gate C (`python backend/scripts/migrate.py` on that exact target to backfill `001`–`006` checksums and apply **only** `007_live_restaurants.sql`, `008_live_orders.sql`, `009_staff_memberships.sql`, `010_staff_audit_truncate.sql`), followed by read-only preflight re-run + `/health/ready` 200 verification. Do **not** enable `ORDERLY_LIVE_ENABLED` or Clerk/live staff in the same decision.
- **Why approval required:** Owner authorization explicitly prohibits hosted database mutations and unapproved paid infra without separate approval; the exact ledger is now known, so this is a bounded, additive four-migration decision rather than an open-ended one.
- **Recommended:** Execute Gates B/C as specified after private DSN binding verification. **Alternatives:** defer remediation (keeps `/health/ready` 503 and live routes fail-closed, no RS-08/RS-10 impact since isolated RS-10 uses disposable Postgres); paid Neon PITR/branch restore (requires separate spend approval).
- **Cost:** $0 for preflight and `migrate.py`; backup storage or PITR may cost money and must be approved separately. **Security:** additive DDL only, no existing-row mutation or destructive `ALTER`/`DROP`; `migrate.py` aborts on any checksum drift; existing `restaurants=12`, `menu_items=48` and zero guest rows untouched; no secrets emitted. **Operational risk:** DDL transaction holds an advisory lock on `schema_migrations`; must be run during a low-traffic window after protected backup; `/health/ready` should transition from 503 to 200. **Reversibility:** restore from the protected pre-migration dump into an isolated target (rehearsed in runbook §6); no in-place downgrade migration exists.
- **Evidence:** CI run `52167467918` sanitized artifact `rs08-readonly-migration-preflight-52167467918`; exact checksums and rehearsal in [hosted-migrations.md](../runbooks/hosted-migrations.md).
- **Next action:** Owner confirms (a)/(b); operator verifies DSN binding privately, takes protected dump, proves isolated restore, runs `migrate.py`, re-runs read-only preflight (expect `comparison.ready = true`) and checks `/health/ready`.
