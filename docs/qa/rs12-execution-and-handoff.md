# RS-12 synthetic provider execution, scoped handoff and Cycle 02 review package — 2027-01-01

**RS-12 scoped synthetic provider implementation VERIFIED AND MERGED at `main@9dabf41d22159762f111b85793b2df9400547dd1`; owner-authorized CON-12 provider handoff recorded, NOT FROZEN.** Live consumer acceptance criteria 1–3 remain partially or wholly blocked as below; formal Cycle 02 independent review is required now, before RS-40 or further dispatch. No hosted or commercial readiness.

## 1. Source and verification

- Base `efe40089353f3c4089eb8de90e94a53afaeb390d`; local main fast-forwarded, previous PRs #108/#109/#110 verified merged, no changes since reported main. Fresh branch `feature/rs12-active-table-links`; initial candidate `824200be1104451c6423ca46d089ce8c82d3d33d` implemented three owned files. Real restricted login on PG16 reproduced `503 storage_unavailable` on owner list because the existing grant script omitted live_tables. No bypass or migration.
- Owner explicitly authorized restricted grant/guard scope expansion and isolated security tests, not hosted grants or production migration. Final five paths: `backend/app/live_tables.py`, `backend/app/staff_routes.py`, `backend/tests/test_live_tables.py`, `backend/app/staff_db_security.py`, `backend/scripts/configure_staff_runtime.py`. No other runtime paths or frozen fixture/migration changes.
- [PR #111](https://github.com/anmolsansi/OrderlyApp/pull/111) exact head `8a6d2879f022e631c37a8c80d790076537b71932`, tree `54166fd452183390275074b9bc3b7310767414cb`; [candidate CI 53182978779](https://github.com/anmolsansi/OrderlyApp/actions/runs/53182978779) 7/7. Owner-authorized merge at `9dabf41d22159762f111b85793b2df9400547dd1`, identical integrated tree. [Integrated push CI 53183542491](https://github.com/anmolsansi/OrderlyApp/actions/runs/53183542491) **7/7**. Read-only hosted migration preflight was not required for synthetic scope and skipped.
- Local provider: disposable PostgreSQL 16.2, migrations 001–011, signed synthetic staff JWTs, actual restricted login: `python -m pytest backend/tests/test_live_tables.py -q` **25 passed**. Prior DB-less tests 16 pass/8 skip; no skip counted. Local broader suite without Redis and with inherited SOCKS proxy: 516 pass, 2 environment failures (checkout rate-limit unavailable and missing socksio for restart test), 3 skips. Exact candidate and integrated hosted CI ran PostgreSQL 16/Redis 7: **521 backend passed, no skips**, 471 frontend, 2 contract fixture, 63 API E2E, 2 local browser E2E; Chromium launch, typecheck, build, lint (0 errors/19 pre-existing warnings), dependency audit high threshold green (3 moderate npm findings remain), complete receipt backup/restore and 11 migration checksums. No local Redis 7 or local browser success claimed.
- Local `npm ci --ignore-scripts`, `npm run test:web`, `npm run test:contracts`, `npm audit --audit-level=high`: pass on initial candidate; backend-only scope expansion reverified in the exact GitHub runs. New Next-generated file delta reverted only in isolated worktree.

## 2. CON-12 API and authority

| Operation | Scope and result |
|---|---|
| GET /v1/live/staff/restaurants/{rid}/tables | Owner only, 200 {tables:Table[]}, sorted label then UUID. |
| GET /v1/live/staff/restaurants/{rid}/tables/{table_id} | Owner only, 200 Table, missing/foreign 404. |
| PUT same detail | Owner only. Strict {expected_version,label,active}; new tenant-composite UUID with version 0 -> 201 version 1; existing current version -> 200, changed increments once; exact no-op preserves version. |
| Share URL | Relative /r/{rid}?table={table_id}, encoded path/query; no actor, cart, order, or receipt identifier. |
| Active context | `require_active_table(conn,rid,table_id)` returns None or 422 table_invalid (fields ["table_id"]); caller must independently authorize guest and own transaction. READ COMMITTED, share lock held through consumer transaction; parent-before-table lock ordering when parent needed. |

Labels 1–30, printable, NFC/trim/collapse spaces, Unicode casefold comparison under the tenant parent lock. Duplicate normalized labels 409 label_conflict, stale 409 version_conflict (expected_version); strict fields, canonical UUID, 64KiB cap, no-store, standard error envelope. Database composite PK allows identical UUIDs across restaurants; creating version 0 for the owner's own composite identity never discovers or mutates the other tenant. Active/inactive table is context, not access. Provider uses exact shared positive/negative fixture structures; fixture synthetic absolute origin corresponds to provider relative path. No live consumer contract claim.

Restricted login: SELECT on live_tables; INSERT(restaurant_id,id,label,active); UPDATE(label,active,version). No table-wide write, identity update, explicit insert version, delete/truncate/trigger/references, ownership or grant option. Runtime guard rejects missing/excess actual effective privileges including PUBLIC, and existing CON-09/10 checks unchanged. Operator regrant removes stale direct table and column grants; no inherited privilege workaround. Table role updates authorized freshly after taking the same restaurant lock as membership writers. Database grants remain shared-login application-enforced tenant boundary, not RLS or actor-specific DB roles. The isolated script/guard pair must be deployed together with live staff disabled before any independently approved hosted privilege change; no hosted grants now.

## 3. Acceptance matrix (provider vs downstream)

| Original criterion | Provider evidence | Full journey verdict |
|---|---|---|
| 1. Valid link preselects dine_in context only | Encoded link + context-only validation; no UI edit. | BLOCKED: actual guest UI selection is RS-42. |
| 2. Foreign/inactive table422 at quote/checkout | Predicate tested for valid, malformed, missing, foreign and inactive; lock prevents concurrent deactivation. | BLOCKED: actual RS-15 quote/RS-17 order submission must call predicate in their transaction. |
| 3. Two guests at one table retain separate access and receipts | Existing guest HTTP routes tested with same table query: two distinct cookies, carts, saved receipts, cross-receipt 404, deactivation preserves existing authorized receipt. | PASS for existing guest privacy boundary; live order creation and receipt journey remain BLOCKED until owning consumers. |
| 4. Provider and consumer fixture/invalid/auth/stale | Provider DTO/HTTP and shared fixture readers pass; owner/role/revocation/tenant/stale/duplicate and actual-login negative tests. | PASS for provider/shared reader; actual downstream consumers must rerun conformance. |
| 5. Regression/scope | 521 backend + 471 frontend, 2 contract and 65 browser/API E2E; only original and explicitly approved grant/guard files. | PASS for scoped implementation. |

RS-12.01–.03 verified; RS-12.04 provider tests recorded but downstream cases not passed; .05 provider evidence merged and named handoff authorized, full numbered acceptance and independent review remain pending. Do not mark unrun consumer assertions as PASS or advance beyond the Cycle 02 gate. RS-13/RS-16/RS-50 receive CON-12 provider DTO, routes, version/409 semantics and context predicate as named isolated consumers, **not dispatched** and not released beyond checkpoint. RS-42/15/17 must prove actual context and privacy on their owning flows; this evidence is not a substitute.

## 4. Same-session engineering review (not independent acceptance)

- Reviewed exact five-path candidate and cumulative differences against RS-06. Authority: verified subject, real DB role, READ COMMITTED, pre/post parent-lock owner check; all table SQL tenant-scoped. Tenant isolation and no-write on failures exercised using actual restricted connection. Race: one successful same-version edit and one conflict, one duplicate normalized-label creation and one conflict, queued revocation denies write, consumer lock bars deactivation. Rollback test injects response failure after insert/update and checks durable state unchanged; version overflow conflicts.
- Share path safely encoded, dot-only rid fails closed (browser normalization); canonical UUID path validation. No guest/staff authority from links. Existing guest and mock delivery pricing/receipt routes untouched. Same-session second pass clarified future consumer parent-before-table lock order and added effective grant/ownership tests. No known blocking defect within provider scope after green exact-head and integrated checks. No independent external reviewer or formal freeze claimed.
- Residuals: transaction caller must maintain lock order, identity separation and version bounds; DB raw-label uniqueness plus application normalization only through serialized provider writers (operator/out-of-band writes must preserve invariant). Database lacks per-actor RLS; retain shared-login controls and no real access. The guard deliberately fails closed if hosted role lacks new grants; no such grants or production readiness inferred.

## 5. Cycle 02 independent review request — REQUIRED, NOT YET PASSED

Baseline accepted RS-06 closeout `7f58b4f4b37456cb23057431ae33c388b4bd4bc3`. Review exact integrated implementation `9dabf41d22159762f111b85793b2df9400547dd1`, candidate tree above; later documentation-only commit does not modify runtime. Inspect the [cumulative diff](https://github.com/anmolsansi/OrderlyApp/compare/7f58b4f4b37456cb23057431ae33c388b4bd4bc3...9dabf41d22159762f111b85793b2df9400547dd1) and each provider merge:

| Packet | Integrated source | Evidence |
|---|---|---|
| RS-07 / CON-07 | a3e8c34bd19a90220a50aa2115035f22ba8db507 | PR #89, W6 review ledger and amendment #95 |
| RS-09 / CON-09 | 54d6b52a1863253734777a0d6e7ff607a688910d | PR #90, W6-B/C and amendment #95 |
| RS-08 / CON-08 | 504e8b54c2b9db9385e7fa49f08fb46af288404c | PR #96; #100/#102/#103/#104 reconciliation; [handoff package](rs10-handoff-package.md) |
| RS-10 / CON-10 | f40677e3602cd1840e59748544677d7e34d327c7 | PR #105, [handoff](rs10-execution-and-handoff.md) |
| RS-41 / CON-41 | d4f9ded3d2d5eaacdaecbb6d3e7d63f30d0b60dd | PR #108, [handoff](rs41-execution-and-handoff.md); audit remediation #109 |
| RS-12 / CON-12 | 9dabf41d22159762f111b85793b2df9400547dd1 | PR #111, this packet |

For the independent reviewer: verify gateway allowlist/credentials and role separation, actual-login least privileges (including W6-C/W7-C/D and CON-12 expansion), authorization/revocation/tenant isolation at DB writes, transaction and concurrency, strict validation/INR, immutable history, privacy/logging, replay/uncertainty, dependency audits, provider fixture vs genuine runtime evidence, combined regressions, exact integrated tree and unwaived residuals. Record reviewer identity or owner-provided independent assessment, finding/severity, remediation and retest, explicit PASS/FAIL/BLOCKED and contract-freeze decision separately. **Do not start RS-40 or subsequent cycle until independently passed.** No fake PASS or contract freeze.

Hosted operational issues #98 and #99/OPE-359 OPEN; production migrations, grants, real credentials, activation, paid infrastructure, commercial release and U1–U4 NOT APPROVED. No private hosted inspection data published. No production settings changed by this implementation.

## 6. Independent review follow-up (supersedes checkpoint status above)

**Independent Cycle 02 synthetic/provider checkpoint PASS at `00754665dde212e1216751ce8b8b74988f5db57a` after remediation C02-F01 (PR #113); CON-12 scoped provider accepted, NOT FROZEN.** Downstream full live consumer evidence, formal freeze/owner dispatch decision, hosted and commercial readiness remain separate. [Independent review, initial FAIL, remediation, and final PASS](cycle02-independent-review.md). Full downstream acceptance rows and unchecked RS-12.04/.05 journey evidence remain as recorded; no upcoming ticket started.
