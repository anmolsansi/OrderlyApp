# RS-08 Scoped Acceptance Amendment, Verification Matrix, Containment Audit & Owner Decision Package (`2026-12-27`)

PR `#102` merged cleanly to `main` at **`d17da7a79b79cc317aa53519d22be25d255f48e0`** (`2026-12-27T21:47:47Z`; exact PR head `8a6af4a19a4142c582e8b086dd62709a257d53e7`, push CI `52175287157` and PR CI `52175337857` both `7/7` green). RS-08 runtime code is unchanged from `5cb511db2889e26a0f0f19f93873d204b2226635`.

**Owner decision D2 (3-scope separation) implemented as documentation governance PR from `main@d17da7a`.** Scope B (original public cold-start requirement) and Scope C (commercial production readiness) remain **preserved and OPEN/NOT READY**; no hosted mutations, migrations, live flags, or `RS-10` implementation have started.

## 1. Historical public CI artifact investigation & remediation (`2026-12-27`)

| Target | Finding | Action / status |
| --- | --- | --- |
| `rs08-readonly-migration-preflight-52167467918` (ID `17998028923`, `2,758` bytes) | Public artifact contained PG patch version (`17.12`), default DB/role (`neondb`/`neondb_owner`), role flags (`can_create_db=true`, `can_create_role=true`, `is_superuser=false`, `is_replica=false`), `schema_migrations_columns`, `applied_at` timestamps, row counts (`restaurants=12`, `menu_items=48`, `guest_*=0`), and checksum comparison. **Zero credentials, DSNs, tokens, raw hostnames/IPs, project/branch IDs, customer data, or PII.** | **Deleted** via `DELETE /repos/anmolsansi/OrderlyApp/actions/artifacts/17998028923` (confirmed only `stabilization-api-e2e-52167467918` and `stabilization-dependency-audit-52167467918` remain). |
| `rs08-readonly-migration-preflight-52167105147` (ID `17998676821`) | Earlier failed-run artifact; inspected contents: **0-byte** empty `migration-preflight.stdout.json`. | Retained (empty, no metadata exposure). |
| Raw job log `161314466757` (run `52167467918`) | Inspected full 335-line log: `DATABASE_URL: ***` masked; stdout redirected to file, so raw log contains zero DB metadata or credentials. | No secret exposure. |
| Job summary HTML (`$GITHUB_STEP_SUMMARY`, run `52167467918`) | Displays the same non-credential metadata (stdout file was appended to `$GITHUB_STEP_SUMMARY` before PR `#102` hardened workflows to `--summary-only`). | **Residual disclosure** — GitHub exposes no API to edit a single job summary without deleting the entire run (preserved per owner instruction). Deleting the artifact does not reverse prior disclosure. No credential rotation triggered because zero credentials were exposed. |
| `guest-cleanup.yml` run `52094507440` | Verified `total_count: 0` artifacts; database diagnostics suppressed to stderr `/dev/null` per workflow script. | Clean. |

Future public CI runs of `.github/workflows/ci.yml` (`readonly-migration-preflight`) and `.github/workflows/migration-preflight.yml` pass `--summary-only` and upload **no** database metadata artifact.

## 2. Continued Render access & Scope B operational requirements (D1)

No `render`/`vercel` CLI, `RENDER_*`/`VERCEL_*` env var, local config, Render plugin/connector, Marketplace plugin, or Chrome DevTools remote-debugging session (`DevToolsActivePort` missing) exists in this harness. Zero application probes were issued during this continuation to preserve any Render idle window. Scope B requirements in [guest-catalog-cold-start-verification.md](guest-catalog-cold-start-verification.md#3-post-merge-genuinely-cold-render-verification-procedure) remain intact under `#98` and `#99`.

- **Minimum owner action (if pursuing Scope B now, `$0`, no tokens in chat):**
  - Open Chrome signed into Render workspace `tea-d7so32sm0tmc73dc3cp0` (`Read-only / Viewer`), enable `chrome://inspect/#remote-debugging`, and ask this agent to inspect `https://dashboard.render.com/web/srv-d7sobtkm0tmc73dcb65g` (Logs, Metrics, Events, Support); **OR**
  - Submit the count-only Render Support draft below and return sanitized counts.

> **Subject:** Count-only ingress & spin-down verification for free web service `srv-d7sobtkm0tmc73dcb65g`
> Workspace: `tea-d7so32sm0tmc73dc3cp0` · Service: `srv-d7sobtkm0tmc73dcb65g` (`orderlyapp.onrender.com`, Free Docker tier)
> Please provide count-only confirmation (no headers, paths, payloads, or IPs): (1) total HTTP/ingress request count (including direct URL, health, and edge/platform-rejected or queued requests) for `2026-12-06T07:30–07:45Z` and `2026-12-27T20:10–20:20Z` and why 60s HTTP request-count/instance-count/CPU metrics and platform request logs were empty during `2026-12-06T07:30–07:40Z`; (2) whether Free Docker services emit observable spin-down/cold-start events distinguishing `0 requests` from `no data`; (3) count-only ingress for two >=20-minute quiet windows once supplied.

## 3. Scope A verification matrix (19 required items)

Authoritative 3-scope contract amendment: [guest-catalog-cold-start-verification.md §8](guest-catalog-cold-start-verification.md#8-owner-approved-scoped-acceptance-contract-amendment-2026-12-27-d2). Runtime code identical across `5cb511d` → `d17da7a`.

| # | Scope A Requirement | Evidence (`2026-12-27`) | Result |
| --- | --- | --- | --- |
| 1 | RS-08 implementation integrated into `main` | PR `#96` (`504e8b5`), `#97` (`70f4d34`), `#100` (`19bfea2`), `#101` (`5cb511d`), `#102` (`d17da7a`) | **PASS** |
| 2 | Required unit tests pass | `23/23` files / `435/435` Vitest (`52175287157`); `7/7` preflight v2; `15/15` runner v2 | **PASS** |
| 3 | Required backend integration tests pass | CI `52175287157`: `449 passed, 1 warning` on Postgres 16 + Redis 7 | **PASS** |
| 4 | Required end-to-end tests pass | CI `52175287157`: `2/2` local preview E2E, `63/63` API product E2E; local `5/5` `e2e/catalog-cold-start.spec.ts` | **PASS** |
| 5 | Relevant security regression tests pass | `test_staff_identity.py`, `test_staff_memberships.py`, `test_live_settings.py`, `tests/gateway.test.ts` (`215` tests), CI `Dependency security` (`npm` high + `pip-audit`) | **PASS** |
| 6 | Staff auth & authorization contracts verified | `CON-05`/`CON-06`/`CON-08` tests + PR `#96` connected Clerk dev verification (`16bdbad`) | **PASS** |
| 7 | Restaurant tenant isolation verified | `test_staff_memberships.py`, `test_live_settings.py`, `test_guest_isolation.py`, `e2e/staff-sign-in.spec.ts` | **PASS** |
| 8 | Anonymous & unauthorized requests fail closed | Backend/gateway `401`/`403`/`503 storage_unavailable` + warm hosted probe `503 storage_unavailable` | **PASS** |
| 9 | Disabled staff functionality stays disabled | `e2e/staff-sign-in.spec.ts` missing-config test + warm hosted `/staff/sign-in` unavailable | **PASS** |
| 10 | Guest & staff functionality remain isolated | `e2e/catalog-cold-start.spec.ts` blocks `**/*clerk*`, guest catalog loads | **PASS** |
| 11 | Controlled cold-start recovery verified | `e2e/catalog-cold-start.spec.ts` (`5/5`: 3s slow notice, 502 recovery, nav abort, 503 Retry, Clerk block) | **PASS** |
| 12 | Gateway & browser timeout budgets verified | `tests/gateway.test.ts` (`25s` upstream, `maxDuration=30`, `5s` protected/`/live/*`), `tests/api.test.ts` (`30s` total decode/validate, 2 MiB caps) | **PASS** |
| 13 | Retry behavior verified | `tests/api.test.ts`: single `1_000 ms` retry on `502`/`504`/`network_error` if `>= 5s` left; 0 retries on `503`/`4xx`/`invalid_response`/abort | **PASS** |
| 14 | Request coalescing verified | `tests/api.test.ts`: ref-counted `inFlightCatalogReads`, abort only on last subscriber | **PASS** |
| 15 | Relevant API contracts verified | `tests/contract-fixtures.test.ts` (`2/2`), `tests/restaurant-service-contracts.test.ts` (`9/9`), `test_live_contracts.py` | **PASS** |
| 16 | DB migrations verified in isolated env | CI `52175287157` backup/restore + 10 checksums; local PG16.13 legacy `001`–`006` rehearsal (`178.4 ms`/`161.3 ms`, rollback, drift exit `3`, `sim_owner` rejected, `sim_runtime` `7/7` `42501` denials) | **PASS** |
| 17 | Containment & teardown evidence established | See §5 below: Clerk dev `0` users & current workstation/rehearsal **independently verified**; prior-host PR #96 DB/role & hosted grant snapshot **not independently verified** | **PARTIAL — residual noted (§5)** |
| 18 | Required docs & governance records updated | Amendment docs + tracking records reconciled on this branch (PR open for owner confirmation) | **PASS (pending PR merge)** |
| 19 | Exact accepted source revision identified | Code baseline `main@d17da7a79b79cc317aa53519d22be25d255f48e0` (plus this docs/preflight-normalization PR head) | **PASS** |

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

## 5. D3 — Containment & teardown evidence classification (`2026-12-27`, `#92`)

| Historical item | Classification | Evidence / residual risk & exact verification action |
| --- | --- | --- |
| Current-session local PG16.13 rehearsal DBs/roles/dump/venv | **Independently verified** | Stopped & deleted (`teardown_complete: true`); zero listeners on `55439`. |
| Temporary Clerk dev identities (`orderly-rs08-*+clerk_test@example.com`) | **Independently verified** | Read-only, count-only Clerk Backend API check (`sk_test_` dev key from local `.env.local`, zero secrets/emails/IDs printed): `total_users=0`, `matching_rs08_temp_identities=0`. |
| Default Homebrew PG16 cluster (`/opt/homebrew/var/postgresql@16`) | **Independently verified** | Last modified `2026-06-26` (6 months prior to Dec 2 PR `#96`), confirming no PR `#96` disposable DB resides there. |
| Temporary certs, dumps, testing tokens, listeners (this Mac) | **Independently verified** | Zero `*.dump`/`*.pem`/`*.key`/`*.crt`/`certificates/`/`*testing-token*` in repo or `/tmp/orderly*`; zero listeners on `3000`/`8000`/`5432`/`6379`/`55432`/`55439`/`56379`/`56389`. Legitimate local `.env.local` (`487B`, `0600`, gitignored, untracked) preserved per owner instruction. |
| Prior-host PR `#96` disposable DB, temp roles & temp memberships | **Supported by historical evidence** (also **Requires owner verification** if run on another machine) | PR `#96` / `RS-08.md` / `hosted-migrations.md` §6 report all disposable DBs, roles, and memberships dropped immediately after the Dec 2 run. Residual risk: Low (isolated loopback synthetic DB, no prod link). Action if distinct host exists: confirm that temporary data dir/container was deleted. |
| Hosted live flags & Clerk keys absent | **Supported by historical evidence + read-only runtime check** | Owner confirmed absent on Vercel & Render Dec 2 (`PR #96`); Dec 27 warm probes returned `/staff/sign-in` unavailable and `503 storage_unavailable`. |
| Historical hosted Neon DB contents unmodified | **Requires provider access** | `52167467918` saw `restaurants=12`, `menu_items=48`, `guest_*=0`, `live_*` absent, consistent with unmodified data — **but** queried `ORDERLY_CLEANUP_DATABASE_URL`, not Render's independently verified `DATABASE_URL`. |
| Historical hosted Neon grant snapshots | **Requires provider access** | No Neon admin/read-only role-grant snapshot available here; no grants touched by any commit/run in this session. Residual risk: Low (scoped to `#99` Phase A). Action: capture grants during `#99` Gate A private DSN verification. |

**Exact D3 residual acknowledgment (owner confirms only verified + residual-accepted facts, NOT unverified history as fact):**
*"I accept the December 27 independent containment verifications (zero temporary Clerk dev users, zero leftover listeners/certs/dumps on this workstation, current rehearsal torn down, `.env.local` preserved) and PR #96's historical teardown record, acknowledging as low-risk residuals — pending `#99` Gate A provider inspection — that any separate PR #96 host DB/roles and hosted Neon grant snapshots were not retroactively re-queried."*

## 6. D4 — Final exact-version `CON-08` synthetic handoff package (ready for owner confirmation)

- **Accepted scope (Scope A only):** isolated `RS-10` development using synthetic data, disposable local/CI PostgreSQL, authorized development authentication, and `live-v1` contracts.
- **Exact integrated code revision:** `main@d17da7a79b79cc317aa53519d22be25d255f48e0` (PR `#102` merged; runtime identical to `5cb511db2889e26a0f0f19f93873d204b2226635`), CI `52175287157` / `52175337857` green `7/7` (post-merge `main` CI `52176435071` linked in PR).
- **Unresolved mandatory future requirements (NOT waived):** Scope B hosted cold-start verification (`#98`), hosted DB readiness & role separation (`#99`/`OPE-359`), Cycle 02 independent security acceptance and formal `CON-08` contract freeze (deferred to post-`RS-12` checkpoint under PR `#95`), and Scope C commercial production readiness.
- **Exact final owner confirmation statement:**
  *"I confirm the D3 residual acknowledgment above and approve the scoped synthetic `CON-08` handoff from RS-08 to isolated RS-10 development at exact integrated revision `d17da7a79b79cc317aa53519d22be25d255f48e0` (and this governance amendment PR), with Scope B hosted cold-start verification (`#98`), hosted DB readiness (`#99`), Cycle 02 independent security acceptance, and formal contract freeze remaining mandatory and unwaived."*
- **`RS-10` eligibility:** remains **NOT ELIGIBLE** until the statement above is explicitly recorded and `RS-08.05` is checked off.

## 7. D5 — Hosted database preparation summary (`#99` / `OPE-359`, separate; NOT authorized for execution)

- **Pooled vs direct endpoint normalization:** `migration_preflight.py` now emits `normalized_endpoint_sha256_prefix` (strips `-pooler` from `*.neon.tech` hosts) alongside `host_sha256_prefix` in private `--out` (`0600`) reports so Render's `DATABASE_URL` and `ORDERLY_CLEANUP_DATABASE_URL` can be compared safely even if one uses Neon's pooler.
- **5-role least-privilege matrix & `cleanup_guests.py` audit:** full table added to [hosted-migrations.md §4](../runbooks/hosted-migrations.md#least-privilege-role-separation-matrix-99--ope-359) (`migration execution`, `app runtime`, `guest cleanup`, `staff operations`, `administrative access`). Note `ORDERLY_CLEANUP_DATABASE_URL` currently uses over-privileged `neondb_owner`, whereas `cleanup_guests.py` only needs `SELECT`/`DELETE` on `guest_sessions` and `DELETE` on legacy `carts`/`orders`.
- **Write-safety correction:** avoiding `guest-cleanup.yml` (~`10:09–10:41 UTC`) alone does **not** guarantee a write-free migration interval because public guest endpoints may still write concurrently unless ingress is quiesced or post-snapshot writes are reconciled.
- **Actual Neon production backup/restore vs simulated rehearsal:** the `2026-12-27` PG16.13 rehearsal (`178.4 ms`/`161.3 ms`, `21,515B` dump, atomic rollback, `sim_owner` rejected, `sim_runtime` `7/7` `42501` denials) is a **simulated rehearsal only** — **not** an actual backup/restore of the real Neon production database. Actual Neon DSN binding, `001`–`006` baseline schema diff, encrypted backup, isolated restore, and final Gate C authorization remain pending.
- **Expected cost:** `$0` for preflight, local encrypted backup, and `migrate.py`. Neon PITR/extra paid branches require separate spend approval.
