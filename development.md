# OrderlyApp development handbook
**Two-intern review draft · December 3, 2026 · [source revision 504e8b5](https://github.com/anmolsansi/OrderlyApp/commit/504e8b54c2b9db9385e7fa49f08fb46af288404c)**

## Start here

The next delivery decision is whether RS-08 can hand staff identity to RS-10. Its implementation has merged. The guest catalog timed out during the last recorded hosted smoke check. Assign one intern to close that evidence gap and the other to the independent pilot-offer packet. Keep the current six-ticket delivery order.

| First assignment | What to open | What to return |
|---|---|---|
| Intern A · RS-08 closeout | [RS-08](#rs-08), [issue #92](https://github.com/anmolsansi/OrderlyApp/issues/92), [merge CI](https://github.com/anmolsansi/OrderlyApp/actions/runs/46932782687) | Attach the exact green integrated run; reproduce the guest browse on the deployed revision; verify anonymous own-membership denial; request an explicit scoped CON-08 handoff. |
| Intern B · RF-02 | [RF-02](#rf-02) | Draft the offer and onboarding checklist. Identify who pays for messaging and who handles an outage. The owner supplies commercial terms. |

A guest should be able to review a restaurant order, place it once and pay at the restaurant. Staff should see the order and record fulfillment and payment. The existing public experience is a mock pizza flow. The isolated sales demo and the first live pilot have separate acceptance records. An intern can demonstrate a synthetic scenario; the release operator and restaurant owner control pilot activation.

**How to navigate.** Use the [dispatch schedule](#dispatch-schedule) to pick work, then the [ticket index](#ticket-index) to open its chapter. The index and dispatch notes describe current status. Technical packets reproduce instructions written at earlier revisions, including their dated evidence. The [governance record](#independent-security-review-cadence) governs exceptions. Source links open the reviewed snapshot so this draft also works outside a checkout.

## What has landed

| Ticket | Evidence on main | Scope |
|---|---|---|
| [RF-01](#rf-01) | [PR #63](https://github.com/anmolsansi/OrderlyApp/pull/63) | Demo planning merged |
| [RF-05](#rf-05) | [PR #65](https://github.com/anmolsansi/OrderlyApp/pull/65) | Handbook split merged |
| [RS-01](#rs-01) | [PR #61](https://github.com/anmolsansi/OrderlyApp/pull/61) | Synthetic contract freeze merged |
| [RS-02](#rs-02) | [PR #69](https://github.com/anmolsansi/OrderlyApp/pull/69) | Implementation merged |
| [RS-03](#rs-03) | [PR #75](https://github.com/anmolsansi/OrderlyApp/pull/75) | Implementation merged |
| [RS-04](#rs-04) | [PR #79](https://github.com/anmolsansi/OrderlyApp/pull/79) | Implementation merged |
| [RS-05](#rs-05) | [PR #81](https://github.com/anmolsansi/OrderlyApp/pull/81) | Merged; synthetic acceptance via #87–88 |
| [RS-06](#rs-06) | [PR #84](https://github.com/anmolsansi/OrderlyApp/pull/84) | Merged; synthetic acceptance via #87–88 |
| [RS-07](#rs-07) | [PR #89](https://github.com/anmolsansi/OrderlyApp/pull/89) | Merged; cycle-limited synthetic handoff via #95 |
| [RS-08](#rs-08) | [PR #96](https://github.com/anmolsansi/OrderlyApp/pull/96), [#102](https://github.com/anmolsansi/OrderlyApp/pull/102), [#103](https://github.com/anmolsansi/OrderlyApp/pull/103) | Scope A synthetic acceptance **COMPLETE** (`7e694c3`); `CON-08` handoff approved; Scope B `#98` / DB `#99` **OPEN** |
| [RS-09](#rs-09) | [PR #90](https://github.com/anmolsansi/OrderlyApp/pull/90) | Merged; cycle-limited synthetic handoff via #95 |
| [RS-11](#rs-11) | [PR #71](https://github.com/anmolsansi/OrderlyApp/pull/71) | Synthetic pricing inputs merged; live U1 open |
| [RS-39](#rs-39) | [PR #73](https://github.com/anmolsansi/OrderlyApp/pull/73) | Implementation merged |
| [RS-67](#rs-67) | [PR #77](https://github.com/anmolsansi/OrderlyApp/pull/77) | Implementation merged |

Twelve of 67 numbered RS tickets have a merged deliverable. The remaining 55 have no identified implementation merge in this snapshot. RF-01 and RF-05 add two planning/documentation merges. This count measures merged deliverables, not product readiness. The older mock stabilization work has its own [acceptance record](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/releases/stabilization-acceptance.md); ST-13, INT-02 and the public mock RELEASE-GATE still carry external evidence obligations.

**RS-08 evidence.** [PR #96](https://github.com/anmolsansi/OrderlyApp/pull/96) records nine staff Chromium cases, including three connected Clerk development cases, and exact candidate CI. The integrated commit is `504e8b54c2b9db9385e7fa49f08fb46af288404c`. [Push CI 46932782687](https://github.com/anmolsansi/OrderlyApp/actions/runs/46932782687) succeeded on it. The owner recorded a fail-closed staff page and a guest catalog timeout. The backend denial and owner handoff still need evidence. The later December 5 evidence below reproduces the cold-start timeout. Implementation, integrated CI, hosted behavior, independent acceptance and contract freeze each have a separate result.

## How the system fits together

For staff sign-in, Next.js mounts Clerk under `app/staff`. The browser asks the same-origin gateway in `app/api/orderly/[...path]/route.ts` for the signed-in user’s memberships. FastAPI verifies identity and looks up active restaurant membership in PostgreSQL. Selecting a returned restaurant establishes the UI scope. Changing restaurants clears old authority, and the backend checks the current role again on each operation. A guest should be able to browse with staff authentication disabled.

The planned live menu write follows that same boundary. An order staff member may change availability; only an owner may change an item’s price. The catalog version advances in the same transaction as a changed item. Prior receipts retain their original prices. Live money is integer INR paise; the mock catalog retains its USD-cent contract. See the [architecture](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/repo_context.md), [live-v1 registry](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md) and [design](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/designs/restaurant-service.md).

## First 30 minutes

From the checkout root, record `git rev-parse HEAD` and `git status --short`. Read your chapter’s first scenario before installing services. Use Node 22 and Python 3.12 to match CI. Each intern uses a separate worktree, venv, database, Redis namespace or instance, browser profile, origin and port set. The manager assigns one writer per migration sequence and shared file.

| From repository root | Prerequisite | Action | Expected observation and side effect |
|---|---|---|---|
| Inspect | Git checkout | `git log -1 --oneline` | Identifies your base without modifying it. Compare with the handoff SHA. |
| Install web dependencies | Node 22, registry access | `npm ci --ignore-scripts` | Locked packages installed in the worktree. |
| Run a local contract check | Web dependencies | `npm run test:contracts` | Fixture suite passes. If Vitest is missing, check install output and Node version. |
| Prepare backend | Python 3.12 | Create and activate a new venv, then run `python -m pip install -e ./backend` and `python -m pip install -r backend/requirements-test.lock`. | Dependencies installed in that venv. |
| Check real storage and guest discovery | Disposable PG16, Redis7, API and browser | Follow the [baseline commands and teardown](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#02-establish-a-reproducible-local-baseline); request `/health/ready`, then open `/restaurants`. | Healthy schema and a populated seeded marketplace. Record actual rows or the first failing layer. Remove only this run’s disposable resources. |

## How to execute a ticket

1. Manager confirms dependencies, provider SHA, contract/fixture version, permitted environment, owner and reviewer. Reserve the packet’s writable paths. When a migration number is already taken, obtain a reviewed renumbering and update checksums, guard and downstream tickets together.
2. Builder starts from the first scenario. Add the failing test in the owned test file, implement the smallest change, wire its actual caller, then exercise the negative path and inspect persistent state. Commit independently verifiable pieces. A packet that owns wiring also owns its prepared fixture and executable checks. The second intern may review when free.
3. Integration owner assembles the reviewed candidate in provider-first order, resolving overlaps in implementation or linked corrective work. Record exact commit, CI and environment. Run the verification ticket against that immutable combination. Record BLOCKED for unavailable prerequisites and FAIL for an observed mismatch. Route the reproducer to the provider or consumer owner, then rerun on the corrected combined SHA.
4. Record results in the packet’s evidence artifact and tracking issue. The integration owner updates shared roadmap and contract records once. A peer review, green CI and a synthetic handoff each have a different scope. The independent reviewer must be independent of the implementation.

`Ticket | responsible role | date | candidate SHA | integrated SHA | environment/fixture | criterion | action | expected | actual | PASS/FAIL/BLOCKED | evidence URL | defect/blocker | next owner and release event`

## Decisions and external inputs

| Decision or missing evidence | Decision owner | Needed by | Work that can continue |
|---|---|---|---|
| Did the deployed guest catalog load and did the backend deny anonymous membership reads? Retest the same revision and record the observed HTTP/UI outcome. | Operator supplies evidence; integration owner approves CON-08 | RS-10 start | RF-02 |
| What prices, taxes, fees and receipt wording apply at the named restaurant? Sign a versioned profile and examples. | Restaurant owner and accountant | Live pricing and receipt acceptance | RS-11 synthetic vectors |
| What consent, retention, export and deletion rules apply? Record the approved policy and retention window. | Privacy owner and restaurant | Real contact capture, release | Synthetic contacts and denial tests |
| Who owns MSG91/SendGrid accounts, templates, charges and limits? Approve each channel and its conservative charge bound. | Provider account owner and restaurant | Real dispatch and pilot | Zero-transport demo |
| Which staff, devices, network and service window will the pilot use? Record observed outcomes, signoff and fallback contact. | Restaurant and release operator | RS-65 and activation | Isolated rehearsals |
| Who pays, provides support and handles exit? Leave amounts pending until approved. | Anmol and prospective restaurant | RF-02 agreement and pilot | Draft checklist |

## Dispatch schedule

Each row represents a provisional interval. Either intern can take its next eligible assignment. End an interval when the listed providers have reviewed evidence and the shared files are released. Recheck actual touched paths before claiming a pair. The manager can pull another eligible, disjoint ticket forward when a reader, environment or external decision stalls; record the resulting order. Only the first row is dispatchable from this snapshot.

| Interval | Intern A | Intern B | Release or constraint |
|---|---|---|---|
| Intake | RS-08 closeout with operator | RF-02 commercial draft | Separate hosted evidence and document work. Owner records the CON-08 decision. |
| C2.4 | RS-10 menu, after CON-08 | **Complete (synthetic dev acceptance)** — PR `#105` merged at `f40677e`, CI `52475418914` `7/7` | Scoped `CON-10` handoff approved & recorded (`NOT FROZEN`; post-`RS-12` review deferred). Additive `011_live_menu_items.sql`, least-privilege grants, guard, staff routes & PG16/Redis 7 proof (`W7-C/D` per `#92` comment `7237873567`). See [RS-10 execution & handoff](docs/qa/rs10-execution-and-handoff.md). Future migrations (`RS-16`/`RS-24`/`RS-27`) assign next contiguous slot when dispatched. |
| C2.5 | RS-41 typed API adapter | **Complete (synthetic dev acceptance)** — PR #108 merged at `d4f9ded`, CI 53170616055 7/7 | Scoped CON-41 handoff APPROVED AND RECORDED, NOT FROZEN; [five-packet engineering review](docs/qa/rs41-execution-and-handoff.md). RS-12 provider integrated via #111; see C2.6. |
| C2.6 | RS-12 table links | Provider verified and merged (PR #111, `9dabf41`, CI 53183542491 7/7) | Scoped CON-12 provider accepted; downstream assertions remain blocked; independent Cycle 02 checkpoint passed after C02-F01 correction. [Evidence and review package](docs/qa/rs12-execution-and-handoff.md). |
| C2 gate | Independent synthetic/provider PASS | C02-F01 remediated in PR #113 | [Independent review](docs/qa/cycle02-independent-review.md) at `0075466`, integrated CI 53186493549 7/7. No formal freeze or next-ticket dispatch claimed. |
| 1 · 0.5 d | [RS-40](#rs-40) | [RS-13](#rs-13) | Separate writes: `app/components/FormErrors.tsx` and `backend/app/live_catalog.py`. Isolate services. |
| 2 · 1 d | [RS-16](#rs-16) | [RS-50](#rs-50) | Separate writes: `backend/app/live_promotions.py` and `app/components/OwnerSettings.tsx`. Isolate services. |
| 3 · 1 d | [RS-51](#rs-51) | [RS-14](#rs-14) | Separate writes: `app/components/OwnerMenu.tsx` and `backend/app/live_cart.py`. Isolate services. |
| 4 · 1 d | [RS-24](#rs-24) | [RS-42](#rs-42) | Separate writes: `backend/app/live_contacts.py` and `app/components/LiveMenu.tsx`. Isolate services. |
| 5 · 1 d | [RS-66](#rs-66) | [RS-15](#rs-15) | Separate writes: `app/components/OfferForm.tsx` and `backend/app/live_pricing.py`. Isolate services. |
| 6 · 1 d | [RS-26](#rs-26) | [RS-27](#rs-27) | Separate writes: `backend/app/live_unsubscribe.py` and `backend/migrations/012_live_campaigns.sql`. Isolate services. |
| 7 · 1.5 d | [RS-43](#rs-43) | [RS-55](#rs-55) | Separate writes: `app/components/LiveBasket.tsx` and `app/components/VoiceCapture.tsx`. Isolate services. |
| 8 · 0.5 d | [RS-17](#rs-17) | [RS-28](#rs-28) | Separate writes: `backend/app/live_pricing.py` and `backend/app/live_campaigns.py`. Isolate services. |
| 9 · 0.5 d | [RS-56](#rs-56) | [RS-63](#rs-63) | Separate writes: `lib/live-voice.ts` and `docs/restaurant-service/data-lifecycle-policy.md`. Isolate services. |
| 10 · 1.5 d | [RS-18](#rs-18) | [RS-29](#rs-29) | Separate writes: `backend/app/live_orders.py` and `backend/app/live_campaign_approval.py`. Isolate services. |
| 11 · 0.5 d | [RS-52](#rs-52) | [RS-57](#rs-57) | Separate writes: `app/components/CampaignDraft.tsx` and `app/components/LiveMenu.tsx`. Isolate services. |
| 12 · 0.5 d | [RS-19](#rs-19) | [RS-20](#rs-20) | Separate writes: `backend/app/live_receipts.py` and `backend/app/live_staff_orders.py`. Isolate services. |
| 13 · 1 d | [RS-53](#rs-53) | [RS-21](#rs-21) | Separate writes: `app/components/CampaignApproval.tsx` and `backend/app/live_transitions.py`. Isolate services. |
| 14 · 0.5 d | [RS-25](#rs-25) | [RS-30](#rs-30) | Separate writes: `backend/app/live_consent_routes.py` and `backend/app/live_provider_config.py`. Isolate services. |
| 15 · 1 d | [RS-47](#rs-47) | [RS-22](#rs-22) | Separate writes: `app/components/StaffQueue.tsx` and `backend/app/live_payments.py`. Isolate services. |
| 16 · 0.5 d | [RS-INT01](#rs-int01) | Available | Run the combined scenarios on one pinned build. |
| 17 · 1 d | [RS-31](#rs-31) | [RS-32](#rs-32) | Separate writes: `backend/app/msg91_sms.py` and `backend/app/sendgrid_email.py`. Isolate services. |
| 18 · 1 d | [RS-44](#rs-44) | [RS-48](#rs-48) | Separate writes: `app/r/[restaurantId]/checkout/page.tsx` and `app/components/StaffOrderDetail.tsx`. Isolate services. |
| 19 · 1 d | [DS-01](#ds-01) | [RS-23](#rs-23) | Separate writes: `backend/app/live_demo.py` and `backend/app/live_payments.py`. Isolate services. |
| 20 · 1 d | [RF-03](#rf-03) | Available | One owner this interval; second intern available for review or independent work after re-dispatch. |
| 21 · 1 d | [RS-33](#rs-33) | [RS-45](#rs-45) | Separate writes: `backend/app/campaign_worker.py` and `app/r/[restaurantId]/recovery/page.tsx`. Isolate services. |
| 22 · 1 d | [DS-02](#ds-02) | [RS-34](#rs-34) | Separate writes: `backend/app/live_demo.py` and `backend/app/campaign_worker.py`. Isolate services. |
| 23 · 1 d | [RF-04](#rf-04) | Available | One owner this interval; second intern available for review or independent work after re-dispatch. |
| 24 · 0.5 d | [RS-46](#rs-46) | [RS-49](#rs-49) | Separate writes: `app/components/MarketingConsent.tsx` and `app/components/StaffOrderDetail.tsx`. Isolate services. |
| 25 · 1 d | [DS-03](#ds-03) | [RS-35](#rs-35) | Separate writes: `app/api/orderly/[...path]/route.ts` and `backend/app/main.py`. Isolate services. |
| 26 · 1 d | [RS-36](#rs-36) | Available | One owner this interval; second intern available for review or independent work after re-dispatch. |
| 27 · 0.5 d | [RS-INT02](#rs-int02) | Available | Run the combined scenarios on one pinned build. |
| 28 · 1 d | [DS-04](#ds-04) | Available | One owner this interval; second intern available for review or independent work after re-dispatch. |
| 29 · 1 d | [DS-05](#ds-05) | Available | One owner this interval; second intern available for review or independent work after re-dispatch. |
| 30 · 0.5 d | [RS-37](#rs-37) | Available | One owner this interval; second intern available for review or independent work after re-dispatch. |
| 31 · 1 d | [DS-06](#ds-06) | Available | One owner this interval; second intern available for review or independent work after re-dispatch. |
| 32 · 1 d | [RS-38](#rs-38) | [RS-58](#rs-58) | Separate writes: `backend/app/live_reports.py` and `app/api/orderly/[...path]/route.ts`. Isolate services. |
| 33 · 0.5 d | [DEMO-SALES](#demo-sales) | Available | Run the combined scenarios on one pinned build. |
| 34 · 0.5 d | [RS-54](#rs-54) | [RS-60](#rs-60) | Separate writes: `app/components/CampaignResults.tsx` and `backend/app/campaign_worker.py`. Isolate services. |
| 35 · 0.5 d | [RS-61](#rs-61) | Available | One owner this interval; second intern available for review or independent work after re-dispatch. |
| 36 · 0.5 d | [RS-INT03](#rs-int03) | Available | Run the combined scenarios on one pinned build. |
| 37 · 1 d | [RS-59](#rs-59) | Available | One owner this interval; second intern available for review or independent work after re-dispatch. |
| 38 · 1 d | [RS-62](#rs-62) | Available | One owner this interval; second intern available for review or independent work after re-dispatch. |
| 39 · 0.5 d | [RS-INT04](#rs-int04) | Available | Run the combined scenarios on one pinned build. |
| 40 · 1 d | [RS-64](#rs-64) | Available | Operator/owner decision and evidence required. |
| 41 · 1 d | [RS-65](#rs-65) | Available | Operator/owner decision and evidence required. |
| 42 · 0.5 d | [RS-RELEASE](#rs-release) | Available | Operator/owner decision and evidence required. |

**Reading the estimate.** Active packet days in the remaining scope total 53.5 with one intern and 38.5 with two using the displayed pairing. Intake budgets half a day for RS-08 evidence and one day for RF-02 in parallel. Later rows use packet effort where stated, one day for an unestimated build or operation and half a day for an unestimated verification. A shorter task finishes within its partner’s interval. These are planning estimates.

For comparison, reserve an illustrative 10 elapsed days in both schedules for incremental review, the five-packet combined diff checks, independent six-ticket checkpoints, and final partial-batch review. The resulting totals are **63.5 vs. 48.5 working days**, about **24% shorter**. Add the same external wait W to either estimate when approvals arrive on the critical path. Rework, reviewer availability and restaurant/provider lead time are unmeasured. The C2 sequence, shared route ownership and final pilot gates limit the gain.

**Review clock for every row.** The manager advances the implementation counter only on an eligible reviewed merge, even if two tickets share a row. Process merges one at a time. Pause at each applicable fifth packet for engineering review and at the sixth for independent security review; finish and retest findings before crossing a gate. Review the final partial batch before release. After C2 the regular policy resumes, including individual provider gates. Never carry the C2 exception into future cycles. Verification-only evidence, historical work and commercial drafting do not increment the C2 counter.

## Requirement coverage

| Journey | Implementation and ownership | Combined evidence |
|---|---|---|
| Staff identity and restaurant administration | RS-01–10, RS-12, RS-41, RS-50–51 and RS-67 | Cycle 02 independent review; RS-INT01 tenant denials |
| Guest ordering, quotes, immutable receipts and replay | RS-11, RS-13–19, RS-39–46, RS-66 | RS-INT01/02; original-key recovery and wrong-tenant failure |
| Staff service, payment and reversal | RS-20–23, RS-47–49, RF-03/04 | RS-INT02; repeated payment and outage rehearsal |
| Consented marketing and cost control | RS-24–38, RS-52–54 | RS-INT03; concurrent claims, consent, cost and callbacks |
| Reviewed voice and isolated sales demo | RS-55–59, DS-01–06, RF-01 | DEMO-SALES A1–A9 and RS-INT04 |
| Operability, pilot and customer decision | RS-60–65, RF-02/04/05 | RS-64/65, U1–U4 and RS-RELEASE |

## Ticket index

Each chapter carries its original stable ID, concrete first scenario and packet instructions. “Entry gates” combines the RF-01 graph, packet prerequisites and owner-approved ordering. For RS-RELEASE, every other packet and all external gates must pass. Source snapshots below preserve historical language; current status is given at the top of each chapter.

| Ticket | Outcome | Type | Entry gates |
|---|---|---|---|
| [RF-01](#rf-01) | Define an earlier complete synthetic sales demo | Evidence / operations | RS-01 |
| [RF-05](#rf-05) | Split the master guide without losing executable ticket context | Evidence / operations | RF-01 |
| [RS-01](#rs-01) | Freeze live-v1 envelopes and synthetic consumer fixtures | Implementation | Baseline |
| [RS-02](#rs-02) | Add live restaurant configuration and table storage | Implementation | RF-05, RS-01 |
| [RS-11](#rs-11) | Freeze restaurant-specific pricing and receipt inputs | Evidence / operations | RF-05, RS-01 |
| [RS-39](#rs-39) | Apply light/dark tokens with pre-paint preference restoration | Implementation | RF-05, RS-01 |
| [RS-03](#rs-03) | Add restaurant-owned order, receipt and action ledgers | Implementation | RF-05, RS-01, RS-02 |
| [RS-67](#rs-67) | Provision a disabled live restaurant without adopting mock data | Implementation | RF-05, RS-01, RS-02 |
| [RS-04](#rs-04) | Add memberships and an explicit initial-owner bootstrap | Implementation | RF-05, RS-01, RS-03, RS-67 |
| [RS-05](#rs-05) | Verify Clerk session tokens in the backend | Implementation | RF-05, RS-01, RS-04 |
| [RS-06](#rs-06) | Authorize restaurant roles and revoke staff membership | Implementation | RF-05, RS-01, RS-05 |
| [RS-07](#rs-07) | Extend the same-origin gateway for explicit live routes | Implementation | RF-05, RS-01, RS-06 |
| [RS-09](#rs-09) | Read and update restaurant branding and ordering hours | Implementation | RF-05, RS-01, RS-06 |
| [RF-02](#rf-02) | Prepare the paid-pilot offer and evidence checklist | Evidence / operations | RF-01, RF-05 |
| [RS-08](#rs-08) | Provide staff sign-in and active restaurant selection | Implementation | RF-05, RS-01, RS-07 |
| [RS-10](#rs-10) | Publish owner menu edits and staff availability edits | Implementation | RF-05, RS-01, RS-08, RS-09 |
| [RS-41](#rs-41) | Create a typed live API adapter with safe uncertainty | Implementation | RF-05, RS-01, RS-07, RS-10 |
| [RS-12](#rs-12) | Create active table links without granting order access | Implementation | RF-05, RS-01, RS-09, RS-10, RS-41 |
| [RS-40](#rs-40) | Build live role shells and stable accessible feedback | Implementation | RF-05, RS-01, RS-08, RS-12, RS-39 |
| [RS-13](#rs-13) | Serve a scoped live menu and current availability | Implementation | RF-05, RS-01, RS-06, RS-10, RS-12 |
| [RS-16](#rs-16) | Store owner-defined public promotion rules | Implementation | RF-05, RS-01, RS-09, RS-12 |
| [RS-50](#rs-50) | Provide owner settings, tables and staff membership screens | Implementation | RF-05, RS-01, RS-06, RS-09, RS-12, RS-40, RS-41 |
| [RS-51](#rs-51) | Provide owner menu pricing and staff availability controls | Implementation | RF-05, RS-01, RS-10, RS-40, RS-41 |
| [RS-14](#rs-14) | Persist a separate revisioned live basket | Implementation | RF-05, RS-01, RS-03, RS-13 |
| [RS-24](#rs-24) | Persist contacts and separate channel-consent evidence | Implementation | RF-05, RS-01, RS-04, RS-16 |
| [RS-42](#rs-42) | Render menu-first live ordering with fulfillment context | Implementation | RF-05, RS-01, RS-13, RS-40, RS-41 |
| [RS-66](#rs-66) | Edit public offers in the owner marketing workspace | Implementation | RF-05, RS-01, RS-16, RS-40, RS-41 |
| [RS-15](#rs-15) | Calculate one versioned live quote | Implementation | RF-05, RS-01, RS-11, RS-14 |
| [RS-26](#rs-26) | Suppress a channel through an unguessable unsubscribe link | Implementation | RF-05, RS-01, RS-13, RS-24 |
| [RS-27](#rs-27) | Store campaign drafts, approvals and recipient work | Implementation | RF-05, RS-01, RS-16, RS-24 |
| [RS-43](#rs-43) | Render one live basket with responsive summary and review | Implementation | RF-05, RS-01, RS-14, RS-42 |
| [RS-55](#rs-55) | Capture editable browser speech with manual fallback | Implementation | RF-05, RS-01, RS-42 |
| [RS-17](#rs-17) | Apply promotion checks to live quotes | Implementation | RF-05, RS-01, RS-15, RS-16 |
| [RS-28](#rs-28) | Create and edit owner campaign drafts | Implementation | RF-05, RS-01, RS-06, RS-16, RS-27 |
| [RS-56](#rs-56) | Parse voice against only the selected live catalog | Implementation | RF-05, RS-01, RS-13, RS-55 |
| [RS-63](#rs-63) | Specify retention, export and deletion policy before destructive work | Implementation | RF-05, RS-01, RS-03, RS-24, RS-27 |
| [RS-18](#rs-18) | Commit or replay one live order atomically | Implementation | RF-05, RS-01, RS-15, RS-17 |
| [RS-29](#rs-29) | Freeze and approve a bounded campaign preview | Implementation | RF-05, RS-01, RS-26, RS-28 |
| [RS-52](#rs-52) | Create a draft-first marketing screen | Implementation | RF-05, RS-01, RS-28, RS-40, RS-41 |
| [RS-57](#rs-57) | Apply reviewed voice proposals through the same basket path | Implementation | RF-05, RS-01, RS-42, RS-43, RS-56 |
| [RS-19](#rs-19) | Read live receipts through revocable guest access | Implementation | RF-05, RS-01, RS-18 |
| [RS-20](#rs-20) | Read a bounded staff queue and selected order | Implementation | RF-05, RS-01, RS-06, RS-18 |
| [RS-53](#rs-53) | Review exact campaign recipients, content and maximum cost | Implementation | RF-05, RS-01, RS-29, RS-52 |
| [RS-21](#rs-21) | Apply versioned staff order transitions | Implementation | RF-05, RS-01, RS-20 |
| [RS-25](#rs-25) | Capture optional customer marketing consent independently | Implementation | RF-05, RS-01, RS-19, RS-24, RS-26 |
| [RS-30](#rs-30) | Validate restaurant-owned provider configuration without exposing secrets | Implementation | RF-05, RS-01, RS-20, RS-29 |
| [RS-47](#rs-47) | Render the staff queue with stale-data protection | Implementation | RF-05, RS-01, RS-20, RS-40, RS-41 |
| [RS-INT01](#rs-int01) | Identity, catalog and live checkout | Verification | RF-05, RS-06, RS-14, RS-18, RS-19 |
| [RS-22](#rs-22) | Record exactly one full payment | Implementation | RF-05, RS-01, RS-20, RS-21 |
| [RS-31](#rs-31) | Send one approved SMS through MSG91 | Implementation | RF-05, RS-01, RS-30 |
| [RS-32](#rs-32) | Send one approved email through SendGrid | Implementation | RF-05, RS-01, RS-30 |
| [RS-44](#rs-44) | Review and submit a live pay-at-restaurant order | Implementation | RF-05, RS-01, RS-18, RS-41, RS-43, RS-INT01 |
| [RS-48](#rs-48) | Use one order-detail controller across phone and wide layouts | Implementation | RF-05, RS-01, RS-21, RS-47 |
| [DS-01](#ds-01) | Create an isolated server-owned synthetic demo session and commands | Implementation | RS-01, RS-07, RS-19, RS-22, RS-29, RS-41 |
| [RF-03](#rf-03) | Make new and waiting orders noticeable to staff | Evidence / operations | RS-20, RS-40, RS-47, RS-48 |
| [RS-23](#rs-23) | Append payment reversals and close settlement work | Implementation | RF-05, RS-01, RS-21, RS-22 |
| [RS-33](#rs-33) | Claim recipient work with durable leases and cost reservations | Implementation | RF-05, RS-01, RS-31, RS-32 |
| [RS-45](#rs-45) | Recover an uncertain live order across reload and theme changes | Implementation | RF-05, RS-01, RS-44 |
| [DS-02](#ds-02) | Add demo owner catalog, setup, offers, and hypothetical campaign results | Implementation | DS-01, RS-09, RS-10, RS-16, RS-29 |
| [RF-04](#rf-04) | Rehearse manual service during outages without duplicate orders | Evidence / operations | RF-02, RS-19, RS-20, RS-45, RS-48 |
| [RS-34](#rs-34) | Dispatch claimed work and reconcile durable outcomes | Implementation | RF-05, RS-01, RS-33 |
| [RS-46](#rs-46) | Show receipt/status and separate optional marketing opt-in | Implementation | RF-05, RS-01, RS-19, RS-25, RS-45 |
| [RS-49](#rs-49) | Record payment and reversal through explicit inline forms | Implementation | RF-05, RS-01, RS-22, RS-23, RS-48 |
| [DS-03](#ds-03) | Add exact allowlisted same-origin demo routes and a typed client | Implementation | DS-02, RS-07, RS-41 |
| [RS-35](#rs-35) | Authenticate and reduce SendGrid event callbacks | Implementation | RF-05, RS-01, RS-25, RS-34 |
| [RS-36](#rs-36) | Reconcile SMS delivery using authenticated provider evidence | Implementation | RF-05, RS-01, RS-34 |
| [RS-INT02](#rs-int02) | Customer and staff operational/payment handoff | Verification | RF-03, RF-05, RS-23, RS-46, RS-49 |
| [DS-04](#ds-04) | Present demo staff queue/detail/payment through existing secure components | Implementation | DS-03, RS-47, RS-48, RS-49 |
| [DS-05](#ds-05) | Present demo owner menu, setup and hypothetical marketing review | Implementation | DS-03, RS-51, RS-52, RS-53 |
| [RS-37](#rs-37) | Pause campaigns and expose safe reconciliation status | Implementation | RF-05, RS-01, RS-23, RS-28, RS-35, RS-36 |
| [DS-06](#ds-06) | Connect five-minute demo launcher, roles, reset and browser acceptance | Implementation | DS-04, DS-05, RS-44, RS-45, RS-46, RS-57 |
| [RS-38](#rs-38) | Read operational and campaign summaries without revenue claims | Implementation | RF-05, RS-01, RS-23, RS-37 |
| [RS-58](#rs-58) | Isolate synthetic role demos and deny all external side effects | Implementation | DS-01, DS-02, DS-03, RF-05, RS-01, RS-07, RS-19, RS-23, RS-37, RS-41 |
| [DEMO-SALES](#demo-sales) | Verify the isolated five-minute restaurant demo | Verification | DS-06 |
| [RS-54](#rs-54) | Display campaign outcomes and owner activity summaries | Implementation | RF-05, RS-01, RS-37, RS-38, RS-53 |
| [RS-60](#rs-60) | Expose live readiness, safe logs and worker heartbeat | Implementation | RF-05, RS-01, RS-34, RS-35, RS-58 |
| [RS-61](#rs-61) | Declare an opt-in worker and compatible deployment sequence | Implementation | RF-05, RS-01, RS-60, RS-63 |
| [RS-INT03](#rs-int03) | Campaign approval, worker and feedback handoff | Verification | RF-05, RS-37, RS-54, RS-66 |
| [RS-59](#rs-59) | Present a connected sales demo with visible simulation labels | Implementation | DS-06, RF-05, RS-01, RS-46, RS-49, RS-54, RS-57, RS-58, RS-INT02, RS-INT03 |
| [RS-62](#rs-62) | Add live contract and critical-path tests to existing CI | Implementation | RF-05, RS-01, RS-59, RS-61 |
| [RS-INT04](#rs-int04) | Whole synthetic service and compatibility | Verification | RF-05, RS-59, RS-62, RS-63 |
| [RS-64](#rs-64) | Prove backup, restore and compatible rollback in isolation | Evidence / operations | RF-04, RF-05, RS-01, RS-61, RS-62, RS-63, RS-INT04 |
| [RS-65](#rs-65) | Collect pilot pricing, provider and real-device acceptance evidence | Evidence / operations | RF-02, RF-05, RS-01, RS-59, RS-64 |
| [RS-RELEASE](#rs-release) | Controlled restaurant pilot release | Controlled release | All other packets and U1–U4 |

## Ticket chapters

<a id="rf-01"></a>

### RF-01 · Define an earlier complete synthetic sales demo

**Demo planning merged.** Evidence / operations. Entry gates: RS-01. Keep the integrated evidence; reopen only a named outstanding criterion.

[Setup and baseline](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#02-establish-a-reproducible-local-baseline) · [Numbered checklist](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/ticket-execution-flow.md#run-rf-01) · [Repository context](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/repo_context.md)

**Prerequisites in the serial plan.** RS-01.

**Recorded status:** [RF-01 PR #63](https://github.com/anmolsansi/OrderlyApp/pull/63) merged on `main` as `f9ac1b198427e28175e3ab9e1cfe3447fdc402d6`. The [five-minute walkthrough](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/demo/restaurant-sales-walkthrough.md) and [79-node proposed graph](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-plan.md#187-dependency-dag) are accepted **planning artifacts**. DS-01–06, DEMO-SALES runtime acceptance, real marketing providers, INT02/03 and U1–U4 remain incomplete. Do not rebuild this plan or mark the demo implemented.

##### First check

Trace the five-minute walkthrough on paper. For each click, list its route, actor, fixture and owning packet. Identify the first step that currently depends on a real provider. Use that evidence to propose the earlier demo sequence.

Start in the owned test file where one is listed. For a document or rehearsal, use the named evidence artifact. Keep the first observation, then work through all acceptance cases below.

##### Assignment

**Outcome:** a named `DEMO-SALES` milestone with the same four capabilities, demonstrable before restaurant provider accounts are ready. This milestone is a sales demonstration, never live acceptance. Keep ordering-to-staff-to-recorded-payment connected; show owner management, simulated marketing preview/results and reviewed voice with typed fallback.

**Owned files:** EDIT `development.md`; CREATE `docs/demo/restaurant-sales-walkthrough.md`. Inspect RS-01/29–37/40–59, INT01–04, and the current approved design. No application changes in this planning ticket.

**Steps:**
1. Inventory the minimum merged providers and fixtures each reused demo component consumes, including summary/setup/offer reads and role navigation. Resolve any absent demo endpoint explicitly; do not create a wildcard proxy or give a guest Clerk membership.
2. Separate provider-independent marketing preview/simulation from live MSG91/SendGrid activation and authenticated live feedback evidence. Specify narrowly bounded child implementation packets where the existing RS-58/59 ownership cannot deliver that split. Preserve the real provider tasks and full-service release gate.
3. Publish the exact `DEMO-SALES` inputs, owners, owned implementation/test files and merge edges. Remove only dependencies proven to be live-provider-only; retain actual shared-file/schema and security dependencies. Recompute waves/critical path and update every affected consumer; no implied bypass of current INT gates.
4. Write a five-minute walkthrough using one synthetic restaurant: guest submits, staff accepts/prepares/completes, cashier records payment, owner changes availability and previews a campaign, voice produces an editable proposal. Include an uncertain-request recovery example and a visible simulation label. Reset produces an isolated clean scenario.

**PASS/FAIL:** revised DAG is acyclic with no same-wave file ownership collision; all four demo capabilities have concrete evidence criteria; missing live provider credentials cannot block a fake-transport demo but cannot enable sending; two guest sessions remain isolated; demo transport spy observes zero real sends/money movement; every screen link has an explicit authorized route. Actual browser proof is owned by the resulting implementation packets, not claimed by this planning ticket.

**Handoff/recovery:** RF-02 gets the reviewed script and milestone prerequisites; RS-58/59 and CI owners receive bounded changes. If isolation or transport separation cannot be proved, keep the earlier milestone blocked. Revert only the proposed scheduling change, retaining the original full-release plan and records.

<a id="rf-05"></a>

### RF-05 · Split the master guide without losing executable ticket context

**Handbook split merged.** Evidence / operations. Entry gates: RF-01. Keep the integrated evidence; reopen only a named outstanding criterion.

[Setup and baseline](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#02-establish-a-reproducible-local-baseline) · [Numbered checklist](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/ticket-execution-flow.md#run-rf-05) · [Repository context](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/repo_context.md)

**Prerequisites in the serial plan.** RF-01.

**RF-05 review status:** [Issue #64](https://github.com/anmolsansi/OrderlyApp/issues/64), [OPE-348](https://linear.app/openclaw-neutron/issue/OPE-348). The original source and all its anchors are preserved at [the historical archive](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md), the current roadmap lives in [development.md](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md), and the frozen/shared versus proposed contract authority is mapped in [restaurant-service-plan.md](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-plan.md). The six DS proposal files are [indexed here](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#1817-review-amendments-and-follow-up-tickets). This documentation task remains **unaccepted/unmerged until the review PR is approved**, with no runtime evidence claimed.

##### First check

Inventory the individual packet files already present and their links from both guides. Compare them with the accepted RF-01 graph before moving contracts or history. Reuse these packet files.

Start in the owned test file where one is listed. For a document or rehearsal, use the named evidence artifact. Keep the first observation, then work through all acceptance cases below.

The per-ticket extraction is already present. Continue with the post-RF-01 graph, authoritative contract location, history, redirects and inventory checks. Existing packet paths are EDIT inputs.

##### Assignment

**Outcome:** `development.md` becomes the concise current roadmap, status index, decisions, dependency summary and release gates. Detailed tickets remain available individually; historical evidence remains accessible.

**Owned documentation:** EDIT `development.md`; VERIFY/EDIT the existing `docs/tickets/restaurant-service/RS-01.md` through `RS-67.md` and `RF-01.md` through `RF-05.md`; CREATE `docs/contracts/restaurant-service-plan.md` for the authoritative draft contracts; CREATE `docs/plans/orderly-history.md` for preserved historical sections. This is a mechanical documentation exception to the usual small file-count limit. Do not overwrite RS-01’s future executable contract document or imply fixtures are frozen.

**Steps:** inventory every ticket ID, status, owned path, contract, acceptance criterion, dependency edge and evidence link before moving text. Extract existing packet content without changing meaning or status. Keep one authoritative maintained contract definition; a builder packet assembler must include the referenced exact contract/DTO/schema content when handing a task to someone without repository access. Do not replace self-contained execution context with unexplained IDs. Preserve historical anchors with index redirects/links and fix relative links for their new directories. Include RF-01’s accepted graph revision, not an obsolete scheduling copy.

**PASS/FAIL:** before/after inventories match for all original 67 packets plus five follow-ups; no required test, failure behavior, rollback step, external blocker or historical evidence is lost; all local links resolve; every ticket is reachable from the master index; no independent duplicate source of contract truth remains; a sample checkout, worker and UI handoff includes all referenced definitions and can be reviewed without the old giant guide. Record actual validation commands/results in the PR description rather than a generic PASS assertion. Status changes require implementation evidence, not file movement.

**Handoff/recovery:** the integration owner freezes documentation edits during extraction, reviews the move-only diff and supplies the new reading order. Revert the documentation move as one unit if coverage/link checks fail. No runtime tests or deployment are required for a text-only extraction; no runtime readiness claim follows from it.

<a id="rs-01"></a>

### RS-01 · Freeze live-v1 envelopes and synthetic consumer fixtures

**Synthetic contract freeze merged.** Implementation. Entry gates: Baseline. Keep the integrated evidence; reopen only a named outstanding criterion.

##### First check

In both readers, load the same valid quote fixture. Change only total_minor from an integer to a quoted number and require both readers to identify the invalid field. Then expand across the registry.

**Owned files / complete allowed change list**
- **CREATE** `docs/contracts/restaurant-service-v1.md` — only the bounded outcome in this packet.
- **CREATE** `tests/fixtures/restaurant-service/v1.json` — only the bounded outcome in this packet.
- **CREATE** `tests/restaurant-service-contracts.test.ts` — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_contracts.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-01: Publish the COMMON, DTO and schema records below verbatim as live-v1. Fixture bundle has positive and negative cases keyed by contract ID, synthetic=true, schema_version=1; includes restaurant r-demo, guest g-one, item i-one, revision 0/1 and a deterministic receipt. Reject fixture mutations that remove fields or change money units. Fixtures are not runtime fallback data.

**Worked verification for a new implementer — RS-01**

- **Arrange:** Read all67 CON records, COMMON, DTOs and DB-A–DB-F definitions; list upstream/downstream identities in the owned contract document.
- **Act and assert the accepted path:** Create keyed synthetic examples covering every contract, then parse the same JSON bytes in Python and TypeScript. Compare required fields, nullable presence, enums and units.
- **Act and assert the failure path:** Mutate money to a string/boolean, omit a required nullable field and introduce a foreign restaurant ID. Validators reject each; c0–c8 fixture bytes remain unchanged. Artifact agreement does not freeze unimplemented providers.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Copy exact proposed payloads and errors into the contract document; identify implementation-only versus U1–U4-dependent fields.
2. Create valid JSON request/response fixtures for each route group and schema-version discriminants.
3. Write TypeScript and Python fixture readers with assertions for required fields, enum values, nullability and negative cases; do not generate application behavior.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Both readers accept identical live-v1 examples. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Mock c0–c8 fixtures remain byte-identical. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Negative examples reject money strings, unknown fields and cross-restaurant IDs. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
npm run test -- tests/restaurant-service-contracts.test.ts
python -m pytest backend/tests/test_live_contracts.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-01.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-02"></a>

### RS-02 · Add live restaurant configuration and table storage

**Implementation merged.** Implementation. Entry gates: RF-05, RS-01. Keep the integrated evidence; reopen only a named outstanding criterion.

##### First check

Apply 007 to a disposable database containing one existing restaurant. Read its live configuration before provisioning. The restaurant must remain unavailable for live orders.

**Owned files / complete allowed change list**
- **CREATE** `backend/migrations/007_live_restaurants.sql` — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_restaurant_schema.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-02: CREATE live_restaurants and live_tables using DB-A below. Existing restaurant IDs remain TEXT; new live config references restaurants(id) with RESTRICT. Unconfigured rows are disabled. Hours use Asia/Kolkata, ISO weekday 1–7 and minute intervals; cross-midnight hours are represented as two day segments.

**Worked verification for a new implementer — RS-02**

- **Arrange:** Use an isolated database at the current migration ledger with a mock catalog row and mock receipt; snapshot their values/checksums.
- **Act and assert the accepted path:** Apply the owned additive migration twice. Insert a live restaurant and table using DB-A. New settings stay disabled and accepted versions obey checks.
- **Act and assert the failure path:** Insert duplicate normalized table label, invalid hours or unknown restaurant. Constraints reject them without altering existing rows; old app reads original mock records.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Add only the two DB-A tables and their checks/indexes; never seed or activate restaurants in migration.
2. Prove disabled defaults, table uniqueness per restaurant and FK isolation.
3. Apply 001–007 twice with the existing migration runner; retain migration checksums.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Upgrade a database with existing catalog/mock receipts without modifying them. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Reject end<=start, duplicate table label, unknown restaurant and invalid config version. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Old application can read its original tables after migration. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python backend/scripts/migrate.py  # isolated test DATABASE_URL only
python -m pytest backend/tests/test_live_restaurant_schema.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-02.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-11"></a>

### RS-11 · Freeze restaurant-specific pricing and receipt inputs

**Synthetic pricing inputs merged; live U1 open.** Evidence / operations. Entry gates: RF-05, RS-01. Keep the integrated evidence; reopen only a named outstanding criterion.

##### First check

Write one synthetic basket with fixed paise amounts and calculate its expected receipt by hand. Identify every input requiring the named restaurant's U1 sign-off before it can be reused live.

**Owned files / complete allowed change list**
- **CREATE** `docs/restaurant-service/pricing-profile.md` — only the bounded outcome in this packet.
- **CREATE** `tests/fixtures/restaurant-service/pricing.json` — only the bounded outcome in this packet.

**Contract produced / API or component boundary**
CON-11: U1 evidence gate. Produce versioned PricingProfile and receipt identity examples from the named restaurant/accountant: INR, minor-unit rounding, tax inclusion/basis, charges, required identity/receipt fields and worked examples. Synthetic profile uses no tax/fees and is labeled synthetic, never a production default. If real policy exceeds this plan, return a contract change before pricing implementation for live use.

**Worked verification for a new implementer — RS-11**

- **Arrange:** Use only the labeled synthetic zero-tax/fee profile until U1 supplies owner/accountant-approved formulas and receipt identity.
- **Act and assert the accepted path:** Write input/output vectors for subtotal, capped discount, rounding and final total, with exact integer paise and policy version/source date.
- **Act and assert the failure path:** Leave one required real-policy field unverified. live_ready remains false and no inferred tax/default fee is installed. Policy exceeding the schema requires architect contract change.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Write synthetic input/output vectors for zero discount, capped discount, rounding boundary and total.
2. Request verified business/tax/receipt values only from authorized owner/accountant; record source/date, not credentials.
3. Set live_ready=false while any field lacks evidence; do not infer Indian tax rates from sample code.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Every synthetic expected total is independently hand-calculated. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Missing evidence keeps live_ready=false. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Approved real sample receipt reconciles line sums and required identity fields; otherwise gate remains blocked. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
git diff --check
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-11.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-39"></a>

### RS-39 · Apply light/dark tokens with pre-paint preference restoration

**Implementation merged.** Implementation. Entry gates: RF-05, RS-01. Keep the integrated evidence; reopen only a named outstanding criterion.

##### First check

Set the stored preference, reload, and inspect the theme before hydration. Switch it while a form is dirty and check the field and focus survive.

**Owned files / complete allowed change list**
- EDIT `app/layout.tsx` — only the bounded outcome in this packet.
- EDIT `app/globals.css` — only the bounded outcome in this packet.
- **CREATE** `app/components/ThemeToggle.tsx` — only the bounded outcome in this packet.
- **CREATE** `e2e/live-theme.spec.ts` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-39: html data-theme=light default; optional localStorage key orderlyapp.theme.v1 admits only light/dark. Minimal pre-paint bootstrap catches property/read failures; toggle catches writes and still works in memory. Native44px button names opposite theme. Apply approved D15–D20/D28–D30 tokens; no theme dependency or account sync. Task state never remounts on theme switch.

**Worked verification for a new implementer — RS-39**

- **Arrange:** Set preference light/dark/unknown and simulate localStorage property/read/write denial; keep a pending draft mounted.
- **Act and assert the accepted path:** Reload with valid dark preference, then toggle. First paint honors allowed preference; accessible button names opposite theme and draft component identity stays stable.
- **Act and assert the failure path:** Unknown/denied storage falls back safely and in-memory toggle still works. Test keyboard focus/zoom/hydration without blanket suppression or losing pending command.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Implement tiny allowlisted bootstrap in root layout; confirm actual CSP and first hydration shape without suppressing unrelated errors.
2. Scope flat colors/type/focus/link tokens to live task screens while honoring global native color-scheme.
3. Use IBM Plex Sans with visible fallback; verify licensed asset/build availability with installed Next. Keep16px minimum meaningful text, rem sizing and3px focus outline/offset.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Fresh load light, saved dark before first paint, invalid storage light. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Denied property/get/set still allows manual toggle; no hydration warnings. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Resize/toggle while typing preserves values; both themes meet approved contrast pairs. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
npm run test:e2e -- e2e/live-theme.spec.ts
npm run lint
npm run typecheck
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-39.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-03"></a>

### RS-03 · Add restaurant-owned order, receipt and action ledgers

**Implementation merged.** Implementation. Entry gates: RF-05, RS-01, RS-02. Keep the integrated evidence; reopen only a named outstanding criterion.

##### First check

Create a receipt for guest A. Exercise guest cleanup in the disposable database and compare the restaurant's immutable receipt and event rows before and after.

**Owned files / complete allowed change list**
- **CREATE** `backend/migrations/008_live_orders.sql` — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_order_schema.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-03: CREATE DB-B live_carts, live_orders, live_receipts, live_guest_access, live_order_events, live_payment_events, live_commands. Only carts/access reference guest_sessions with CASCADE; all business history references restaurant/order with RESTRICT. Composite restaurant/order FKs prevent cross-tenant joins.

**Worked verification for a new implementer — RS-03**

- **Arrange:** Create two synthetic live restaurants and a guest; use DB-B for one live order, immutable receipt and command/event records.
- **Act and assert the accepted path:** Revoke/cleanup the guest and prove restaurant order/receipt/events survive while guest access is removed. Append a permitted operational event without changing receipt bytes.
- **Act and assert the failure path:** Attempt receipt rewrite, foreign composite reference and duplicate command scope. Database protections reject each; no guest-cascade deletes business history.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Create DB-B tables and immutable-history database protections; only operational status/version and active access may mutate.
2. Add replay uniqueness and one active full payment constraint through a locked order plus event-derived state; do not make old guest_orders live.
3. Exercise guest cleanup on a guest linked to a live receipt.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Guest deletion removes access/cart but leaves exact live receipt and all payment/order events. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Reject cross-restaurant event/receipt references and duplicate command key. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Rollback application version without dropping live tables. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python backend/scripts/migrate.py  # isolated test DATABASE_URL only
python -m pytest backend/tests/test_live_order_schema.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-03.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-67"></a>

### RS-67 · Provision a disabled live restaurant without adopting mock data

**Implementation merged.** Implementation. Entry gates: RF-05, RS-01, RS-02. Keep the integrated evidence; reopen only a named outstanding criterion.

##### First check

Provision one new synthetic restaurant twice using the documented identity. Check for one disabled tenant and confirm existing mock rows were never adopted.

**Owned files / complete allowed change list**
- **CREATE** `backend/scripts/provision_live_restaurant.py` — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_provisioning.py` — behavior/negative assertion ownership.
- **CREATE** `docs/runbooks/restaurant-service-provisioning.md` — only the bounded outcome in this packet.

**Contract produced / API or component boundary**
CON-67: operator CLI --input <private JSON> accepts new restaurant_id,name,cuisine,brand_label,timezone=Asia/Kolkata and Hours; create restaurants compatibility row plus live_restaurants row transactionally, ordering_enabled=false. Existing ID refused; never convert fixture catalog into live restaurant automatically. Compatibility fields rating=0,delivery_minutes="Not offered",delivery_fee_cents=0,image_emoji="",tags=[] are display placeholders, not live pricing inputs.

**Worked verification for a new implementer — RS-67**

- **Arrange:** Use bounded private synthetic input JSON, explicit disposable target and a new TEXT restaurant ID; existing mock catalog is a canary.
- **Act and assert the accepted path:** CLI inserts compatibility catalog identity and disabled live settings atomically, outputs safe ID and leaves ordering/send disabled. Owner bootstrap follows separately.
- **Act and assert the failure path:** Duplicate ID, oversized/unknown fields or invalid timezone/hours returns nonzero with no partial rows; fixture catalog is never converted or seeded into live business data.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Validate file schema using bounded input (64KiB), no secrets/contact data; require explicit target environment.
2. Insert new catalog identity and disabled live settings in one transaction; output safe ID only.
3. Document order: provision -> bootstrap verified owner -> settings/menu/tables/pricing -> acceptance -> enable via operator gate. No self-service tenant enrollment.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Existing restaurant ID collision fails with zero changes. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Fault after first insert rolls back both tables. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. New owner bootstrap works only after this step and cannot activate ordering. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_live_provisioning.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-67.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-04"></a>

### RS-04 · Add memberships and an explicit initial-owner bootstrap

**Implementation merged.** Implementation. Entry gates: RF-05, RS-01, RS-03, RS-67. Keep the integrated evidence; reopen only a named outstanding criterion.

##### First check

Bootstrap one owner on a disabled test restaurant and repeat the same operation. Count active owner memberships and inspect the audit result before adding other roles.

**Owned files / complete allowed change list**
- **CREATE** `backend/migrations/009_staff_memberships.sql` — only the bounded outcome in this packet.
- **CREATE** `backend/scripts/bootstrap_live_owner.py` — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_staff_bootstrap.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-04: DB-C memberships keyed (restaurant_id,clerk_user_id), role owner/order_staff/cashier, active, version. CLI input --restaurant-id and --clerk-user-id; command is an operator-only initial-owner action against an explicitly selected DB, returns safe restaurant/subject IDs. Repeat same association is no-op; conflicting existing owner is refused.

**Worked verification for a new implementer — RS-04**

- **Arrange:** Have RS-67 provision a disabled test restaurant and provide a synthetic verified Clerk subject; no email-based identity match.
- **Act and assert the accepted path:** Run the owned bootstrap CLI with that restaurant/subject. One active owner membership and safe audit record exist; replay follows the stated bootstrap rule.
- **Act and assert the failure path:** Try unknown restaurant, missing subject and existing incompatible membership. Nonzero/specified rejection creates no partial owner or live activation. Keep real account invocation operator-owned.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Create membership table, unique key and role checks.
2. Implement CLI using get_connection; require existing disabled restaurant and exact Clerk subject, no email-based inference.
3. Record bootstrap audit event without credentials; document that production invocation needs verified operator access.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. First bootstrap produces one active owner. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Identical rerun makes no duplicate; another subject cannot replace it. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Unknown restaurant and missing arguments fail without writes. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python backend/scripts/migrate.py  # isolated test DATABASE_URL only
python -m pytest backend/tests/test_staff_bootstrap.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-04.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-05"></a>

### RS-05 · Verify Clerk session tokens in the backend

**Merged; synthetic acceptance via #87–88.** Implementation. Entry gates: RF-05, RS-01, RS-04. Keep the integrated evidence; reopen only a named outstanding criterion.

##### First check

Use the ticket's test signer to verify one valid staff subject. Change only the issuer and prove the same token cannot establish a staff principal.

**Owned files / complete allowed change list**
- **CREATE** `backend/app/staff_identity.py` — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_staff_identity.py` — behavior/negative assertion ownership.
- EDIT `backend/pyproject.toml` — only the bounded outcome in this packet.
- EDIT `backend/requirements-test.lock` — only the bounded outcome in this packet.

**Contract produced / API or component boundary**
CON-05: verify_staff_token(request)->StaffPrincipal{sub:string}. Only Bearer JWT accepted on /v1/live/staff routes. Use PyJWT[crypto] for RS256 verification, configured issuer/JWKS URL/authorized parties, exp and nbf; no decoded-but-unverified claims. Missing/invalid token ->401 staff_auth_required; key-fetch outage ->503 identity_unavailable. Cache keys bounded for 5 minutes, unknown kid triggers at most one refresh.

**Worked verification for a new implementer — RS-05**

- **Arrange:** Use synthetic signed JWTs and a local fake JWKS endpoint under fixed test configuration; never a real user token.
- **Act and assert the accepted path:** Verify a valid issuer/audience-party/time/algorithm combination and emit only the verified subject for membership lookup.
- **Act and assert the failure path:** Test wrong issuer/azp, expired/not-yet-valid token, disallowed algorithm, token-controlled key URL and unavailable JWKS. Fail closed within the contracted timeout; no credentials appear in errors.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Add maintained JWT verification dependency and lock its resolved version; do not implement RSA primitives.
2. Validate issuer, algorithm, time claims and configured azp against fixed trusted URLs; reject token-supplied jwks/jku URLs.
3. Use 5-second JWKS timeout and fail closed without stale unbounded keys; expose only verified sub to membership lookup.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Accept signed test token with valid issuer/azp and time. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Reject altered signature, none/HS256 algorithm, expired/future token and wrong issuer/azp. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Simulate unknown kid rotation and key-fetch outage; no protected action runs. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_staff_identity.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-05.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-06"></a>

### RS-06 · Authorize restaurant roles and revoke staff membership

**Merged; synthetic acceptance via #87–88.** Implementation. Entry gates: RF-05, RS-01, RS-05. Keep the integrated evidence; reopen only a named outstanding criterion.

##### First check

Grant staff access to restaurant A only. Read A, revoke the membership, then repeat the read with the same authenticated subject. Access must disappear at the next action.

**Owned files / complete allowed change list**
- **CREATE** `backend/app/staff_memberships.py` — only the bounded outcome in this packet.
- **CREATE** `backend/app/staff_routes.py` — only the bounded outcome in this packet.
- EDIT `backend/app/main.py` — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_staff_memberships.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-06: require_role(conn,principal,rid,allowed)->Membership reads active membership on each action. GET /v1/live/staff/memberships ->{memberships:[{restaurant_id,role,version}]}. Owner GET/PUT /v1/live/staff/restaurants/{rid}/members/{subject}; PUT {expected_version,role,active}->Membership. GET .../members returns {memberships:Membership[]} sorted by subject. PUT creates with expected_version=0 (201), edits require current version (200). PUT unknown subject creates only after operator-verified Clerk subject; no public self-enrollment. Last active owner cannot be deactivated/demoted (409 last_owner).

**Worked verification for a new implementer — RS-06**

- **Arrange:** Prepare two tenants, two active owners in one tenant and an order_staff/cashier role matrix.
- **Act and assert the accepted path:** Call each private boundary with a verified subject and DB membership; authorize only the documented role. Revoke membership then repeat with the same still-valid JWT.
- **Act and assert the failure path:** Coordinate two last-owner removals and foreign restaurant actions. At least one owner survives and no cross-tenant writes occur; router mounting leaves old mock routes intact.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Read verified identity from CON-05; never trust role or restaurant in token/browser.
2. Scope queries by restaurant; lock restaurant/membership for updates and preserve at least one owner.
3. Mount additive router once in main.py; serialize later router edits through this owner.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Owner can grant order_staff to known subject; cashier cannot grant roles. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Revocation denies the next action even with still-valid JWT. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Two concurrent last-owner changes cannot remove all owners; foreign restaurant is indistinguishable from no access. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_staff_memberships.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

**Merged implementation and conformance reconciliation**

PR [#84](https://github.com/anmolsansi/OrderlyApp/pull/84) merged at `3bc5c229c8a3f4232e09fdb4f9351a5b4b489e21`; [PR CI](https://github.com/anmolsansi/OrderlyApp/actions/runs/45798679537) passed (380 backend tests, no skips, one warning; strict dependency audit passed). See [review and closeout evidence](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-06-security-review.md). The conformance follow-up aligns CON-06-1 with the three-field own-membership summary and documents the membership-specific conflict reconciliation: 409 version_conflict with fields=[expected_version], exact COMMON envelope, then fresh authorized GET. Identical current-version PUT is a no-op. The server-only restaurant-scoped operator allowlist is default-deny. These choices require independent review before formal freeze; no live activation.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-06.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-07"></a>

### RS-07 · Extend the same-origin gateway for explicit live routes

**Merged; cycle-limited synthetic handoff via #95.** Implementation. Entry gates: RF-05, RS-01, RS-06. Keep the integrated evidence; reopen only a named outstanding criterion.

##### First check

Pair one allowed live method/path with the same path under a disallowed method. Spy on the upstream transport and show only the allowed request reached it.

**Owned files / complete allowed change list**
- EDIT `app/api/orderly/[...path]/route.ts` — only the bounded outcome in this packet.
- EDIT `tests/gateway.test.ts` — only the bounded outcome in this packet.

**Contract produced / API or component boundary**
CON-07: /api/orderly/live/* maps only the route/method pairs in LIVE ROUTES to fixed /v1/live/*. Forward Authorization only for staff routes, guest cookie for guest routes, Idempotency-Key only for command routes. Forward only documented query keys. Existing 64 KiB cap, origin validation, timeout, no-store and no redirects remain.

**Worked verification for a new implementer — RS-07**

- **Arrange:** Use the gateway test transport spy and exact live method/path/query allowlist from frozen contracts.
- **Act and assert the accepted path:** Send an allowed staff request; verify fixed upstream and permitted bearer forwarding. Allowed guest/catalog traffic forwards no staff Authorization.
- **Act and assert the failure path:** Try unknown route/method, foreign Origin, oversized body and upstream timeout. Rejection sends no upstream call where appropriate; timeout remains uncertain for mutations; existing mock allowlist tests pass.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Enumerate exact live path patterns and methods; reject arbitrary upstream paths and extra query keys.
2. Forward the Clerk bearer header only across the fixed trusted upstream boundary, never logs.
3. Preserve existing cookie rewrite, no-store and timeout classifications for mock requests.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Unknown path/method fails404 without upstream call. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Foreign origin/oversized body rejected; timeout returns504 and does not claim non-commit. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Mock routes keep the same allowlist behavior; Authorization is absent from catalog/guest forwarding. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
npm run test -- tests/gateway.test.ts
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-07.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-09"></a>

### RS-09 · Read and update restaurant branding and ordering hours

**Merged; cycle-limited synthetic handoff via #95.** Implementation. Entry gates: RF-05, RS-01, RS-06. Keep the integrated evidence; reopen only a named outstanding criterion.

##### First check

Save a valid hours interval, read it back, then submit an overlapping interval. Assert the stored schedule and version still equal the last accepted read.

**Owned files / complete allowed change list**
- **CREATE** `backend/app/live_settings.py` — only the bounded outcome in this packet.
- EDIT `backend/app/staff_routes.py` after **CREATE** by RS-06 — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_settings.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-09: owner GET/PUT /v1/live/staff/restaurants/{rid}/settings; PUT {expected_version,name,timezone:"Asia/Kolkata",hours:Hours,is_open,brand_label}->Settings. Strings 1–120 chars; brand_label max60; no uploaded assets. Ordering enabled is not editable here. Owner identity/invoice fields remain U1 gated.

**Worked verification for a new implementer — RS-09**

- **Arrange:** Read owner settings/version for one test tenant; keep another tenant and an existing receipt for comparison.
- **Act and assert the accepted path:** Save branding and non-overlapping hours with the current expected_version. Return incremented version/current settings; later catalog/quotes use the change.
- **Act and assert the failure path:** Save overlapping/end-before-start hours or stale version. Validation/conflict preserves prior settings and historical receipt; order_staff/cashier cannot configure.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Validate non-overlapping Hours intervals and normalize ordering before persistence.
2. Update version under lock; stale edit409 version_conflict with current settings.
3. Name/brand/hours affect future catalog/quote only; never mutate snapshots.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Sunday and midnight-boundary examples produce expected open/closed result. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Invalid timezone/overlap/blank name422 no writes. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Staff/cashier forbidden; concurrent owner edits one succeeds. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_live_settings.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-09.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rf-02"></a>

### RF-02 · Prepare the paid-pilot offer and evidence checklist

**Planned.** Evidence / operations. Entry gates: RF-01, RF-05. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

[Setup and baseline](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#02-establish-a-reproducible-local-baseline) · [Numbered checklist](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/ticket-execution-flow.md#run-rf-02) · [Repository context](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/repo_context.md)

**Prerequisites in the serial plan.** RF-01, RF-05.

##### First check

Give the offer draft to someone playing the restaurant owner. Ask them to identify the payer for one SMS, the support contact and the exit procedure. Mark every unanswered commercial term for its decision owner.

Start in the owned test file where one is listed. For a document or rehearsal, use the named evidence artifact. Keep the first observation, then work through all acceptance cases below.

##### Assignment

**Outcome:** a restaurant owner can understand what they are buying, what they must supply and how success will be evaluated. This closes the gap between technical acceptance and the goal of winning paid work.

**Owned files:** CREATE `docs/pilot/restaurant-offer.md` and `docs/pilot/restaurant-onboarding.md`; integrator updates the RS-65 evidence checklist in `development.md`. Inputs: RF-01 walkthrough, U1–U4 questions, existing support/activation runbooks. No outreach, contract execution, billing integration or fabricated testimonial is authorized by this ticket.

**Steps:** draft one configurable offer recording setup charge, recurring service charge, included support hours, exclusions, restaurant-owned SMS/email charges, hosting responsibility, payment timing, pilot duration and exit/data-handoff responsibilities. Unknown amounts remain `OWNER DECISION REQUIRED`; do not invent prices or present them as agreed. Add menu/table/staff onboarding checklist, account ownership, training session, named support contact and change-request process. Record whose approval is needed for each input.

**Acceptance:** distinguish demo interest, requested proposal, accepted pilot and actually paid project; attach dated private evidence references without committing contacts or agreements. Before the pilot starts, agree measurable targets and observation windows with the restaurant: staff order acknowledgement time, ordering completion, errors needing intervention and staff usability. Record baseline and observed values; do not infer sales uplift from orders or campaign delivery. Include a decision checkpoint to continue, revise or stop the pilot, with named owner and reasons. Every advertised capability maps to accepted evidence or is labeled planned/simulated.

**Verification/handoff:** a reviewer can answer who pays which costs, what is delivered, who supports it and what happens on exit without guessing. RS-65 consumes this commercial checklist alongside technical evidence. Unanswered commercial fields block agreement claims, not synthetic coding. Rollback is document revision; no customer communication or payment happens automatically.

<a id="rs-08"></a>

### RS-08 · Provide staff sign-in and active restaurant selection

**Merged implementation; guest cold-start recovery, hosted migration ops tracking, and owner handoff open.** Implementation. Entry gates: RF-05, RS-01, RS-07. Keep the integrated evidence; reopen only a named outstanding criterion.

**December 5 evidence refresh.** Current `main` `a90ff3862e8959cadfdef481364790c6a94a5329` passed [Stabilization CI 47090889901](https://github.com/anmolsansi/OrderlyApp/actions/runs/47090889901) 7/7 (plus scheduled `guest-cleanup.yml` runs [`47266462355`](https://github.com/anmolsansi/OrderlyApp/actions/runs/47266462355) & [`47517773488`](https://github.com/anmolsansi/OrderlyApp/actions/runs/47517773488)) and local baseline verification passed 378/378 frontend tests, 2/2 shared contract tests, lint (0 errors, 19 warnings), typecheck, `npm audit --audit-level=high`, and 442/442 backend PostgreSQL tests. Previously recorded Dec 2 connected Clerk (`@clerk/nextjs` 7.10.11) and restricted disposable PostgreSQL (`001`–`010`) evidence at `16bdbad` / PR #96 `504e8b5` remains distinct from fresh Dec 5 checks. Read-only hosted checks on `a90ff386` verified warm guest catalog rendering of 12 restaurants (`0.674s` / `3.946s` via Vercel; `0.381s` / `1.000s` direct Render), hosted `/staff/sign-in` `"Staff sign-in is unavailable."` PASS (`0.332s`), and warm anonymous `/api/orderly/live/staff/memberships` returning HTTP `503` `storage_unavailable` (`0.724s`), **but reproduced the cold-start guest catalog `504 upstream_timeout` (`6.022s`) and confirmed `GET /health/ready` returns `503 missing_migrations`**. Unconditional guest catalog reliability is **NOT PASSED**. See [current RS-08 closeout packet](docs/tickets/restaurant-service/RS-08.md). Preserve the pinned reviewed source links below.

**December 7, 2026 integrated verification (partial).** PR #97 merged at `70f4d3473e9d316c4b519823ee7c0c9611fba7c5`; PR #100 merged at `19bfea2ae77529e1e162ee74020dadf7ab4a40e4`. Both candidate CI runs [47565088607](https://github.com/anmolsansi/OrderlyApp/actions/runs/47565088607) and [47565635748](https://github.com/anmolsansi/OrderlyApp/actions/runs/47565635748) and the [integrated push CI 47619016858](https://github.com/anmolsansi/OrderlyApp/actions/runs/47619016858) passed all seven jobs. Production Vercel alias resolved to READY deployment `dpl_Esavi9YCWKY2FdCcDyVGFd3cyNM9` at `19bfea2ae77529e1e162ee74020dadf7ab4a40e4`. Render revision and idle history remain unverified because the connector requires explicit workspace confirmation. No application requests were issued in this verification session. Independent cold gateway and browser checks, warm catalog and staff fail-closed checks, backend source SHA and readiness observation remain pending. The owner's Dec 7 request to complete verification and approve CON-08 is conditional on the gates passing and containment being confirmed; it does not establish an accepted handoff. RS-10 remains gated. Hosted migration remediation remains separate (#99/OPE-359), no activation or hosted mutations, independent review/freeze deferred (not waived).

**December 7 Render verification follow-up (10:05 UTC).** Owner confirmed workspace `tea-d7so32sm0tmc73dc3cp0` for read-only checks. Render Free service `srv-d7sobtkm0tmc73dcb65g` live deployment `dep-dcag6ccipgvc73abseig` finished Dec 6 06:40:10 UTC, Git SHA `19bfea2ae77529e1e162ee74020dadf7ab4a40e4`, matching current main and READY Vercel `dpl_Esavi9YCWKY2FdCcDyVGFd3cyNM9`. Render app/request log query 2026-12-07 09:34:00–10:04:41 UTC returned zero records, no more pages; HTTP request-count and instance-count metrics returned empty series, not numerical zero. Last app records returned for Dec 6 07:39:55 onward were catalog 200 at 07:39:55.022 UTC; no independent instance spin-down proof. Historical Dec 6 logs include catalog 200, staff membership 503 and readiness 503, without response bodies or browser evidence. A single gateway curl attempt at Dec 7 10:05:36 UTC failed before connection (exit 6 DNS resolution, HTTP 000, 0.001463s); this is runner failure, not a hosted HTTP result, and no application request reached the service. No health, browser or warm probes issued. Next: network-enabled runner, verify fresh zero-traffic window, execute first cold gateway request, then separate independently verified >=20-minute idle window and cold browser check, then warm/staff/readiness probes. Confirm containment and exact-version owner handoff only after all technical gates pass. No production mutations or acceptance; RS-10 remains gated.

**Latest hosted verdict (2026-12-07) — BLOCKED.** Main and both deployments matched `19bfea2ae77529e1e162ee74020dadf7ab4a40e4`; [integrated CI](https://github.com/anmolsansi/OrderlyApp/actions/runs/47619016858) passed 7/7. The 10:15–10:45 UTC interval lacked authoritative Render ingress evidence. The same telemetry missed a historical catalog HTTP 200 visible in the app logs. The two cold checks and subsequent warm probes remain pending. See the [evidence matrix and resumption criteria](docs/qa/guest-catalog-cold-start-verification.md#december-7-follow-up--blocked-at-the-first-cold-window-gate).

**December 27, 2026 final RS-08 closeout.** PR `#103` merged to **`main@7e694c32ac5f8994786ef259cfa46f2005f66f0e`** (integrated CI `52177553741`). **RS-08 synthetic development acceptance (Scope A): COMPLETE (`19/19` PASS, `RS-08.05` checked). `CON-08` scoped handoff: APPROVED AND RECORDED. `RS-10` isolated development: ELIGIBLE** ([docs/qa/rs10-handoff-package.md](docs/qa/rs10-handoff-package.md)). Owner D3 residual acknowledgment recorded (`0` Clerk dev users verified; separate-host PR `#96` DB/role teardown and Neon grant snapshots retained as unverified residuals under `#99` Gate A). Historical artifact `17998028923` deleted; `$GITHUB_STEP_SUMMARY` residual non-credential disclosure on run `52167467918` preserved (not reversed). **Scope B hosted operational acceptance (`#98`): OPEN. Hosted DB readiness (`#99`/`OPE-359`): OPEN. Commercial production readiness (Scope C): NOT APPROVED.** Cycle 02 independent security acceptance and formal contract freeze remain deferred (not waived) until after `RS-12`.

**RS-10 dispatch remains blocked.** Establish both zero-traffic windows, finish the hosted checks, then confirm isolated containment and teardown before recording the scoped CON-08 handoff. Independent security acceptance and formal freeze remain pending at the cycle 02 checkpoint. Hosted schema remediation remains under [#99](https://github.com/anmolsansi/OrderlyApp/issues/99) / OPE-359.

##### First check

Sign in as a subject with two memberships, select one restaurant, and inspect the active context. Repeat with zero memberships and check the screen exposes no staff workspace.

**Owned files / complete allowed change list**
- **CREATE** `app/staff/sign-in/page.tsx` — only the bounded outcome in this packet.
- **CREATE** `app/staff/layout.tsx` — only the bounded outcome in this packet.
- **CREATE** `lib/staff-session.ts` — only the bounded outcome in this packet.
- EDIT `package.json` — only the bounded outcome in this packet.
- EDIT `package-lock.json` — only the bounded outcome in this packet.
- **CREATE** `e2e/staff-sign-in.spec.ts` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-08: /staff/sign-in uses Clerk Next SDK; staff shell requests CON-06 memberships then lets user choose an allowed restaurant. useStaffSession exposes {status:loading|signed_out|ready|unavailable,token,restaurantId,role}; token is memory-only. Unknown setup shows unavailable, never the mock demo profile.

**Worked verification for a new implementer — RS-08**

- **Arrange:** Use synthetic Clerk state and memberships for owner/order_staff/cashier plus a signed-in subject with no memberships.
- **Act and assert the accepted path:** Sign in, select an allowed restaurant and load only its role shell. Sign out or switch tenant and discard previous staff data.
- **Act and assert the failure path:** Fail identity or membership load. Show denied/unavailable distinctly; no fake demo profile authorizes staff. Guest marketplace still works when Clerk is unavailable.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Install @clerk/nextjs compatible with current Next/React and lock it, without unrelated upgrades.
2. Keep Clerk provider confined to staff subtree so guest ordering does not depend on identity provider availability.
3. Load memberships after sign-in; show denied/empty state with owner-contact guidance; discard staff data on sign-out or restaurant change.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Signed-out visitors reach staff sign-in, not fake profile form. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. No membership yields no restaurant data; token never localStorage. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Clerk outage does not prevent guest menu; changing restaurant clears old selection/drafts after explicit unsaved-change warning. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
npm run test:e2e -- e2e/staff-sign-in.spec.ts
npm run lint
npm run typecheck
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-08.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-10"></a>

### RS-10 · Publish owner menu edits and staff availability edits

**ELIGIBLE for isolated synthetic development (`2026-12-27`).** Implementation. Entry gates: RF-05, RS-01, RS-08 (`CON-08` approved at `7e694c32ac5f8994786ef259cfa46f2005f66f0e`), RS-09 (`CON-09` cycle-limited synthetic handoff via `#95`). See [RS-10 handoff package](docs/qa/rs10-handoff-package.md) for `W7-C`/`W7-D` architect decisions required before writing code.

**Current scope amendment.** [W7-C/D decision](https://github.com/anmolsansi/OrderlyApp/issues/92#issuecomment-7237873567) extends the original three-file packet. The same builder owns an additive live_menu_items migration, least-privilege grants, matching login guard and isolated PG tests. Reserve the next migration number with the integrator, including downstream RS-24’s proposed 011. Never renumber an applied migration. Use an owner, order_staff and cashier across two restaurants. Verify owner full PUT, staff availability only, denied cashier, foreign item 404, mismatched ID 422, unchanged current-version no-op, two concurrent versioned writers and complete rollback. Prove actual effective role privileges. Require unchanged historical receipts and one version advance per accepted changed edit. Reconcile fixture and consumer snapshots under review before handoff.

##### First check

As order_staff, change an item's availability. Try changing its price with the same role and verify the price and catalog version retain the post-availability values.

**Owned files / complete allowed change list**
- **CREATE** `backend/app/live_menu.py` — only the bounded outcome in this packet.
- EDIT `backend/app/staff_routes.py` after **CREATE** by RS-06 — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_menu.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-10: GET /v1/live/staff/restaurants/{rid}/menu ->Menu; owner PUT .../menu/{item_id} {expected_catalog_version,item:MenuItem}->Menu. order_staff/owner PUT .../menu/{item_id}/availability {expected_catalog_version,available:boolean}->Menu. Owner may create item with new UUID; no deletes, use available=false. Modifier price/availability follows existing ModifierGroup shape; unknown foreign item404.

**Worked verification for a new implementer — RS-10**

- **Arrange:** Use an owner, order_staff, two tenant catalogs and one item with explicit required modifier rules.
- **Act and assert the accepted path:** Owner changes valid name/price/rules and staff changes availability only. Each accepted edit advances catalog_version in the same transaction.
- **Act and assert the failure path:** Staff sends a pricing field, owner uses foreign item ID, or stale edit arrives. Reject without partial catalog change; old receipt labels/amounts remain immutable.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Use existing canonical modifier validation and integer amount primitives.
2. Increment restaurant catalog_version in the same transaction as item changes; availability-only route rejects pricing fields.
3. Never query/update item by id without restaurant predicate.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Owner price edit changes next quote but preserved receipt is byte-identical. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Order staff can disable item but cannot change price/modifiers. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Reject malformed min/max/default modifier rules; simultaneous edits produce409. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_live_menu.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-10.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-41"></a>

### RS-41 · Create a typed live API adapter with safe uncertainty

**Synthetic development acceptance COMPLETE; scoped `CON-41` handoff APPROVED AND RECORDED at `main@d4f9ded3d2d5eaacdaecbb6d3e7d63f30d0b60dd`.** Contract NOT FROZEN; independent Cycle 02 review and formal freeze remain deferred to the post-RS-12 checkpoint. [Evidence and handoff](docs/qa/rs41-execution-and-handoff.md). Entry gates verified: RF-05, RS-01, RS-07, RS-10.

**Cycle 02 dispatch.** Wait for RS-10 in the owner-approved sequence. Begin with `tests/live-api.test.ts`; own the `lib/live-api.ts` and `lib/live-types.ts` adapter. Match the pinned CON-07 allowlist and keep the original command identity after an uncertain write. Merge and run the five-packet engineering review before RS-12.

##### First check

Return a malformed success from the fake mutation transport. Verify the typed client exposes uncertainty and does not issue another command with a fresh key.

**Owned files / complete allowed change list**
- **CREATE** `lib/live-api.ts` — only the bounded outcome in this packet.
- **CREATE** `lib/live-types.ts` — only the bounded outcome in this packet.
- **CREATE** `tests/live-api.test.ts` — only the bounded outcome in this packet.

**Contract produced / API or component boundary**
CON-41: browser live adapter explicitly maps snake_case live-v1 DTOs to camelCase types; Result<T>={ok:true,data:T}|{ok:false,error:{code,message,fields,kind:definitive|uncertain}}. Mutation network/5xx/malformed success ->uncertain. 4xx business response definitive only when server guarantees no commit; identity loss does not prove prior request failed. Fetch same-origin gateway, never provider URLs.

**Worked verification for a new implementer — RS-41**

- **Arrange:** Use frozen snake_case live DTO fixtures and a fetch spy, with accepted receipt, business4xx and malformed-success cases.
- **Act and assert the accepted path:** Read maps to camelCase Result data and passes AbortSignal. Mutation retains caller-owned key/body and only uses same-origin explicit live URLs.
- **Act and assert the failure path:** Network/5xx/malformed mutation success is uncertain; definite business rejection requires no-commit semantics. Foreign IDs/invalid money fail decoder; old mock decoder remains unchanged.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Implement only documented routes; strict runtime response checks for receipt amounts/IDs/version.
2. Pass AbortSignal for reads, keep mutation identity outside transient component render.
3. Do not broaden lib/api.ts mock receipt decoder to accept live shapes.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Valid live receipt accepted; wrong schema/missing amount classified uncertain after submit. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. 404/409 bodies preserve safe structured fields. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Gateway502/504 and abort after send never create fresh action key. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
npm run test -- tests/live-api.test.ts
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-41.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-12"></a>

### RS-12 · Create active table links without granting order access

**RS-12 scoped synthetic provider implementation VERIFIED AND MERGED at `main@9dabf41d22159762f111b85793b2df9400547dd1`; owner-authorized CON-12 provider handoff recorded, NOT FROZEN.** Live consumer acceptance criteria 1–3 remain partially or wholly blocked. **Independent Cycle 02 synthetic/provider checkpoint PASS at `00754665dde212e1216751ce8b8b74988f5db57a` after remediation C02-F01 (PR #113); CON-12 scoped provider accepted, NOT FROZEN.** Downstream full live consumer evidence, formal freeze/owner dispatch decision, hosted and commercial readiness remain separate. [Evidence](docs/qa/rs12-execution-and-handoff.md) · [Independent decision](docs/qa/cycle02-independent-review.md).

**Cycle 02 close.** The staff route writer must have released RS-10. Use the restricted disposable DB and record CON-09/10 exact handoffs. The integration owner supplies the six-ticket diff and merge ledger to the independent reviewer. Hold RS-40 until findings are closed and the reviewer records PASS.

##### First check

Open an active table link, then deactivate the table and reopen the link. Confirm the link alone grants no access to any guest's existing receipt.

**Owned files / complete allowed change list**
- **CREATE** `backend/app/live_tables.py` — only the bounded outcome in this packet.
- EDIT `backend/app/staff_routes.py` after **CREATE** by RS-06 — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_tables.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-12: owner GET/PUT /v1/live/staff/restaurants/{rid}/tables/{table_id}; PUT {expected_version,label,active}->Table. GET .../tables returns {tables:Table[]} sorted by label then ID. PUT creates UUID with expected_version=0 (201); existing table requires current version (200). Customer link /r/{rid}?table={table_id}; server validates active table at quote and checkout. IDs are UUID, label1–30 chars. URL may be encoded by native/downloadable link; a QR image is optional presentation, not auth.

**Worked verification for a new implementer — RS-12**

- **Arrange:** Create two tenant tables and an owner membership; prepare an inactive table and duplicate normalized label.
- **Act and assert the accepted path:** Create/update the owned table, obtain encoded share URL and open it as guest ordering context. Backend verifies restaurant/table pairing.
- **Act and assert the failure path:** Foreign/inactive table fails as contracted; QR URL never exposes order/guest IDs or grants staff role. Duplicate label and stale version preserve current table.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Create or version-update table scoped to restaurant; require unique normalized label.
2. Return canonical shareable URL with safe URL encoding.
3. Reject other restaurant table and explain inactive assignment; do not reveal guest/order IDs in table response.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Valid link preselects dine_in context only. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Tampered foreign/inactive table422 table_invalid at quote/checkout. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Two guests at one table retain separate access and receipts. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_live_tables.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-12.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-40"></a>

### RS-40 · Build live role shells and stable accessible feedback

**Synthetic implementation accepted** via [PR #115](https://github.com/anmolsansi/OrderlyApp/pull/115) at `3ba5cfd533b23258456b866d860973d10f785975`; [integrated CI 53257186378](https://github.com/anmolsansi/OrderlyApp/actions/runs/53257186378) 7/7. [Evidence and scope](docs/qa/rs40-execution-and-handoff.md). CON-40 NOT FROZEN; downstream dispatch not authorized. Original entry gates: RF-05, RS-01, RS-08, RS-12, RS-39. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Open the shell with the least privileged role and use the keyboard to reach its permitted task. Check access-denied and pending feedback remain understandable in both themes.

**Owned files / complete allowed change list**
- **CREATE** `app/components/LiveShell.tsx` — only the bounded outcome in this packet.
- **CREATE** `app/components/FormErrors.tsx` — only the bounded outcome in this packet.
- EDIT `app/staff/layout.tsx` after **CREATE** by RS-08 — only the bounded outcome in this packet.
- **CREATE** `e2e/live-shell.spec.ts` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-40: LiveShell{restaurant,role,children}; owner links Overview/Orders/Menu/Marketing/Settings below header at every width. Header contains labeled theme button, wraps in flow,44px targets. FormErrors{errors:[{field_id,message}],submitted:boolean} focuses linked summary only after explicit failed form submission, preserves fields; background errors announced without focus theft.

**Worked verification for a new implementer — RS-40**

- **Arrange:** Use one synthetic restaurant and each role; create a form with two field-linked errors and a background read failure.
- **Act and assert the accepted path:** Submit invalid form: focus linked summary once, allow keyboard navigation to fields and retain inputs. Successful empty/loading/unavailable states remain distinct.
- **Act and assert the failure path:** Background error cannot steal focus or announce duplicate success. Phone/wide navigation exposes same allowed destinations and44px targets.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Render semantic navigation/headings and same destinations on phone/desktop; no separate sidebar.
2. Implement field-linked summary with aria-describedby and error text; one live announcement per user action.
3. Define loading shell, unavailable Retry, successful empty states and pending button text without optimistic success.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Keyboard reaches every link/field at200% and400% zoom. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Only explicit validation moves focus; refresh error does not. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Signed-out shell hides protected content and retains sign-in destination. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
npm run test:e2e -- e2e/live-shell.spec.ts
npm run lint
npm run typecheck
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-40.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-13"></a>

### RS-13 · Serve a scoped live menu and current availability

**Scoped synthetic provider accepted (NOT FROZEN).** [PR #117](https://github.com/anmolsansi/OrderlyApp/pull/117), integrated `d470265a50eca28242c0eab921e1d21b1bd83007`, [CI 53260661488](https://github.com/anmolsansi/OrderlyApp/actions/runs/53260661488) 7/7. [Execution and handoff](docs/qa/rs13-execution-and-handoff.md). Owner-authorized narrow CON-10/12 provider handoff and discovery configuration; no downstream runtime dispatch.

##### First check

Request a menu for A with a table belonging to B. Assert the public response reveals no private table metadata and the request cannot establish dine-in context.

**Owned files / complete allowed change list**
- **CREATE** `backend/app/live_catalog.py` — only the bounded outcome in this packet.
- **CREATE** `backend/app/live_routes.py` — only the bounded outcome in this packet.
- EDIT `backend/app/main.py` — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_catalog.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-13: public GET /v1/live/restaurants/{rid}/menu ->{schema_version:1,restaurant:PublicRestaurant,catalog_version,items:MenuItem[]}. PublicRestaurant includes id,name,brand_label,is_open,ordering_enabled,timezone; no credentials/memberships/contacts. Only configured live restaurants or isolated demo scope resolve. Ordering-hours result is server-derived.

**Worked verification for a new implementer — RS-13**

- **Arrange:** Use one disabled and one discoverable synthetic live tenant; catalog includes both available/unavailable items.
- **Act and assert the accepted path:** Read the selected restaurant menu and assert only that tenant IDs/current availability and configured versions are returned.
- **Act and assert the failure path:** Missing/disabled-discovery tenant returns404; storage outage503 never becomes fixture success. Unavailable rows needed for basket reconciliation are not silently omitted.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Mount live guest router separately from staff routes.
2. Build canonical catalog scoped to one restaurant; include unavailable rows for basket reconciliation.
3. Return404 for absent/disabled-discovery tenant and503 storage_unavailable on DB failure; never fixture fallback.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Two restaurants with same item name return only selected catalog. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Closed versus empty versus unavailable DB are distinct. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. No owner-only fields escape serialization; read queries use restaurant index. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_live_catalog.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-13.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-16"></a>

### RS-16 · Store owner-defined public promotion rules

**Implementation and corrective PRs #121/#123/#125 integrated at `271519ce147784dff812579937abd4bb76834fa5` ([integrated CI 53281480446](https://github.com/anmolsansi/OrderlyApp/actions/runs/53281480446) 7/7); scoped synthetic provider acceptance COMPLETE following independent security review and the owner-authorized RS-16-only Graphify exception (not a Graphify PASS); CON-16 NOT FROZEN; downstream runtime dispatch not authorized.** [Execution evidence](docs/qa/rs16-execution-and-handoff.md). Input handoff scoped to RS-16; future consumer dispatch requires separate approval.

##### First check

Save an eligible offer as owner of A. Attempt to edit it from B and verify A's offer and redemption counter stay intact.

**Owned files / complete allowed change list**
- **CREATE** `backend/migrations/012_live_promotions.sql` — only the bounded outcome in this packet.
- **CREATE** `backend/app/live_promotions.py` — only the bounded outcome in this packet.
- EDIT `backend/app/staff_routes.py` after **CREATE** by RS-06 — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_promotions.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-16: DB-D promotions; owner GET/PUT /v1/live/staff/restaurants/{rid}/offers/{id}. PUT {expected_version,code,starts_at,ends_at,min_subtotal_minor,percent_bps,max_discount_minor,max_redemptions,active}->Offer. GET .../offers returns {offers:Offer[]} sorted by starts_at descending then ID; bounded to 100 with opaque next_cursor or null and limit1–100 default50. PUT creates with expected_version=0 (201), edits require current version (200). Code normalized uppercase ASCII [A-Z0-9-]{3,32}; percent1–10000 basis points; dates UTC start<end; positive cap and max_redemptions. One rule per restaurant/code; public transferable code.

**Worked verification for a new implementer — RS-16**

- **Arrange:** Prepare a public percent offer owned by tenantA and redemption count already greater than0.
- **Act and assert the accepted path:** Owner creates/updates valid integer-basis-point/capped-discount rules; version advances and existing redemption count stays unchanged.
- **Act and assert the failure path:** Try duplicate normalized code, cross-tenant edit or max_redemptions below consumed. Reject without resetting count; public codes are never described as recipient-exclusive.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Create versioned offer and redemption-counter storage with unique restaurant/code.
2. Validate and audit owner edits; campaign approval captures exact version.
3. Refuse max_redemptions below consumed count and never reset count on edit.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Same code allowed in different restaurants but not duplicated within one. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Invalid percentages/dates/caps422; stale version409. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Nonowner edit403 and foreign offer404. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python backend/scripts/migrate.py  # isolated test DATABASE_URL only
python -m pytest backend/tests/test_live_promotions.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-16.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-50"></a>

### RS-50 · Provide owner settings, tables and staff membership screens

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-06, RS-09, RS-12, RS-40, RS-41. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

As owner, deactivate a table and reload the settings view. Repeat entry as a restricted staff member and verify owner controls cannot perform writes.

**Owned files / complete allowed change list**
- **CREATE** `app/staff/[restaurantId]/settings/page.tsx` — only the bounded outcome in this packet.
- **CREATE** `app/components/OwnerSettings.tsx` — only the bounded outcome in this packet.
- **CREATE** `e2e/live-owner-settings.spec.ts` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-50: owner Settings presents separate forms for branding/hours, tables and verified-subject membership role. Uses CON-09/12/06; safe messaging readiness read-only via CON-30. No browser secret-entry, self-onboarding or live activation switch. Other roles get access-denied view.

**Worked verification for a new implementer — RS-50**

- **Arrange:** Owner opens settings with separate versions for branding/hours, table and membership; provider readiness is read-only.
- **Act and assert the accepted path:** Save one form while another has a draft. Background refresh does not overwrite the draft; table URLs and missing evidence remain visible.
- **Act and assert the failure path:** Stale409 requires review and role denial cannot expose edit controls/data. No secret-entry field, activation switch or membership-by-email inference is added.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Split independent forms within one page; each tracks own version/pending/error state.
2. Preserve drafts during background refresh and explain409 before overwrite.
3. Display owner inputs still missing and table share URLs; never present configuration completion as live acceptance.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Owner edits hours/table and reloads persisted value. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Unknown subject cannot self-enroll; last owner cannot be removed. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Secret values absent DOM/network; invalid field focus preserved. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
npm run test:e2e -- e2e/live-owner-settings.spec.ts
npm run lint
npm run typecheck
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-50.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-51"></a>

### RS-51 · Provide owner menu pricing and staff availability controls

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-10, RS-40, RS-41. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Toggle availability as order_staff, then inspect owner-only pricing actions under the same session. Verify the catalog round-trip and permission boundary.

**Owned files / complete allowed change list**
- **CREATE** `app/staff/[restaurantId]/menu/page.tsx` — only the bounded outcome in this packet.
- **CREATE** `app/components/OwnerMenu.tsx` — only the bounded outcome in this packet.
- **CREATE** `e2e/live-owner-menu.spec.ts` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-51: owner Menu edits item name/description/price/modifier rules; order_staff sees availability toggles only. Currency INR with integer minor-unit conversion, no floating stored money. One versioned save; stale response requires review. Disable modifications while snapshot stale.

**Worked verification for a new implementer — RS-51**

- **Arrange:** Use owner/order_staff and current versioned menu with required modifiers and immutable prior receipt.
- **Act and assert the accepted path:** Owner enters INR price123.45; store integer12345 paise using validated conversion. Staff edits only availability; one accepted save refreshes catalog version.
- **Act and assert the failure path:** Fraction beyond allowed precision, out-of-range value, stale version or forbidden pricing edit produces linked errors with no partial update; historical receipt remains unchanged.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Render existing canonical modifier constraints without new custom widget library.
2. Validate client input for feedback but rely on backend; list field errors.
3. Owner price changes do not update shown historical receipts.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. 1 rupee10 paise entered as1.10 becomes110 integer. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Staff cannot inject price fields through availability form. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Concurrent owner update409 preserves entered draft for review. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
npm run test:e2e -- e2e/live-owner-menu.spec.ts
npm run lint
npm run typecheck
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-51.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-14"></a>

### RS-14 · Persist a separate revisioned live basket

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-03, RS-13. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Load the same basket revision twice. Commit the first edit, submit the second with its old revision, then read the basket to show only the accepted change.

**Owned files / complete allowed change list**
- **CREATE** `backend/app/live_cart.py` — only the bounded outcome in this packet.
- EDIT `backend/app/live_routes.py` after **CREATE** by RS-13 — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_cart.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-14: verified guest GET/PUT/DELETE /v1/live/restaurants/{rid}/cart. PUT {expected_revision,items:CartItemInput[]} ->Cart; DELETE {expected_revision}->empty Cart. <=50 lines, quantity1–10, notes<=500, exactly rid on all lines; server canonical labels/prices. Foreign or invalid item422 catalog_invalid. Stale revision409 cart_conflict includes current cart.

**Worked verification for a new implementer — RS-14**

- **Arrange:** Prepare guestA/guestB, tenantA/tenantB and an absent live cart at revision0; keep the mock cart as a canary.
- **Act and assert the accepted path:** PUT one complete valid live cart, GET it, then DELETE using its current revision. Revisions increment exactly once per accepted mutation.
- **Act and assert the failure path:** Race two revision0 writes; one wins and one409 returns current cart. Quantity0/11,51 lines, foreign IDs or unavailable option cause no partial write; mock cart stays identical.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Reuse guest verification and canonical validation with selected restaurant snapshot.
2. Lock live_carts row; compare revision; accepted mutation increments exactly once. DELETE also requires revision.
3. Keep existing guest_carts and mock API behavior independent; no adoption of mock basket.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Two tabs updating same revision yield one acceptance and one409. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Reject injected labels/prices, mixed restaurants and unavailable modifiers. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Guest reset clears access to basket; live receipts remain unchanged. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_live_cart.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-14.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-24"></a>

### RS-24 · Persist contacts and separate channel-consent evidence

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-04, RS-16. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Create consent for email only in A. Read channel state in A and for the same synthetic destination in B. Neither SMS nor B inherits consent.

**Owned files / complete allowed change list**
- **CREATE** `backend/migrations/011_live_contacts.sql` — only the bounded outcome in this packet.
- **CREATE** `backend/app/live_contacts.py` — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_contacts.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-24: DB-E contacts/consent_events/suppressions. Per-restaurant normalized email/phone is unique; channel-specific affirmative consent carries source,capture_time,notice_version,evidence_ref. A contact is not consent. Store personal destination only in DB; no logs/fixtures with real contacts. New contact defaults ineligible.

**Worked verification for a new implementer — RS-24**

- **Arrange:** Use tenantA contact with synthetic email/India-phone test values, tenantB and separate SMS/email consent events.
- **Act and assert the accepted path:** Normalize through the contracted rules and query each channel eligibility. Only affirmative current evidence without suppression is eligible.
- **Act and assert the failure path:** Duplicate normalized contact, missing consent, foreign scope and suppressed channel cannot become eligible. Merely placing an order never enrolls marketing.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Create contact/consent/suppression tables and per-channel uniqueness.
2. Normalize India phone to validated E.164 and email conservatively; reject ambiguous/non-India phone at first pilot.
3. Implement eligibility lookup based on latest consent and suppression, not contact existence.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Ordering contact alone never produces eligibility. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Email consent does not grant SMS consent. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Same destination in two restaurants does not share consent; withdrawn/hard-bounce suppressed contact is excluded. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python backend/scripts/migrate.py  # isolated test DATABASE_URL only
python -m pytest backend/tests/test_live_contacts.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-24.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-42"></a>

### RS-42 · Render menu-first live ordering with fulfillment context

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-13, RS-40, RS-41. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Open the same menu in takeaway and valid dine-in contexts. Confirm which context will reach basket review, then repeat with an invalid table.

**Owned files / complete allowed change list**
- **CREATE** `app/r/[restaurantId]/page.tsx` — only the bounded outcome in this packet.
- **CREATE** `app/components/LiveMenu.tsx` — only the bounded outcome in this packet.
- **CREATE** `e2e/live-menu.spec.ts` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-42: /r/{rid}?table={id} displays menu first plus Speak your order control; dine_in/takeaway selector and Pay at restaurant. Query table is proposed context verified by backend, not auth. Catalog loading/error/empty/populated distinct. No items copy: No items are available to order right now; Check again plus ask-staff guidance; preserve existing basket/status links.

**Worked verification for a new implementer — RS-42**

- **Arrange:** Load /r selected tenant with proposed table query, current catalog and existing live basket; include no-items/closed responses.
- **Act and assert the accepted path:** Show menu first, fulfillment and Pay at restaurant; verify table server-side. Select required modifiers through existing semantics.
- **Act and assert the failure path:** Switch tenant before delayed response resolves. Ignore old data. No-items/error are distinct, preserve basket/status links and never calculate final tax/fees here.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Fetch selected menu through CON-41, abort/ignore stale restaurant reads.
2. Use existing modifier definitions for required selection and unavailable feedback; do not calculate final tax/total here.
3. Retain menu identity and basket access when closed/empty; speak button remains reviewed/manual path.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Wrong/disabled table cannot submit; takeaway clears table value. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. No catalog error is rendered as empty success. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Restaurant switch cannot retain old items or late voice result; text/keyboard controls work. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
npm run test:e2e -- e2e/live-menu.spec.ts
npm run lint
npm run typecheck
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-42.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-66"></a>

### RS-66 · Edit public offers in the owner marketing workspace

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-16, RS-40, RS-41. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Create a bounded offer in A and reload it. Edit from a stale version and verify the form preserves the user's draft and shows the accepted server version for review.

**Owned files / complete allowed change list**
- **CREATE** `app/staff/[restaurantId]/marketing/offers/page.tsx` — only the bounded outcome in this packet.
- **CREATE** `app/components/OfferForm.tsx` — only the bounded outcome in this packet.
- **CREATE** `e2e/live-offers.spec.ts` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-66: owner offer list/form uses CON-16 fields, displays public/transferable/no-stacking warning and cancellation does not restore allocation. Dates entered in restaurant timezone converted to UTC; percent displayed0.01–100.00 maps integer basis points. Inactive/expired/exhausted labels derive server state. No recipient-exclusive promise.

**Worked verification for a new implementer — RS-66**

- **Arrange:** Owner has offer with consumed redemptions, configured restaurant timezone and draft campaign linked to its version.
- **Act and assert the accepted path:** Enter10.00% and convert to1000 basis points; convert local dates to UTC, save explicit version and show public/no-stacking/allocation warning.
- **Act and assert the failure path:** Stale edit or max below consumed retains draft/errors. Updated offer invalidates affected previews; cancelled orders do not restore allocation or make codes recipient-exclusive.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Render offer code/dates/minimum/percent/cap/redemption limit and explicit Save.
2. Show consumed count read-only; explain409 conflicts and reject shrinking below consumed.
3. Link draft campaign offer selection to saved offer ID/version; saving offer invalidates affected campaign previews.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. 10.25% maps1025 basis points; paise conversion exact. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Expired offer cannot be silently reactivated by editing unrelated field. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Keyboard field errors point at labels; foreign owner denied. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
npm run test:e2e -- e2e/live-offers.spec.ts
npm run lint
npm run typecheck
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-66.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-15"></a>

### RS-15 · Calculate one versioned live quote

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-11, RS-14. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Calculate a quote from a stored basket and compare the individual integer amounts with the pricing fixture. Change a pricing input and show the old quote can be distinguished.

**Owned files / complete allowed change list**
- **CREATE** `backend/app/live_pricing.py` — only the bounded outcome in this packet.
- EDIT `backend/app/live_routes.py` after **CREATE** by RS-13 — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_pricing.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-15: POST /v1/live/restaurants/{rid}/quote {expected_revision,fulfillment:"dine_in"|"takeaway",table_id:UUID|null,promotion_code:string|null}->Quote. Quote includes cart_revision,catalog_version,pricing_version,offer_version nullable,quote_digest,receipt_preview and totals. Fulfillment requires active table only for dine_in; takeaway table=null. No address/tip/online-payment fields. Unverified real profile503 pricing_unconfigured.

**Worked verification for a new implementer — RS-15**

- **Arrange:** Use the labeled synthetic no-tax/no-fee profile, a line priced10000 paise at quantity2, and validated takeaway context.
- **Act and assert the accepted path:** Quote subtotal20000, discount/tax/charges0, total20000 INR. Compare versions/digest/receipt_preview; calculation and later submission share the same canonical inputs.
- **Act and assert the failure path:** Use stale cart, inactive dine-in table or absent verified real pricing. No silent fee/default/drop is applied, basket is preserved and contracted error identifies review/configuration need.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Calculate canonical line amounts in integer paise using CON-11; reuse item unit calculation only.
2. Digest canonical relevant menu/config/fulfillment/promotion inputs, not user-entered totals; use same calculator later in submission.
3. Return changed/unavailable item details without deleting basket; no default mock delivery/service fees.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. CON-11 vectors match exact totals at quote and receipt preview. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Closed restaurant/table invalid/stale basket fail without mutation. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Client amounts/unknown fields422; no float arithmetic. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_live_pricing.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-15.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-26"></a>

### RS-26 · Suppress a channel through an unguessable unsubscribe link

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-13, RS-24. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Follow a synthetic email unsubscribe link twice. Verify the same suppression persists and the customer's SMS consent is unaffected.

**Owned files / complete allowed change list**
- **CREATE** `backend/app/live_unsubscribe.py` — only the bounded outcome in this packet.
- EDIT `backend/app/main.py` — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_unsubscribe.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-26: GET /v1/live/unsubscribe/{token} shows confirmation only; POST same route idempotently suppresses token-bound restaurant/contact/channel, returns {unsubscribed:true}. Token 32 random bytes base64url, only hash stored, no contact in URL. POST can arrive without guest/staff auth; token is narrowly scoped capability. Invalid token404, rate bound same-origin UI path; verified provider unsubscribes may also create suppression.

**Worked verification for a new implementer — RS-26**

- **Arrange:** Freeze one synthetic recipient with unsubscribe token digest bound to tenant/contact/channel; no raw token in stored evidence.
- **Act and assert the accepted path:** GET link shows confirmation only; explicit POST suppresses that channel. Repeated confirmation remains safe and does not expose destination.
- **Act and assert the failure path:** Tamper token and race suppression against recipient claim with coordinated locks. Unauthenticated hints cannot grant access; future send eligibility is removed without deleting receipts.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Issue token when campaign recipient is frozen; store only digest and scope.
2. Do not unsubscribe on GET because mail scanners follow links.
3. Serialize suppression with recipient claim checks; response never echoes destination.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Replay POST succeeds without duplicate state effects. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Token for email cannot suppress other restaurant or SMS. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Suppression before send eligibility check prevents delivery; already in-flight request may finish and is recorded. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_live_unsubscribe.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-26.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-27"></a>

### RS-27 · Store campaign drafts, approvals and recipient work

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-16, RS-24. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Insert a delivery reservation using the proposed daily budget reference. Check restaurant, channel and budget date isolation in PostgreSQL before writing worker logic.

**Owned files / complete allowed change list**
- **CREATE** `backend/migrations/012_live_campaigns.sql` — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_campaign_schema.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-27: DB-F campaigns, approvals, deliveries, delivery_events and provider_configs. Approval snapshot stores frozen recipients/message/channel/offer version/budget; recipient work unique(approval_id,contact_id). Durable states queued/claimed/accepted/uncertain/delivered/failed/suppressed. Reservation and accepted cost totals never exceed frozen max under worker locks.

**Worked verification for a new implementer — RS-27**

- **Arrange:** Apply DB-F on isolated schema with two tenants and existing mock/live receipts as canaries.
- **Act and assert the accepted path:** Create draft, frozen approval, distinct recipient work and append-only delivery event using the exact proposed schema.
- **Act and assert the failure path:** Duplicate approval/contact work and foreign composite references fail; old startup/tables still work. Secret values never belong in campaign storage.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Create schema with restaurant-qualified FKs and unique approval recipient key.
2. Retain raw recipient destination only where needed; no credentials in these tables, only server config alias.
3. Add indexes for due queued work and provider message correlation.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Cross-restaurant approval/contact FK rejected. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Duplicate delivery record cannot create second send unit. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Old application startup and existing tables unaffected. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python backend/scripts/migrate.py  # isolated test DATABASE_URL only
python -m pytest backend/tests/test_live_campaign_schema.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-27.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-43"></a>

### RS-43 · Render one live basket with responsive summary and review

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-14, RS-42. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Edit quantity on a narrow viewport, widen it during the request, then inspect the rendered summary and transport calls. One accepted change must drive both layouts.

**Owned files / complete allowed change list**
- **CREATE** `app/components/LiveBasket.tsx` — only the bounded outcome in this packet.
- **CREATE** `app/r/[restaurantId]/basket/page.tsx` — only the bounded outcome in this packet.
- **CREATE** `e2e/live-basket.spec.ts` — behavior/negative assertion ownership.
- **CREATE** `app/r/[restaurantId]/layout.tsx` — only the bounded outcome in this packet.
- **CREATE** `lib/live-basket-context.tsx` — only the bounded outcome in this packet.
- EDIT `app/r/[restaurantId]/page.tsx` after **CREATE** by RS-42 — only the bounded outcome in this packet.

**Contract produced / API or component boundary**
CON-43: one basket controller owns CON-14 state. >=64rem and menu>=22rem/summary>=18rem: read-only summary alongside menu; otherwise44px View basket · count bar with safe-area/reserved space, in-flow at constrained height. Review empty copy Your basket is empty + Browse menu. Retain unavailable rows labeled No longer available with Remove; no silent substitutions.

**Worked verification for a new implementer — RS-43**

- **Arrange:** Mount exactly one basket provider above menu/basket/checkout; prepare accepted and unavailable lines plus a pending PUT.
- **Act and assert the accepted path:** Edit quantity/review across phone and wide layouts. One mutation owner and one accepted cart exist; summary reads the same state without a duplicate checkout action.
- **Act and assert the failure path:** 409 shows current cart for review. Keep unavailable row with Remove, never substitute. Resize/theme while pending preserves identity and fixed bars do not obscure content/focus.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Own the live restaurant layout and LiveBasketProvider in lib/live-basket-context.tsx; mount it once above menu/basket/checkout. Move menu selection into this provider without changing its route or visible entry hierarchy.
2. Mutation pending disables conflicting controls;409 displays current server basket for review.
3. Summary reads existing data only; no duplicate cart/quote calculations or checkout action.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Last-item removal shows empty state and no fees. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Unavailable item blocks checkout until explicit correction. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Wide/narrow transition preserves revision/items and never doubles requests. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
npm run test:e2e -- e2e/live-basket.spec.ts
npm run lint
npm run typecheck
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-43.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-55"></a>

### RS-55 · Capture editable browser speech with manual fallback

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-42. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Deny microphone permission, type an equivalent command and edit it. The manual path remains available and neither path submits a basket mutation.

**Owned files / complete allowed change list**
- **CREATE** `app/components/VoiceCapture.tsx` — only the bounded outcome in this packet.
- **CREATE** `lib/browser-speech.ts` — only the bounded outcome in this packet.
- **CREATE** `e2e/live-voice-capture.spec.ts` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-55: explicit Start/Stop listening with browser SpeechRecognition or webkit equivalent feature detection; transcript<=500 chars editable. Permission/unsupported/network/no-speech shows text fallback. Stop/unmount/restaurant change increments session generation; late results ignored. No audio upload/recording storage. Pilot locale requires U4; fixture uses explicit en-IN labeled unverified.

**Worked verification for a new implementer — RS-55**

- **Arrange:** Use fake recognition lifecycle plus unsupported browser; fixture locale en-IN is labeled unverified until U4.
- **Act and assert the accepted path:** Start explicitly, stop, edit bounded transcript and Review proposal. Capture emits no basket/order request or app audio upload/storage.
- **Act and assert the failure path:** Cancel/change restaurant/unmount then emit late result: ignored. Permission/no-speech/network/unsupported cases retain typed fallback; real-device support stays a separate gate.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Create one recognition instance per user session, never always-listening.
2. Render listening/processing/error/manual states with text and keyboard controls.
3. Pass transcript only on Review proposal; capture never writes cart/order.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Denied microphone leaves typed input usable. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Late result after stop/change ignored. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. No recognition API still supports full manual menu/basket workflow. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
npm run test:e2e -- e2e/live-voice-capture.spec.ts
npm run lint
npm run typecheck
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-55.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-17"></a>

### RS-17 · Apply promotion checks to live quotes

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-15, RS-16. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Apply an eligible code to a basket, then quote again immediately below its minimum subtotal. Check the code result and totals against the frozen offer rules.

**Owned files / complete allowed change list**
- EDIT `backend/app/live_pricing.py` after **CREATE** by RS-15 — only the bounded outcome in this packet.
- EDIT `backend/app/live_promotions.py` after **CREATE** by RS-16 — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_promotion_quote.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-17: quote accepts at most one code. Discount=min(floor(subtotal_minor*percent_bps/10000),max_discount_minor,subtotal_minor), then CON-11 tax policy determines tax basis. Quote does not reserve redemption. Invalid/expired/exhausted code409 offer_unavailable; preserve basket and show explicit removal/requote. Code normalization matches CON-16.

**Worked verification for a new implementer — RS-17**

- **Arrange:** Synthetic subtotal10000 paise, active10% offer (1000 basis points), cap500 and eligible minimum; freeze the clock.
- **Act and assert the accepted path:** Quote discount500 and total9500 under the no-tax/no-fee synthetic profile; digest/preview include the actual offer version.
- **Act and assert the failure path:** Test exact start/end boundary, insufficient minimum, exhausted allocation and edited offer. Reject/review according to CON-17; do not silently remove a previously reviewed discount.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Validate restaurant, active interval [start,end), minimum, remaining allocation and current version.
2. Include code/rule version in digest and receipt preview.
3. Require fresh review when offer changes; never quietly drop discount.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Minimum boundary, start/end instant, cap and integer rounding are exact. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Quote leaves redemption count unchanged. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Expired/exhausted code never becomes full-price successful checkout. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_live_promotion_quote.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-17.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-28"></a>

### RS-28 · Create and edit owner campaign drafts

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-06, RS-16, RS-27. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Save a campaign draft, reload it, then try an edit using the previous version. Show the accepted content persists and no recipients were dispatched.

**Owned files / complete allowed change list**
- **CREATE** `backend/app/live_campaigns.py` — only the bounded outcome in this packet.
- EDIT `backend/app/staff_routes.py` after **CREATE** by RS-06 — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_campaign_drafts.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-28: owner GET/POST .../campaigns and GET/PUT .../campaigns/{cid}. POST {channel,offer_id,message,subject:null|string}->Campaign status draft; PUT adds expected_version. message1–1000 chars, email subject1–150, SMS subject=null. Audience v1 is all currently eligible restaurant contacts for selected channel; no CSV import or aggregator lists. Edit increments version, invalidates any non-dispatched approval and suppresses unsent old work; accepted work remains historical.

**Worked verification for a new implementer — RS-28**

- **Arrange:** Owner has an eligible tenant offer but no configured messaging provider; prepare a draft and a non-dispatched approval.
- **Act and assert the accepted path:** Create/edit channel-specific plain-text draft with expected_version. Draft succeeds while setup stays unverified; edit invalidates prior non-dispatched approval/work atomically.
- **Act and assert the failure path:** Foreign offer, order_staff/cashier, invalid email subject/SMS subject or stale edit rejects without provider call. Accepted historical work cannot be rewritten.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Validate channel-specific fields and restaurant-owned offer.
2. Return draft even when provider setup absent, with setup status separate.
3. Require version on changes; dispatched campaign is immutable, clone via new POST for new send.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Owner creates draft before setup; no provider call occurs. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Staff/cashier403 and foreign offer404. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Editing approved-but-not-dispatched campaign invalidates snapshot atomically. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_live_campaign_drafts.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-28.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-56"></a>

### RS-56 · Parse voice against only the selected live catalog

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-13, RS-55. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Use two restaurant menus with similarly named dishes. Parse against the selected menu only and check an ambiguous match requires review.

**Owned files / complete allowed change list**
- **CREATE** `lib/live-voice.ts` — only the bounded outcome in this packet.
- **CREATE** `tests/live-voice.test.ts` — only the bounded outcome in this packet.

**Contract produced / API or component boundary**
CON-56: propose(transcript,restaurantId,catalogVersion,items)->{kind:add|clarify|navigate,restaurantId,catalogVersion,itemId:null|string,quantity:1..10|null,modifiers,missingFields,transcript}. Deterministic exact normalized names/aliases from selected catalog; ambiguous same-name items clarify; unsupported multi-command clarifies. Never import mock-data or accept model-supplied prices.

**Worked verification for a new implementer — RS-56**

- **Arrange:** Selected catalog contains two same-name items, required options and version1; transcript is supplied as text.
- **Act and assert the accepted path:** Recognize one item/quantity/modifier or permitted basket navigation into exact add/clarify/navigate result; prices come only from selected canonical catalog.
- **Act and assert the failure path:** Ambiguity, unknown alias, missing required choice, quantity0/11 or multi-command asks clarification. Foreign catalog/mock items and stale version never become an add proposal.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Reuse safe text normalization from lib/voice.ts only; new live entry accepts catalog argument.
2. Recognize one item/quantity/modifier request and explicit basket navigation; unsupported operations ask manual clarification.
3. Require all required modifiers before valid add proposal; stale catalog invalidates proposal.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Same name in another restaurant never matched. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Ambiguous item/unsupported modifier/missing required option yields clarify, no mutation. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Quantity0/11, enormous transcript and closed/unavailable item rejected. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
npm run test -- tests/live-voice.test.ts
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-56.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-63"></a>

### RS-63 · Specify retention, export and deletion policy before destructive work

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-03, RS-24, RS-27. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Fill the policy record for one data class with its owner, purpose, retention and restore implications. Mark unknowns for the policy owner and leave destructive actions disabled.

**Owned files / complete allowed change list**
- **CREATE** `docs/restaurant-service/data-lifecycle-policy.md` — only the bounded outcome in this packet.
- **CREATE** `docs/runbooks/restaurant-service.md` — only the bounded outcome in this packet.

**Contract produced / API or component boundary**
CON-63: U2 decision artifact states per-table retention, lawful deletion/export scope, requester authorization, backup treatment and restoration re-suppression procedure. Live deletion remains disabled until approved policy and a separately reviewed implementation delta exist. Existing guest cleanup remains active only for its original/access records. No invented retention duration.

**Worked verification for a new implementer — RS-63**

- **Arrange:** Inventory DB-A–DB-F personal/business/access records and backup copies; use U2 owner/jurisdiction evidence, not invented durations.
- **Act and assert the accepted path:** For every table record retention, holds, authorized export/delete requester and restored-suppression handling; provide redacted example with no real destination.
- **Act and assert the failure path:** Absent/contradictory policy stays BLOCKED. No destructive job/endpoint is implemented by this policy packet; newly required work needs explicit owned child packets.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Inventory live tables and personal identifiers; separate restaurant business records from guest access.
2. Obtain owner/jurisdiction guidance and encode durations, holds, export ownership and consent suppression needs.
3. Define redacted export example and backup restore handling; if policy requires new endpoints/jobs add explicit bounded child packets before activating them.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. All live tables assigned retention/hold/export owner or marked unresolved. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Guest reset is never documented as erasing restaurant receipts. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Missing policy blocks live activation and destructive jobs; no test claims a policy approval. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
git diff --check
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-63.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-18"></a>

### RS-18 · Commit or replay one live order atomically

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-15, RS-17. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Lose the first checkout response after commit. Retry with the original key and body. Query the order, command and cart to show one receipt and one successful cart clear.

**Owned files / complete allowed change list**
- **CREATE** `backend/app/live_orders.py` — only the bounded outcome in this packet.
- EDIT `backend/app/live_routes.py` after **CREATE** by RS-13 — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_checkout.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-18: POST /v1/live/restaurants/{rid}/orders + UUID Idempotency-Key; body {expected_revision,quote_digest,fulfillment,table_id,promotion_code}. First201/replay200 ->LiveOrderReceipt; same key changed body409 idempotency_conflict. Lock guest, live cart, restaurant config and offer in fixed order; replay before cleared-cart validation. Commit receipt, Submitted state/event, guest access, offer allocation, replay response and cart clear together.

**Worked verification for a new implementer — RS-18**

- **Arrange:** Prepare guest, live revision/quote, UUID K/body B, one remaining promotion allocation and independent PostgreSQL connections.
- **Act and assert the accepted path:** Submit B/K and replay after deliberately losing the post-commit response. Same receipt/result, one order/command/access grant and one cart clear/allocation consumption.
- **Act and assert the failure path:** Race last allocation and changed quote/body. Losers add no partial order. Fail before commit and limiter availability; original accepted replay follows the same identity checks.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Reuse original transaction/replay principles without writing guest_orders.
2. Recalculate current quote in transaction; any digest change409 quote_changed and no writes; store immutable receipt and separate live order.
3. Record restaurant-scoped command with guest actor hash, not guest-cascade FK; grant access only to current guest session.
4. Apply COMMON guest/restaurant/aggregate Redis abuse limits before any new submit; safe authenticated replay still uses original identity. Reject limiter outage503 without committing a new order.
5. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Two keys at one cart revision commit one order. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Final offer allocation race has one winner; same-key retry does not consume twice. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Crash after each write rolls back all; lost response same key/body returns identical receipt; malformed response is uncertain client-side. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_live_checkout.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-18.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-29"></a>

### RS-29 · Freeze and approve a bounded campaign preview

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-26, RS-28. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Preview a campaign, change an input covered by the preview digest, then submit the old approval. Verify no approved delivery work was created.

**Owned files / complete allowed change list**
- **CREATE** `backend/app/live_campaign_approval.py` — only the bounded outcome in this packet.
- EDIT `backend/app/staff_routes.py` after **CREATE** by RS-06 — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_campaign_approval.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-29: POST .../campaigns/{cid}/preview {expected_version}->Preview{preview_id,expires_at,recipient_count,estimated_cost_minor,currency:"INR",content_digest,offer_version,setup_ready}; POST .../approve +Idempotency-Key {expected_version,preview_id,max_cost_minor}->Approval. Preview expires after10min. Freeze distinct eligible contact IDs, channel, text, subject, offer version and conservative per-recipient cost bounds; never accept a client-supplied recipient list.

**Worked verification for a new implementer — RS-29**

- **Arrange:** Preview two eligible contacts using configured synthetic maximum charges and a frozen clock; snapshot expires10min later.
- **Act and assert the accepted path:** Withdraw one contact consent and add a newly eligible third before approval. Approval can retain the original remaining contact, never expand to the third.
- **Act and assert the failure path:** Advance past expiry, edit offer/cost or lower max_cost below estimate. Approval409/422 as contracted, no work created. Same approved UUID/body replays one snapshot/work set.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Build preview with a configurable maximum audience (synthetic ceiling500); over bound422 audience_too_large, no partial approval.
2. Recheck owner/offer/provider configuration/cost on approval; changed or expired snapshot409 approval_stale.
3. Create recipients and frozen budget atomically; if eligibility shrinks remove only, never expand without new preview.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Consent withdrawal between preview/approval removes recipient; newly opted-in contact not added. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Cost increase/offer edit expires approval; budget below estimate422. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Replay approval key creates one snapshot/work set. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_live_campaign_approval.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-29.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-52"></a>

### RS-52 · Create a draft-first marketing screen

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-28, RS-40, RS-41. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Save a campaign as draft and reload the screen. Verify its content survives and saving never calls approval or dispatch.

**Owned files / complete allowed change list**
- **CREATE** `app/staff/[restaurantId]/marketing/page.tsx` — only the bounded outcome in this packet.
- **CREATE** `app/components/CampaignDraft.tsx` — only the bounded outcome in this packet.
- **CREATE** `e2e/live-campaign-draft.spec.ts` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-52: owner Marketing empty state No campaigns yet, primary Create campaign draft and secondary Settings. Draft fields channel, selected offer, message, email subject. Drafting works before provider setup; send controls remain gated. Plain text only; no AI auto-send, CSV audience import or delivery-platform contacts.

**Worked verification for a new implementer — RS-52**

- **Arrange:** Owner has no campaign/provider setup and an existing saved offer; prepare unsaved text draft and network failure.
- **Act and assert the accepted path:** Create plain-text channel draft before setup; show no-campaign/draft states and separate unverified setup. Saving does not preview/approve/send.
- **Act and assert the failure path:** Fail save/stale version and preserve fields with linked errors. SMS subject/email subject follow contract; no CSV audience, provider secret or autonomous send controls.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Read/list drafts, expose pending save and version conflict clearly.
2. Show unknown setup as unverified, not configured success.
3. Keep field drafts on failure; show linked error summary and safe exact count once preview exists.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Create draft with no sender configuration, zero provider calls. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. SMS subject hidden/null; email requires subject. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Role denial and network failure cannot appear as successful empty state. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
npm run test:e2e -- e2e/live-campaign-draft.spec.ts
npm run lint
npm run typecheck
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-52.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-57"></a>

### RS-57 · Apply reviewed voice proposals through the same basket path

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-42, RS-43, RS-56. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Edit the transcript after parsing and cancel review. Confirm the cart revision stays unchanged. Apply a reviewed proposal once through the existing cart write path.

**Owned files / complete allowed change list**
- **CREATE** `app/components/VoiceProposal.tsx` — only the bounded outcome in this packet.
- EDIT `app/components/LiveMenu.tsx` after **CREATE** by RS-42 — only the bounded outcome in this packet.
- **CREATE** `e2e/live-voice-apply.spec.ts` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-57: VoiceProposal shows editable item/quantity/modifiers and explicit Add to basket; Cancel discards only proposal. Apply consumes current cart revision through CON-14; current catalog/restaurant mismatch invalidates proposal. It cannot invoke checkout or campaign endpoints.

**Worked verification for a new implementer — RS-57**

- **Arrange:** Have a reviewed proposal matching current tenant/catalog and accepted live cart revision; prepare changed-catalog case.
- **Act and assert the accepted path:** Explicit Add to basket sends one CON-14 mutation through the existing owner; Cancel discards proposal only.
- **Act and assert the failure path:** Stale cart409/current catalog mismatch returns review rather than remapping/retrying. Voice never calls checkout/campaign endpoints or writes on recognition alone.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Mount capture/proposal alongside browsing without replacing menu-first hierarchy.
2. Reuse basket mutation owner; disable duplicate apply while pending.
3. On409/changed menu return proposal to review, never silently remap IDs.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Capture or parsing alone yields zero writes. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Explicit apply gives exactly one canonical basket update. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Theme/resize/change restaurant cannot auto-confirm; typed fallback same review behavior. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
npm run test:e2e -- e2e/live-voice-apply.spec.ts
npm run lint
npm run typecheck
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-57.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-19"></a>

### RS-19 · Read live receipts through revocable guest access

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-18. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Read a receipt as its submitting guest, reset that guest, then retry the read. Show access is gone while the restaurant's order still exists.

**Owned files / complete allowed change list**
- **CREATE** `backend/app/live_receipts.py` — only the bounded outcome in this packet.
- EDIT `backend/app/live_routes.py` after **CREATE** by RS-13 — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_guest_access.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-19: guest GET /v1/live/restaurants/{rid}/orders/{oid}-> {receipt:LiveOrderReceipt,operation:OrderState,payment:PaymentState}. GET .../orders?limit=25&cursor=... ->{orders:[...],next_cursor:null|string}. Limit1–50, opaque cursor bounded512 chars scoped to rid/guest, sort(created_at,id) descending. Missing/foreign/revoked404 not_found. Guest reset cannot retrieve a previous receipt; operator business history remains.

**Worked verification for a new implementer — RS-19**

- **Arrange:** Create immutable live receipt for guestA/tenantA; retain guestB and tenantB as negative identities.
- **Act and assert the accepted path:** Read receipt/status with A access, change current menu and reread unchanged monetary snapshot plus latest operational state.
- **Act and assert the failure path:** Foreign guest/tenant/unknown order is generic404. Reset A removes access but keeps business history; receipt UUID alone cannot authorize.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Join live_guest_access to active guest and matching restaurant/order, never read by order UUID alone.
2. Read immutable snapshot plus current operational state; never reconstruct historical prices.
3. Add cleanup regression proving only access disappears.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Guest A cannot read/list guest B even at same table. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Reset/revocation denies old link, while authorized staff still see order. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Pagination ties do not duplicate/skip records in a stable fixture; invalid cursor422. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_live_guest_access.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-19.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-20"></a>

### RS-20 · Read a bounded staff queue and selected order

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-06, RS-18. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Seed orders in two restaurants with overlapping times. Page through A's queue and open one detail. Assert no B identifier appears in either response.

**Owned files / complete allowed change list**
- **CREATE** `backend/app/live_staff_orders.py` — only the bounded outcome in this packet.
- EDIT `backend/app/staff_routes.py` after **CREATE** by RS-06 — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_staff_queue.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-20: staff GET /v1/live/staff/restaurants/{rid}/orders?view=active|all|settlement&limit=25&cursor=... ->{orders:OrderSummary[],next_cursor,as_of:UTC}; GET .../orders/{oid}->OrderDetail. All roles may read; owner/order_staff see full operational detail; cashier sees payment-relevant snapshot. Active=Submitted/Accepted/Preparing/Ready only; completed-unpaid remains visible under all/settlement.

**Worked verification for a new implementer — RS-20**

- **Arrange:** Prepare tenant-owned orders with equal timestamp ties, differing statuses/payment states and one foreign order.
- **Act and assert the accepted path:** Read the contracted bounded queue, follow cursor and request selected detail. Return stable order/version/as_of with no duplicates or marketing secrets.
- **Act and assert the failure path:** Foreign detail/cursor is rejected as contracted. Database failure is unavailable, not empty; order completed does not imply paid.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Use restaurant-qualified keyset pagination and selected-order lookup.
2. Expose operation version and payment state separately; no token/contact marketing data.
3. Return current as_of timestamp, never synthetic empty on failure.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Foreign restaurant/access403; foreign order404. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. 25-row page uses stable created_at/id ordering. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Empty active queue does not imply all paid; settlement includes paid cancellations awaiting resolution. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_live_staff_queue.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-20.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-53"></a>

### RS-53 · Review exact campaign recipients, content and maximum cost

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-29, RS-52. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Open the approval screen on a bounded preview and compare audience, content and maximum cost with the server fixture. Expire it before confirming and require a fresh review.

**Owned files / complete allowed change list**
- **CREATE** `app/staff/[restaurantId]/marketing/[campaignId]/page.tsx` — only the bounded outcome in this packet.
- **CREATE** `app/components/CampaignApproval.tsx` — only the bounded outcome in this packet.
- **CREATE** `e2e/live-campaign-approval.spec.ts` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-53: approval view displays frozen channel/text/offer-version/count/estimated-cost/max-cost INR. Owner explicitly approves preview_id; expired/changed preview requires new review. Audience is count plus masked summaries, never editable list. Disabled send when setup/consent/budget missing. Track same approval UUID/body until resolved.

**Worked verification for a new implementer — RS-53**

- **Arrange:** Use frozen preview with channel/text/offer-version/count/cost/expiry and owner UUID approval identity.
- **Act and assert the accepted path:** Show exact snapshot and explicitly approve max cost at least estimate. Save original key/body before sending; confirmed approval unlocks only contracted work.
- **Act and assert the failure path:** Expired/changed preview or unresolved response prevents alternative approval. Editing draft invalidates preview; masked audience cannot become an editable recipient list.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Load preview after explicit Review campaign; show setup reasons and cost ceiling.
2. Require reviewed max>=estimate and authoritative currency; no autofill approval on draft save.
3. Editing invalidates preview; unresolved approval response blocks alternative approval identity.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Late preview for prior draft cannot enable approval. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Offer/cost/recipient growth changes force rereview. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Double approve/lost response returns one snapshot, not two sends. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
npm run test:e2e -- e2e/live-campaign-approval.spec.ts
npm run lint
npm run typecheck
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-53.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-21"></a>

### RS-21 · Apply versioned staff order transitions

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-20. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Send two transitions against the same order version. Read the resulting status and event history. Exactly one transition may advance the version.

**Owned files / complete allowed change list**
- **CREATE** `backend/app/live_transitions.py` — only the bounded outcome in this packet.
- EDIT `backend/app/staff_routes.py` after **CREATE** by RS-06 — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_transitions.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-21: owner/order_staff POST .../orders/{oid}/transitions +Idempotency-Key {expected_version,target,reason:null|string}->OrderDetail. Submitted->Accepted or Rejected; Accepted->Preparing; Preparing->Ready; Ready->Completed; Accepted/Preparing/Ready->Cancelled with reason1–500. Terminal states immutable; replay precedes version check. cashier403. Payment status never changed by transition.

**Worked verification for a new implementer — RS-21**

- **Arrange:** Choose a permitted from/to state from the frozen transition table; prepare current version and owner/order_staff identities.
- **Act and assert the accepted path:** Apply command K/body/version: append one from/to/actor/reason event, advance order version and persist replay result atomically.
- **Act and assert the failure path:** Replay after response loss, race stale commands and try forbidden transition. No duplicate event. Paid cancellation marks settlement_required without refunding or restoring promo allocation.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Lock membership and order; compare version; append event with actor/time/from/to/reason and increment once.
2. Persist key/body/result atomically via live_commands for response-loss replay.
3. For paid cancellation mark settlement_required=true derived from active payment, without issuing refund or restoring promo.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Every allowed transition and forbidden skip tested. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Two staff race same version: one accepted, other409 version_conflict. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Duplicate key returns stored result; changed body409; cancelled paid order retains receipt/allocation. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_live_transitions.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-21.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-25"></a>

### RS-25 · Capture optional customer marketing consent independently

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-19, RS-24, RS-26. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Submit an order without opting in. Capture the receipt, then submit an explicit single-channel opt-in. The receipt remains readable and unchanged.

**Owned files / complete allowed change list**
- **CREATE** `backend/app/live_consent_routes.py` — only the bounded outcome in this packet.
- EDIT `backend/app/main.py` — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_consent.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-25: verified guest POST /v1/live/restaurants/{rid}/consents {order_id,channel:"sms"|"email",destination,notice_version,consent:true}-> {recorded:true}. Require guest access to order; each channel explicit unchecked checkbox and separate request after order. False/absent consent creates no opt-in. Approved notice version and proof policy under U3 before real capture; synthetic tests use fixture notice.

**Worked verification for a new implementer — RS-25**

- **Arrange:** Prepare accepted order/access, approved notice version and two initially unchecked channel choices.
- **Act and assert the accepted path:** Explicitly choose one channel and Save preference. Persist its scoped affirmative evidence; untouched channel remains ineligible.
- **Act and assert the failure path:** Fail opt-in persistence or use foreign order/destination/notice. Show preference not saved, retain accepted receipt and never roll back/recreate the order.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Validate destination, bounded body and approved notice; do not bundle mandatory consent into checkout.
2. Persist proof of this affirmative event with guest access check and safe correlation ID.
3. Failure reports consent not saved but cannot roll back a successful order.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Unchecked or missing checkbox sends nothing. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Foreign order denied; repeated identical opt-in is idempotent by evidence key. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Consent DB failure leaves existing receipt unchanged and eligibility false. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_live_consent.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-25.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-30"></a>

### RS-30 · Validate restaurant-owned provider configuration without exposing secrets

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-20, RS-29. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Configure a synthetic provider alias and inspect the setup response and captured logs. Neither may include the resolved credential.

**Owned files / complete allowed change list**
- **CREATE** `backend/app/live_provider_config.py` — only the bounded outcome in this packet.
- EDIT `backend/app/staff_routes.py` after **CREATE** by RS-06 — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_provider_config.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-30: owner GET .../messaging-setup ->{sms:SetupState,email:SetupState}; SetupState {configured,verified,reason_codes,cost_version}. Operator loads server-only config keyed restaurant/channel with account ID, secret env alias, verified sender/template IDs, currency=INR, config_version and cost_version positive integers, max_recipient_cost_minor, max_campaign_cost_minor, max_daily_cost_minor and max_audience (all positive integers; audience<=500 initially). Daily boundary is Asia/Kolkata; accepted and uncertain reservations count toward both caps. No default live budget. No credential value accepted by browser API or returned. Setup activation evidence belongs to U3; missing/unverified config blocks sends.

**Worked verification for a new implementer — RS-30**

- **Arrange:** Use test-only aliases for tenantA/tenantB with fixed fake provider settings, known versions and positive audience/cost caps.
- **Act and assert the accepted path:** GET safe messaging-setup reports configured/verified/reasons/cost_version without resolving any credential into browser JSON.
- **Act and assert the failure path:** Wrong tenant alias, missing sender/template or unverified maximum charge keeps send gated. Rotate config and require fresh preview; scan returned/logged/bundled canaries for secrets.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Validate config aliases against fixed server env names and restaurant-owned account identity.
2. Expose safe status only; mark rotation/version change as requiring fresh campaign preview.
3. Supply fake transport configuration to tests without any real network destination.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Wrong-restaurant alias rejected before lookup. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Unknown sender/template or missing cost cap returns setup_ready=false. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Secrets absent from status JSON, logs and bundled frontend. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_live_provider_config.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-30.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-47"></a>

### RS-47 · Render the staff queue with stale-data protection

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-20, RS-40, RS-41. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Delay restaurant A's queue response, switch to B, and release A's response last. Verify B's rows remain visible and stale data cannot enable actions.

**Owned files / complete allowed change list**
- **CREATE** `app/staff/[restaurantId]/orders/page.tsx` — only the bounded outcome in this packet.
- **CREATE** `app/components/StaffQueue.tsx` — only the bounded outcome in this packet.
- **CREATE** `e2e/live-staff-queue.spec.ts` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-47: queue polls every5s while visible and authenticated; pause on hidden tab, fetch before enabling actions after resume. Last success older than15s or any read failure marks stale, shows Connection lost — orders may be out of date plus last-updated and Retry, disables mutations. First-load error is unavailable; successful empty says No active orders right now.

**Worked verification for a new implementer — RS-47**

- **Arrange:** Use fake clock, visible authenticated tenant queue, selected order ID and delayed reads for another tenant.
- **Act and assert the accepted path:** Poll every5s while visible; stop on hidden, then fetch before enabling actions on resume. Keep selected order stable across status moves.
- **Act and assert the failure path:** Any read failure or last success older than15s marks stale/disables mutations. Late foreign/old response is ignored; successful empty is distinct from unavailable.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Use one queue fetch owner and generation counter scoped restaurant; AbortController cancels superseded reads.
2. Keep selected order ID stable and never auto-select next after status move.
3. Expose active/all/settlement navigation without assuming empty means paid.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Late A-restaurant result cannot populate B queue. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Offline retains visible snapshot but all mutations disabled. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Successful empty and unavailable render different copy/actions. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
npm run test:e2e -- e2e/live-staff-queue.spec.ts
npm run lint
npm run typecheck
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-47.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-int01"></a>

### RS-INT01 · Identity, catalog and live checkout

**Planned.** Verification. Entry gates: RF-05, RS-06, RS-14, RS-18, RS-19. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

**Checkpoint ownership.** The integration owner supplies a combined reviewed revision and the prebuilt fixtures/tests from the listed providers. The verifier runs the existing procedures below and records the exact SHA and actual outcomes. Missing harness or adapter goes back to its source owner as a linked prerequisite; a failed check opens corrective work and requires a rerun. This ticket writes only its evidence record.

[Setup and baseline](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#02-establish-a-reproducible-local-baseline) · [Numbered checklist](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/ticket-execution-flow.md#run-rs-int01) · [Repository context](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/repo_context.md)

**Prerequisites in the serial plan.** RF-05, RS-06, RS-14, RS-18, RS-19.

##### First check

Use two synthetic restaurants and two cookie jars. Before checkout, record the basket and row counts. Lose the response after commit and compare the counts after same-key recovery.

Start in the owned test file where one is listed. For a document or rehearsal, use the named evidence artifact. Keep the first observation, then work through all acceptance cases below.

**C-A acceptance.** Keep the original operation, normalized target and validated body bound to the key. Recheck authorization before replay. [Full cases](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#18171-contract-corrections-required-before-fixture-freeze).

##### Assignment

**Ordered execution for a new reviewer — RS-INT01**

1. Confirm CON-06/14/18/19 providers and fixtures match the candidate; apply additive schema on an isolated two-tenant database.
2. Submit takeaway and dine-in orders, preserving approved quote and immutable receipt for each; inactive/foreign table must fail with no writes.
3. Lose one response after commit and replay exact body/key. Count one order/command/cart clear; use guestB and foreign tenant to prove404 isolation.
4. Reset guestA and compare preserved business receipt/event bytes while access disappears. Run the exact backend files listed by this gate.
5. Write one row per scenario in `docs/qa/restaurant-service-int01.md`, with source/schema/fixture/result and defect owner. Unlock RS-44 only after reviewed PASS.

These are execution instructions, not newly passed evidence. Product corrections remain owned by their implementation packets; this reviewer owns only the stated evidence artifact.

- **Inputs/owner:** integration owner consumes RS-06, RS-14, RS-18, RS-19 and their exact CON outputs; no provider-internal knowledge required.
- **Environment:** isolated PostgreSQL16 + Redis7; two restaurants, two guests and role-scoped test identities.
- **Cross-component scenarios and negative cases:** Submit dine-in/takeaway; reject foreign/expired table and unauthorized access; lose response after commit and replay exact receipt; reset guest without deleting business receipt; compare all immutable totals to frozen vectors.
- **Compatibility/migration:** preserve mock receipt bytes and guest reset semantics; verify additive schema and fail-closed missing config. No destructive rollback.
- **Commands:** `python -m pytest backend/tests/test_live_checkout.py backend/tests/test_live_guest_access.py backend/tests/test_staff_memberships.py`. Each command runs separately; no passed result inferred from command presence.
- **Output:** **CREATE** `docs/qa/restaurant-service-int01.md` with SHA/environment, sanitized request/response examples, actual command results, pass/fail per case and recovery observations. No real PII/secret fixtures.
- **Defect owner:** failing contract's provider owns correction; consumer mapping failures belong to that consumer. Any interface change reopens all named consumers.
- **Exit:** every listed scenario passes and evidence is reviewed. Missing provider/policy/device proof is BLOCKED, not waived. Unlocks merge/handoff of RS-44; fixture preparation can occur earlier.
- **Effort/rollback:**0.5d plus defects; disable failing capability and preserve data rather than bypass gate. Checkpoint emits evidence only, not production activation.

<a id="rs-22"></a>

### RS-22 · Record exactly one full payment

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-20, RS-21. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Record a full payment and retry the same command. Compare payment events and the returned state, including the unchanged operational order status.

**Owned files / complete allowed change list**
- **CREATE** `backend/app/live_payments.py` — only the bounded outcome in this packet.
- EDIT `backend/app/staff_routes.py` after **CREATE** by RS-06 — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_payments.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-22: cashier/owner POST .../orders/{oid}/payments +Idempotency-Key {expected_version,method:"cash"|"upi"|"card"|"other"}->OrderDetail. Amount/currency come exclusively from immutable receipt; full amount only. Can record for Accepted/Preparing/Ready/Completed, never Submitted/Rejected/Cancelled. Existing active payment409 already_paid. This records staff assertion, not bank confirmation.

**Worked verification for a new implementer — RS-22**

- **Arrange:** Prepare an unpaid allowed-state order with immutable total12345 INR paise and owner/cashier/order_staff roles.
- **Act and assert the accepted path:** Record a permitted full-payment method with UUID key/current version. Event amount equals12345, not browser input, and one active payment exists.
- **Act and assert the failure path:** Race payments, replay the winner, send partial/custom amount or order_staff action. At most one payment; denied/conflicting action has no event and uncertainty retains original key.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Lock order; recheck role/version and prior command; reject partial/custom amount fields.
2. Append payment event with amount,currency,method,actor and time, update order version atomically.
3. Retain uncertainty on lost response; duplicate original key replays even if version now advanced.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Cashier records full receipt total only. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Simultaneous distinct keys produce one active payment. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Completion alone remains unpaid; foreign order/role denied; same key/body replay exact. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_live_payments.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-22.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-31"></a>

### RS-31 · Send one approved SMS through MSG91

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-30. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Use a fake MSG91 transport that accepts a request but times out before reporting a result. Assert the adapter reports uncertainty and makes just one call.

**Owned files / complete allowed change list**
- **CREATE** `backend/app/msg91_sms.py` — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_msg91_sms.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-31: send_sms(config,DeliveryInput)->DeliveryResult (COMMON). HTTPS fixed MSG91 send endpoint; explicit timeout10s; no automatic HTTP retries. Template variables derive only from frozen approved text and verified DLT mapping. Include local delivery ID in documented correlation field when supported. Unknown acceptance returns uncertain. Exact vendor request/response fixture and authenticated reconciliation capability must be frozen from actual account/API before live_ready.

**Worked verification for a new implementer — RS-31**

- **Arrange:** Use fake HTTPS transport and a frozen MSG91 request/response fixture from the selected product; live portion waits for U3 template/account evidence.
- **Act and assert the accepted path:** Send one approved delivery input: one exact mapped request and accepted provider correlation when verified. Assert fixed URL,10s timeout and zero automatic HTTP retries.
- **Act and assert the failure path:** 429/5xx/malformed/after-write timeout yield contracted non-retry/uncertain result; wrong template/account/cost stops before network. Do not invent authenticated delivery evidence.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Read current official MSG91 send docs; store redacted request/response examples in test fixtures within this test module.
2. Implement selected template mapping only; reject text that cannot match verified template instead of falling back to arbitrary SMS.
3. Classify connect-before-write failure as safely_not_sent only with transport evidence; timeout/reset after write is uncertain.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Fake server accepts one recipient and returns accepted ID. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. 429/5xx/malformed response/timeout do not trigger automatic resend. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Wrong account/template and cost mismatch stop before network. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_msg91_sms.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-31.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-32"></a>

### RS-32 · Send one approved email through SendGrid

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-30. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Capture one synthetic SendGrid request with a fake transport. Check recipient and frozen content, then simulate a lost response and count network attempts.

**Owned files / complete allowed change list**
- **CREATE** `backend/app/sendgrid_email.py` — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_sendgrid_email.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-32: send_email(config,DeliveryInput)->DeliveryResult. POST https://api.sendgrid.com/v3/mail/send with Bearer server credential, one personalization/to recipient, verified from, frozen subject and text/plain content, custom_args.delivery_id; include unsubscribe URL. HTTP202 means accepted, never delivered. Timeout10s, no automatic HTTP retries; response ambiguity uncertain.

**Worked verification for a new implementer — RS-32**

- **Arrange:** Use fake SendGrid transport with one frozen recipient, plain-text subject/body, verified-from configuration and unsubscribe URL.
- **Act and assert the accepted path:** Return202 from one POST: mark accepted with custom_args.delivery_id, not delivered; retain provider correlation where supplied.
- **Act and assert the failure path:** After-write timeout or malformed ambiguous response stays uncertain with one call. Test missing message ID on202 and prove no resend. Logs contain no destination/body/credential.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Use stdlib HTTPS client or existing supported client; no campaign-framework dependency.
2. Map only frozen content, recipient and safe correlation metadata.
3. Keep provider ID when present; missing ID with202 still accepted pending authenticated event correlation, not failed retry.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. 202 recorded accepted with zero delivered count. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Timeout and malformed failure classified uncertain; no second request. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. No credentials/destination/body in logs and no unapproved content substitutions. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_sendgrid_email.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-32.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-44"></a>

### RS-44 · Review and submit a live pay-at-restaurant order

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-18, RS-41, RS-43, RS-INT01. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Review one server quote, change the basket before confirming, and submit. A stale quote must return the guest to review without showing a receipt.

**Owned files / complete allowed change list**
- **CREATE** `app/r/[restaurantId]/checkout/page.tsx` — only the bounded outcome in this packet.
- **CREATE** `lib/live-checkout-recovery.ts` — only the bounded outcome in this packet.
- **CREATE** `e2e/live-checkout.spec.ts` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-44: checkout obtains CON-15/17 quote, renders receipt preview and explicit Place order · Pay at restaurant. Before POST persist {schema_version:1,restaurant_id,key,body,summary,created_at} in sessionStorage under orderlyapp.liveCheckoutRecovery.v1. Failed write blocks submit. Body/key are immutable until definitive outcome. Unknown outcome routes recovery; confirmed receipt routes status. No online payment.

**Worked verification for a new implementer — RS-44**

- **Arrange:** Use a current quote/preview and writable sessionStorage with no unresolved checkout; intercept response after backend commit.
- **Act and assert the accepted path:** Explicit Place order persists frozen envelope before one POST. Duplicate click causes no extra key/send; accepted receipt shows Pay at restaurant, not paid.
- **Act and assert the failure path:** Throw storage write before submit: zero POST. Change quote or lose response: review or recovery as contracted, never generate alternative attempt while unresolved.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Copy safe original checkout sequence/replay behavior without sharing mock/local-demo storage keys.
2. Require current quote review after catalog/promo change; focus field summary for definite validation errors.
3. Generate one UUID per intentional reviewed submission; lock duplicate click/navigation conflicts after send.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Accepted-but-lost response produces recovery with exact body/key. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Blocked session storage means zero POSTs. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Same-key replay yields one receipt; stale quote requires review; form details preserved on definitive rejection. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
npm run test:e2e -- e2e/live-checkout.spec.ts
npm run lint
npm run typecheck
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-44.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-48"></a>

### RS-48 · Use one order-detail controller across phone and wide layouts

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-21, RS-47. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Open an order detail on a phone, begin an action, then resize to desktop while it is pending. Count submissions and check focus and selection.

**Owned files / complete allowed change list**
- EDIT `app/staff/[restaurantId]/orders/page.tsx` after **CREATE** by RS-47 — only the bounded outcome in this packet.
- **CREATE** `app/staff/[restaurantId]/orders/[orderId]/page.tsx` — only the bounded outcome in this packet.
- **CREATE** `app/components/StaffOrderDetail.tsx` — only the bounded outcome in this packet.
- **CREATE** `e2e/live-staff-detail.spec.ts` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-48: phone queue->full-width detail with Back restoring queue position where practical. >=64rem with each pane>=22rem: same detail in split layout. All transition commands use CON-21 expected_version+UUID key. Late read for orderA ignored after selectingB. Unselected detail says Select an order to view details. No duplicated controllers.

**Worked verification for a new implementer — RS-48**

- **Arrange:** Prepare ordersA/B and one shared detail controller; sessionStorage accepts pending action identity.
- **Act and assert the accepted path:** Select A then B, resolve A last and assert B detail remains. Submit one transition with fresh version/UUID; reconcile exact identity on uncertainty.
- **Act and assert the failure path:** Deny storage or make detail stale: no action POST. Phone/wide/theme switches do not create another controller or auto-select next order; Back restores queue context where feasible.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Read detail on selection; require fresh detail/version before command.
2. Persist pending action identity in sessionStorage keyed restaurant/order/actor before command; storage failure disables action, not navigation.
3. Reconcile same key/body on uncertainty; refresh state after accepted result, never auto-advance selection.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. A/B read race cannot enable action for wrong order. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Resize/theme preserve pending identity and reason text. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Forbidden transitions hidden but backend still enforced;409 shows current state before retry. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
npm run test:e2e -- e2e/live-staff-detail.spec.ts
npm run lint
npm run typecheck
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-48.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="ds-01"></a>

### DS-01 · Create an isolated server-owned synthetic demo session and commands

**Planned.** Implementation. Entry gates: RS-01, RS-07, RS-19, RS-22, RS-29, RS-41. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

[Current roadmap](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#18-restaurant-service-implementation-tickets) · [Frozen shared definitions](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md) · [Draft graph/authority](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-plan.md#187-dependency-dag) · [Accepted RF-01 demo scope](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/demo/restaurant-sales-walkthrough.md)

**Do not start until:** RF-05 ticket synchronization/merge and RS-01, RS-07, RS-19, RS-22, RS-29, RS-41 (all merged/verified); RS-14/18/21/28 command producers consumed indirectly. These are **merge/consumer prerequisites**, not proof that any target provider already exists. Each packet is independently scoped. Only the named source owners may implement it.

##### User-facing outcome and boundaries

Create an isolated server-owned synthetic demo session and commands. This is a **synthetic, private sales demonstration**, not a real restaurant order or marketing system. UI and API must visibly and consistently distinguish recorded local payment assertions from settlement, and hypothetical campaigns from actual delivery. No online payments, live customer messages, provider credentials, live staff role bypass, or new storage/service dependencies.

##### Exact file ownership

- CREATE `backend/app/live_demo.py`
- EDIT `backend/app/live_routes.py` **after RS-19**
- CREATE `backend/tests/test_live_demo_isolation.py`

All other code, migrations, CI, deployed settings and archived documentation are **read-only**. Source-owner reference handoffs must be serialized in the accepted graph. When dependent files do not yet exist or their contract differs, stop this packet and report `Needs Architect Decision: verified provider/component contract conflict` with exact evidence. Do not create duplicate modules.

##### Implementation steps and explicit outputs

1. POST /v1/live/demo/session with {} and verified existing HttpOnly guest cookie creates 201 {schema_version:1,restaurant_id,expires_at}; isolate newly copied r-demo/menu/offer/cart/order state by server-owned guest identity, no shared writable fixture
2. Expose only scoped demo GET orders and orders/{oid}, POST orders/{oid}/transitions and orders/{oid}/payments, plus draft/preview campaign commands already in CON-58, all under /v1/live/demo/restaurants/{rid}; reuse existing restaurant-specific live domain operations and stable idempotency key
3. Do not create Clerk memberships, payment provider clients, a second order service, MSG91/SendGrid transport or non-allowlisted send routes; POST approval creates synthetic scenario only
4. Reset generates a fresh scope, revokes initiating guest access to old scope without touching B or real tenant; an ambiguous lost reset remains uncertain, never a silent fallback

##### Current shared wire, error and security contract (copied frozen source excerpt)

The exact maintained source is [restaurant-service-v1.md](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md). The following is an **execution snapshot**, not an independently editable contract definition. Recheck at builder handoff.

##### Shared wire, authorization and failure semantics
**Wire rules:** Backend `/v1/live` is exposed through `/api/orderly/live`; `...` in a staff route below means `/v1/live/staff/restaurants/{rid}`. JSON fields are snake_case; schema_version=1. UUID fields validate as UUID; restaurant IDs preserve existing TEXT IDs (1–100 characters). UTC timestamps are ISO8601 with offset. Strict integers only, never booleans/floats/strings for money/revisions. Extra mutation fields rejected. Money is integer INR paise, range0..2147483647; arithmetic overflow422 money_out_of_range. A missing nullable field is rejected unless an explicit default is stated. Body cap64KiB (provider event endpoint has explicit256KiB exception and does not traverse the browser gateway).

**Errors:** `{error:{code:string,message:string,fields:string[],request_id:string}}`. 401 staff_auth_required or guest_session_required;403 permission_denied;404 not_found for missing/foreign entity;409 version_conflict/cart_conflict/quote_changed/approval_stale/idempotency_conflict;422 invalid_input with exact field paths;429 rate_limited with Retry-After;503 storage_unavailable/identity_unavailable/pricing_unconfigured. Safe messages: sign in, no access, not found, changed since review, check highlighted fields, try later. No provider/raw SQL/token messages. On mutation502/503/504/network/invalid success, UI remains uncertain until original identity is reconciled; auth loss alone cannot prove no prior commit.

**Command protocol:** Every POST with Idempotency-Key uses a UUID, scope(restaurant_id,actor_kind,actor_id,key), SHA256 of canonical {operation, target, body} and saved result/status. operation is a server-defined command name; target contains the normalized restaurant ID and every path resource ID (order/campaign/payment as applicable); body is the validated request. Never hash the body alone. A reused key with a different operation or target returns409 idempotency_conflict without returning another resource’s saved result. Same operation, target and body replay the prior result before current-version/cart checks; any difference returns409 with no writes. Membership is rechecked even on replay. Replays never grant another actor access. Reads may retry; writes never auto-create a fresh key after uncertainty. PUT config changes use expected_version; conflicts return current version with safe current object. Command locks and business writes share one transaction. No external network call inside a database transaction.

**Authorization:** Guest actions use existing verified active HttpOnly cookie and allowed Origin. Staff actions use verified Clerk sub plus active local membership each time. owner may configure/menu/campaign/report/transition/pay/reverse; order_staff may read orders, transition and change availability only; cashier may read order/payment data and record full payment only. A path rid or QR is not authority. Every query/join uses restaurant key, including referenced objects. Public catalog contains no private fields. Demo authority is separate and cannot authorize live operations.

**Limits/config:** Operational safety bounds proposed for local/synthetic implementation: page25 max50, cursor512 chars, queue poll5s/stale15s, JWKS cache5min/fetch5s, transport10s, worker one recipient/lease30s/poll2s. These are engineering bounds, not measured capacity or provider quotas. Live U3 values may lower them; increasing limits requires measured evidence and updated tests. Restaurant writes default disabled; marketing sends default disabled. Live submit uses the existing guest10/60s and aggregate120/60s limiter plus restaurant120/60s in the same Redis counting pattern, configurable downward for pilot. Redis failure503 prevents writes; no fallback bypass.

**Compatibility:** New live-v1 paths/tables/storage keys coexist with mock-v1. Additive schema first; keep all historical snapshots/old migrations. Breaking contract change requires architect record, complete consumer list, fixtures, negative tests and DAG resequencing before merging. Browser generations prevent late reads from changing another selection. No responsive remount owns a separate write controller.

##### Consumed CON definitions (copied handoff snapshots)

##### CON-18 — Commit or replay one live order atomically

- **Provider / source-of-truth owner:** RS-18 (orders); source: **CREATE** `backend/app/live_orders.py`.
- **Consumers:** RS-19, RS-20, RS-44, RS-INT01.
- **Type:** schema/API/function/config boundary as specified below.
- **Inputs / outputs / constraints:** CON-18: POST /v1/live/restaurants/{rid}/orders + UUID Idempotency-Key; body {expected_revision,quote_digest,fulfillment,table_id,promotion_code}. First201/replay200 ->LiveOrderReceipt; same key changed body409 idempotency_conflict. Lock guest, live cart, restaurant config and offer in fixed order; replay before cleared-cart validation. Commit receipt, Submitted state/event, guest access, offer allocation, replay response and cart clear together.
- **Preconditions:** RS-01; RS-17; RS-15; COMMON authorization and relevant DB constraints. No additional external decision for synthetic implementation.
- **Postconditions:** Two keys at one cart revision commit one order.; Final offer allocation race has one winner; same-key retry does not consume twice.; Crash after each write rolls back all; lost response same key/body returns identical receipt; malformed response is uncertain client-side.
- **Errors:** COMMON status/envelope applies to HTTP; internal/CLI operations return typed safe failure/nonzero with no partial success. Packet failures below are mandatory.
- **Retry/idempotency:** COMMON command protocol for writes, versioned PUT for edits, bounded read retry. Read-only/artifact contracts have no side effect to deduplicate. Worker exceptions are explicitly stricter in CON33/34.
- **Ordering/concurrency:** RS-01; RS-17; RS-15; database changes transactionally locked; UI reads generation-scoped. Shared-file serialization edges are gates, not new business APIs.
- **Security:** I01, I02, I03, I04, I07; COMMON actor/tenant rules; never accept browser role/price/provider secrets.
- **Lifecycle/version/compatibility:** live-v1 additive; preserve old mock paths. This source task alone changes contract shape.
- **Fixture/mock:** **CREATE** tests/fixtures/restaurant-service/v1.json entry `CON-18` in RS-01, including positive shape and each negative case above. External U3 fixtures may be placeholders marked blocked until provider evidence; they cannot certify live acceptance.
- **Freeze point:** RS-01 shared fixture plus RS-18 behavior/conformance checks, reviewed diff and recorded source SHA. For external gates require named input approval too.
- **Change protocol:** identify these consumers; update contract, fixtures, packet copies and DAG; rerun all consumer assertions before accepting a breaking change.
- **Verification:** python -m pytest backend/tests/test_live_checkout.py; a future file is executable only after its owner creates it. Consumers assert input/output/error shape from fixture, never private provider internals.

##### CON-21 — Apply versioned staff order transitions

- **Provider / source-of-truth owner:** RS-21 (staff-api); source: **CREATE** `backend/app/live_transitions.py`.
- **Consumers:** RS-22, RS-23, RS-48.
- **Type:** schema/API/function/config boundary as specified below.
- **Inputs / outputs / constraints:** CON-21: owner/order_staff POST .../orders/{oid}/transitions +Idempotency-Key {expected_version,target,reason:null|string}->OrderDetail. Submitted->Accepted or Rejected; Accepted->Preparing; Preparing->Ready; Ready->Completed; Accepted/Preparing/Ready->Cancelled with reason1–500. Terminal states immutable; replay precedes version check. cashier403. Payment status never changed by transition.
- **Preconditions:** RS-01; RS-20; COMMON authorization and relevant DB constraints. No additional external decision for synthetic implementation.
- **Postconditions:** Every allowed transition and forbidden skip tested.; Two staff race same version: one accepted, other409 version_conflict.; Duplicate key returns stored result; changed body409; cancelled paid order retains receipt/allocation.
- **Errors:** COMMON status/envelope applies to HTTP; internal/CLI operations return typed safe failure/nonzero with no partial success. Packet failures below are mandatory.
- **Retry/idempotency:** COMMON command protocol for writes, versioned PUT for edits, bounded read retry. Read-only/artifact contracts have no side effect to deduplicate. Worker exceptions are explicitly stricter in CON33/34.
- **Ordering/concurrency:** RS-01; RS-20; database changes transactionally locked; UI reads generation-scoped. Shared-file serialization edges are gates, not new business APIs.
- **Security:** I02, I03, I05; COMMON actor/tenant rules; never accept browser role/price/provider secrets.
- **Lifecycle/version/compatibility:** live-v1 additive; preserve old mock paths. This source task alone changes contract shape.
- **Fixture/mock:** **CREATE** tests/fixtures/restaurant-service/v1.json entry `CON-21` in RS-01, including positive shape and each negative case above. External U3 fixtures may be placeholders marked blocked until provider evidence; they cannot certify live acceptance.
- **Freeze point:** RS-01 shared fixture plus RS-21 behavior/conformance checks, reviewed diff and recorded source SHA. For external gates require named input approval too.
- **Change protocol:** identify these consumers; update contract, fixtures, packet copies and DAG; rerun all consumer assertions before accepting a breaking change.
- **Verification:** python -m pytest backend/tests/test_live_transitions.py; a future file is executable only after its owner creates it. Consumers assert input/output/error shape from fixture, never private provider internals.

##### CON-22 — Record exactly one full payment

- **Provider / source-of-truth owner:** RS-22 (payments); source: **CREATE** `backend/app/live_payments.py`.
- **Consumers:** RS-23, RS-49.
- **Type:** schema/API/function/config boundary as specified below.
- **Inputs / outputs / constraints:** CON-22: cashier/owner POST .../orders/{oid}/payments +Idempotency-Key {expected_version,method:"cash"|"upi"|"card"|"other"}->OrderDetail. Amount/currency come exclusively from immutable receipt; full amount only. Can record for Accepted/Preparing/Ready/Completed, never Submitted/Rejected/Cancelled. Existing active payment409 already_paid. This records staff assertion, not bank confirmation.
- **Preconditions:** RS-01; RS-20; RS-21; COMMON authorization and relevant DB constraints. No additional external decision for synthetic implementation.
- **Postconditions:** Cashier records full receipt total only.; Simultaneous distinct keys produce one active payment.; Completion alone remains unpaid; foreign order/role denied; same key/body replay exact.
- **Errors:** COMMON status/envelope applies to HTTP; internal/CLI operations return typed safe failure/nonzero with no partial success. Packet failures below are mandatory.
- **Retry/idempotency:** COMMON command protocol for writes, versioned PUT for edits, bounded read retry. Read-only/artifact contracts have no side effect to deduplicate. Worker exceptions are explicitly stricter in CON33/34.
- **Ordering/concurrency:** RS-01; RS-20; RS-21; database changes transactionally locked; UI reads generation-scoped. Shared-file serialization edges are gates, not new business APIs.
- **Security:** I02, I03, I05; COMMON actor/tenant rules; never accept browser role/price/provider secrets.
- **Lifecycle/version/compatibility:** live-v1 additive; preserve old mock paths. This source task alone changes contract shape.
- **Fixture/mock:** **CREATE** tests/fixtures/restaurant-service/v1.json entry `CON-22` in RS-01, including positive shape and each negative case above. External U3 fixtures may be placeholders marked blocked until provider evidence; they cannot certify live acceptance.
- **Freeze point:** RS-01 shared fixture plus RS-22 behavior/conformance checks, reviewed diff and recorded source SHA. For external gates require named input approval too.
- **Change protocol:** identify these consumers; update contract, fixtures, packet copies and DAG; rerun all consumer assertions before accepting a breaking change.
- **Verification:** python -m pytest backend/tests/test_live_payments.py; a future file is executable only after its owner creates it. Consumers assert input/output/error shape from fixture, never private provider internals.

##### CON-28 — Create and edit owner campaign drafts

- **Provider / source-of-truth owner:** RS-28 (campaign-api); source: **CREATE** `backend/app/live_campaigns.py`.
- **Consumers:** RS-29, RS-37, RS-52.
- **Type:** schema/API/function/config boundary as specified below.
- **Inputs / outputs / constraints:** CON-28: owner GET/POST .../campaigns and GET/PUT .../campaigns/{cid}. POST {channel,offer_id,message,subject:null|string}->Campaign status draft; PUT adds expected_version. message1–1000 chars, email subject1–150, SMS subject=null. Audience v1 is all currently eligible restaurant contacts for selected channel; no CSV import or aggregator lists. Edit increments version, invalidates any non-dispatched approval and suppresses unsent old work; accepted work remains historical.
- **Preconditions:** RS-01; RS-27; RS-06; RS-16; COMMON authorization and relevant DB constraints. No additional external decision for synthetic implementation.
- **Postconditions:** Owner creates draft before setup; no provider call occurs.; Staff/cashier403 and foreign offer404.; Editing approved-but-not-dispatched campaign invalidates snapshot atomically.
- **Errors:** COMMON status/envelope applies to HTTP; internal/CLI operations return typed safe failure/nonzero with no partial success. Packet failures below are mandatory.
- **Retry/idempotency:** COMMON command protocol for writes, versioned PUT for edits, bounded read retry. Read-only/artifact contracts have no side effect to deduplicate. Worker exceptions are explicitly stricter in CON33/34.
- **Ordering/concurrency:** RS-01; RS-27; RS-06; RS-16; database changes transactionally locked; UI reads generation-scoped. Shared-file serialization edges are gates, not new business APIs.
- **Security:** I02, I07; COMMON actor/tenant rules; never accept browser role/price/provider secrets.
- **Lifecycle/version/compatibility:** live-v1 additive; preserve old mock paths. This source task alone changes contract shape.
- **Fixture/mock:** **CREATE** tests/fixtures/restaurant-service/v1.json entry `CON-28` in RS-01, including positive shape and each negative case above. External U3 fixtures may be placeholders marked blocked until provider evidence; they cannot certify live acceptance.
- **Freeze point:** RS-01 shared fixture plus RS-28 behavior/conformance checks, reviewed diff and recorded source SHA. For external gates require named input approval too.
- **Change protocol:** identify these consumers; update contract, fixtures, packet copies and DAG; rerun all consumer assertions before accepting a breaking change.
- **Verification:** python -m pytest backend/tests/test_live_campaign_drafts.py; a future file is executable only after its owner creates it. Consumers assert input/output/error shape from fixture, never private provider internals.

##### CON-29 — Freeze and approve a bounded campaign preview

- **Provider / source-of-truth owner:** RS-29 (campaign-api); source: **CREATE** `backend/app/live_campaign_approval.py`.
- **Consumers:** RS-30, RS-53.
- **Type:** schema/API/function/config boundary as specified below.
- **Inputs / outputs / constraints:** CON-29: POST .../campaigns/{cid}/preview {expected_version}->Preview{preview_id,expires_at,recipient_count,estimated_cost_minor,currency:"INR",content_digest,offer_version,setup_ready}; POST .../approve +Idempotency-Key {expected_version,preview_id,max_cost_minor}->Approval. Preview expires after10min. Freeze distinct eligible contact IDs, channel, text, subject, offer version and conservative per-recipient cost bounds; never accept a client-supplied recipient list.
- **Preconditions:** RS-01; RS-28; RS-26; COMMON authorization and relevant DB constraints. No additional external decision for synthetic implementation.
- **Postconditions:** Consent withdrawal between preview/approval removes recipient; newly opted-in contact not added.; Cost increase/offer edit expires approval; budget below estimate422.; Replay approval key creates one snapshot/work set.
- **Errors:** COMMON status/envelope applies to HTTP; internal/CLI operations return typed safe failure/nonzero with no partial success. Packet failures below are mandatory.
- **Retry/idempotency:** COMMON command protocol for writes, versioned PUT for edits, bounded read retry. Read-only/artifact contracts have no side effect to deduplicate. Worker exceptions are explicitly stricter in CON33/34.
- **Ordering/concurrency:** RS-01; RS-28; RS-26; database changes transactionally locked; UI reads generation-scoped. Shared-file serialization edges are gates, not new business APIs.
- **Security:** I02, I03, I07, I08; COMMON actor/tenant rules; never accept browser role/price/provider secrets.
- **Lifecycle/version/compatibility:** live-v1 additive; preserve old mock paths. This source task alone changes contract shape.
- **Fixture/mock:** **CREATE** tests/fixtures/restaurant-service/v1.json entry `CON-29` in RS-01, including positive shape and each negative case above. External U3 fixtures may be placeholders marked blocked until provider evidence; they cannot certify live acceptance.
- **Freeze point:** RS-01 shared fixture plus RS-29 behavior/conformance checks, reviewed diff and recorded source SHA. For external gates require named input approval too.
- **Change protocol:** identify these consumers; update contract, fixtures, packet copies and DAG; rerun all consumer assertions before accepting a breaking change.
- **Verification:** python -m pytest backend/tests/test_live_campaign_approval.py; a future file is executable only after its owner creates it. Consumers assert input/output/error shape from fixture, never private provider internals.

##### CON-58 — Isolate synthetic role demos and deny all external side effects

- **Provider / source-of-truth owner:** RS-58 (demo); source: **CREATE** `backend/app/live_demo.py`.
- **Consumers:** RS-59, RS-60.
- **Type:** schema/API/function/config boundary as specified below.
- **Inputs / outputs / constraints:** CON-58: POST /v1/live/demo/session with {} and valid guest cookie returns201 {schema_version:1,restaurant_id:string,expires_at:UTC}; server records guest ownership in live_restaurants.demo_owner_id. Existing guest cookie is the capability, never a browser role or new bearer token. Scope expires with guest session. Dedicated /v1/live/demo/restaurants/{rid} prefix mirrors only GET orders, GET orders/{oid}, POST orders/{oid}/transitions, POST orders/{oid}/payments, POST orders/{oid}/payment-reversals, GET campaigns, POST campaigns, PUT campaigns/{cid}, POST campaigns/{cid}/preview and POST campaigns/{cid}/approve with identical staff DTOs and replay rules. Demo approval creates simulated outcomes only. Other methods/paths404. Customer paths retain normal guest checks and also require synthetic owner match. Gateway allowlist and typed client add only these paths in this ticket; same-origin checks apply. New copy of synthetic fixture per session; domain scope is server-resolved demo, never client boolean. Demo role commands may mutate only that copy; network transports and live activation denied regardless request/forged IDs. Reset/delete affects only demo scope; no paid state claims outside simulation.
- **Preconditions:** RS-01; RS-23; RS-37; RS-19; RS-07; RS-41; COMMON authorization and relevant DB constraints. No additional external decision for synthetic implementation.
- **Postconditions:** Two demos never see each other’s carts/orders/campaigns.; Forged live restaurant/actor/channel cannot send or access staff data.; DB/provider outage never falls back from live to demo success.
- **Errors:** COMMON status/envelope applies to HTTP; internal/CLI operations return typed safe failure/nonzero with no partial success. Packet failures below are mandatory.
- **Retry/idempotency:** COMMON command protocol for writes, versioned PUT for edits, bounded read retry. Read-only/artifact contracts have no side effect to deduplicate. Worker exceptions are explicitly stricter in CON33/34.
- **Ordering/concurrency:** RS-01; RS-23; RS-37; RS-19; RS-07; RS-41; database changes transactionally locked; UI reads generation-scoped. Shared-file serialization edges are gates, not new business APIs.
- **Security:** I01, I02, I06, I07; COMMON actor/tenant rules; never accept browser role/price/provider secrets.
- **Lifecycle/version/compatibility:** live-v1 additive; preserve old mock paths. This source task alone changes contract shape.
- **Fixture/mock:** **CREATE** tests/fixtures/restaurant-service/v1.json entry `CON-58` in RS-01, including positive shape and each negative case above. External U3 fixtures may be placeholders marked blocked until provider evidence; they cannot certify live acceptance.
- **Freeze point:** RS-01 shared fixture plus RS-58 behavior/conformance checks, reviewed diff and recorded source SHA. For external gates require named input approval too.
- **Change protocol:** identify these consumers; update contract, fixtures, packet copies and DAG; rerun all consumer assertions before accepting a breaking change.
- **Verification:** python -m pytest backend/tests/test_live_demo_isolation.py; npm run test -- tests/live-api.test.ts; a future file is executable only after its owner creates it. Consumers assert input/output/error shape from fixture, never private provider internals.

##### RF-01 demo-only exact extension (planning source copy)

Source of this proposed overlay is [RF-01 demo walkthrough](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/demo/restaurant-sales-walkthrough.md). This does not change frozen RS-01 shared shapes.

##### 4. Synthetic authority and exact route boundary

**Proposed server-side demo capability:** `POST /v1/live/demo/session` requires the same verified active HttpOnly guest cookie and exact Origin rules as existing guest actions, responds `201 {schema_version:1,restaurant_id,expires_at}`, and creates a new synthetic restaurant copy with `demo_owner_id` bound to that guest. Demo scope is looked up from the session and database. A caller-supplied `role`, `synthetic`, `demo`, `restaurant_id`, request header or URL alone has **no** authority. Separate browsers have separate restaurant copies. Unauthenticated demo access returns 401, another owner's tenant/order returns 404, and an attempted live staff action returns 401/403 even from a demo role screen.

**Approved demo staff command methods only:** `GET orders`, `GET orders/{oid}`, `POST orders/{oid}/transitions`, `POST orders/{oid}/payments`. A later full RS-58 can add `POST orders/{oid}/payment-reversals` behind its reviewed acceptance. The five-minute script does not require a reversal. Command keys follow C-A canonical `{operation,target,body}` fingerprinting and authorization-before-replay; uncertain writes reuse the **same key**, not a new one.

**Proposed owner read/edit expansion, subject to DS-02 review:**

| Method and demo-only suffix | Input | Output / failure |
|---|---|---|
| `GET settings` | None | CON-09 Settings snapshot. 404 wrong owner |
| `GET menu` | None | CON-10 Menu and catalog_version |
| `PUT menu/{item_id}/availability` | `{expected_catalog_version:int,available:boolean}` | Updated CON-10 Menu; 409 stale; 404 foreign item; 422 wrong types |
| `GET offers` | `limit=1..100` optional | CON-16 `{offers,next_cursor}`; no private marketing contacts |
| `GET setup` | None | `{schema_version:1,synthetic:true,provider_mode:"disabled",sms_ready:false,email_ready:false,reason_codes:["DEMO_ONLY"]}` |
| `GET simulation-summary` | None | `{schema_version:1,synthetic:true,submitted:int,completed:int,simulated_recorded_payment_minor:int,campaign_previews:int,actual_messages_sent:0,actual_revenue_minor:0}` |

All routes have the explicit prefix `/v1/live/demo/restaurants/{rid}/`, exact method/path allowlist in both server and gateway, and per-request demo-owner check. These are **additive proposals** for DS-02, not changes to the established real owner-staff routes. The same-owned UI controls receive a typed `demo` data adapter; they never call the live staff endpoint with a guest cookie. No query string may switch into demo authority.

**Reset:** a fresh `POST /v1/live/demo/session` creates a fresh scoped fixture. Old scope must no longer authorize the initiating guest, and resetting guest A cannot change B or a real tenant. An interrupted reset or uncertain POST remains an error/reconciliation state, not a silent fallback to the shared fixture. Historical real business records are never cascaded by demo reset.

##### Verification and acceptance

1. 201 shape and deterministic copied fixture; two guests A/B always separate restaurant IDs
2. missing cookie 401, foreign tenant/order/campaign 404 and forged browser role or synthetic header no authority
3. transition/payment state and amount agree with immutable receipt; stale expected version 409
4. command key exact replay one response; new target/body/operation with same key 409; no duplicate payment record
5. reset A blocks A's old scope and leaves B/live unchanged
6. transport, worker, account-secret and bank/PSP spies report zero constructed/send/claim/money operations

**Targeted command when implementation exists:**

```bash
python -m pytest backend/tests/test_live_demo_isolation.py -q
```

Run in an isolated test stack, using real PostgreSQL where DB effects are asserted and fake transport spies. Compare expected code/status/DTO plus durable rows. Do **not** mark these commands PASS from documentation existence. At integration time, verify A1–A9 applicable [cases](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/demo/restaurant-sales-walkthrough.md#10-uncertain-request-negative-paths-and-acceptance-evidence) and all existing mock checkout canaries. Keep actual command results and sanitized examples in the main task evidence. Never expose secrets or personal data in logs.

##### Failure behavior, security, release, and rollback

Every demo access is independently verified on the server. Unknown/foreign IDs return 404, missing guest identity 401, invalid schema 422, stale version or changed-key replay 409; outages 503/uncertain. A fake role/client flag is never authority. Do not auto-acknowledge uncertain writes. No real network inside DB transactions or synthetic demo flows. Deployment and DB migrations are **not owned here**. Keep the old mock flows intact. If zero-provider-egress, guest isolation or contract-compatible rollback fails, disable synthetic entry, preserve durable records and revert this packet instead of weakening auth or live release checks. DEMO-SALES needs separate end-to-end proof and **never** waives full RS-INT01–04/RS-64/65/RS-RELEASE and U1–U4.

**Definition of done:** source implementation on named SHA, narrow tests + negative cases + relevant regression, reviewed exact diff, docs updated, correct shared-file sequence, no new secret/real provider calls, integration acceptance recorded. The **documentation packet alone is not implementation completion**.

<a id="rf-03"></a>

### RF-03 · Make new and waiting orders noticeable to staff

**Planned.** Evidence / operations. Entry gates: RS-20, RS-40, RS-47, RS-48. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

[Setup and baseline](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#02-establish-a-reproducible-local-baseline) · [Numbered checklist](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/ticket-execution-flow.md#run-rf-03) · [Repository context](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/repo_context.md)

**Prerequisites in the serial plan.** RS-20, RS-40, RS-47, RS-48.

##### First check

Seed one Submitted order. Poll twice, then introduce a second order. Observe the live region, focus and count before changing any styling.

Start in the owned test file where one is listed. For a document or rehearsal, use the named evidence artifact. Keep the first observation, then work through all acceptance cases below.

##### Assignment

**Outcome:** a busy staff member can identify newly submitted and overdue unaccepted orders without relying on silently changing rows. Reuse the existing polling queue; do not add push infrastructure.

**Owned files:** EDIT `app/components/StaffQueue.tsx`, `app/staff/[restaurantId]/orders/page.tsx` and `e2e/live-staff-queue.spec.ts` after RS-47/48. Inputs: CON-20 order ID/status/created_at, CON-47 freshness and CON-40 accessible feedback. No schema/API change. If actual CON-20 lacks those fields, correct that provider contract before implementation.

**Steps:** display a persistent Submitted count and visible waiting duration for every unaccepted order. Use a labeled “Waiting over 5 minutes” cue as the initial engineering threshold, explicitly not a promised service time; U4 validates suitability before pilot. Announce newly observed Submitted IDs once per active page session through a polite live region; initial load announces a summary rather than one announcement per historical row. Preserve row selection and do not move keyboard focus. Successful refresh deduplicates alerts by order ID; expired session/restaurant change resets local tracking. Browser suspension cannot be treated as background monitoring.

**PASS/FAIL:** repeated polls of the same ID do not repeat announcements; one new Submitted order produces one announcement and visible cue; a waiting order crossing the threshold remains distinguishable in both themes without color alone; Accepted removes it from the waiting group; stale/offline queue retains its snapshot but shows the existing warning and disables commands. Resuming a hidden tab refreshes before actions become available. Test delayed A/B restaurant responses and fake-clock threshold crossing. Staff acknowledgement remains the server-confirmed Accept transition, not viewing or dismissing a cue.

**Verification:** run `npm run test:e2e -- e2e/live-staff-queue.spec.ts` after implementation, plus keyboard/screen-reader review and a named U4 staff rehearsal with the screen positioned as it would be during service. No sound, notifications permission or delivery guarantee is implied. Handoff goes to INT02 and RS-65; on rollback retain the safe queue and train staff on manual checks rather than claiming alerts are active.

<a id="rs-23"></a>

### RS-23 · Append payment reversals and close settlement work

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-21, RS-22. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Reverse a recorded payment, replay the reversal and inspect the ledger. Retain the original event and exactly one reversal.

**Owned files / complete allowed change list**
- EDIT `backend/app/live_payments.py` after **CREATE** by RS-22 — only the bounded outcome in this packet.
- EDIT `backend/app/staff_routes.py` after **CREATE** by RS-06 — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_payment_reversal.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-23: owner POST .../orders/{oid}/payment-reversals +Idempotency-Key {expected_version,payment_event_id,reason:string1–500}->OrderDetail. Append one full reversal referencing active recorded payment; no event deletion or external refund. Payment becomes unpaid; settlement_required=false after recording refund/correction reason. Reversed reference409 already_reversed.

**Worked verification for a new implementer — RS-23**

- **Arrange:** Prepare a paid cancelled order with settlement_required and its original payment ID; only owner may reverse.
- **Act and assert the accepted path:** Submit reversal with explicit external-correction reason, original payment, current version and key. Append reversal, update derived settlement and preserve original payment/receipt.
- **Act and assert the failure path:** Try same-key replay, second reversal, foreign payment and cashier role. No second reversal or online refund; old event bytes are unchanged.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Validate payment belongs to this restaurant/order and is not already reversed.
2. Atomic reversal + version + command result; never mutate receipt or accepted event.
3. Describe cash/refund action as performed outside app; require explicit owner reason.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Double reversal cannot reduce balance twice. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Paid cancellation appears in settlement until reversal recorded. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Audit preserves original payment actor/time and separate reversal actor/time. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_live_payment_reversal.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-23.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-33"></a>

### RS-33 · Claim recipient work with durable leases and cost reservations

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-31, RS-32. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Give two campaigns enough combined allowance for only one final reservation. Race the two claims in PostgreSQL and inspect both counters and claimed rows.

**Owned files / complete allowed change list**
- **CREATE** `backend/app/campaign_worker.py` — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_campaign_claim.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-33: claim_next(conn,now)->DeliveryInput|null. Select a due candidate without locking, then acquire live_restaurants row (FOR UPDATE SKIP LOCKED for worker claims), daily budget row, campaign/approval, contact and delivery locks in that order; skip busy restaurant candidates and revalidate queued state. The restaurant row serializes day-row creation and cross-day reconciliation. DB-F live_daily_send_budgets and delivery budget_channel/budget_day hold the reservation identity; rules in section18.17.1 apply. All approval, pause, suppression and dispatch eligibility transactions use the same order; recheck unpaused approval/config/consent/offer and reserve maximum recipient charge before marking claimed. Batch size1; lease30s, poll2s. Recovery of expired claimed means uncertain, never queued. No network inside SQL transaction.

**Worked verification for a new implementer — RS-33**

- **Arrange:** Prepare queued approved work, current consent/config and a campaign/tenant budget sufficient for only one maximum-charge reservation.
- **Act and assert the accepted path:** Coordinate two workers using the documented budget→campaign/approval→contact→delivery lock order. One claim/reservation wins; no cap overrun or network call inside transaction.
- **Act and assert the failure path:** Expire the30s lease, pause campaign or withdraw consent. Claimed expiry becomes uncertain with retained cost; denied queued work does not send; a separate tenant can progress.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Use PostgreSQL work table; Redis is not a queue.
2. Lock campaign and contact in consistent order with suppression/approval edits.
3. Commit claim/reservation before transport; suppress invalid recipient without adding replacement.
4. Lock live_provider_configs restaurant/channel row before budget reservation; compute daily reserved+accepted+uncertain spend in Asia/Kolkata. Enforce configured daily and per-campaign caps; never release uncertain reservation at midnight. No verified maximum provider charge means no dispatch.
5. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Two workers cannot claim one recipient or exceed remaining budget. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Expired lease becomes uncertain and retains reservation. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Pause/withdrawal before claim prevents sending; unrelated restaurant can continue. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_campaign_claim.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-33.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-45"></a>

### RS-45 · Recover an uncertain live order across reload and theme changes

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-44. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Drop the response after a successful submit, reload, and resume. Compare the retained key and body with the original and check for one resulting order.

**Owned files / complete allowed change list**
- **CREATE** `app/r/[restaurantId]/recovery/page.tsx` — only the bounded outcome in this packet.
- EDIT `lib/live-checkout-recovery.ts` after **CREATE** by RS-44 — only the bounded outcome in this packet.
- **CREATE** `e2e/live-checkout-recovery.spec.ts` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-45: recovery view says We’re checking whether your order was received, shows frozen submitted summary and Check order status. That button replays CON-18 exact key/body. Confirmed receipt clears recovery and opens status; definitive no-commit returns basket review; ongoing outage remains uncertain. No automatic new attempt, no automatic polling required.

**Worked verification for a new implementer — RS-45**

- **Arrange:** Restore a valid live recovery envelope before checkout renders; prepare corrupt/foreign envelope and expired guest cases.
- **Act and assert the accepted path:** Check order status replays exact stored body/key and opens confirmed receipt; clear recovery only after resolved result. Resize/theme/reload preserves pending envelope.
- **Act and assert the failure path:** Continuing outage stays uncertain. Corruption or lost identity blocks a fresh submit and gives staff guidance; clearing storage cannot be offered as proof the order failed.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Validate stored envelope and restaurant identity; corrupt recovery shows blocked guidance, not editable submit.
2. Restore envelope before rendering checkout alternatives; theme/viewport changes never replace it.
3. If guest identity expired/reset, report access cannot be recovered in this session and direct staff assistance; never resubmit under a new guest.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Reload, two clicks, theme toggle and viewport resize retain exact key/body. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Malformed201/500/503/timeout after commit remains uncertain. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Expired guest cannot produce a new order via recovery; existing business record survives. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
npm run test:e2e -- e2e/live-checkout-recovery.spec.ts
npm run lint
npm run typecheck
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-45.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="ds-02"></a>

### DS-02 · Add demo owner catalog, setup, offers, and hypothetical campaign results

**Planned.** Implementation. Entry gates: DS-01, RS-09, RS-10, RS-16, RS-29. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

[Current roadmap](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#18-restaurant-service-implementation-tickets) · [Frozen shared definitions](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md) · [Draft graph/authority](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-plan.md#187-dependency-dag) · [Accepted RF-01 demo scope](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/demo/restaurant-sales-walkthrough.md)

**Do not start until:** RF-05 ticket synchronization/merge and DS-01, RS-09, RS-10, RS-16, RS-29 (all merged/verified); no live MSG91/SendGrid setup dependency. These are **merge/consumer prerequisites**, not proof that any target provider already exists. Each packet is independently scoped. Only the named source owners may implement it.

##### User-facing outcome and boundaries

Add demo owner catalog, setup, offers, and hypothetical campaign results. This is a **synthetic, private sales demonstration**, not a real restaurant order or marketing system. UI and API must visibly and consistently distinguish recorded local payment assertions from settlement, and hypothetical campaigns from actual delivery. No online payments, live customer messages, provider credentials, live staff role bypass, or new storage/service dependencies.

##### Exact file ownership

- CREATE `backend/app/live_demo_views.py`
- EDIT `backend/app/live_demo.py` **after DS-01**
- EDIT `backend/app/live_routes.py` **after DS-01**
- CREATE `backend/tests/test_live_demo_views.py`

All other code, migrations, CI, deployed settings and archived documentation are **read-only**. Source-owner reference handoffs must be serialized in the accepted graph. When dependent files do not yet exist or their contract differs, stop this packet and report `Needs Architect Decision: verified provider/component contract conflict` with exact evidence. Do not create duplicate modules.

##### Implementation steps and explicit outputs

1. Use the exact GET settings/menu/offers/setup/simulation-summary and PUT menu/{item_id}/availability contracts in the RF-01 overlay below, each with server-verified demo ownership
2. GET campaign simulation returns only owned frozen synthetic preview and the exact simulated-only response fields and zero actual_* values in the supplied example
3. Edit availability only after expected_catalog_version matches, then refresh guest menu without silently changing orders or prices already committed
4. Use the configured disabled/DEMO_ONLY reason and strictly hypothetical would_be_* counts, no Send button, no real financial report
5. No new real owner/staff endpoints, provider aliases, worker claims, credential lookup or outbound HTTP

##### Current shared wire, error and security contract (copied frozen source excerpt)

The exact maintained source is [restaurant-service-v1.md](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md). The following is an **execution snapshot**, not an independently editable contract definition. Recheck at builder handoff.

##### Shared wire, authorization and failure semantics
**Wire rules:** Backend `/v1/live` is exposed through `/api/orderly/live`; `...` in a staff route below means `/v1/live/staff/restaurants/{rid}`. JSON fields are snake_case; schema_version=1. UUID fields validate as UUID; restaurant IDs preserve existing TEXT IDs (1–100 characters). UTC timestamps are ISO8601 with offset. Strict integers only, never booleans/floats/strings for money/revisions. Extra mutation fields rejected. Money is integer INR paise, range0..2147483647; arithmetic overflow422 money_out_of_range. A missing nullable field is rejected unless an explicit default is stated. Body cap64KiB (provider event endpoint has explicit256KiB exception and does not traverse the browser gateway).

**Errors:** `{error:{code:string,message:string,fields:string[],request_id:string}}`. 401 staff_auth_required or guest_session_required;403 permission_denied;404 not_found for missing/foreign entity;409 version_conflict/cart_conflict/quote_changed/approval_stale/idempotency_conflict;422 invalid_input with exact field paths;429 rate_limited with Retry-After;503 storage_unavailable/identity_unavailable/pricing_unconfigured. Safe messages: sign in, no access, not found, changed since review, check highlighted fields, try later. No provider/raw SQL/token messages. On mutation502/503/504/network/invalid success, UI remains uncertain until original identity is reconciled; auth loss alone cannot prove no prior commit.

**Command protocol:** Every POST with Idempotency-Key uses a UUID, scope(restaurant_id,actor_kind,actor_id,key), SHA256 of canonical {operation, target, body} and saved result/status. operation is a server-defined command name; target contains the normalized restaurant ID and every path resource ID (order/campaign/payment as applicable); body is the validated request. Never hash the body alone. A reused key with a different operation or target returns409 idempotency_conflict without returning another resource’s saved result. Same operation, target and body replay the prior result before current-version/cart checks; any difference returns409 with no writes. Membership is rechecked even on replay. Replays never grant another actor access. Reads may retry; writes never auto-create a fresh key after uncertainty. PUT config changes use expected_version; conflicts return current version with safe current object. Command locks and business writes share one transaction. No external network call inside a database transaction.

**Authorization:** Guest actions use existing verified active HttpOnly cookie and allowed Origin. Staff actions use verified Clerk sub plus active local membership each time. owner may configure/menu/campaign/report/transition/pay/reverse; order_staff may read orders, transition and change availability only; cashier may read order/payment data and record full payment only. A path rid or QR is not authority. Every query/join uses restaurant key, including referenced objects. Public catalog contains no private fields. Demo authority is separate and cannot authorize live operations.

**Limits/config:** Operational safety bounds proposed for local/synthetic implementation: page25 max50, cursor512 chars, queue poll5s/stale15s, JWKS cache5min/fetch5s, transport10s, worker one recipient/lease30s/poll2s. These are engineering bounds, not measured capacity or provider quotas. Live U3 values may lower them; increasing limits requires measured evidence and updated tests. Restaurant writes default disabled; marketing sends default disabled. Live submit uses the existing guest10/60s and aggregate120/60s limiter plus restaurant120/60s in the same Redis counting pattern, configurable downward for pilot. Redis failure503 prevents writes; no fallback bypass.

**Compatibility:** New live-v1 paths/tables/storage keys coexist with mock-v1. Additive schema first; keep all historical snapshots/old migrations. Breaking contract change requires architect record, complete consumer list, fixtures, negative tests and DAG resequencing before merging. Browser generations prevent late reads from changing another selection. No responsive remount owns a separate write controller.

##### Consumed CON definitions (copied handoff snapshots)

##### CON-09 — Read and update restaurant branding and ordering hours

- **Provider / source-of-truth owner:** RS-09 (owner-api); source: **CREATE** `backend/app/live_settings.py`.
- **Consumers:** RS-10, RS-12, RS-16, RS-50.
- **Type:** schema/API/function/config boundary as specified below.
- **Inputs / outputs / constraints:** CON-09: owner GET/PUT /v1/live/staff/restaurants/{rid}/settings; PUT {expected_version,name,timezone:"Asia/Kolkata",hours:Hours,is_open,brand_label}->Settings. Strings 1–120 chars; brand_label max60; no uploaded assets. Ordering enabled is not editable here. Owner identity/invoice fields remain U1 gated.
- **Preconditions:** RS-01; RS-06; COMMON authorization and relevant DB constraints. No additional external decision for synthetic implementation.
- **Postconditions:** Sunday and midnight-boundary examples produce expected open/closed result.; Invalid timezone/overlap/blank name422 no writes.; Staff/cashier forbidden; concurrent owner edits one succeeds.
- **Errors:** COMMON status/envelope applies to HTTP; internal/CLI operations return typed safe failure/nonzero with no partial success. Packet failures below are mandatory.
- **Retry/idempotency:** COMMON command protocol for writes, versioned PUT for edits, bounded read retry. Read-only/artifact contracts have no side effect to deduplicate. Worker exceptions are explicitly stricter in CON33/34.
- **Ordering/concurrency:** RS-01; RS-06; database changes transactionally locked; UI reads generation-scoped. Shared-file serialization edges are gates, not new business APIs.
- **Security:** I02, I04, I09; COMMON actor/tenant rules; never accept browser role/price/provider secrets.
- **Lifecycle/version/compatibility:** live-v1 additive; preserve old mock paths. This source task alone changes contract shape.
- **Fixture/mock:** **CREATE** tests/fixtures/restaurant-service/v1.json entry `CON-09` in RS-01, including positive shape and each negative case above. External U3 fixtures may be placeholders marked blocked until provider evidence; they cannot certify live acceptance.
- **Freeze point:** RS-01 shared fixture plus RS-09 behavior/conformance checks, reviewed diff and recorded source SHA. For external gates require named input approval too.
- **Change protocol:** identify these consumers; update contract, fixtures, packet copies and DAG; rerun all consumer assertions before accepting a breaking change.
- **Verification:** python -m pytest backend/tests/test_live_settings.py; a future file is executable only after its owner creates it. Consumers assert input/output/error shape from fixture, never private provider internals.

##### CON-10 — Publish owner menu edits and staff availability edits

- **Provider / source-of-truth owner:** RS-10 (owner-api); source: **CREATE** `backend/app/live_menu.py`.
- **Consumers:** RS-12, RS-13, RS-51.
- **Type:** schema/API/function/config boundary as specified below.
- **Inputs / outputs / constraints:** CON-10: GET /v1/live/staff/restaurants/{rid}/menu ->Menu; owner PUT .../menu/{item_id} {expected_catalog_version,item:MenuItem}->Menu. order_staff/owner PUT .../menu/{item_id}/availability {expected_catalog_version,available:boolean}->Menu. Owner may create item with new UUID; no deletes, use available=false. Modifier price/availability follows existing ModifierGroup shape; unknown foreign item404.
- **Preconditions:** RS-01; RS-09; COMMON authorization and relevant DB constraints. No additional external decision for synthetic implementation.
- **Postconditions:** Owner price edit changes next quote but preserved receipt is byte-identical.; Order staff can disable item but cannot change price/modifiers.; Reject malformed min/max/default modifier rules; simultaneous edits produce409.
- **Errors:** COMMON status/envelope applies to HTTP; internal/CLI operations return typed safe failure/nonzero with no partial success. Packet failures below are mandatory.
- **Retry/idempotency:** COMMON command protocol for writes, versioned PUT for edits, bounded read retry. Read-only/artifact contracts have no side effect to deduplicate. Worker exceptions are explicitly stricter in CON33/34.
- **Ordering/concurrency:** RS-01; RS-09; database changes transactionally locked; UI reads generation-scoped. Shared-file serialization edges are gates, not new business APIs.
- **Security:** I02, I04, I09; COMMON actor/tenant rules; never accept browser role/price/provider secrets.
- **Lifecycle/version/compatibility:** live-v1 additive; preserve old mock paths. This source task alone changes contract shape.
- **Fixture/mock:** **CREATE** tests/fixtures/restaurant-service/v1.json entry `CON-10` in RS-01, including positive shape and each negative case above. External U3 fixtures may be placeholders marked blocked until provider evidence; they cannot certify live acceptance.
- **Freeze point:** RS-01 shared fixture plus RS-10 behavior/conformance checks, reviewed diff and recorded source SHA. For external gates require named input approval too.
- **Change protocol:** identify these consumers; update contract, fixtures, packet copies and DAG; rerun all consumer assertions before accepting a breaking change.
- **Verification:** python -m pytest backend/tests/test_live_menu.py; a future file is executable only after its owner creates it. Consumers assert input/output/error shape from fixture, never private provider internals.

##### CON-16 — Store owner-defined public promotion rules

- **Provider / source-of-truth owner:** RS-16 (promotions); source: **CREATE** `backend/migrations/012_live_promotions.sql`.
- **Implementation evidence:** Implementation and corrective PRs #121/#123/#125 integrated at `271519ce147784dff812579937abd4bb76834fa5` ([integrated CI 53281480446](https://github.com/anmolsansi/OrderlyApp/actions/runs/53281480446) 7/7); scoped synthetic provider acceptance COMPLETE following independent security review and the owner-authorized RS-16-only Graphify exception (not a Graphify PASS); CON-16 NOT FROZEN; downstream runtime dispatch not authorized. [Provider handoff](docs/qa/rs16-execution-and-handoff.md).
- **Consumers:** RS-17, RS-24, RS-27, RS-28, RS-66.
- **Type:** schema/API/function/config boundary as specified below.
- **Inputs / outputs / constraints:** CON-16: DB-D promotions; owner GET/PUT /v1/live/staff/restaurants/{rid}/offers/{id}. PUT {expected_version,code,starts_at,ends_at,min_subtotal_minor,percent_bps,max_discount_minor,max_redemptions,active}->Offer. GET .../offers returns {offers:Offer[]} sorted by starts_at descending then ID; bounded to 100 with opaque next_cursor or null and limit1–100 default50. PUT creates with expected_version=0 (201), edits require current version (200). Code normalized uppercase ASCII [A-Z0-9-]{3,32}; percent1–10000 basis points; dates UTC start<end; positive cap and max_redemptions. One rule per restaurant/code; public transferable code.
- **Preconditions:** RS-01; RS-09; RS-12; COMMON authorization and relevant DB constraints. No additional external decision for synthetic implementation.
- **Postconditions:** Same code allowed in different restaurants but not duplicated within one.; Invalid percentages/dates/caps422; stale version409.; Nonowner edit403 and foreign offer404.
- **Errors:** COMMON status/envelope applies to HTTP; internal/CLI operations return typed safe failure/nonzero with no partial success. Packet failures below are mandatory.
- **Retry/idempotency:** COMMON command protocol for writes, versioned PUT for edits, bounded read retry. Read-only/artifact contracts have no side effect to deduplicate. Worker exceptions are explicitly stricter in CON33/34.
- **Ordering/concurrency:** RS-01; RS-09; RS-12; database changes transactionally locked; UI reads generation-scoped. Shared-file serialization edges are gates, not new business APIs.
- **Security:** I02, I04, I07; COMMON actor/tenant rules; never accept browser role/price/provider secrets.
- **Lifecycle/version/compatibility:** live-v1 additive; preserve old mock paths. This source task alone changes contract shape.
- **Fixture/mock:** **CREATE** tests/fixtures/restaurant-service/v1.json entry `CON-16` in RS-01, including positive shape and each negative case above. External U3 fixtures may be placeholders marked blocked until provider evidence; they cannot certify live acceptance.
- **Freeze point:** RS-01 shared fixture plus RS-16 behavior/conformance checks, reviewed diff and recorded source SHA. For external gates require named input approval too.
- **Change protocol:** identify these consumers; update contract, fixtures, packet copies and DAG; rerun all consumer assertions before accepting a breaking change.
- **Verification:** python backend/scripts/migrate.py  # isolated test DATABASE_URL only; python -m pytest backend/tests/test_live_promotions.py; a future file is executable only after its owner creates it. Consumers assert input/output/error shape from fixture, never private provider internals.

##### CON-29 — Freeze and approve a bounded campaign preview

- **Provider / source-of-truth owner:** RS-29 (campaign-api); source: **CREATE** `backend/app/live_campaign_approval.py`.
- **Consumers:** RS-30, RS-53.
- **Type:** schema/API/function/config boundary as specified below.
- **Inputs / outputs / constraints:** CON-29: POST .../campaigns/{cid}/preview {expected_version}->Preview{preview_id,expires_at,recipient_count,estimated_cost_minor,currency:"INR",content_digest,offer_version,setup_ready}; POST .../approve +Idempotency-Key {expected_version,preview_id,max_cost_minor}->Approval. Preview expires after10min. Freeze distinct eligible contact IDs, channel, text, subject, offer version and conservative per-recipient cost bounds; never accept a client-supplied recipient list.
- **Preconditions:** RS-01; RS-28; RS-26; COMMON authorization and relevant DB constraints. No additional external decision for synthetic implementation.
- **Postconditions:** Consent withdrawal between preview/approval removes recipient; newly opted-in contact not added.; Cost increase/offer edit expires approval; budget below estimate422.; Replay approval key creates one snapshot/work set.
- **Errors:** COMMON status/envelope applies to HTTP; internal/CLI operations return typed safe failure/nonzero with no partial success. Packet failures below are mandatory.
- **Retry/idempotency:** COMMON command protocol for writes, versioned PUT for edits, bounded read retry. Read-only/artifact contracts have no side effect to deduplicate. Worker exceptions are explicitly stricter in CON33/34.
- **Ordering/concurrency:** RS-01; RS-28; RS-26; database changes transactionally locked; UI reads generation-scoped. Shared-file serialization edges are gates, not new business APIs.
- **Security:** I02, I03, I07, I08; COMMON actor/tenant rules; never accept browser role/price/provider secrets.
- **Lifecycle/version/compatibility:** live-v1 additive; preserve old mock paths. This source task alone changes contract shape.
- **Fixture/mock:** **CREATE** tests/fixtures/restaurant-service/v1.json entry `CON-29` in RS-01, including positive shape and each negative case above. External U3 fixtures may be placeholders marked blocked until provider evidence; they cannot certify live acceptance.
- **Freeze point:** RS-01 shared fixture plus RS-29 behavior/conformance checks, reviewed diff and recorded source SHA. For external gates require named input approval too.
- **Change protocol:** identify these consumers; update contract, fixtures, packet copies and DAG; rerun all consumer assertions before accepting a breaking change.
- **Verification:** python -m pytest backend/tests/test_live_campaign_approval.py; a future file is executable only after its owner creates it. Consumers assert input/output/error shape from fixture, never private provider internals.

##### CON-58 — Isolate synthetic role demos and deny all external side effects

- **Provider / source-of-truth owner:** RS-58 (demo); source: **CREATE** `backend/app/live_demo.py`.
- **Consumers:** RS-59, RS-60.
- **Type:** schema/API/function/config boundary as specified below.
- **Inputs / outputs / constraints:** CON-58: POST /v1/live/demo/session with {} and valid guest cookie returns201 {schema_version:1,restaurant_id:string,expires_at:UTC}; server records guest ownership in live_restaurants.demo_owner_id. Existing guest cookie is the capability, never a browser role or new bearer token. Scope expires with guest session. Dedicated /v1/live/demo/restaurants/{rid} prefix mirrors only GET orders, GET orders/{oid}, POST orders/{oid}/transitions, POST orders/{oid}/payments, POST orders/{oid}/payment-reversals, GET campaigns, POST campaigns, PUT campaigns/{cid}, POST campaigns/{cid}/preview and POST campaigns/{cid}/approve with identical staff DTOs and replay rules. Demo approval creates simulated outcomes only. Other methods/paths404. Customer paths retain normal guest checks and also require synthetic owner match. Gateway allowlist and typed client add only these paths in this ticket; same-origin checks apply. New copy of synthetic fixture per session; domain scope is server-resolved demo, never client boolean. Demo role commands may mutate only that copy; network transports and live activation denied regardless request/forged IDs. Reset/delete affects only demo scope; no paid state claims outside simulation.
- **Preconditions:** RS-01; RS-23; RS-37; RS-19; RS-07; RS-41; COMMON authorization and relevant DB constraints. No additional external decision for synthetic implementation.
- **Postconditions:** Two demos never see each other’s carts/orders/campaigns.; Forged live restaurant/actor/channel cannot send or access staff data.; DB/provider outage never falls back from live to demo success.
- **Errors:** COMMON status/envelope applies to HTTP; internal/CLI operations return typed safe failure/nonzero with no partial success. Packet failures below are mandatory.
- **Retry/idempotency:** COMMON command protocol for writes, versioned PUT for edits, bounded read retry. Read-only/artifact contracts have no side effect to deduplicate. Worker exceptions are explicitly stricter in CON33/34.
- **Ordering/concurrency:** RS-01; RS-23; RS-37; RS-19; RS-07; RS-41; database changes transactionally locked; UI reads generation-scoped. Shared-file serialization edges are gates, not new business APIs.
- **Security:** I01, I02, I06, I07; COMMON actor/tenant rules; never accept browser role/price/provider secrets.
- **Lifecycle/version/compatibility:** live-v1 additive; preserve old mock paths. This source task alone changes contract shape.
- **Fixture/mock:** **CREATE** tests/fixtures/restaurant-service/v1.json entry `CON-58` in RS-01, including positive shape and each negative case above. External U3 fixtures may be placeholders marked blocked until provider evidence; they cannot certify live acceptance.
- **Freeze point:** RS-01 shared fixture plus RS-58 behavior/conformance checks, reviewed diff and recorded source SHA. For external gates require named input approval too.
- **Change protocol:** identify these consumers; update contract, fixtures, packet copies and DAG; rerun all consumer assertions before accepting a breaking change.
- **Verification:** python -m pytest backend/tests/test_live_demo_isolation.py; npm run test -- tests/live-api.test.ts; a future file is executable only after its owner creates it. Consumers assert input/output/error shape from fixture, never private provider internals.

##### RF-01 demo-only exact extension (planning source copy)

Source of this proposed overlay is [RF-01 demo walkthrough](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/demo/restaurant-sales-walkthrough.md). This does not change frozen RS-01 shared shapes.

##### 4. Synthetic authority and exact route boundary

**Proposed server-side demo capability:** `POST /v1/live/demo/session` requires the same verified active HttpOnly guest cookie and exact Origin rules as existing guest actions, responds `201 {schema_version:1,restaurant_id,expires_at}`, and creates a new synthetic restaurant copy with `demo_owner_id` bound to that guest. Demo scope is looked up from the session and database. A caller-supplied `role`, `synthetic`, `demo`, `restaurant_id`, request header or URL alone has **no** authority. Separate browsers have separate restaurant copies. Unauthenticated demo access returns 401, another owner's tenant/order returns 404, and an attempted live staff action returns 401/403 even from a demo role screen.

**Approved demo staff command methods only:** `GET orders`, `GET orders/{oid}`, `POST orders/{oid}/transitions`, `POST orders/{oid}/payments`. A later full RS-58 can add `POST orders/{oid}/payment-reversals` behind its reviewed acceptance. The five-minute script does not require a reversal. Command keys follow C-A canonical `{operation,target,body}` fingerprinting and authorization-before-replay; uncertain writes reuse the **same key**, not a new one.

**Proposed owner read/edit expansion, subject to DS-02 review:**

| Method and demo-only suffix | Input | Output / failure |
|---|---|---|
| `GET settings` | None | CON-09 Settings snapshot. 404 wrong owner |
| `GET menu` | None | CON-10 Menu and catalog_version |
| `PUT menu/{item_id}/availability` | `{expected_catalog_version:int,available:boolean}` | Updated CON-10 Menu; 409 stale; 404 foreign item; 422 wrong types |
| `GET offers` | `limit=1..100` optional | CON-16 `{offers,next_cursor}`; no private marketing contacts |
| `GET setup` | None | `{schema_version:1,synthetic:true,provider_mode:"disabled",sms_ready:false,email_ready:false,reason_codes:["DEMO_ONLY"]}` |
| `GET simulation-summary` | None | `{schema_version:1,synthetic:true,submitted:int,completed:int,simulated_recorded_payment_minor:int,campaign_previews:int,actual_messages_sent:0,actual_revenue_minor:0}` |

All routes have the explicit prefix `/v1/live/demo/restaurants/{rid}/`, exact method/path allowlist in both server and gateway, and per-request demo-owner check. These are **additive proposals** for DS-02, not changes to the established real owner-staff routes. The same-owned UI controls receive a typed `demo` data adapter; they never call the live staff endpoint with a guest cookie. No query string may switch into demo authority.

**Reset:** a fresh `POST /v1/live/demo/session` creates a fresh scoped fixture. Old scope must no longer authorize the initiating guest, and resetting guest A cannot change B or a real tenant. An interrupted reset or uncertain POST remains an error/reconciliation state, not a silent fallback to the shared fixture. Historical real business records are never cascaded by demo reset.

##### 5. Marketing split and transport safety

**Scope comparison:**

| Feature | DEMO-SALES | Real restaurant service |
|---|---|---|
| Campaign draft and offer | Synthetic owner-owned data; reuse CON-16/28 | Real Clerk owner and restaurant-owned contacts |
| Audience preview | Synthetic eligible/suppressed test contacts, count only | Real consent, suppression, provider configuration, signed-off U3 |
| Approve | Stores only synthetic scenario state with replay protection | Frozen approval plus verified caps, budgets and queued recipient work |
| Results | **Would be eligible / queued / suppressed** scenario numbers, not delivery evidence | Authenticated MSG91/SendGrid send/callback/reconciliation states |
| Monetary claim | `actual_spend_minor=0`, `actual_revenue_minor=0`, simulated recorded cash/UPI assertion explicitly labeled | Real receipt and staff record, separate from settlement; no auto-confirmed payments |
| Provider transport | No worker claim, no SDK, no HTTP egress and **zero provider calls** | RS-30–37, separate U3 evidence, signed webhooks/budgets/uncertainty |

**Proposed `GET /v1/live/demo/restaurants/{rid}/campaigns/{cid}/simulation`:** only for a saved synthetic campaign and owned demo scope. Returns `200` with
```json
{
  "schema_version": 1,
  "synthetic": true,
  "restaurant_id": "r-demo-session-specific",
  "campaign_id": "00000000-0000-4000-8000-000000000001",
  "preview_id": "00000000-0000-4000-8000-000000000002",
  "scenario": {"would_be_eligible": 2, "would_be_queued": 2, "would_be_suppressed": 1},
  "actual_sent": 0,
  "actual_delivered": 0,
  "actual_spend_minor": 0,
  "label": "Simulation only. No messages sent.",
  "as_of": "2026-11-22T00:00:00Z"
}
```
Identifiers and counts are illustrative synthetic *test vectors*, not provider evidence. No real person or send target is permitted. Expired, edited or missing preview returns 409/404 with the common safe error envelope; a zero-eligible scenario returns all zero counts. A second read is deterministic and side-effect free. This read is **not** the RS-37 live reconciliation status or CON-38 live revenue summary.

**Negative proof:** inject an outbound HTTP/MSG91/SendGrid transport spy into demo tests. Assert zero constructed provider clients, network sends, worker claims, payment gateway operations, credential lookups or money movement from session creation through reset. A request that attempts `send`, `dispatch`, `retry` or a non-allowlisted demo method returns 404/403 and produces no durable outbox work. The worker, when implemented in RS-34, must reject synthetic restaurants at claim **and** immediately before transport. Fake email/SMS is never called “delivered.” Actual live launch continues to require full U3 consent, provider shape, cost caps and callbacks.

##### Verification and acceptance

1. 200 stable settings/menu/offers/setup response shapes and disabled provider mode
2. availability update increments correct synthetic catalog version; stale version 409, wrong types 422, foreign item 404
3. foreign/expired/edited campaign preview 404/409; empty audience returns all zero
4. scenario read deterministic, zero side effects and no real customer contact leakage
5. reset changes only caller's synthetic scope, no cross-tenant/real-tenant write

**Targeted command when implementation exists:**

```bash
python -m pytest backend/tests/test_live_demo_views.py -q
```

Run in an isolated test stack, using real PostgreSQL where DB effects are asserted and fake transport spies. Compare expected code/status/DTO plus durable rows. Do **not** mark these commands PASS from documentation existence. At integration time, verify A1–A9 applicable [cases](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/demo/restaurant-sales-walkthrough.md#10-uncertain-request-negative-paths-and-acceptance-evidence) and all existing mock checkout canaries. Keep actual command results and sanitized examples in the main task evidence. Never expose secrets or personal data in logs.

##### Failure behavior, security, release, and rollback

Every demo access is independently verified on the server. Unknown/foreign IDs return 404, missing guest identity 401, invalid schema 422, stale version or changed-key replay 409; outages 503/uncertain. A fake role/client flag is never authority. Do not auto-acknowledge uncertain writes. No real network inside DB transactions or synthetic demo flows. Deployment and DB migrations are **not owned here**. Keep the old mock flows intact. If zero-provider-egress, guest isolation or contract-compatible rollback fails, disable synthetic entry, preserve durable records and revert this packet instead of weakening auth or live release checks. DEMO-SALES needs separate end-to-end proof and **never** waives full RS-INT01–04/RS-64/65/RS-RELEASE and U1–U4.

**Definition of done:** source implementation on named SHA, narrow tests + negative cases + relevant regression, reviewed exact diff, docs updated, correct shared-file sequence, no new secret/real provider calls, integration acceptance recorded. The **documentation packet alone is not implementation completion**.

<a id="rf-04"></a>

### RF-04 · Rehearse manual service during outages without duplicate orders

**Planned.** Evidence / operations. Entry gates: RF-02, RS-19, RS-20, RS-45, RS-48. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

[Setup and baseline](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#02-establish-a-reproducible-local-baseline) · [Numbered checklist](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/ticket-execution-flow.md#run-rf-04) · [Repository context](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/repo_context.md)

**Prerequisites in the serial plan.** RF-02, RS-19, RS-20, RS-45, RS-48.

##### First check

Start with the hardest rehearsal: the digital order committed and the response was lost. Have the shift lead track the unresolved reference through manual service, recovery and handover. Count kitchen fulfilments and payment records.

Start in the owned test file where one is listed. For a document or rehearsal, use the named evidence artifact. Keep the first observation, then work through all acceptance cases below.

##### Assignment

**Owned file:** CREATE `docs/runbooks/restaurant-service-outage.md`. Inputs: current receipt/access APIs, checkout recovery, staff detail and existing rollback runbook. No offline write queue, automatic replay importer or new order-entry feature is introduced.

**Workflow:** when ordering becomes unavailable, staff directs new customers to the existing counter/waiter process. Record manual orders in the restaurant’s established system with a local reference and time; keep them separate from uncertain digital attempts. For a customer who already pressed submit, preserve the original key/body and available receipt/order ID. Staff searches authorized order records and uses the existing reconciliation path; a timeout, missing screen or one failed search is not proof that no order committed. Do not create a second digital attempt while the first is unresolved. If service must proceed manually, the shift lead records the linkage/uncertainty and checks it when service returns before treating any late digital result as another kitchen order. Never mark payment received solely because a customer or UI says submission succeeded.

**Acceptance/rehearsal:** simulate loss before submission, after server commit/before response, staff-browser disconnect and service recovery. For each, record who takes over, what the customer sees, where the reference is recorded and how staff avoids a second fulfilment/payment. Reconcile all unresolved references at shift handover; unresolved items have a named owner. Do not automatically import paper/manual orders or resend payment/campaign commands on recovery. Use synthetic records for committed evidence, with no personal data.

**Handoff:** RS-64/65 add the four scenario results and trained shift contact to their acceptance evidence. Missing working reconciliation blocks live service readiness; it must not be papered over by this runbook. Rollback returns to established manual service while retaining digital evidence for reconciliation. Any necessary UI change discovered in rehearsal becomes a separately scoped implementation ticket.

<a id="rs-34"></a>

### RS-34 · Dispatch claimed work and reconcile durable outcomes

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-33. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Simulate a worker crash after the fake provider may have accepted the message. Run recovery and inspect the transport call count and retained reservation.

**Owned files / complete allowed change list**
- EDIT `backend/app/campaign_worker.py` after **CREATE** by RS-33 — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_campaign_dispatch.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-34: dispatch(delivery_id,claim_token) calls exactly one channel adapter for valid lease. Persist accepted/provider ID or uncertain after network. Only explicit safely_not_sent may retry, max3 attempts with30s/120s/600s backoff; any unknown result stops retries. Retain cost reservation for accepted/uncertain; release only proven no-send. Crash after request before persistence becomes uncertain.

**Worked verification for a new implementer — RS-34**

- **Arrange:** Prepare one valid claim/token and fake channel adapter with hooks before send, after acceptance and before result persistence.
- **Act and assert the accepted path:** Dispatch once and persist under token/version guard. Explicit proven safely_not_sent alone may use bounded scheduled retries; accepted/uncertain retains reservation.
- **Act and assert the failure path:** Crash after request or expire lease, then restart. State stays uncertain, no second provider call; late result cannot overwrite newer evidence. Budget exhaustion stops future work visibly.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Recheck claim token/current config and suppression immediately before call; define in-flight boundary and expose pause as stops future dispatch, not cancellation of accepted sends.
2. Write result/event under claim/version guard; late worker cannot overwrite newer terminal evidence.
3. On process restart mark expired claimed as uncertain; never infer not-sent from missing ID.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Crash before claim, after claim, during request and after acceptance produce defined states. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Ambiguous timeout yields one call, no blind retry. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Budget exhaustion pauses remaining work visibly; duplicate result write idempotent. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_campaign_dispatch.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-34.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-46"></a>

### RS-46 · Show receipt/status and separate optional marketing opt-in

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-19, RS-25, RS-45. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Open an authorized receipt, leave marketing unchecked and refresh. Show status remains available and no consent call was made.

**Owned files / complete allowed change list**
- **CREATE** `app/r/[restaurantId]/orders/[orderId]/page.tsx` — only the bounded outcome in this packet.
- **CREATE** `app/components/MarketingConsent.tsx` — only the bounded outcome in this packet.
- **CREATE** `e2e/live-order-status.spec.ts` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-46: status page reads CON-19 and separates Submitted/Accepted/etc from Unpaid/Paid. Refresh button obtains latest state; receipt totals fixed. MarketingConsent has separate unchecked SMS/email boxes, displayed approved notice, channel destination and explicit Save preference; consent failure never invalidates order.404 does not reveal foreign receipt.

**Worked verification for a new implementer — RS-46**

- **Arrange:** Use immutable accepted receipt, current operational/payment states and approved optional channel notice.
- **Act and assert the accepted path:** Refresh current status without recalculating receipt; explicitly save one checked channel preference independently of order state.
- **Act and assert the failure path:** Read failure shows stale last-known state or initial unavailable appropriately. Consent failure leaves receipt intact; foreign404 discloses nothing and boxes start unchecked.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Render exact immutable receipt plus safe current status/rejection reason.
2. Render last-known status with stale warning after read failure; distinguish first-load error.
3. Only submit opt-in for explicitly checked channel with approved notice; keep fields independent of order submission.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Submitted never labeled accepted; Completed may be Unpaid. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Receipt remains same after menu edit/payment reversal. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Unchecked opt-in produces no request; denied consent save does not clear receipt. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
npm run test:e2e -- e2e/live-order-status.spec.ts
npm run lint
npm run typecheck
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-46.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-49"></a>

### RS-49 · Record payment and reversal through explicit inline forms

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-22, RS-23, RS-48. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Record the full payment, reopen the detail, and use the separate reversal form with an authorized role. Compare displayed payment state with server history.

**Owned files / complete allowed change list**
- **CREATE** `app/components/StaffPaymentForm.tsx` — only the bounded outcome in this packet.
- EDIT `app/components/StaffOrderDetail.tsx` after **CREATE** by RS-48 — only the bounded outcome in this packet.
- **CREATE** `e2e/live-staff-payment.spec.ts` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-49: inline full receipt amount/currency plus required method, single Record payment received button. Saving label until confirmed. Owner reversal requires reason and original payment selection; settlement task visible for paid cancelled orders. Same persistent action identity as CON-48; no confirmation modal, partial amount or online payment.

**Worked verification for a new implementer — RS-49**

- **Arrange:** Use unpaid receipt, owner/cashier/order_staff roles and a paid-cancelled order requiring settlement.
- **Act and assert the accepted path:** Cashier records full displayed receipt amount/method; owner reverses original payment with reason. Show Paid only after confirmed response and keep events independent of order completion.
- **Act and assert the failure path:** Lost response retains CON-48 action identity and blocks another payment. Definite field error retains inputs/focus links; order_staff cannot pay and cashier cannot reverse.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Show controls by role but treat server role result as authority.
2. Keep input on definite error; field-linked summary; uncertain disables alternative payment attempt.
3. Display Paid only after confirmed response; owner reason explains external correction/refund.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Double click and lost response create one payment event. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Order_staff cannot access payment action; cashier cannot reverse. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Completed-unpaid and cancelled-paid display distinct correct states. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
npm run test:e2e -- e2e/live-staff-payment.spec.ts
npm run lint
npm run typecheck
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-49.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="ds-03"></a>

### DS-03 · Add exact allowlisted same-origin demo routes and a typed client

**Planned.** Implementation. Entry gates: DS-02, RS-07, RS-41. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

[Current roadmap](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#18-restaurant-service-implementation-tickets) · [Frozen shared definitions](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md) · [Draft graph/authority](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-plan.md#187-dependency-dag) · [Accepted RF-01 demo scope](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/demo/restaurant-sales-walkthrough.md)

**Do not start until:** RF-05 ticket synchronization/merge and DS-02, RS-07, RS-41 (all merged/verified); must serialize gateway/client/test with later RS-58. These are **merge/consumer prerequisites**, not proof that any target provider already exists. Each packet is independently scoped. Only the named source owners may implement it.

##### User-facing outcome and boundaries

Add exact allowlisted same-origin demo routes and a typed client. This is a **synthetic, private sales demonstration**, not a real restaurant order or marketing system. UI and API must visibly and consistently distinguish recorded local payment assertions from settlement, and hypothetical campaigns from actual delivery. No online payments, live customer messages, provider credentials, live staff role bypass, or new storage/service dependencies.

##### Exact file ownership

- EDIT `app/api/orderly/[...path]/route.ts` **after RS-07**
- EDIT `lib/live-api.ts` **after RS-41**
- EDIT `tests/live-api.test.ts` **after RS-41**

All other code, migrations, CI, deployed settings and archived documentation are **read-only**. Source-owner reference handoffs must be serialized in the accepted graph. When dependent files do not yet exist or their contract differs, stop this packet and report `Needs Architect Decision: verified provider/component contract conflict` with exact evidence. Do not create duplicate modules.

##### Implementation steps and explicit outputs

1. Allow only exact RF-01 demo GET/POST/PUT method and path pairs, including session, scoped orders/command operations, owner reads and versioned availability, campaigns and simulation reads; no wildcard reverse proxy
2. Keep fixed server upstream, exact Origin verification, 64 KiB body cap, bounded timeout, safe headers and credential/cookie handling; never forward a browser-provided role or synthetic flag as authority
3. Create a typed demo adapter with exact shared DTOs plus proposed demo-only status/setup/simulation shapes; keep live Clerk-protected adapter separate
4. Transport failures, network timeout or malformed success return typed uncertainty/retryable read states. Mutations never retry under a new idempotency key and failures never fall back to local fixtures
5. Reject /send, /dispatch, /retry, undocumented /reversals or provider event routes; do not add real transport access

##### Current shared wire, error and security contract (copied frozen source excerpt)

The exact maintained source is [restaurant-service-v1.md](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md). The following is an **execution snapshot**, not an independently editable contract definition. Recheck at builder handoff.

##### Shared wire, authorization and failure semantics
**Wire rules:** Backend `/v1/live` is exposed through `/api/orderly/live`; `...` in a staff route below means `/v1/live/staff/restaurants/{rid}`. JSON fields are snake_case; schema_version=1. UUID fields validate as UUID; restaurant IDs preserve existing TEXT IDs (1–100 characters). UTC timestamps are ISO8601 with offset. Strict integers only, never booleans/floats/strings for money/revisions. Extra mutation fields rejected. Money is integer INR paise, range0..2147483647; arithmetic overflow422 money_out_of_range. A missing nullable field is rejected unless an explicit default is stated. Body cap64KiB (provider event endpoint has explicit256KiB exception and does not traverse the browser gateway).

**Errors:** `{error:{code:string,message:string,fields:string[],request_id:string}}`. 401 staff_auth_required or guest_session_required;403 permission_denied;404 not_found for missing/foreign entity;409 version_conflict/cart_conflict/quote_changed/approval_stale/idempotency_conflict;422 invalid_input with exact field paths;429 rate_limited with Retry-After;503 storage_unavailable/identity_unavailable/pricing_unconfigured. Safe messages: sign in, no access, not found, changed since review, check highlighted fields, try later. No provider/raw SQL/token messages. On mutation502/503/504/network/invalid success, UI remains uncertain until original identity is reconciled; auth loss alone cannot prove no prior commit.

**Command protocol:** Every POST with Idempotency-Key uses a UUID, scope(restaurant_id,actor_kind,actor_id,key), SHA256 of canonical {operation, target, body} and saved result/status. operation is a server-defined command name; target contains the normalized restaurant ID and every path resource ID (order/campaign/payment as applicable); body is the validated request. Never hash the body alone. A reused key with a different operation or target returns409 idempotency_conflict without returning another resource’s saved result. Same operation, target and body replay the prior result before current-version/cart checks; any difference returns409 with no writes. Membership is rechecked even on replay. Replays never grant another actor access. Reads may retry; writes never auto-create a fresh key after uncertainty. PUT config changes use expected_version; conflicts return current version with safe current object. Command locks and business writes share one transaction. No external network call inside a database transaction.

**Authorization:** Guest actions use existing verified active HttpOnly cookie and allowed Origin. Staff actions use verified Clerk sub plus active local membership each time. owner may configure/menu/campaign/report/transition/pay/reverse; order_staff may read orders, transition and change availability only; cashier may read order/payment data and record full payment only. A path rid or QR is not authority. Every query/join uses restaurant key, including referenced objects. Public catalog contains no private fields. Demo authority is separate and cannot authorize live operations.

**Limits/config:** Operational safety bounds proposed for local/synthetic implementation: page25 max50, cursor512 chars, queue poll5s/stale15s, JWKS cache5min/fetch5s, transport10s, worker one recipient/lease30s/poll2s. These are engineering bounds, not measured capacity or provider quotas. Live U3 values may lower them; increasing limits requires measured evidence and updated tests. Restaurant writes default disabled; marketing sends default disabled. Live submit uses the existing guest10/60s and aggregate120/60s limiter plus restaurant120/60s in the same Redis counting pattern, configurable downward for pilot. Redis failure503 prevents writes; no fallback bypass.

**Compatibility:** New live-v1 paths/tables/storage keys coexist with mock-v1. Additive schema first; keep all historical snapshots/old migrations. Breaking contract change requires architect record, complete consumer list, fixtures, negative tests and DAG resequencing before merging. Browser generations prevent late reads from changing another selection. No responsive remount owns a separate write controller.

##### Consumed CON definitions (copied handoff snapshots)

##### CON-07 — Extend the same-origin gateway for explicit live routes

- **Provider / source-of-truth owner:** RS-07 (gateway); source: EDIT `app/api/orderly/[...path]/route.ts`.
- **Consumers:** RS-08, RS-41, RS-58.
- **Type:** schema/API/function/config boundary as specified below.
- **Inputs / outputs / constraints:** CON-07: /api/orderly/live/* maps only the route/method pairs in LIVE ROUTES to fixed /v1/live/*. Forward Authorization only for staff routes, guest cookie for guest routes, Idempotency-Key only for command routes. Forward only documented query keys. Existing 64 KiB cap, origin validation, timeout, no-store and no redirects remain.
- **Preconditions:** RS-01; RS-06; COMMON authorization and relevant DB constraints. No additional external decision for synthetic implementation.
- **Postconditions:** Unknown path/method fails404 without upstream call.; Foreign origin/oversized body rejected; timeout returns504 and does not claim non-commit.; Mock routes keep the same allowlist behavior; Authorization is absent from catalog/guest forwarding.
- **Errors:** COMMON status/envelope applies to HTTP; internal/CLI operations return typed safe failure/nonzero with no partial success. Packet failures below are mandatory.
- **Retry/idempotency:** COMMON command protocol for writes, versioned PUT for edits, bounded read retry. Read-only/artifact contracts have no side effect to deduplicate. Worker exceptions are explicitly stricter in CON33/34.
- **Ordering/concurrency:** RS-01; RS-06; database changes transactionally locked; UI reads generation-scoped. Shared-file serialization edges are gates, not new business APIs.
- **Security:** I02, I03, I06; COMMON actor/tenant rules; never accept browser role/price/provider secrets.
- **Lifecycle/version/compatibility:** live-v1 additive; preserve old mock paths. This source task alone changes contract shape.
- **Fixture/mock:** **CREATE** tests/fixtures/restaurant-service/v1.json entry `CON-07` in RS-01, including positive shape and each negative case above. External U3 fixtures may be placeholders marked blocked until provider evidence; they cannot certify live acceptance.
- **Freeze point:** RS-01 shared fixture plus RS-07 behavior/conformance checks, reviewed diff and recorded source SHA. For external gates require named input approval too.
- **Change protocol:** identify these consumers; update contract, fixtures, packet copies and DAG; rerun all consumer assertions before accepting a breaking change.
- **Verification:** npm run test -- tests/gateway.test.ts; a future file is executable only after its owner creates it. Consumers assert input/output/error shape from fixture, never private provider internals.

##### CON-41 — Create a typed live API adapter with safe uncertainty

- **Provider / source-of-truth owner:** RS-41 (client); source: **CREATE** `lib/live-api.ts`.
- **Consumers:** RS-42, RS-44, RS-47, RS-50, RS-51, RS-52, RS-58, RS-66.
- **Type:** schema/API/function/config boundary as specified below.
- **Inputs / outputs / constraints:** CON-41: browser live adapter explicitly maps snake_case live-v1 DTOs to camelCase types; Result<T>={ok:true,data:T}|{ok:false,error:{code,message,fields,kind:definitive|uncertain}}. Mutation network/5xx/malformed success ->uncertain. 4xx business response definitive only when server guarantees no commit; identity loss does not prove prior request failed. Fetch same-origin gateway, never provider URLs.
- **Preconditions:** RS-07; RS-01; COMMON authorization and relevant DB constraints. No additional external decision for synthetic implementation.
- **Postconditions:** Valid live receipt accepted; wrong schema/missing amount classified uncertain after submit.; 404/409 bodies preserve safe structured fields.; Gateway502/504 and abort after send never create fresh action key.
- **Errors:** COMMON status/envelope applies to HTTP; internal/CLI operations return typed safe failure/nonzero with no partial success. Packet failures below are mandatory.
- **Retry/idempotency:** COMMON command protocol for writes, versioned PUT for edits, bounded read retry. Read-only/artifact contracts have no side effect to deduplicate. Worker exceptions are explicitly stricter in CON33/34.
- **Ordering/concurrency:** RS-07; RS-01; database changes transactionally locked; UI reads generation-scoped. Shared-file serialization edges are gates, not new business APIs.
- **Security:** I01, I02, I03, I04; COMMON actor/tenant rules; never accept browser role/price/provider secrets.
- **Lifecycle/version/compatibility:** live-v1 additive; preserve old mock paths. This source task alone changes contract shape.
- **Fixture/mock:** **CREATE** tests/fixtures/restaurant-service/v1.json entry `CON-41` in RS-01, including positive shape and each negative case above. External U3 fixtures may be placeholders marked blocked until provider evidence; they cannot certify live acceptance.
- **Freeze point:** RS-01 shared fixture plus RS-41 behavior/conformance checks, reviewed diff and recorded source SHA. For external gates require named input approval too.
- **Change protocol:** identify these consumers; update contract, fixtures, packet copies and DAG; rerun all consumer assertions before accepting a breaking change.
- **Verification:** npm run test -- tests/live-api.test.ts; a future file is executable only after its owner creates it. Consumers assert input/output/error shape from fixture, never private provider internals.

##### CON-58 — Isolate synthetic role demos and deny all external side effects

- **Provider / source-of-truth owner:** RS-58 (demo); source: **CREATE** `backend/app/live_demo.py`.
- **Consumers:** RS-59, RS-60.
- **Type:** schema/API/function/config boundary as specified below.
- **Inputs / outputs / constraints:** CON-58: POST /v1/live/demo/session with {} and valid guest cookie returns201 {schema_version:1,restaurant_id:string,expires_at:UTC}; server records guest ownership in live_restaurants.demo_owner_id. Existing guest cookie is the capability, never a browser role or new bearer token. Scope expires with guest session. Dedicated /v1/live/demo/restaurants/{rid} prefix mirrors only GET orders, GET orders/{oid}, POST orders/{oid}/transitions, POST orders/{oid}/payments, POST orders/{oid}/payment-reversals, GET campaigns, POST campaigns, PUT campaigns/{cid}, POST campaigns/{cid}/preview and POST campaigns/{cid}/approve with identical staff DTOs and replay rules. Demo approval creates simulated outcomes only. Other methods/paths404. Customer paths retain normal guest checks and also require synthetic owner match. Gateway allowlist and typed client add only these paths in this ticket; same-origin checks apply. New copy of synthetic fixture per session; domain scope is server-resolved demo, never client boolean. Demo role commands may mutate only that copy; network transports and live activation denied regardless request/forged IDs. Reset/delete affects only demo scope; no paid state claims outside simulation.
- **Preconditions:** RS-01; RS-23; RS-37; RS-19; RS-07; RS-41; COMMON authorization and relevant DB constraints. No additional external decision for synthetic implementation.
- **Postconditions:** Two demos never see each other’s carts/orders/campaigns.; Forged live restaurant/actor/channel cannot send or access staff data.; DB/provider outage never falls back from live to demo success.
- **Errors:** COMMON status/envelope applies to HTTP; internal/CLI operations return typed safe failure/nonzero with no partial success. Packet failures below are mandatory.
- **Retry/idempotency:** COMMON command protocol for writes, versioned PUT for edits, bounded read retry. Read-only/artifact contracts have no side effect to deduplicate. Worker exceptions are explicitly stricter in CON33/34.
- **Ordering/concurrency:** RS-01; RS-23; RS-37; RS-19; RS-07; RS-41; database changes transactionally locked; UI reads generation-scoped. Shared-file serialization edges are gates, not new business APIs.
- **Security:** I01, I02, I06, I07; COMMON actor/tenant rules; never accept browser role/price/provider secrets.
- **Lifecycle/version/compatibility:** live-v1 additive; preserve old mock paths. This source task alone changes contract shape.
- **Fixture/mock:** **CREATE** tests/fixtures/restaurant-service/v1.json entry `CON-58` in RS-01, including positive shape and each negative case above. External U3 fixtures may be placeholders marked blocked until provider evidence; they cannot certify live acceptance.
- **Freeze point:** RS-01 shared fixture plus RS-58 behavior/conformance checks, reviewed diff and recorded source SHA. For external gates require named input approval too.
- **Change protocol:** identify these consumers; update contract, fixtures, packet copies and DAG; rerun all consumer assertions before accepting a breaking change.
- **Verification:** python -m pytest backend/tests/test_live_demo_isolation.py; npm run test -- tests/live-api.test.ts; a future file is executable only after its owner creates it. Consumers assert input/output/error shape from fixture, never private provider internals.

##### RF-01 demo-only exact extension (planning source copy)

Source of this proposed overlay is [RF-01 demo walkthrough](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/demo/restaurant-sales-walkthrough.md). This does not change frozen RS-01 shared shapes.

##### 3. Four-capability inventory with exact owners

The following routes are **planned** under the frozen draft contract. Browser calls to `/v1/live/...` traverse the existing same-origin `/api/orderly/live/...` gateway **only after RS-07 explicitly allows the method and path**. No wildcard proxy is authorized.

| Walkthrough capability | Planned API / route | Actor and fixture | Source owner and preconditions |
|---|---|---|---|
| Create private demo | `POST /v1/live/demo/session` `{}` | Active guest cookie; new copy of `r-demo` for this guest | DS-01, extracting CON-58 isolation from RS-58; RS-01, RS-07, RS-19 |
| Guest menu | `GET /v1/live/restaurants/{rid}/menu`; page `/r/{rid}` | Same demo guest/session, `i-one`, catalog version | RS-13, RS-42, DS-01 guest synthetic ownership check |
| Edit cart | `GET/PUT /v1/live/restaurants/{rid}/cart`; page `/r/{rid}/basket` | Guest + restaurant; revision 0/1 | RS-14, RS-43 |
| Quote/order | `POST /v1/live/restaurants/{rid}/quote`, `POST /v1/live/restaurants/{rid}/orders`; page `/r/{rid}/checkout` | Guest, quote digest, UUID key, synthetic INR paise | RS-15/17/18, RS-44, RS-INT01 |
| Receipt and uncertainty | `GET /v1/live/restaurants/{rid}/orders/{oid}`; `/r/{rid}/orders/{oid}` and `/r/{rid}/recovery` | Original guest only | RS-19, RS-45/46 |
| Staff queue/detail | `GET /v1/live/demo/restaurants/{rid}/orders[/{oid}]` | Demo guest's scoped role screen, never Clerk staff role | DS-01 CON-58 slice, RS-20/47/48 |
| Staff transitions | `POST /v1/live/demo/restaurants/{rid}/orders/{oid}/transitions` | Same synthetic restaurant/order; versioned command | RS-21, DS-01, RS-48 |
| Record payment | `POST /v1/live/demo/restaurants/{rid}/orders/{oid}/payments` | Same demo owner scope; **recorded assertion**, not bank settlement | RS-22, DS-01, RS-49 |
| Owner settings/menu | Demo-only `GET .../settings`, `GET .../menu`, `PUT .../menu/{item_id}/availability` | Demo owner capability derived server-side; never live settings route | DS-02; reuse RS-09/10/51 domain and visual controls |
| Offer read | Demo-only `GET .../offers` | Synthetic offer scoped to `r-demo` copy | DS-02, RS-16/66 |
| Marketing draft/preview | Demo-only `GET/POST .../campaigns`, `GET/PUT .../campaigns/{cid}`, `POST .../campaigns/{cid}/preview`, `POST .../campaigns/{cid}/approve` | Synthetic contacts/offer; preview uses frozen snapshot | DS-01 CON-58 slice, RS-24/26/27/28/29, RS-52/53 |
| Marketing setup/results/summary | Demo-only `GET .../setup`, `GET .../campaigns/{cid}/simulation`, `GET .../simulation-summary` | Synthetic and labeled hypothetical data only | DS-02. **Missing in CON-58/59: must not invent a live equivalent** |
| Voice and reviewed add | Browser speech/typed text; selected-catalog proposal; same revisioned cart PUT | Current demo restaurant/catalog, no LLM/automatic side effect | RS-55/56/57, reused RS-42/43 |
| Demo navigation/reset | `/demo`, `/demo/{rid}/staff`, `/demo/{rid}/owner`, reset via fresh `POST /v1/live/demo/session` | Original guest cookie, new isolated tenant/fixtures | DS-03/04, RS-59 later conformance |

`...` in the **demo** rows means `/v1/live/demo/restaurants/{rid}`, not the real Clerk-protected `/v1/live/staff/restaurants/{rid}`. An actual staff page must **not** accept a demo guest as authorization. Browser-visible role labels are presentation only.

**Minimum fixture consumers:** `r-demo` restaurant/menu/table (DB-A), `g-one` guest nonce scope (DB-B), item `i-one` and modifier prices, 0→1 cart revision, deterministic INR-paise quote/receipt/order, synthetic contacts including one suppressed channel, one transferable offer, draft campaign with version/preview ID, and stable test timestamps. All demo records are copied into a distinct scope per guest. Do not reuse a shared fixture row as the writable authority.

##### 4. Synthetic authority and exact route boundary

**Proposed server-side demo capability:** `POST /v1/live/demo/session` requires the same verified active HttpOnly guest cookie and exact Origin rules as existing guest actions, responds `201 {schema_version:1,restaurant_id,expires_at}`, and creates a new synthetic restaurant copy with `demo_owner_id` bound to that guest. Demo scope is looked up from the session and database. A caller-supplied `role`, `synthetic`, `demo`, `restaurant_id`, request header or URL alone has **no** authority. Separate browsers have separate restaurant copies. Unauthenticated demo access returns 401, another owner's tenant/order returns 404, and an attempted live staff action returns 401/403 even from a demo role screen.

**Approved demo staff command methods only:** `GET orders`, `GET orders/{oid}`, `POST orders/{oid}/transitions`, `POST orders/{oid}/payments`. A later full RS-58 can add `POST orders/{oid}/payment-reversals` behind its reviewed acceptance. The five-minute script does not require a reversal. Command keys follow C-A canonical `{operation,target,body}` fingerprinting and authorization-before-replay; uncertain writes reuse the **same key**, not a new one.

**Proposed owner read/edit expansion, subject to DS-02 review:**

| Method and demo-only suffix | Input | Output / failure |
|---|---|---|
| `GET settings` | None | CON-09 Settings snapshot. 404 wrong owner |
| `GET menu` | None | CON-10 Menu and catalog_version |
| `PUT menu/{item_id}/availability` | `{expected_catalog_version:int,available:boolean}` | Updated CON-10 Menu; 409 stale; 404 foreign item; 422 wrong types |
| `GET offers` | `limit=1..100` optional | CON-16 `{offers,next_cursor}`; no private marketing contacts |
| `GET setup` | None | `{schema_version:1,synthetic:true,provider_mode:"disabled",sms_ready:false,email_ready:false,reason_codes:["DEMO_ONLY"]}` |
| `GET simulation-summary` | None | `{schema_version:1,synthetic:true,submitted:int,completed:int,simulated_recorded_payment_minor:int,campaign_previews:int,actual_messages_sent:0,actual_revenue_minor:0}` |

All routes have the explicit prefix `/v1/live/demo/restaurants/{rid}/`, exact method/path allowlist in both server and gateway, and per-request demo-owner check. These are **additive proposals** for DS-02, not changes to the established real owner-staff routes. The same-owned UI controls receive a typed `demo` data adapter; they never call the live staff endpoint with a guest cookie. No query string may switch into demo authority.

**Reset:** a fresh `POST /v1/live/demo/session` creates a fresh scoped fixture. Old scope must no longer authorize the initiating guest, and resetting guest A cannot change B or a real tenant. An interrupted reset or uncertain POST remains an error/reconciliation state, not a silent fallback to the shared fixture. Historical real business records are never cascaded by demo reset.

##### Verification and acceptance

1. exact accepted route and method allowlist enumerated by table, all wrong methods and child suffixes denied
2. missing/wrong origin denied, oversize body denied, 503/timeout surfaced with original key and safe error
3. cookie/header forwarding and response envelope exact, no session leakage or browser role trust
4. foreign demo resource produces 404, live staff route with demo identity denied
5. no broad /v1/live fallback or credential exposure

**Targeted command when implementation exists:**

```bash
npm run test -- tests/live-api.test.ts
```

Run in an isolated test stack, using real PostgreSQL where DB effects are asserted and fake transport spies. Compare expected code/status/DTO plus durable rows. Do **not** mark these commands PASS from documentation existence. At integration time, verify A1–A9 applicable [cases](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/demo/restaurant-sales-walkthrough.md#10-uncertain-request-negative-paths-and-acceptance-evidence) and all existing mock checkout canaries. Keep actual command results and sanitized examples in the main task evidence. Never expose secrets or personal data in logs.

##### Failure behavior, security, release, and rollback

Every demo access is independently verified on the server. Unknown/foreign IDs return 404, missing guest identity 401, invalid schema 422, stale version or changed-key replay 409; outages 503/uncertain. A fake role/client flag is never authority. Do not auto-acknowledge uncertain writes. No real network inside DB transactions or synthetic demo flows. Deployment and DB migrations are **not owned here**. Keep the old mock flows intact. If zero-provider-egress, guest isolation or contract-compatible rollback fails, disable synthetic entry, preserve durable records and revert this packet instead of weakening auth or live release checks. DEMO-SALES needs separate end-to-end proof and **never** waives full RS-INT01–04/RS-64/65/RS-RELEASE and U1–U4.

**Definition of done:** source implementation on named SHA, narrow tests + negative cases + relevant regression, reviewed exact diff, docs updated, correct shared-file sequence, no new secret/real provider calls, integration acceptance recorded. The **documentation packet alone is not implementation completion**.

<a id="rs-35"></a>

### RS-35 · Authenticate and reduce SendGrid event callbacks

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-25, RS-34. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Feed the test receiver one signed synthetic callback twice. Verify one effective delivery update. Change the payload without resigning it and verify no further update.

**Owned files / complete allowed change list**
- **CREATE** `backend/app/sendgrid_events.py` — only the bounded outcome in this packet.
- EDIT `backend/app/main.py` — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_sendgrid_events.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-35: POST /v1/live/webhooks/sendgrid/{account_alias}; verify signed raw body/timestamp with pinned account public key before JSON parse. Limit body256KiB and events100; dedupe sg_event_id within account. Map correlated accepted/delivered/bounce/dropped/spamreport/unsubscribe events; bounce/complaint/unsubscribe suppress channel. Delivery history append-only; duplicate/out-of-order event cannot resurrect suppressed eligibility.

**Worked verification for a new implementer — RS-35**

- **Arrange:** Use synthetic signed raw SendGrid event bytes, pinned test public key/account alias and a correlated delivery; preserve original byte representation.
- **Act and assert the accepted path:** Verify signature before parse; process delivered/bounce/unsubscribe and dedupe identical sg_event_id in that account.
- **Act and assert the failure path:** Alter one byte/signature, exceed body/event cap or send unknown correlation. No arbitrary delivery update; out-of-order delivered cannot reverse channel suppression.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Use provider-supported verifier or cryptography primitive from vetted dependency, not custom signature math.
2. Bind account_alias to restaurant config and local delivery custom arg/provider correlation.
3. Unknown event correlation is stored as safe unmatched counter, never applied to arbitrary receipt/contact.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Forged signature/wrong account/modified raw body401 no writes. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Duplicate event produces one reduction; delayed processed cannot downgrade delivered. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Complaint suppresses future email even after later delivered event. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_sendgrid_events.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-35.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-36"></a>

### RS-36 · Reconcile SMS delivery using authenticated provider evidence

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-34. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Start with an uncertain SMS attempt. Supply an unauthenticated delivery report and verify the reservation stays held. Use authenticated fixture evidence for the positive case.

**Owned files / complete allowed change list**
- **CREATE** `backend/app/msg91_events.py` — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_msg91_events.py` — behavior/negative assertion ownership.
- **CREATE** `docs/restaurant-service/msg91-evidence.md` — only the bounded outcome in this packet.

**Contract produced / API or component boundary**
CON-36: reconcile_sms(config,provider_id,delivery_id)->DeliveryResult. No unauthenticated webhook may mark delivered or release a cost reservation. U3 must supply supported authenticated status lookup or verified signed callback contract and exact fixture. Until then adapter can be tested against fixture but SMS live activation stays blocked; uncertain sends remain uncertain.

**Worked verification for a new implementer — RS-36**

- **Arrange:** Receive U3 authenticated status/signature capability and redacted fixture; if absent, mark live reconciliation BLOCKED.
- **Act and assert the accepted path:** Use a fake authenticated lookup/callback with exact delivery/provider/account correlation and append verified evidence idempotently.
- **Act and assert the failure path:** Unauthenticated hint, foreign account or unknown correlation cannot mark delivered/release reserved cost. With no verified evidence, uncertain remains uncertain.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Investigate selected MSG91 account product and document exact authenticated correlation/status operation without secrets.
2. If callbacks lack verifiable authenticity, treat them only as hints to authenticated lookup; never trust source URL obscurity.
3. Reduce statuses idempotently and keep append-only evidence; escalate if no safe reconciliation exists.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Forged callback hint never changes accepted/delivered/cost state. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Wrong account/provider ID cannot update another restaurant. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Authenticated duplicate/delayed status gives stable reduction; no proof leaves uncertain and no resend. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_msg91_events.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-36.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-int02"></a>

### RS-INT02 · Customer and staff operational/payment handoff

**Planned.** Verification. Entry gates: RF-03, RF-05, RS-23, RS-46, RS-49. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

**Checkpoint ownership.** The integration owner supplies a combined reviewed revision and the prebuilt fixtures/tests from the listed providers. The verifier runs the existing procedures below and records the exact SHA and actual outcomes. Missing harness or adapter goes back to its source owner as a linked prerequisite; a failed check opens corrective work and requires a rerun. This ticket writes only its evidence record.

[Setup and baseline](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#02-establish-a-reproducible-local-baseline) · [Numbered checklist](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/ticket-execution-flow.md#run-rs-int02) · [Repository context](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/repo_context.md)

**Prerequisites in the serial plan.** RF-03, RF-05, RS-23, RS-46, RS-49.

**RF-01 gate separation:** This checkpoint remains mandatory for full-service RS-59 and RS-RELEASE. It is **not** a prerequisite for the earlier provider-independent DEMO-SALES milestone, whose independent A1–A9 PostgreSQL/Chromium, role and uncertainty proofs are recorded only after DS-01–06 implementation. The early demo does not certify real staff identities, send/settlement policy or this checkpoint. [Canonical graph](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-plan.md#187-dependency-dag).

##### First check

Use a guest, order_staff member and cashier. Complete an order operationally before recording payment and capture the intermediate Completed/Unpaid state.

Start in the owned test file where one is listed. For a document or rehearsal, use the named evidence artifact. Keep the first observation, then work through all acceptance cases below.

**C-A acceptance.** Keep the original operation, normalized target and validated body bound to the key. Recheck authorization before replay. [Full cases](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#18171-contract-corrections-required-before-fixture-freeze).

##### Assignment

**Ordered execution for a new reviewer — RS-INT02**

1. Use integrated customer/staff/cashier/owner screens, real test database and test-only identity fixtures; pin one Next/API source.
2. Customer submits; staff progresses the allowed states; verify completed order is still unpaid. Cashier records one full payment and customer sees separate payment status.
3. Lose payment response, reload and reconcile original key. Owner cancellation/reversal creates settlement/event evidence without rewriting receipt or issuing an online refund.
4. Delay detailA after selectingB, make queue stale, resize/change theme and deny action storage. No wrong-order/duplicate command may occur. Run listed browser files.
5. Store request/event/state assertions in `docs/qa/restaurant-service-int02.md`. UI failures return to RS-46/47–49; transaction failures return to RS-21–23.

These are execution instructions, not newly passed evidence. Product corrections remain owned by their implementation packets; this reviewer owns only the stated evidence artifact.

- **Inputs/owner:** integration owner consumes RS-23, RS-46, RS-49 and their exact CON outputs; no provider-internal knowledge required.
- **Environment:** same isolated stack plus Next/Chromium, synthetic staff tokens guarded in test mode.
- **Cross-component scenarios and negative cases:** Customer submits; staff accept/prepare/ready/complete; completed remains unpaid until cashier records; lost payment response reconciles once; owner cancels paid order and appends reversal; stale queue and A/B selection race never enable wrong command.
- **Compatibility/migration:** preserve mock receipt bytes and guest reset semantics; verify additive schema and fail-closed missing config. No destructive rollback.
- **Commands:** `npm run test:e2e -- e2e/live-order-status.spec.ts e2e/live-staff-payment.spec.ts e2e/live-staff-detail.spec.ts`. Each command runs separately; no passed result inferred from command presence.
- **Output:** **CREATE** `docs/qa/restaurant-service-int02.md` with SHA/environment, sanitized request/response examples, actual command results, pass/fail per case and recovery observations. No real PII/secret fixtures.
- **Defect owner:** failing contract's provider owns correction; consumer mapping failures belong to that consumer. Any interface change reopens all named consumers.
- **Exit:** every listed scenario passes and evidence is reviewed. Missing provider/policy/device proof is BLOCKED, not waived. Unlocks merge/handoff of RS-59; fixture preparation can occur earlier.
- **Effort/rollback:**0.5d plus defects; disable failing capability and preserve data rather than bypass gate. Checkpoint emits evidence only, not production activation.

<a id="ds-04"></a>

### DS-04 · Present demo staff queue/detail/payment through existing secure components

**Planned.** Implementation. Entry gates: DS-03, RS-47, RS-48, RS-49. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

[Current roadmap](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#18-restaurant-service-implementation-tickets) · [Proposed DAG](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-plan.md#187-dependency-dag) · [Frozen COMMON/DTO/CON records](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md) · [RF-01 source](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/demo/restaurant-sales-walkthrough.md)

**Start gate:** RF-05 reviewed documentation handoff and DS-03, RS-47, RS-48, RS-49 and their merged provider dependencies. No RS/DS provider or browser demo is implemented by this packet. All full RS-INT, U1–U4 and RS-RELEASE gates remain required later.

##### Goal and user-facing states

Present demo staff queue/detail/payment through existing secure components. The demo is a **separate synthetic capability** owned by verified guest session, with persistent no-real-send/no-money labels, safe loading/empty/stale/error/success handling, and no actual payments, delivery or provider claims. The live mode remains protected by Clerk and restaurant membership, even when demo screens exist.

##### Owned implementation/test paths

- CREATE `lib/demo-role-api.ts`
- CREATE `app/demo/[restaurantId]/staff/page.tsx`
- EDIT `app/components/StaffQueue.tsx` after RS-47
- EDIT `app/components/StaffOrderDetail.tsx` after RS-48/49
- CREATE `e2e/demo-staff-role.spec.ts`

All other files read-only. Prior RS providers CREATE the shared components. This DS packet only adds explicitly injected demo adapters or pages and must not change their default protected live mode. If the adapter signature cannot support injection without an auth bypass, escalate `Needs Architect Decision: component adapter contract` with exact source lines; do not expand scope or add an unsafe fallback.

##### Implementation instructions and contracts

1. Render a synthetic staff page at /demo/{rid}/staff, taking demo scope ONLY from server-verified owner identity and a typed demo API adapter. Do not imitate Clerk login or enable a real /staff page
2. Use existing StaffQueue polling/stale-data protections: pending, empty, error/unavailable, stale-after-15s, retry and visible status, disable commands if stale
3. Reuse existing StaffOrderDetail operation controller and StaffPaymentForm rather than creating another order logic path. Show order Submitted/Accepted/Preparing/Ready/Completed and separate Unpaid/Paid recorded assertion
4. Keep current request/response, original key and selected order identity on uncertainty. Switching restaurants or order details must cancel/ignore late results, not issue wrong commands
5. Present persistent visible DEMO/no real payment/sends label with responsive accessible keyboard/zoom states; any data source error shows an honest failure

##### Shared wire, security, failure semantics (frozen reference snapshot)

Authoritative definitions: [RS-01 frozen registry](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md). This excerpt is provided for a builder without old master-guide access, **not** a second maintained contract.

##### Shared wire, authorization and failure semantics
**Wire rules:** Backend `/v1/live` is exposed through `/api/orderly/live`; `...` in a staff route below means `/v1/live/staff/restaurants/{rid}`. JSON fields are snake_case; schema_version=1. UUID fields validate as UUID; restaurant IDs preserve existing TEXT IDs (1–100 characters). UTC timestamps are ISO8601 with offset. Strict integers only, never booleans/floats/strings for money/revisions. Extra mutation fields rejected. Money is integer INR paise, range0..2147483647; arithmetic overflow422 money_out_of_range. A missing nullable field is rejected unless an explicit default is stated. Body cap64KiB (provider event endpoint has explicit256KiB exception and does not traverse the browser gateway).

**Errors:** `{error:{code:string,message:string,fields:string[],request_id:string}}`. 401 staff_auth_required or guest_session_required;403 permission_denied;404 not_found for missing/foreign entity;409 version_conflict/cart_conflict/quote_changed/approval_stale/idempotency_conflict;422 invalid_input with exact field paths;429 rate_limited with Retry-After;503 storage_unavailable/identity_unavailable/pricing_unconfigured. Safe messages: sign in, no access, not found, changed since review, check highlighted fields, try later. No provider/raw SQL/token messages. On mutation502/503/504/network/invalid success, UI remains uncertain until original identity is reconciled; auth loss alone cannot prove no prior commit.

**Command protocol:** Every POST with Idempotency-Key uses a UUID, scope(restaurant_id,actor_kind,actor_id,key), SHA256 of canonical {operation, target, body} and saved result/status. operation is a server-defined command name; target contains the normalized restaurant ID and every path resource ID (order/campaign/payment as applicable); body is the validated request. Never hash the body alone. A reused key with a different operation or target returns409 idempotency_conflict without returning another resource’s saved result. Same operation, target and body replay the prior result before current-version/cart checks; any difference returns409 with no writes. Membership is rechecked even on replay. Replays never grant another actor access. Reads may retry; writes never auto-create a fresh key after uncertainty. PUT config changes use expected_version; conflicts return current version with safe current object. Command locks and business writes share one transaction. No external network call inside a database transaction.

**Authorization:** Guest actions use existing verified active HttpOnly cookie and allowed Origin. Staff actions use verified Clerk sub plus active local membership each time. owner may configure/menu/campaign/report/transition/pay/reverse; order_staff may read orders, transition and change availability only; cashier may read order/payment data and record full payment only. A path rid or QR is not authority. Every query/join uses restaurant key, including referenced objects. Public catalog contains no private fields. Demo authority is separate and cannot authorize live operations.

**Limits/config:** Operational safety bounds proposed for local/synthetic implementation: page25 max50, cursor512 chars, queue poll5s/stale15s, JWKS cache5min/fetch5s, transport10s, worker one recipient/lease30s/poll2s. These are engineering bounds, not measured capacity or provider quotas. Live U3 values may lower them; increasing limits requires measured evidence and updated tests. Restaurant writes default disabled; marketing sends default disabled. Live submit uses the existing guest10/60s and aggregate120/60s limiter plus restaurant120/60s in the same Redis counting pattern, configurable downward for pilot. Redis failure503 prevents writes; no fallback bypass.

**Compatibility:** New live-v1 paths/tables/storage keys coexist with mock-v1. Additive schema first; keep all historical snapshots/old migrations. Breaking contract change requires architect record, complete consumer list, fixtures, negative tests and DAG resequencing before merging. Browser generations prevent late reads from changing another selection. No responsive remount owns a separate write controller.

Full route, DTO, authority and example payloads: [versioned packet](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/DS-04.md).

##### Negative cases, tests and acceptance

1. identical order and INR-paise totals across guest receipt, staff queue, detail and recorded payment
2. all valid sequential transitions, version updates, stale transition 409 and exact idempotency replay
3. Completed/Unpaid remains in appropriate queue, cash/UPI recording is not a settlement claim
4. delayed queue A after switching to B never displays A rows nor enables A mutations
5. missing/foreign demo session 401/404, forged client role/live staff access 401/403
6. Playwright phone/wide/zoom, keyboard, disabled pending/stale controls, no HTTP sends or payment operations

**Targeted command after implementation exists:**

```bash
npm run test:e2e -- e2e/demo-staff-role.spec.ts
```

**Manual QA:** Open two isolated browsers and follow the staff part of RF-01 five-minute run after guest submits a synthetic order. Check role switching back to receipt, stale connection failure and network loss before response. Capture screenshot and network logs; no real tenant or real contact.

**Evidence gate:** first record named source SHA, isolated stack, exact commands/results, pass/fail per test, sanitized API payload/response, DB scope and fake transport call counts. Do not infer a PASS from a written checklist or simulated screenshot. A1–A9 proof also requires the other child packets and the additional DEMO-SALES gate, which stays **Not completed** until independently executed.

##### Compatibility, security, rollback, and handoff

Preserve current mock-v1 receipts, session isolation, origin checks and existing typed live API. Guest demo mode cannot authorize live staff routes or access another tenant. Keep original UUID key/body across network uncertainty and reject invalid/stale/foreign IDs without leaking secrets or private data. No new migration, provider credential, CI bypass, external network or runtime send is authorized by RF-05. A failed or incomplete DS implementation must remain disabled; revert this individual change while retaining shared provider data, and do not mark full release/real pilot completed. Future RS-58/59 **EDIT** shared demo files after DS, never recreate them.

**Definition of done:** code exists on reviewed branch; owned tests + failure and security paths pass; browser or PG evidence as specified; docs and contract change record updated if needed; same-file provider order checked; no real side effects; recorded merge SHA. This **packet extraction only** is not implementation completion.

<a id="ds-05"></a>

### DS-05 · Present demo owner menu, setup and hypothetical marketing review

**Planned.** Implementation. Entry gates: DS-03, RS-51, RS-52, RS-53. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

[Current roadmap](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#18-restaurant-service-implementation-tickets) · [Proposed DAG](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-plan.md#187-dependency-dag) · [Frozen COMMON/DTO/CON records](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md) · [RF-01 source](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/demo/restaurant-sales-walkthrough.md)

**Start gate:** RF-05 reviewed documentation handoff and DS-03, RS-51, RS-52, RS-53 and their merged provider dependencies. No RS/DS provider or browser demo is implemented by this packet. All full RS-INT, U1–U4 and RS-RELEASE gates remain required later.

##### Goal and user-facing states

Present demo owner menu, setup and hypothetical marketing review. The demo is a **separate synthetic capability** owned by verified guest session, with persistent no-real-send/no-money labels, safe loading/empty/stale/error/success handling, and no actual payments, delivery or provider claims. The live mode remains protected by Clerk and restaurant membership, even when demo screens exist.

##### Owned implementation/test paths

- CREATE `app/demo/[restaurantId]/owner/page.tsx`
- EDIT `app/components/OwnerMenu.tsx` after RS-51
- EDIT `app/components/CampaignDraft.tsx` after RS-52
- EDIT `app/components/CampaignApproval.tsx` after RS-53
- CREATE `e2e/demo-owner.spec.ts`

All other files read-only. Prior RS providers CREATE the shared components. This DS packet only adds explicitly injected demo adapters or pages and must not change their default protected live mode. If the adapter signature cannot support injection without an auth bypass, escalate `Needs Architect Decision: component adapter contract` with exact source lines; do not expand scope or add an unsafe fallback.

##### Implementation instructions and contracts

1. Render demo owner page at /demo/{rid}/owner using a typed demo-only adapter. Reuse OwnerMenu/CampaignDraft/CampaignApproval with injected data operations, never live Clerk tenant permission
2. GET settings/menu/offers/setup and simulation-summary through DS-02 owned routes. Show provider_mode disabled with reason DEMO_ONLY and no credentials
3. PUT menu/{item_id}/availability only with expected_catalog_version; present stale-version conflict and refresh, and show updated guest catalog in same isolated restaurant
4. Show campaign draft/approval preview from synthetic contacts with eligible and suppressed counts, then scenario-only GET campaigns/{cid}/simulation with exact actual_sent=0/actual_delivered=0/actual_spend_minor=0 shape
5. Display 'Simulation only. No messages sent.' and no actual Send/retry/dispatch control. Never imply revenue, delivery or financial collection
6. Keep responsive keyboard focus, loading/empty/error/success and uncertain approval states. No fake success after adapter/network failure

##### Shared wire, security, failure semantics (frozen reference snapshot)

Authoritative definitions: [RS-01 frozen registry](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md). This excerpt is provided for a builder without old master-guide access, **not** a second maintained contract.

##### Shared wire, authorization and failure semantics
**Wire rules:** Backend `/v1/live` is exposed through `/api/orderly/live`; `...` in a staff route below means `/v1/live/staff/restaurants/{rid}`. JSON fields are snake_case; schema_version=1. UUID fields validate as UUID; restaurant IDs preserve existing TEXT IDs (1–100 characters). UTC timestamps are ISO8601 with offset. Strict integers only, never booleans/floats/strings for money/revisions. Extra mutation fields rejected. Money is integer INR paise, range0..2147483647; arithmetic overflow422 money_out_of_range. A missing nullable field is rejected unless an explicit default is stated. Body cap64KiB (provider event endpoint has explicit256KiB exception and does not traverse the browser gateway).

**Errors:** `{error:{code:string,message:string,fields:string[],request_id:string}}`. 401 staff_auth_required or guest_session_required;403 permission_denied;404 not_found for missing/foreign entity;409 version_conflict/cart_conflict/quote_changed/approval_stale/idempotency_conflict;422 invalid_input with exact field paths;429 rate_limited with Retry-After;503 storage_unavailable/identity_unavailable/pricing_unconfigured. Safe messages: sign in, no access, not found, changed since review, check highlighted fields, try later. No provider/raw SQL/token messages. On mutation502/503/504/network/invalid success, UI remains uncertain until original identity is reconciled; auth loss alone cannot prove no prior commit.

**Command protocol:** Every POST with Idempotency-Key uses a UUID, scope(restaurant_id,actor_kind,actor_id,key), SHA256 of canonical {operation, target, body} and saved result/status. operation is a server-defined command name; target contains the normalized restaurant ID and every path resource ID (order/campaign/payment as applicable); body is the validated request. Never hash the body alone. A reused key with a different operation or target returns409 idempotency_conflict without returning another resource’s saved result. Same operation, target and body replay the prior result before current-version/cart checks; any difference returns409 with no writes. Membership is rechecked even on replay. Replays never grant another actor access. Reads may retry; writes never auto-create a fresh key after uncertainty. PUT config changes use expected_version; conflicts return current version with safe current object. Command locks and business writes share one transaction. No external network call inside a database transaction.

**Authorization:** Guest actions use existing verified active HttpOnly cookie and allowed Origin. Staff actions use verified Clerk sub plus active local membership each time. owner may configure/menu/campaign/report/transition/pay/reverse; order_staff may read orders, transition and change availability only; cashier may read order/payment data and record full payment only. A path rid or QR is not authority. Every query/join uses restaurant key, including referenced objects. Public catalog contains no private fields. Demo authority is separate and cannot authorize live operations.

**Limits/config:** Operational safety bounds proposed for local/synthetic implementation: page25 max50, cursor512 chars, queue poll5s/stale15s, JWKS cache5min/fetch5s, transport10s, worker one recipient/lease30s/poll2s. These are engineering bounds, not measured capacity or provider quotas. Live U3 values may lower them; increasing limits requires measured evidence and updated tests. Restaurant writes default disabled; marketing sends default disabled. Live submit uses the existing guest10/60s and aggregate120/60s limiter plus restaurant120/60s in the same Redis counting pattern, configurable downward for pilot. Redis failure503 prevents writes; no fallback bypass.

**Compatibility:** New live-v1 paths/tables/storage keys coexist with mock-v1. Additive schema first; keep all historical snapshots/old migrations. Breaking contract change requires architect record, complete consumer list, fixtures, negative tests and DAG resequencing before merging. Browser generations prevent late reads from changing another selection. No responsive remount owns a separate write controller.

Full route, DTO, authority and example payloads: [versioned packet](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/DS-05.md).

##### Negative cases, tests and acceptance

1. owner settings/menu/offers/setup readable with server-authorized demo guest
2. availability update visible across owner/customer, stale version409 and foreign item404
3. draft/preview/approve and deterministic simulation counts including suppressed and zero-eligible audiences
4. changed/expired preview fails 409; no real customer phone/email exposed
5. owner cannot access live staff endpoints, browser-selected role insufficient, guest B cannot edit A
6. spy records zero email/SMS/worker/PSP/real money; no real Send button
7. theme, zoom, keyboard, loading/empty/error states

**Targeted command after implementation exists:**

```bash
npm run test:e2e -- e2e/demo-owner.spec.ts
```

**Manual QA:** Use one synthetic guest to toggle availability and preview/approve a campaign while another guest observes no cross-scope data. Use a disabled or failed network to confirm honest UI error and no fake Send. Record exact counters, simulated label, zero-transport captures.

**Evidence gate:** first record named source SHA, isolated stack, exact commands/results, pass/fail per test, sanitized API payload/response, DB scope and fake transport call counts. Do not infer a PASS from a written checklist or simulated screenshot. A1–A9 proof also requires the other child packets and the additional DEMO-SALES gate, which stays **Not completed** until independently executed.

##### Compatibility, security, rollback, and handoff

Preserve current mock-v1 receipts, session isolation, origin checks and existing typed live API. Guest demo mode cannot authorize live staff routes or access another tenant. Keep original UUID key/body across network uncertainty and reject invalid/stale/foreign IDs without leaking secrets or private data. No new migration, provider credential, CI bypass, external network or runtime send is authorized by RF-05. A failed or incomplete DS implementation must remain disabled; revert this individual change while retaining shared provider data, and do not mark full release/real pilot completed. Future RS-58/59 **EDIT** shared demo files after DS, never recreate them.

**Definition of done:** code exists on reviewed branch; owned tests + failure and security paths pass; browser or PG evidence as specified; docs and contract change record updated if needed; same-file provider order checked; no real side effects; recorded merge SHA. This **packet extraction only** is not implementation completion.

<a id="rs-37"></a>

### RS-37 · Pause campaigns and expose safe reconciliation status

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-23, RS-28, RS-35, RS-36. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Pause an approved campaign with one queued and one potentially sent recipient. Verify no new dispatch starts and the uncertain recipient stays available for reconciliation.

**Owned files / complete allowed change list**
- EDIT `backend/app/live_campaigns.py` after **CREATE** by RS-28 — only the bounded outcome in this packet.
- EDIT `backend/app/staff_routes.py` after **CREATE** by RS-06 — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_campaign_controls.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-37: owner POST .../campaigns/{cid}/pause or /resume +Idempotency-Key {expected_version}->Campaign. Resume requires still-valid approved offer/config/budget and never queues uncertain work. GET .../campaigns/{cid}/deliveries returns paginated safe status rows (no full destination). POST .../reconcile asks authenticated provider lookup only, not resend.

**Worked verification for a new implementer — RS-37**

- **Arrange:** Prepare approved campaign with queued, accepted and uncertain recipients and a valid owner command identity.
- **Act and assert the accepted path:** Pause under the claim-compatible lock; next queued work stops. Show separate accepted/delivered/failed/uncertain/suppressed counts; reconcile requests lookup only.
- **Act and assert the failure path:** Resume after offer/config change requires fresh valid approval. Uncertain work never requeues and pause never claims already in-flight/accepted messages were cancelled.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Apply pause under campaign lock used by claim; disclose in-flight sends may finish.
2. Expose accepted/delivered/failed/uncertain/suppressed counts separately.
3. Prevent edits or resume from bypassing renewed approval after content/config/offer change.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Pause before next claim blocks it; already accepted result still recorded. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Resume with changed template/cost returns409 approval_stale. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Repeated reconcile never calls send adapter. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_campaign_controls.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-37.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="ds-06"></a>

### DS-06 · Connect five-minute demo launcher, roles, reset and browser acceptance

**Planned.** Implementation. Entry gates: DS-04, DS-05, RS-44, RS-45, RS-46, RS-57. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

[Current roadmap](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#18-restaurant-service-implementation-tickets) · [Proposed DAG](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-plan.md#187-dependency-dag) · [Frozen COMMON/DTO/CON records](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md) · [RF-01 source](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/demo/restaurant-sales-walkthrough.md)

**Start gate:** RF-05 reviewed documentation handoff and DS-04, DS-05, RS-44, RS-45, RS-46, RS-57 and their merged upstream providers; DEMO-SALES remains a later separate gate. No RS/DS provider or browser demo is implemented by this packet. All full RS-INT, U1–U4 and RS-RELEASE gates remain required later.

##### Goal and user-facing states

Connect five-minute demo launcher, roles, reset and browser acceptance. The demo is a **separate synthetic capability** owned by verified guest session, with persistent no-real-send/no-money labels, safe loading/empty/stale/error/success handling, and no actual payments, delivery or provider claims. The live mode remains protected by Clerk and restaurant membership, even when demo screens exist.

##### Owned implementation/test paths

- CREATE `app/demo/page.tsx`
- CREATE `app/components/DemoRoleSwitch.tsx`
- CREATE `e2e/live-demo.spec.ts`
- CREATE `e2e/demo-sales.spec.ts`

All other files read-only. Prior RS providers CREATE the shared components. This DS packet only adds explicitly injected demo adapters or pages and must not change their default protected live mode. If the adapter signature cannot support injection without an auth bypass, escalate `Needs Architect Decision: component adapter contract` with exact source lines; do not expand scope or add an unsafe fallback.

##### Implementation instructions and contracts

1. Create /demo launcher using guest-owned POST /v1/live/demo/session, show prominent 'DEMO, NO REAL ORDERS / PAYMENTS / MESSAGES', then consistent Customer/Staff/Owner links for returned rid
2. Use existing live customer /r/{rid} menu/review/checkout and already-built DS-04/05 role pages, not a forked fake checkout/role data source
3. Speech Start/Stop proposes a current-catalog item; denied microphone falls back to typed instruction. No cart change until user reviews/edits and explicitly accepts the proposal
4. Checkout POST persists original guest/cart/quote/key before sending, maintains uncertainty through reload, reconciles same key/body, and never auto-places a duplicate
5. Make Reset create a new isolated scope and explicitly revoke access to old A rid; keep independent guest B and real data untouched. Ambiguous failed reset shows error/reconciliation, not fixture fallback
6. Run every A1–A9 in real PostgreSQL/Chromium with transport spy; record evidence and original mock compatibility without making real provider calls. RS-59 may later EDIT these same files for full-service conformance

##### Shared wire, security, failure semantics (frozen reference snapshot)

Authoritative definitions: [RS-01 frozen registry](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md). This excerpt is provided for a builder without old master-guide access, **not** a second maintained contract.

##### Shared wire, authorization and failure semantics
**Wire rules:** Backend `/v1/live` is exposed through `/api/orderly/live`; `...` in a staff route below means `/v1/live/staff/restaurants/{rid}`. JSON fields are snake_case; schema_version=1. UUID fields validate as UUID; restaurant IDs preserve existing TEXT IDs (1–100 characters). UTC timestamps are ISO8601 with offset. Strict integers only, never booleans/floats/strings for money/revisions. Extra mutation fields rejected. Money is integer INR paise, range0..2147483647; arithmetic overflow422 money_out_of_range. A missing nullable field is rejected unless an explicit default is stated. Body cap64KiB (provider event endpoint has explicit256KiB exception and does not traverse the browser gateway).

**Errors:** `{error:{code:string,message:string,fields:string[],request_id:string}}`. 401 staff_auth_required or guest_session_required;403 permission_denied;404 not_found for missing/foreign entity;409 version_conflict/cart_conflict/quote_changed/approval_stale/idempotency_conflict;422 invalid_input with exact field paths;429 rate_limited with Retry-After;503 storage_unavailable/identity_unavailable/pricing_unconfigured. Safe messages: sign in, no access, not found, changed since review, check highlighted fields, try later. No provider/raw SQL/token messages. On mutation502/503/504/network/invalid success, UI remains uncertain until original identity is reconciled; auth loss alone cannot prove no prior commit.

**Command protocol:** Every POST with Idempotency-Key uses a UUID, scope(restaurant_id,actor_kind,actor_id,key), SHA256 of canonical {operation, target, body} and saved result/status. operation is a server-defined command name; target contains the normalized restaurant ID and every path resource ID (order/campaign/payment as applicable); body is the validated request. Never hash the body alone. A reused key with a different operation or target returns409 idempotency_conflict without returning another resource’s saved result. Same operation, target and body replay the prior result before current-version/cart checks; any difference returns409 with no writes. Membership is rechecked even on replay. Replays never grant another actor access. Reads may retry; writes never auto-create a fresh key after uncertainty. PUT config changes use expected_version; conflicts return current version with safe current object. Command locks and business writes share one transaction. No external network call inside a database transaction.

**Authorization:** Guest actions use existing verified active HttpOnly cookie and allowed Origin. Staff actions use verified Clerk sub plus active local membership each time. owner may configure/menu/campaign/report/transition/pay/reverse; order_staff may read orders, transition and change availability only; cashier may read order/payment data and record full payment only. A path rid or QR is not authority. Every query/join uses restaurant key, including referenced objects. Public catalog contains no private fields. Demo authority is separate and cannot authorize live operations.

**Limits/config:** Operational safety bounds proposed for local/synthetic implementation: page25 max50, cursor512 chars, queue poll5s/stale15s, JWKS cache5min/fetch5s, transport10s, worker one recipient/lease30s/poll2s. These are engineering bounds, not measured capacity or provider quotas. Live U3 values may lower them; increasing limits requires measured evidence and updated tests. Restaurant writes default disabled; marketing sends default disabled. Live submit uses the existing guest10/60s and aggregate120/60s limiter plus restaurant120/60s in the same Redis counting pattern, configurable downward for pilot. Redis failure503 prevents writes; no fallback bypass.

**Compatibility:** New live-v1 paths/tables/storage keys coexist with mock-v1. Additive schema first; keep all historical snapshots/old migrations. Breaking contract change requires architect record, complete consumer list, fixtures, negative tests and DAG resequencing before merging. Browser generations prevent late reads from changing another selection. No responsive remount owns a separate write controller.

Full route, DTO, authority and example payloads: [versioned packet](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/DS-06.md).

##### Negative cases, tests and acceptance

1. full five-minute continuous journey: customer→staff→payment→owner→reset and original receipt mock canary
2. A1 same oid/total/status, one command replay, stale 409; A2 two browsers A/B separate and live route blocked
3. A3 reset denies old IDs; A4 versioned owner menu; A5 campaign preview including zero eligible
4. A6 transport spy zero MSG91/SendGrid/worker/payment egress, no real rows; A7 voice typed fallback/no auto cart mutation
5. A8 uncertain checkout retains original identity and one receipt; A9 accessible mobile/desktop/keyboard and visible simulation state
6. origin/cookie/forged role/method negatives and browser reload with no silent local_demo fallback

**Targeted command after implementation exists:**

```bash
npm run test:e2e -- e2e/live-demo.spec.ts e2e/demo-sales.spec.ts
```

**Manual QA:** Execute the literal 0:00–5:00 RF-01 operator walkthrough. In an isolated PostgreSQL stack with Chromium, run speech permission denied path, duplicate submit and network failure after commit, reset/foreign guest, both themes and mobile/keyboard. Retain SHA, test output, screenshot/video, DB receipt/guest evidence, transport-spy zero counts. Do not declare DEMO-SALES passed until A1–A9 pass.

**Evidence gate:** first record named source SHA, isolated stack, exact commands/results, pass/fail per test, sanitized API payload/response, DB scope and fake transport call counts. Do not infer a PASS from a written checklist or simulated screenshot. A1–A9 proof also requires the other child packets and the additional DEMO-SALES gate, which stays **Not completed** until independently executed.

##### Compatibility, security, rollback, and handoff

Preserve current mock-v1 receipts, session isolation, origin checks and existing typed live API. Guest demo mode cannot authorize live staff routes or access another tenant. Keep original UUID key/body across network uncertainty and reject invalid/stale/foreign IDs without leaking secrets or private data. No new migration, provider credential, CI bypass, external network or runtime send is authorized by RF-05. A failed or incomplete DS implementation must remain disabled; revert this individual change while retaining shared provider data, and do not mark full release/real pilot completed. Future RS-58/59 **EDIT** shared demo files after DS, never recreate them.

**Definition of done:** code exists on reviewed branch; owned tests + failure and security paths pass; browser or PG evidence as specified; docs and contract change record updated if needed; same-file provider order checked; no real side effects; recorded merge SHA. This **packet extraction only** is not implementation completion.

<a id="rs-38"></a>

### RS-38 · Read operational and campaign summaries without revenue claims

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-23, RS-37. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Use a paid order with a later reversal and a campaign with a delivery event. Compare the summary with the underlying records and check the labels make no revenue claim.

**Owned files / complete allowed change list**
- **CREATE** `backend/app/live_reports.py` — only the bounded outcome in this packet.
- EDIT `backend/app/staff_routes.py` after **CREATE** by RS-06 — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_reports.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-38: owner GET .../summary?from=YYYY-MM-DD&to=YYYY-MM-DD ->Summary. Range<=31 days in restaurant timezone; values integer INR minor units. Separate submitted/completed/cancelled, recorded_paid, reversed, unpaid, settlement_required and promotion_submissions; campaigns report accepted/delivered/uncertain/cost_reserved. No attribution/ROI/accounting certification claim.

**Worked verification for a new implementer — RS-38**

- **Arrange:** Use deterministic events: one completed-unpaid order and a12345 paid order with a full12345 reversal, plus accepted-not-delivered campaign work.
- **Act and assert the accepted path:** Read a valid tenant/timezone date range. Operational/payment/reversal/campaign metrics remain separate and exact; net recorded amount for the reversed payment is0.
- **Act and assert the failure path:** Foreign data, invalid/reversed range or >31day range is excluded/rejected. Failed aggregate query cannot become zero counts or revenue/ROI evidence.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Use tenant/date-scoped aggregate queries and existing indexes.
2. Derive paid/net from append-only events, never order Completed state.
3. Return zero counts only after successful query; DB failure503.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Paid cancellation and reversal land in separate counters. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Different restaurant records never contribute. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. UTC-to-Asia/Kolkata midnight boundary and31-day limit tested. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_live_reports.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-38.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-58"></a>

### RS-58 · Isolate synthetic role demos and deny all external side effects

**Planned.** Implementation. Entry gates: DS-01, DS-02, DS-03, RF-05, RS-01, RS-07, RS-19, RS-23, RS-37, RS-41. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Run a complete demo action with the external transport replaced by a counting fake. Verify zero live sends and no live order, payment or campaign rows changed.

**Owned files / complete allowed change list**
- **EDIT** `backend/app/live_demo.py` after **CREATE by DS-01** and DS-02 extension; add full CON-58 coverage without a second synthetic subsystem.
- EDIT `backend/app/live_routes.py` after RS-19 → DS-01 → DS-02, without overriding their guest isolation and simulation routes.
- EDIT `app/api/orderly/[...path]/route.ts` after DS-03; extend only exact allowlisted CON-58 methods.
- EDIT `lib/live-api.ts` after RS-41 → DS-03; preserve typed demo/live identity separation.
- **EDIT** `backend/tests/test_live_demo_isolation.py` after **CREATE by DS-01** and DS-02 tests; add full conformance, isolation, replay and zero-send/zero-money regressions.
- EDIT `tests/live-api.test.ts` after RS-41 → DS-03; assert exact method/path restrictions, forbidden live access and no auto-fallback.

**Contract produced / API or component boundary**
CON-58: POST /v1/live/demo/session with {} and valid guest cookie returns201 {schema_version:1,restaurant_id:string,expires_at:UTC}; server records guest ownership in live_restaurants.demo_owner_id. Existing guest cookie is the capability, never a browser role or new bearer token. Scope expires with guest session. Dedicated /v1/live/demo/restaurants/{rid} prefix mirrors only GET orders, GET orders/{oid}, POST orders/{oid}/transitions, POST orders/{oid}/payments, POST orders/{oid}/payment-reversals, GET campaigns, POST campaigns, PUT campaigns/{cid}, POST campaigns/{cid}/preview and POST campaigns/{cid}/approve with identical staff DTOs and replay rules. Demo approval creates simulated outcomes only. Other methods/paths404. Customer paths retain normal guest checks and also require synthetic owner match. Gateway allowlist and typed client add only these paths in this ticket; same-origin checks apply. New copy of synthetic fixture per session; domain scope is server-resolved demo, never client boolean. Demo role commands may mutate only that copy; network transports and live activation denied regardless request/forged IDs. Reset/delete affects only demo scope; no paid state claims outside simulation.

**Worked verification for a new implementer — RS-58**

- **Arrange:** Create guestA/B demo sessions from independent synthetic copies and a real live tenant canary; spy on all provider transports.
- **Act and assert the accepted path:** Use A cookie on exact demo allowlist to progress its order/payment/campaign simulation. Results carry demo semantics and produce zero external calls.
- **Act and assert the failure path:** Forge role/client demo flag or use B/live IDs: no access/write. Guest reset removes demo scope without deleting real records; worker denies demo immediately before transport.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Use deterministic synthetic seed module and explicit demo namespace, not production fallback.
2. Resolve guest-bound demo capability before authorizing demo staff-like actions; route into same domain functions with trusted demo scope.
3. Worker rejects demo restaurant at claim and immediately before network; fake delivery results labeled simulated.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Two demos never see each other’s carts/orders/campaigns. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Forged live restaurant/actor/channel cannot send or access staff data. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. DB/provider outage never falls back from live to demo success. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_live_demo_isolation.py
npm run test -- tests/live-api.test.ts
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-58.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="demo-sales"></a>

### DEMO-SALES · Verify the isolated five-minute restaurant demo

**Planned.** Verification. Entry gates: DS-06. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

**Checkpoint ownership.** The integration owner supplies a combined reviewed revision and the prebuilt fixtures/tests from the listed providers. The verifier runs the existing procedures below and records the exact SHA and actual outcomes. Missing harness or adapter goes back to its source owner as a linked prerequisite; a failed check opens corrective work and requires a rerun. This ticket writes only its evidence record.

##### Operator walkthrough, one synthetic restaurant

All screens/routes below are **planned**, and acceptance must be shown in a real browser after DS implementation. Use fixture-only sample data and an isolated test database. A demonstrator must not use a real restaurant or real customer contact.

| Clock | Action and screen | Expected visible proof | Owning packet |
|---|---|---|---|
| **0:00–0:30** | Open `/demo`; create a demo session. Say, “This is a safe simulation, no real orders, payments or messages.” | Persistent **DEMO, NO REAL ORDERS / PAYMENTS / MESSAGES** banner. Fresh `rid` and customer/staff/owner role links for the same synthetic restaurant | DS-01, DS-06 |
| **0:30–1:20** | Customer link `/r/{rid}`. Browse menu. Choose a synthetic item; say a simple order request via Start/Stop speech **or** type it when microphone is denied. Inspect and edit the voice proposal before pressing **Add to basket** | Selected catalog and modifier/quantity proposal, no automatic mutation; cart revision increases only after explicit Add. Unsupported/ambiguous transcript clarifies, not guesses | RS-13/42/43/55/56/57 |
| **1:20–2:00** | Review basket and pay-at-restaurant quote; submit once with its UUID key. Open `/r/{rid}/orders/{oid}` | `Submitted`, canonical INR-paise total and immutable receipt; no card charging or money-moving action | RS-14/15/18/19/44/46, DS-01 |
| **2:00–3:00** | Staff role link `/demo/{rid}/staff`. Show the same `oid`. Explicitly perform **Accepted → Preparing → Ready → Completed**. Record “cash” or “UPI” as an asserted full payment | Single order transitions and versions, `Paid` *recorded by staff* and no bank/PSP confirmation. Still no Clerk impersonation or access to real staff route | RS-20/21/22/47/48/49, DS-01/04 |
| **3:00–4:05** | Owner role link `/demo/{rid}/owner`. View menu and toggle one item unavailable, then open a synthetic campaign draft against an existing offer, review channel/content and eligible/suppressed counts | New menu catalog version; draft and preview show exact synthetic audience and no real addresses. Setup shows `provider_mode=disabled` | RS-09/10/16/24/26/27/28/29/51/52/53, DS-02/05 |
| **4:05–4:35** | Open campaign's **Simulation** result and overview. Do not offer a real-send button | “Would be queued” and “Would be suppressed,” `actual_sent=0`, `actual_delivered=0`, `actual_spend_minor=0`. No claims of campaign performance or revenue | DS-02/05 |
| **4:35–5:00** | Use Reset to open a new demo scope, revisit former order ID and show it cannot be opened. Refresh current demo; return to role links | Old `rid` inaccessible. Fresh fixture has an empty cart, no prior recorded payments or campaigns; no silent shared fixture fallback | DS-01/06 |

**Every visual route is an explicit permission boundary.** The customer route is guest-authenticated, staff and owner **demo** routes are server-bound to the creating guest, and real staff routes still require active Clerk membership. Do not expose a direct demo switch inside the real /staff route or treat a URL `rid` as authorization.

**Presenter talk track:** “This demonstrates a restaurant-owned workflow. The guest reviews a voice suggestion before placing an order. Staff moves that same order through fulfillment and records an on-premises payment assertion. The owner can change availability and prepare an outreach campaign. Every marketing result in this screen is a **simulation**. We have not sent any messages or collected any money. Real restaurant launch requires separate security, pricing, compliance, provider and device testing.”

## 10. Uncertain request, negative paths and acceptance evidence

### Uncertain-request recovery demonstration

After guest checkout, simulate a network failure *after* the server might commit: the client has stored original `Idempotency-Key`, quote digest, restaurant and original request payload before making the POST. Show **“We are checking whether the order was placed”**, not “failed, submit again.” On the existing `/r/{rid}/recovery` route, query the owner-scoped order/receipt or retry the **identical command key and body** per CON-18 replay rules. Expected: exactly one order, one receipt, one payment state, no duplicate basket write. If there is no safe resolution, retain uncertainty and stop. Changing the key, restaurant, order target, total or body returns 409/not_found, not a second order. The original guest's reset cannot recover the revoked receipt, which must not erase live business history.

For an ambiguous voice instruction, e.g., “add something spicy and send it,” the selected-catalog parser must propose clarification instead of inventing an item or sending anything. If microphone permissions are denied, the typed field remains available and the edited proposal still requires explicit Add. New item availability changed by owner invalidates a stale cart/proposal/quote until reviewed.

### Mandatory acceptance matrix for DS-01–06 and DEMO-SALES

| Case | Positive proof | Negative / failure proof | Evidence owner |
|---|---|---|---|
| A1, consistent order | One guest `oid` appears in receipt, staff queue, transition history and recorded payment exactly once | Duplicate command key with new target/body 409; stale version 409; no order/cash charge duplication | DS-01, RS-18/21/22, DS-04/06 |
| A2, tenant/session | Guest A and B each get distinct `rid` and can't see/mutate the other's order or campaign | Forged demo flag, foreign UUID, fake role, lost cookie and direct real staff route all denied; no leaking another tenant's existence | DS-01/02/03, DS-06 |
| A3, reset | A reset starts fresh synthetic data and old ID no longer authorizes A | B and live tenant unchanged; no resurrection from client cache; unknown old ID 404 | DS-01, DS-06 |
| A4, owner management | Owner reads synthetic settings/offers/menu and versioned availability update reflects in customer menu | Another guest cannot edit; stale catalog version 409, unsupported edit method 404 | DS-02/05 |
| A5, marketing preview | Draft/offer, consent-filtered synthetic audience and deterministic approved preview | Expired/changed preview 409; suppressed count remains excluded; zero eligible accepted with zero result; no live contact exposed | RS-24/26/28/29, DS-01/02/05 |
| A6, zero external side effects | Transport spy sees **0** MSG91 HTTP, **0** SendGrid HTTP, **0** worker claims, **0** PSP/bank operations, **0** real send records | `/send`, `/dispatch`, `/retry`, non-allowlisted methods rejected; later worker refuses demo at claim and just before transport | DS-01/02/03/06, later RS-34/58 |
| A7, voice safety | Current-catalog, version-tagged proposal, visible edit and manual fallback; only explicit Add mutates cart | Ambiguous/cross-restaurant/stale catalog/denied mic cannot execute or silently price/submit | RS-55–57, DS-06 |
| A8, UI/accessibility | Five-minute flow and clear persistent demo banner; form errors, empty/loading/unavailable state, keyboard actions | Network error never falls back to fixture or reports paid/sent; typed fallback survives denial | DS-04/05/06 |
| A9, full release preserved | Graph still contains RS-30–37, RS-INT01–04, RS-64/65 and release evidence | No production or signed-provider U1–U4 acceptance inferred from synthetic result | RF-01 structural validator, later RS-58/59/62 |

**For the RF-01 planning PR:** the only valid proofs are that the source packets were inspected, route/owner inventory is complete, the revised DAG parses and is acyclic, its predecessor graph excludes all live-send/feedback gates for DEMO-SALES, same-wave file ownership is disjoint, documentation links resolve, and full-release gates are still reachable. Run structural checks against `development.md` and record exact SHA. **Do not claim that A1–A8 have been executed** until the DS packets supply real PostgreSQL, Vitest and Playwright output.

**For implementing DEMO-SALES:** run existing test/CI gates plus `python -m pytest backend/tests/test_live_demo_isolation.py backend/tests/test_live_demo_views.py`, `npm run test -- tests/live-api.test.ts`, and `npm run test:e2e -- e2e/demo-staff-role.spec.ts e2e/demo-owner.spec.ts e2e/live-demo.spec.ts e2e/demo-sales.spec.ts` after their owner files exist. The actual CI environment must include isolated PostgreSQL and real Chromium. Observe full zero-transport negative evidence with spy counters and record the exact source SHA. An unrun test, a mocked database-only success or a blocked provider account is not a PASS.

### Handoff checklist, risk and rollback

- **RF-02:** use the script only as a planned demo offer. Prices, signatures, onboarding responsibilities, and a paid customer remain unverified until genuine evidence is collected.
- **RF-05:** reconcile changed RS-20/30/58/59 packet copies, extract DS-01–06 with exact owner/tests and update the execution guide; never silently change a frozen RS-01 fixture.
- **RS-58/59:** later complete the broader isolated demo rules, payment reversal and full live integration proof. Existing provider-dependent merge gates remain.
- **RS-62/INT04:** incorporate the demo E2E as a synthetic compatibility proof, not real-provider/launch evidence.
- **Risk register:** P1, accidental demo-to-live authorization (block on scope check and negative tests); P1, provider network leakage (hard-disable + transport spy); P1, staff queue hidden provider dependency (restore original ordering if shown); P2, concurrent component edits (serialize owned files); P2, optimistic marketing claims (persistent explicit hypothetical labels).
- **Rollback:** revert the proposed DS overlay and RS-20/30 ordering change on the planning branch if reviewer rejects the split. Runtime rollback after later DS implementation requires disabled demo entrypoints, preserved live ledgers, no deletion of business receipts and revalidation of original mock routes. The existing full-service DAG and all live external-input gates remain intact.

**Final state:** RF-01 documentation and graph analysis may be accepted in a review PR. **DEMO-SALES implementation remains Not completed** until its six child packets and runtime acceptance are merged and tested. No actual providers, new screens, demo tenant databases or hosted configuration are delivered by this document.

<a id="rs-54"></a>

### RS-54 · Display campaign outcomes and owner activity summaries

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-37, RS-38, RS-53. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Render a campaign containing both accepted and delivered events. Check each count and label against the fixture without double-counting delivery or inferring sales.

**Owned files / complete allowed change list**
- **CREATE** `app/components/CampaignResults.tsx` — only the bounded outcome in this packet.
- **CREATE** `app/staff/[restaurantId]/page.tsx` — only the bounded outcome in this packet.
- **CREATE** `e2e/live-owner-summary.spec.ts` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-54: campaign results separates accepted, delivered, uncertain, failed and suppressed; pause/resume/reconcile use CON-37, never retry-uncertain button. Overview uses CON-38 exact operational/payment metrics and labeled date range. Show last refresh and unavailable state; no inferred sales attribution.

**Worked verification for a new implementer — RS-54**

- **Arrange:** Use summary with accepted-but-not-delivered, uncertain reserved cost and paid-cancelled settlement; include read failure.
- **Act and assert the accepted path:** Render separate outcome/cost/operational counters and explicit last-refresh/date range; pause/resume/reconcile invoke only CON-37.
- **Act and assert the failure path:** No retry-uncertain button or inferred ROI/revenue. Pending/failed commands preserve state and reconcile; unsuccessful read cannot show fresh zero values.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Render cost reservation separately from known provider acceptance, with unresolved indicator.
2. Expose settlement-required navigation; no accounting/ROI language.
3. Mutations pending disable conflicting controls, with refresh/reconciliation after uncertainty.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. 202 accepted does not increment delivered. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Failed DB request does not display zero revenue. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Paid cancellation and later reversal visible; uncertain reconciliation never sends. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
npm run test:e2e -- e2e/live-owner-summary.spec.ts
npm run lint
npm run typecheck
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-54.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-60"></a>

### RS-60 · Expose live readiness, safe logs and worker heartbeat

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-34, RS-35, RS-58. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Stop the worker heartbeat in a controlled test while leaving the API running. Inspect readiness versus liveness and verify no sensitive fields appear in diagnostics.

**Owned files / complete allowed change list**
- **CREATE** `backend/app/live_health.py` — only the bounded outcome in this packet.
- EDIT `backend/app/main.py` — only the bounded outcome in this packet.
- EDIT `backend/app/campaign_worker.py` after **CREATE** by RS-33 — only the bounded outcome in this packet.
- **CREATE** `backend/tests/test_live_health.py` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-60: GET /health/live-service ->{ready,source_sha,schema_ready,worker_ready,identity_ready,live_enabled,reason_codes},503 when required enabled capability unavailable. Worker heartbeat table records last_tick and source_sha; stale>30s unhealthy for marketing. Log request/restaurant/order/delivery IDs, state transitions and safe error codes only, never contact/text/token/secrets. Live disabled default.

**Worked verification for a new implementer — RS-60**

- **Arrange:** Use live-disabled default and separately enabled synthetic capability set; freeze worker heartbeat clock/source.
- **Act and assert the accepted path:** Read readiness without sending provider traffic; current schema/identity/worker conditions yield only truthful capability status.
- **Act and assert the failure path:** Advance heartbeat beyond30s or remove an enabled requirement. Required readiness503 names safe reasons; secret/contact/transcript canaries never enter logs and claims/reservations are preserved.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Add heartbeat update on worker loop; map signal/stop cleanly without releasing uncertain claims.
2. Read migration/config state without external provider send probes.
3. Measure queue oldest-age, uncertain count and reserved budget per restaurant for operator reports; no new telemetry vendor.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Worker death becomes stale, queue still durable. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Missing live schema/config returns503 reason without credentials. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Old /health/live and mock readiness semantics preserved. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
python -m pytest backend/tests/test_live_health.py
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-60.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-61"></a>

### RS-61 · Declare an opt-in worker and compatible deployment sequence

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-60, RS-63. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Review the deploy manifest with the worker disabled. Rehearse schema, API, worker and web ordering and name the switch that stops dispatch while retaining reservations.

**Owned files / complete allowed change list**
- EDIT `infra/render.yaml` — only the bounded outcome in this packet.
- EDIT `docker-compose.yml` — only the bounded outcome in this packet.
- EDIT `.env.example` — only the bounded outcome in this packet.
- EDIT `backend/README.md` — only the bounded outcome in this packet.
- EDIT `docs/runbooks/restaurant-service.md` after **CREATE** by RS-63 — only the bounded outcome in this packet.

**Contract produced / API or component boundary**
CON-61: worker process uses same backend image/modules/database, command python -m app.campaign_worker; no migrations in startup. ORDERLY_LIVE_ENABLED=0 and ORDERLY_MARKETING_SEND_ENABLED=0 defaults. Operator explicitly provisions worker only after U3 platform/cost authorization. Deploy additive schema -> API -> worker paused -> web -> synthetic smoke -> gated live enable.

**Worked verification for a new implementer — RS-61**

- **Arrange:** Inspect current Compose/Render declarations and frozen worker command/config names; no hosted resource modification in this task.
- **Act and assert the accepted path:** Declare opt-in worker using same backend image and document schema→API→paused worker→web→synthetic smoke→gated enable sequence.
- **Act and assert the failure path:** Missing config defaults live/send off; worker startup cannot migrate/seed. Rehearse disabling send/live before compatible app rollback while retaining receipts/commands/uncertain reservations.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Document new private Clerk/provider aliases without values and per-environment fixed URLs.
2. Add optional Compose worker profile and proposed Render worker declaration without changing actual hosted resources.
3. Document disabling marketing then live entrypoints as rollback while preserving stored business data and pending uncertainty.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Docker Compose config parses with explicit safe placeholders. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. No worker starts from default local command without opt-in. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Version-skew rehearsal old web/new API and new schema/old API retains mock paths; wrong schema fails closed. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
git diff --check
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-61.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-int03"></a>

### RS-INT03 · Campaign approval, worker and feedback handoff

**Planned.** Verification. Entry gates: RF-05, RS-37, RS-54, RS-66. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

**Checkpoint ownership.** The integration owner supplies a combined reviewed revision and the prebuilt fixtures/tests from the listed providers. The verifier runs the existing procedures below and records the exact SHA and actual outcomes. Missing harness or adapter goes back to its source owner as a linked prerequisite; a failed check opens corrective work and requires a rerun. This ticket writes only its evidence record.

[Setup and baseline](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#02-establish-a-reproducible-local-baseline) · [Numbered checklist](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/ticket-execution-flow.md#run-rs-int03) · [Repository context](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/repo_context.md)

**Prerequisites in the serial plan.** RF-05, RS-37, RS-54, RS-66.

**RF-01 gate separation:** Campaign provider claim/dispatch/real-feedback behavior is a **full-service** checkpoint and remains required before RS-59/RS-RELEASE. The earlier DEMO-SALES shows only labeled hypothetical marketing results with zero MSG91/SendGrid calls; it **does not** waive two-worker cap, consent race, callback reconciliation, U3 or this checkpoint. [Canonical graph](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-plan.md#187-dependency-dag).

##### First check

Run two fake workers against the last available daily allowance. Compare claims, reservations and transport calls, then lose a response and inspect whether either worker attempts a resend.

Start in the owned test file where one is listed. For a document or rehearsal, use the named evidence artifact. Keep the first observation, then work through all acceptance cases below.

**C-A acceptance.** Keep the original operation, normalized target and validated body bound to the key. Recheck authorization before replay. [Full cases](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#18171-contract-corrections-required-before-fixture-freeze).

**C-B acceptance.** Reserve against both daily and approval limits. Keep uncertain reservations on their original budget date and never retry unknown acceptance. [Full cases](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#18171-contract-corrections-required-before-fixture-freeze).

##### Assignment

**Ordered execution for a new reviewer — RS-INT03**

1. Set two test workers, fake providers, current consent/config and a frozen approved campaign whose cap permits only one claim.
2. Withdraw consent and race claims/pause using coordinated connections. Confirm documented lock order, one reservation and no cap breach.
3. Make fake provider accept then crash before persistence. Restart: one network call, uncertain retained cost, no automatic resend; owner UI must show uncertainty.
4. Send signed/forged, duplicate, foreign-account and out-of-order feedback through the actual reducer boundaries. Only verified matching evidence changes delivery, and suppression remains effective.
5. Run listed claim/dispatch/event suites and save `docs/qa/restaurant-service-int03.md`. Real provider-account/live-send proof is separate U3/RS-65 evidence.

These are execution instructions, not newly passed evidence. Product corrections remain owned by their implementation packets; this reviewer owns only the stated evidence artifact.

- **Inputs/owner:** integration owner consumes RS-37, RS-54, RS-66 and their exact CON outputs; no provider-internal knowledge required.
- **Environment:** isolated PostgreSQL, two workers, fake MSG91/SendGrid transports; no real sends.
- **Cross-component scenarios and negative cases:** Freeze campaign, withdraw consent, race cap, pause, crash after provider accepts, restart without resend; forged/wrong-account/duplicate/out-of-order feedback; owner UI reflects accepted versus delivered and uncertain without ROI claims.
- **Compatibility/migration:** preserve mock receipt bytes and guest reset semantics; verify additive schema and fail-closed missing config. No destructive rollback.
- **Commands:** `python -m pytest backend/tests/test_campaign_claim.py backend/tests/test_campaign_dispatch.py backend/tests/test_sendgrid_events.py backend/tests/test_msg91_events.py`. Each command runs separately; no passed result inferred from command presence.
- **Output:** **CREATE** `docs/qa/restaurant-service-int03.md` with SHA/environment, sanitized request/response examples, actual command results, pass/fail per case and recovery observations. No real PII/secret fixtures.
- **Defect owner:** failing contract's provider owns correction; consumer mapping failures belong to that consumer. Any interface change reopens all named consumers.
- **Exit:** every listed scenario passes and evidence is reviewed. Missing provider/policy/device proof is BLOCKED, not waived. Unlocks merge/handoff of RS-59; fixture preparation can occur earlier.
- **Effort/rollback:**0.5d plus defects; disable failing capability and preserve data rather than bypass gate. Checkpoint emits evidence only, not production activation.

<a id="rs-59"></a>

### RS-59 · Present a connected sales demo with visible simulation labels

**Planned.** Implementation. Entry gates: DS-06, RF-05, RS-01, RS-46, RS-49, RS-54, RS-57, RS-58, RS-INT02, RS-INT03. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Walk one synthetic restaurant from guest submission to staff fulfilment and owner campaign preview. Inspect each screen for a simulation label and reset for the next visitor.

**Owned files / complete allowed change list**
- **EDIT** `app/demo/page.tsx` after **CREATE by DS-06**; final full-service accessibility/consistency conformance, not a duplicate entry page.
- **EDIT** `app/components/DemoRoleSwitch.tsx` after **CREATE by DS-06**; preserve shared role/session contract.
- **EDIT** `e2e/live-demo.spec.ts` after **CREATE by DS-06**; extend to full-service INT02/03-approved conformance without masking failed sends or payment uncertainty.

**Contract produced / API or component boundary**
CON-59: /demo creates isolated CON-58 session and links Customer/Staff/Owner for same synthetic restaurant. Persistent Demo — no real orders, payments or messages label. Reset demo explicitly creates fresh scope; existing live browser/session cannot be converted into demo authority. Reuse real task components, do not build a second UI implementation.

**Worked verification for a new implementer — RS-59**

- **Arrange:** Use one synthetic demo scope with customer/staff/owner links, manual fallback and provider transports disabled.
- **Act and assert the accepted path:** Order→staff progress→payment record→campaign preview follows the actual shared components with persistent no-real-orders/payments/messages label.
- **Act and assert the failure path:** Reset starts a fresh isolated scope; old live/session data cannot adopt demo authority. A second browser cannot see A data; simulated sends are never called delivered.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Use scoped role capability only on demo surfaces; never mint Clerk owner membership.
2. Run customer submission -> staff acceptance/preparation/completion -> payment recording -> campaign preview in one demonstrable loop.
3. Expose voice typed fallback; label synthetic messages as preview/simulated, not delivered.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Full role-switch journey retains only this demo records. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Reset does not affect another browser or live records. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. No actual provider request across entire demo; browser forgery tests included. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
npm run test:e2e -- e2e/live-demo.spec.ts
npm run lint
npm run typecheck
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-59.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-62"></a>

### RS-62 · Add live contract and critical-path tests to existing CI

**Planned.** Implementation. Entry gates: RF-05, RS-01, RS-59, RS-61. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Run the integrated CI job once with its required database checks enabled. Verify the result report distinguishes executed tests from skips before counting it as evidence.

**Owned files / complete allowed change list**
- EDIT `.github/workflows/ci.yml` — only the bounded outcome in this packet.
- EDIT `playwright.config.ts` — only the bounded outcome in this packet.
- EDIT `backend/tests/conftest.py` — behavior/negative assertion ownership.
- **CREATE** `e2e/live-service-integration.spec.ts` — behavior/negative assertion ownership.

**Contract produced / API or component boundary**
CON-62: existing CI adds live contract fixture conformance, PostgreSQL race/rollback tests and synthetic cross-role browser journey. Provider fake transports only; no live keys/sends in CI. Required checks fail on skipped required PG tests. Keep current security/web/backend/Chromium jobs, no duplicate test framework.

**Worked verification for a new implementer — RS-62**

- **Arrange:** Select immutable candidate with all owned live test paths and isolated PG/Redis plus synthetic identity/provider fixtures.
- **Act and assert the accepted path:** Extend existing CI jobs to run real transaction/race assertions and cross-role browser path; record nonzero test counts, SHA and required job evidence.
- **Act and assert the failure path:** Skipped PG, empty critical suite or leaked live credentials fails gate. Production configuration denies test identity/provider shortcuts; keep existing seven mock/security jobs green.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Run live schemas through existing migration job before tests; isolated test data per test group.
2. Add synthetic backend route fixtures for staff identities and providers only under test environment with production guard.
3. Record SHA, commands, artifact paths and exact test outcomes; real-device/live-provider proof stays separate.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. CI cannot green by skipping live PostgreSQL suite. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Forged demo/tenant and lost-response end-to-end cases run. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. No secret fixture/provider network required; existing mock suites remain green. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
npm run test:e2e -- e2e/live-service-integration.spec.ts
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-62.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-int04"></a>

### RS-INT04 · Whole synthetic service and compatibility

**Planned.** Verification. Entry gates: RF-05, RS-59, RS-62, RS-63. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

**Checkpoint ownership.** The integration owner supplies a combined reviewed revision and the prebuilt fixtures/tests from the listed providers. The verifier runs the existing procedures below and records the exact SHA and actual outcomes. Missing harness or adapter goes back to its source owner as a linked prerequisite; a failed check opens corrective work and requires a rerun. This ticket writes only its evidence record.

[Setup and baseline](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#02-establish-a-reproducible-local-baseline) · [Numbered checklist](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/ticket-execution-flow.md#run-rs-int04) · [Repository context](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/repo_context.md)

**Prerequisites in the serial plan.** RF-05, RS-59, RS-62, RS-63.

**RF-01 gate separation:** DEMO-SALES is an earlier additional, synthetic-only A1–A9 milestone after DS-01–06. RS-INT04 still requires RS-59, RS-62, RS-63 and its full demo/role/voice/compatibility review. Keep two-guest isolation and zero-send/money negative evidence in both, but neither synthetic review proves U1–U4, external feedback or the production RS-RELEASE gate. [Canonical graph](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-plan.md#187-dependency-dag).

##### First check

Open the synthetic service with two independent guest sessions and an instrumented transport. Run the role walkthrough and retain the zero-live-egress evidence alongside mock regression results.

Start in the owned test file where one is listed. For a document or rehearsal, use the named evidence artifact. Keep the first observation, then work through all acceptance cases below.

##### Assignment

**Ordered execution for a new reviewer — RS-INT04**

1. Pin integrated synthetic build, disabled external transports and independent guestA/B demo scopes; include original mock receipt canaries.
2. Walk customer→staff→payment→owner campaign in each theme with keyboard/phone/zoom and typed voice fallback; retain visible simulation labels.
3. Try foreign/live IDs and forged demo authority; assert zero prohibited writes and zero provider calls, not just hidden UI controls.
4. Run web/backend/browser regression and compare mock receipt/guest behavior. Rehearse compatible app against retained schema in isolation; keep U2 policy acceptance separate.
5. Save criterion evidence in `docs/qa/restaurant-service-int04.md`, then unlock RS-64 rehearsal only after reviewed pass. Fake microphone or simulated send cannot close pilot criteria.

These are execution instructions, not newly passed evidence. Product corrections remain owned by their implementation packets; this reviewer owns only the stated evidence artifact.

- **Inputs/owner:** integration owner consumes RS-59, RS-62, RS-63 and their exact CON outputs; no provider-internal knowledge required.
- **Environment:** named staged build in isolated data environment; provider transports disabled.
- **Cross-component scenarios and negative cases:** Run connected role demo, voice/manual fallback, two-session isolation, invalid demo IDs, both themes/zoom; run original mock regression; validate compatible schema/application rollback before any live activation.
- **Compatibility/migration:** preserve mock receipt bytes and guest reset semantics; verify additive schema and fail-closed missing config. No destructive rollback.
- **Commands:** `npm run test:web; python -m pytest backend/tests; npm run test:e2e`. Each command runs separately; no passed result inferred from command presence.
- **Output:** **CREATE** `docs/qa/restaurant-service-int04.md` with SHA/environment, sanitized request/response examples, actual command results, pass/fail per case and recovery observations. No real PII/secret fixtures.
- **Defect owner:** failing contract's provider owns correction; consumer mapping failures belong to that consumer. Any interface change reopens all named consumers.
- **Exit:** every listed scenario passes and evidence is reviewed. Missing provider/policy/device proof is BLOCKED, not waived. Unlocks merge/handoff of RS-64; fixture preparation can occur earlier.
- **Effort/rollback:**0.5d plus defects; disable failing capability and preserve data rather than bypass gate. Checkpoint emits evidence only, not production activation.

<a id="rs-64"></a>

### RS-64 · Prove backup, restore and compatible rollback in isolation

**Planned.** Evidence / operations. Entry gates: RF-04, RF-05, RS-01, RS-61, RS-62, RS-63, RS-INT04. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Restore a backup into an empty isolated target. Compare receipt counts, suppression state and uncertain attempts before trying the compatible application rollback.

**Owned files / complete allowed change list**
- **CREATE** `docs/qa/restaurant-service-recovery.md` — only the bounded outcome in this packet.
- EDIT `docs/runbooks/restaurant-service.md` after **CREATE** by RS-63 — only the bounded outcome in this packet.

**Contract produced / API or component boundary**
CON-64: evidence packet records exact source/schema, isolated DB target, backup hash, restore result, row/event/receipt hashes, consent suppression restored, uncertain claims preserved and rollback compatible version. No production fault injection. Missing backup permission/environment is blocked, not passed.

**Worked verification for a new implementer — RS-64**

- **Arrange:** Use two-tenant isolated staged database with receipts, payment/reversal events, suppression, uncertain claims and migration ledger.
- **Act and assert the accepted path:** Take transaction-consistent backup, restore to different isolated target and compare canonical receipt/event/ledger hashes plus suppression/reservations.
- **Act and assert the failure path:** Rehearse test-only outage/rollback and same-key recovery. Wrong target or missing backup permissions blocks; never drop additive business tables or repeat uncertain sends.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Run native transaction-consistent backup/restore on dedicated staged data including two restaurants and both guest/mock/live records.
2. Interrupt API/DB/Redis/worker at specified boundaries, restore service, prove same-key recovery and no duplicate campaign sends.
3. Rehearse disabling send/live flags then old compatible app against retained additive schema; record operator and trigger.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Restored immutable receipts byte-identical and tenant access preserved. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Suppressed contacts never re-enabled by restore. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Uncertain sends not replayed after restart/rollback; alert/runbook route exercised. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
git diff --check
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-64.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-65"></a>

### RS-65 · Collect pilot pricing, provider and real-device acceptance evidence

**Planned.** Evidence / operations. Entry gates: RF-02, RF-05, RS-01, RS-59, RS-64. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

##### First check

Prepare one row for a real-device microphone trial with restaurant, device, language, build and expected fallback. Mark it pending until the named participant supplies the observed result.

**Owned files / complete allowed change list**
- **CREATE** `docs/qa/restaurant-service-pilot.md` — only the bounded outcome in this packet.
- **CREATE** `docs/restaurant-service/pilot-inputs.md` — only the bounded outcome in this packet.

**Contract produced / API or component boundary**
CON-65: U1–U4 evidence matrix names restaurant/owner, signed-off pricing/receipt, staff roles, devices/browser/locale, microphone test conditions, provider account ownership/onboarding, consented test recipients, conservative budgets/caps and support owner. Live channel tests require explicit permission before any send; no credentials or personal destinations committed.

**Worked verification for a new implementer — RS-65**

- **Arrange:** Receive named U1–U4 artifacts, pilot owner/staff, available devices and separately authorized channel test recipients/caps.
- **Act and assert the accepted path:** Record pricing receipt vectors, actual role journeys and real microphone/fallback conditions; verify provider acceptance and authenticated delivery separately.
- **Act and assert the failure path:** Missing recipient consent, budget, signed-off policy or SMS authentication blocks that live criterion. Fake transport/device examples cannot replace pilot evidence; record support owner.
- **Proof and handoff:** Put these scenarios in this packet's owned tests/evidence. Run its exact verification commands, record expected versus actual response and durable state, and map results to the numbered criteria. Follow section0 for setup, redaction and contract handoff. This added walkthrough is NOT RUN and does not change the packet's recorded status.

**Implementation steps**
1. Run named staff dine-in/takeaway/reject/cancel/payment/reversal cases and actual microphone/manual fallback.
2. Verify email and SMS acceptance/delivery/suppression/reconciliation separately using authorized recipients; simulated results are not live evidence.
3. Record buyer feedback and willingness to pay as observed, not assumed; absence does not justify revenue claims.
4. Add the required cases below in this ticket’s test files; record command/output and request/schema versions. Supply the documentation delta and diff review before marking complete.

**Required tests / numbered acceptance criteria (PASS/FAIL)**
1. Every G1–G8/E1–E5 acceptance row has named build/environment and pass/fail/blocked evidence. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
2. Real phone/locale works or fallback limitation is explicit and accepted. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
3. Unresolved U1–U4 leaves release blocked; no payment/provider account purchased by this task definition. **PASS** only when the owning automated assertion or explicitly named external evidence demonstrates this; otherwise **FAIL/BLOCKED**.
4. Contract check: provider and consumer accept the same positive fixture and reject the specified invalid/auth/stale cases; output discriminants and money units match. No missing required PostgreSQL test is counted as passed.
5. Regression: applicable mock cart/checkout/receipt/identity tests remain unchanged and pass; only owned files differ. UI work includes keyboard/form-error and draft-preservation assertions. No test may merely mirror private implementation branches.

**Verification commands**
```sh
git diff --check
```
Use only explicitly selected isolated databases. Commands are runner-verified; future test files must be created before invocation. No passing result is claimed by this document.

**Rollback / recovery**
Disable the affected live entrypoint/worker before reverting its application change; retain durable receipts/events/command records and uncertain send reservations. Additive migrations are not dropped for app rollback. Restore only into an isolated verified target using the release runbook, with consent/suppression state preserved. UI-only revert must keep old pending-envelope decoding or block affected recovery with staff guidance, never generate a new attempt. Documentation-only work reverts its owned document without altering runtime state.

Full inputs, SQL/DTOs, security and migration rules, baseline evidence and definition of done: [maintained packet at reviewed revision](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-65.md). Record actuals against the numbered criteria and send the integrated result to the integration owner.

<a id="rs-release"></a>

### RS-RELEASE · Controlled restaurant pilot release

**Planned.** Controlled release. Entry gates: All other packets and U1–U4. Manager confirms provider acceptance and grants one owner the listed write scope before dispatch.

[Setup and baseline](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#02-establish-a-reproducible-local-baseline) · [Numbered checklist](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/ticket-execution-flow.md#run-rs-release) · [Repository context](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/repo_context.md)

**Prerequisites in the serial plan.** Every other entry in this guide; all original release requirements and U1–U4 evidence.

##### First check

Write down the exact candidate and deployment target. Take one required scenario from each integration report and verify its source, schema and fixture versions match that candidate. Record discrepancies before considering activation.

Start in the owned test file where one is listed. For a document or rehearsal, use the named evidence artifact. Keep the first observation, then work through all acceptance cases below.

##### Assignment

**Ordered execution for a new reviewer — RS-RELEASE**

1. Assemble all67 packet results, INT01–04 evidence and signed-off U1–U4 inputs into the owned release artifact; any missing required policy implementation keeps NOT READY.
2. Compare exact source/schema/web/API/worker identities and current required CI results. Verify named backup/restore target and compatible rollback before enabling a capability.
3. Use the documented staged deployment sequence with ordering/sends disabled; prove synthetic journey and no demo egress. Operator enables ordering/channels separately only when each prerequisite is accepted.
4. Observe named real pilot/device/channel checks from RS-65 with authorized recipients and verified cost caps. Distinguish provider accepted/delivered, recorded payment and willingness-to-pay evidence.
5. Record support/incident owner, disabling procedure, preserved uncertainty/suppression data and actual alert proof in `docs/qa/restaurant-service-release.md`. Release stays incomplete on any failed/blocked mandatory criterion.

These are execution instructions, not newly passed evidence. Product corrections remain owned by their implementation packets; this reviewer owns only the stated evidence artifact.

**RS-RELEASE — Not completed.** Inputs: INT01–04, RS65 pilot evidence, RS66 offer UI, all67 packet acceptance results and U1–U4 resolved for the named restaurant. Owner: release operator plus restaurant owner. Output: **CREATE** `docs/qa/restaurant-service-release.md`; no release authorization implied by this ticket plan.

1. Run existing web/unit/type/build, full PostgreSQL backend and browser suites on named source; required CI checks pass with zero required-test skips. Store actual results, not old green badges.
2. Apply additive007–012 migrations through current runner, with checksum/rerun/mixed-version evidence. Production schema changes require verified target and backup. Do not seed mock fixtures into live tenant.
3. Deploy API against new schema, worker initially send-disabled, then web. Confirm source/readiness/heartbeat and synthetic role journey. Enable live ordering only after real pricing/receipt and policy checks. Enable each marketing channel separately after account/consent/cap/authenticated feedback proof.
4. Rollback trigger: duplicate order/payment/send, cross-tenant access, invalid totals, missing suppression, uncertain worker auto-retry, unavailable recovery or unexpected provider spend. Owner immediately disables affected live/send capability, retains DB state, reconciles uncertain records and rolls back to proven compatible application version.
5. Observe safe request IDs, worker heartbeat/age, failures and reservations; verify support recipient and actual failure alert/runbook. No secrets/PII in CI, logs or evidence.
6. Record measured test menu/queue/audience bounds and query plans; no invented production SLA. Before changing pilot limits, rerun cap/race/latency checks at proposed scale. Deployment no-send check must show no egress for demo, not only a disabled button.
7. Named staff completes dine-in/takeaway, rejection/cancellation, full payment/reversal, both-theme keyboard/phone use and actual speech/manual fallback. Approved test recipients verify each channel and suppression. Marketing acceptance is separate from proof of buyer willingness to pay.
8. Retention/export/delete/backup policy must be approved and any required implementation delta separately ticketed before activation. No destructive policy job invented in this plan. Missing policy implementation or unsupported provider reconciliation keeps release NOT READY.

Release rollback never drops retained business history. No canary infrastructure is currently verified; use an explicitly selected isolated staging/one-restaurant enable gate rather than invent a deployment system. Online payment, delivery and aggregator integrations are future projects with separate contracts.

## Independent security review cadence

**January 2, 2027 owner decision (effective project-wide):** Follow the [replacement engineering review governance](docs/review-governance.md) for all current and future work. The previously mandatory Graphify dependency is retired permanently; its historical evidence and findings are preserved. Independent reviews, exact-revision CI, formal freeze and production gates remain mandatory.


**Owner-authorized amendment (November 28, 2026; effective only after owner merges this governance PR):** Cycle 02 may use an explicitly approved, technically validated, exact-version **synthetic development handoff** in place of waiting for independent security signoff or formal provider freeze solely for isolated synthetic implementation. This is a one-cycle exception, not a production waiver. The independent comprehensive checkpoint remains after RS-12 and before RS-40; the five-packet engineering diff/contract review is unchanged.

| Status | Meaning |
|---|---|
| Implementation complete | Scoped code and required synthetic behavior implemented; record unimplemented portions separately. |
| Automated validation | Required positive/negative, regression, fixture, build and CI evidence passed on the exact candidate and applicable integrated SHA. Unrun checks remain blocked. |
| Synthetic development handoff | Integration owner approves named contract/fixture version, exact provider and integrated SHA, allowed consumers, isolated environment, evidence, residual risks and expiry (cycle checkpoint). Not a freeze or independent acceptance. |
| Independent security acceptance | Separate reviewer assesses the exact integrated implementation and applicable individual changes; record PASS/FAIL/BLOCKED, remediation and retest. Deferred does not mean passed. |
| Contract freeze | Only after required conformance, independent acceptance, owner decision and recorded exact revision; existing freezes remain intact. |
| Production readiness | Separate release, hosted configuration, real-provider, privacy, U1–U4 and activation evidence; never implied by synthetic handoff. |

- Cycle 02 counts each implementation ticket once toward the **synthetic checkpoint** only after all required synthetic implementation checks, scoped engineering/security diff review, recorded handoff and owner-authorized merge. An unmerged, exact-head candidate may be approved for downstream isolated branch development and testing only; it does not advance the integrated counter. Preserve provider-first merge order and shared-file serialization. No fabricated acceptance, no duplicate counts, no marking blocked checklist items passed. Track formal acceptance separately.
- Before handoff, resolve confirmed blocking defects; verify authorization, tenant isolation, least privilege, fail-closed behavior, negative/regression cases and contract conformance. For database writes/grants require actual isolated PostgreSQL restricted-login, transaction, concurrency and rollback evidence, not mock-only tests. For gateway/identity changes require credential isolation, fail-closed and guest regression evidence; no runtime test bypass. Missing evidence for the synthetic boundary blocks that handoff. A deferred external-only test must be named, isolated from the claimed behavior, and not counted as passed.
- **Non-deferrable:** known exploitable or blocking findings within the proposed synthetic boundary, unresolved contract/money/identity ambiguity, failing required checks, unsafe runtime privileges, tenant/authorization regressions, destructive or irreversible data operations, any real/hosted credentials or privilege changes, external ingress or public exposure, activation and release gates. Escalate immediately; stop affected work until resolved and obtain targeted independent review sooner when containment or technical safety cannot be established. Do not defer independent review required by law, external approval, branch protection or production controls. Isolated tests use disposable databases, synthetic identities/data, disabled live ordering and sends, no production connections, no externally accessible staff/live deployment. Do not change deployment or branch-protection rules.
- For this cycle, independent exact-head CON-07/09 review (including W6-C privilege expansion), CON-08 authentication and CON-10 privilege/tenant review may be queued for the checkpoint only under the above restrictions. Keep the deferred review ledger with exact SHAs, findings, test evidence and owners; any material code, fixture, config or grant change invalidates the affected handoff until revalidated and approved. Previously accepted CON-05/06 protections remain mandatory. No extension beyond the checkpoint without a new explicit owner decision; no RS-40 start until the checkpoint passes.
- At the checkpoint, an independent reviewer examines all six tickets, cumulative diff and exact integrated source SHA against the RS-06 accepted baseline, including authentication, authorization, tenant isolation, effective least privilege, transactions/concurrency, validation, dependencies, privacy/logging, replay/uncertainty, immutable history and regression. Record ticket/PR links, baseline, exact reviewed SHAs, evidence, reviewer identity or owner-supplied independent assessment, findings/severity, remediation/retests, explicit decision and residual external gates. Resolve blocking findings and independently re-review before accepting/finally freezing affected contracts or starting the next cycle. Review any final partial batch before release. All production and U1–U4 gates remain mandatory.

### Security review cycle 02

Last accepted comprehensive checkpoint: RS-06, with CON-05/06 synthetic acceptance in [PR #87](https://github.com/anmolsansi/OrderlyApp/pull/87) and [closeout #88](https://github.com/anmolsansi/OrderlyApp/pull/88). The next six-ticket sequence follows the [authoritative DAG and waves](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-plan.md#188-workstreams-and-execution-waves).

| Cycle position | Ticket | Wave |
|---|---|---|
| 1 | [RS-07](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-07.md) — Explicit live gateway | W6 |
| 2 | [RS-09](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-09.md) — Owner restaurant settings | W6 |
| 3 | [RS-08](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-08.md) — Staff sign-in and restaurant selection | W7 |
| 4 | [RS-10](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-10.md) — Menu and availability edits | W7 |
| 5 | [RS-41](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-41.md) — Typed live API adapter | W7 |
| 6 | [RS-12](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-12.md) — Active table links | W8 |

**Next comprehensive checkpoint: after RS-12, before RS-40.** This is a planned serial order within the existing dependency graph, not a new provider edge. Verify prerequisites before each assignment. RS-07/09 implementation PRs [#89](https://github.com/anmolsansi/OrderlyApp/pull/89) and [#90](https://github.com/anmolsansi/OrderlyApp/pull/90) are tracked in [issue #86](https://github.com/anmolsansi/OrderlyApp/issues/86); verify current merge and synthetic handoff evidence before counting them. Subsequent cycles revert to the November 26 policy unless separately amended by the owner.

### Cycle 02 W6 technical reconciliation and proposed synthetic handoffs — 2026-11-28

The following evidence is rechecked at main `662c4dce9a14a53f937c5c1011eb278de1cc47df`. Owner merge of this governance PR explicitly approves these two pinned synthetic handoffs, subject to the containment and non-deferrable gates above; until that merge they are proposed, not effective. The implementation agent does not independently approve or freeze either contract.

| Ticket | Exact provider head / integrated merge | Exact CI / merge CI | Status |
|---|---|---|---|
| RS-07 / CON-07 | `77e593000741812ddbf15a58bb47b4fed5f854da` / `a3e8c34bd19a90220a50aa2115035f22ba8db507` | [45868621907](https://github.com/anmolsansi/OrderlyApp/actions/runs/45868621907) / [45871426108](https://github.com/anmolsansi/OrderlyApp/actions/runs/45871426108), 7/7 each | Technical synthetic implementation complete; proposed isolated handoff to RS-08 and RS-41; independent acceptance/freeze pending |
| RS-09 / CON-09 | `28d286d6a0dfc89ab6f59fc00464ebe995007d19` / `54d6b52a1863253734777a0d6e7ff607a688910d` | [45868293905](https://github.com/anmolsansi/OrderlyApp/actions/runs/45868293905) / [45871569550](https://github.com/anmolsansi/OrderlyApp/actions/runs/45871569550), 7/7 each | Technical synthetic implementation complete; proposed isolated handoff to RS-10 and RS-12; independent W6-C acceptance/freeze pending |

CON-07 uses schema v1 gateway-v1.json (43 allowed vectors, 6 denied entries), staged demo denial, fixed origin, credential isolation, body cap, bounded deadline and exact errors. Earlier parser, dropped fields, stalled body and empty fixture findings have remediation in final source/tests. Forwarded-host/proto trust and bounded upstream response capacity are unresolved deployment risks: only direct isolated test ingress with controlled headers and bounded synthetic responses is permitted; prove trusted-proxy overwrite/direct-ingress exclusion and safe capacity before any external exposure. No public deployment approval.

CON-09 uses schema v1 shared v1.json (3 settings wire cases, 4 protocol negatives), strict timezone/fields, pre/post-lock role checks, atomic versioned settings, stale/no-op semantics, actual restricted-login tests, revocation, rollback and unchanged receipts. Grant allowlist completeness is intentional fail-closed behavior; manual is_open does not set ordering_enabled; fixed timezone and Settings response match contract. Shared service login can directly write permitted version/name/is_open columns: no DB-enforced monotonic version or per-tenant RLS guarantee. Preserve trusted service boundary; no arbitrary SQL or untrusted DB access; evaluate this risk during independent review before hosted privileges or live exposure. Neither earlier Graphify review covers the final exact head. No new runtime defect confirmed within the isolated scope by this reconciliation; no code, grants or fixture payloads changed.

W6 handoff owner: repository integration owner, expiry: cycle 02 checkpoint or earlier material change. Evidence and residual findings: [issue #86](https://github.com/anmolsansi/OrderlyApp/issues/86), [review packet](https://github.com/anmolsansi/OrderlyApp/issues/86#issuecomment-7237910582), [issue #92](https://github.com/anmolsansi/OrderlyApp/issues/92). After owner merge and verification of containment, RS-08 may integrate against CON-07 in isolated development. RS-10 additionally waits for RS-08's technical synthetic handoff per owner serial order, and for its own approved migration/grant/guard plan and actual restricted-login tests. RS-41 and RS-12 follow the same scoped handoff rules and DAG. Formal acceptance remains pending; no contract freeze or production readiness claimed.

## Compatibility and handoff

For the next contract handoff, record the provider, source and integrated SHAs, contract and fixture versions, permitted consumers, environment, positive and negative evidence, open risks, approver and expiry. A changed schema, grant, route or authority assumption reopens the provider and affected consumers. At release, verify the named customer journey, denial paths, immutable records, observed rollback, support ownership and signed activation decision.

Earlier roadmap bookmarks and dated evidence are retained below. For dispatch use the current ledger and schedule above.

## Historical bookmark redirects

The retired stabilization (sections 1–16) and history/discovery/voice plan (section 17) are preserved **verbatim in substance** in [the historical guide](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md). The fragment aliases below keep older links targeting `development.md#...` navigable. They are not current implementation authority; opening the linked archived heading shows the original acceptance evidence and unfinished gates.

<a id="orderlyapp-intern-development-guide"></a> [OrderlyApp intern development guide](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#orderlyapp-intern-development-guide)  
<a id="earlier-stabilization-and-product-roadmap"></a> [Earlier stabilization and product roadmap](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#earlier-stabilization-and-product-roadmap)  
<a id="navigation"></a> [Navigation](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#navigation)  
<a id="01-what-to-receive-before-starting-one-task"></a> [0.1 What to receive before starting one task](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#01-what-to-receive-before-starting-one-task)  
<a id="03-use-disposable-services-for-database-and-browser-verification"></a> [0.3 Use disposable services for database and browser verification](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#03-use-disposable-services-for-database-and-browser-verification)  
<a id="04-complete-one-small-verified-change-at-a-time"></a> [0.4 Complete one small verified change at a time](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#04-complete-one-small-verified-change-at-a-time)  
<a id="05-worked-scenarios-evidence-and-handoff"></a> [0.5 Worked scenarios, evidence and handoff](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#05-worked-scenarios-evidence-and-handoff)  
<a id="06-diagnose-failures-without-weakening-the-checks"></a> [0.6 Diagnose failures without weakening the checks](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#06-diagnose-failures-without-weakening-the-checks)  
<a id="1-project-charter"></a> [1. Project charter](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#1-project-charter)  
<a id="2-codebase-reconnaissance"></a> [2. Codebase reconnaissance](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#2-codebase-reconnaissance)  
<a id="3-architecture-decision-register"></a> [3. Architecture Decision Register](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#3-architecture-decision-register)  
<a id="4-system-invariants"></a> [4. System invariants](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#4-system-invariants)  
<a id="5-component-graph"></a> [5. Component graph](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#5-component-graph)  
<a id="6-contract-registry"></a> [6. Contract registry](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#6-contract-registry)  
<a id="c0-mode-and-verification-baseline"></a> [C0 — Mode and verification baseline](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#c0-mode-and-verification-baseline)  
<a id="c1-guest-session-and-ownership"></a> [C1 — Guest session and ownership](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#c1-guest-session-and-ownership)  
<a id="c2-password-free-presentation-profile"></a> [C2 — Password-free presentation profile](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#c2-password-free-presentation-profile)  
<a id="c3-canonical-catalog-and-cart-validation"></a> [C3 — Canonical catalog and cart validation](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#c3-canonical-catalog-and-cart-validation)  
<a id="c4-durable-revisioned-cart"></a> [C4 — Durable revisioned cart](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#c4-durable-revisioned-cart)  
<a id="c5-server-quote-and-immutable-receipt"></a> [C5 — Server quote and immutable receipt](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#c5-server-quote-and-immutable-receipt)  
<a id="c6-atomic-idempotent-checkout"></a> [C6 — Atomic idempotent checkout](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#c6-atomic-idempotent-checkout)  
<a id="c7-web-adapter-and-recovery-state"></a> [C7 — Web adapter and recovery state](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#c7-web-adapter-and-recovery-state)  
<a id="c8-readiness-lifecycle-and-restart"></a> [C8 — Readiness, lifecycle and restart](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#c8-readiness-lifecycle-and-restart)  
<a id="c5-pricing-and-checkout-details-exact-rules"></a> [C5 pricing and checkout details — exact rules](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#c5-pricing-and-checkout-details-exact-rules)  
<a id="7-dependency-dag"></a> [7. Dependency DAG](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#7-dependency-dag)  
<a id="machine-readable-edge-table"></a> [Machine-readable edge table](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#machine-readable-edge-table)  
<a id="8-workstreams-and-execution-waves"></a> [8. Workstreams and execution waves](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#8-workstreams-and-execution-waves)  
<a id="9-task-index-and-remaining-work"></a> [9. Task index and remaining work](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#9-task-index-and-remaining-work)  
<a id="priority-and-execution-rationale"></a> [Priority and execution rationale](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#priority-and-execution-rationale)  
<a id="10-full-implementation-packets"></a> [10. Full implementation packets](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#10-full-implementation-packets)  
<a id="st-01-reproduce-the-baseline-and-publish-executable-contracts"></a> [ST-01 — Reproduce the baseline and publish executable contracts](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-01-reproduce-the-baseline-and-publish-executable-contracts)  
<a id="st-02-give-each-visitor-a-private-server-issued-guest-session"></a> [ST-02 — Give each visitor a private server-issued guest session](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-02-give-each-visitor-a-private-server-issued-guest-session)  
<a id="st-03-replace-local-passwords-with-honest-demo-profiles"></a> [ST-03 — Replace local passwords with honest demo profiles](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-03-replace-local-passwords-with-honest-demo-profiles)  
<a id="st-04-validate-and-price-items-from-one-canonical-catalog"></a> [ST-04 — Validate and price items from one canonical catalog](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-04-validate-and-price-items-from-one-canonical-catalog)  
<a id="st-05-persist-baskets-with-revisions-and-no-hidden-failover"></a> [ST-05 — Persist baskets with revisions and no hidden failover](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-05-persist-baskets-with-revisions-and-no-hidden-failover)  
<a id="st-06-save-complete-receipts-with-deterministic-money-rules"></a> [ST-06 — Save complete receipts with deterministic money rules](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-06-save-complete-receipts-with-deterministic-money-rules)  
<a id="st-07-make-checkout-atomic-and-safe-to-retry"></a> [ST-07 — Make checkout atomic and safe to retry](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-07-make-checkout-atomic-and-safe-to-retry)  
<a id="st-08-connect-discovery-customization-and-basket-to-the-api"></a> [ST-08 — Connect discovery, customization and basket to the API](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-08-connect-discovery-customization-and-basket-to-the-api)  
<a id="st-09-make-checkout-confirmation-and-history-recover-honestly"></a> [ST-09 — Make checkout, confirmation and history recover honestly](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-09-make-checkout-confirmation-and-history-recover-honestly)  
<a id="st-10-finish-address-selection-safe-navigation-and-resilient-ui"></a> [ST-10 — Finish address selection, safe navigation and resilient UI](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-10-finish-address-selection-safe-navigation-and-resilient-ui)  
<a id="st-11-make-startup-readiness-retention-and-recovery-truthful"></a> [ST-11 — Make startup, readiness, retention and recovery truthful](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-11-make-startup-readiness-retention-and-recovery-truthful)  
<a id="st-12-expand-ci-and-refresh-release-dependencies"></a> [ST-12 — Expand CI and refresh release dependencies](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-12-expand-ci-and-refresh-release-dependencies)  
<a id="st-13-reconcile-documentation-and-verify-the-public-candidate"></a> [ST-13 — Reconcile documentation and verify the public candidate](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-13-reconcile-documentation-and-verify-the-public-candidate)  
<a id="11-integration-checkpoints"></a> [11. Integration checkpoints](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#11-integration-checkpoints)  
<a id="int-01-real-manual-ordering-journey-completed-disclosed-separate-local-pass"></a> [INT-01 — Real manual ordering journey — Completed (disclosed separate local pass)](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#int-01-real-manual-ordering-journey-completed-disclosed-separate-local-pass)  
<a id="int-02-release-persistence-and-recovery-rehearsal-not-completed"></a> [INT-02 — Release, persistence and recovery rehearsal — Not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#int-02-release-persistence-and-recovery-rehearsal-not-completed)  
<a id="12-test-matrix"></a> [12. Test matrix](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#12-test-matrix)  
<a id="13-critical-path-and-parallelization"></a> [13. Critical path and parallelization](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#13-critical-path-and-parallelization)  
<a id="14-release-migration-rollback-and-observability-gates"></a> [14. Release, migration, rollback, and observability gates](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#14-release-migration-rollback-and-observability-gates)  
<a id="release-gate-stable-public-mock-demo-not-completed"></a> [RELEASE-GATE — Stable public mock demo — Not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#release-gate-stable-public-mock-demo-not-completed)  
<a id="evidence-ledger-template"></a> [Evidence ledger template](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#evidence-ledger-template)  
<a id="15-risks-and-true-blockers"></a> [15. Risks and true blockers](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#15-risks-and-true-blockers)  
<a id="16-delegation-readiness-report"></a> [16. Delegation readiness report](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#16-delegation-readiness-report)  
<a id="st-01-implementation-evidence-2026-10-04"></a> [ST-01 implementation evidence — 2026-10-04](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-01-implementation-evidence-2026-10-04)  
<a id="verified-source-and-runners"></a> [Verified source and runners](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#verified-source-and-runners)  
<a id="dependency-assessment-and-decisions"></a> [Dependency assessment and decisions](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#dependency-assessment-and-decisions)  
<a id="contract-freeze-status"></a> [Contract freeze status](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#contract-freeze-status)  
<a id="17-product-implementation-roadmap-history-discovery-voice"></a> [17. Product implementation roadmap — history, discovery, voice](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#17-product-implementation-roadmap-history-discovery-voice)  
<a id="171-project-charter"></a> [17.1 Project charter](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#171-project-charter)  
<a id="172-codebase-reconnaissance"></a> [17.2 Codebase reconnaissance](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#172-codebase-reconnaissance)  
<a id="173-architecture-decision-register"></a> [17.3 Architecture Decision Register](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#173-architecture-decision-register)  
<a id="174-system-invariants"></a> [17.4 System invariants](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#174-system-invariants)  
<a id="175-component-graph"></a> [17.5 Component graph](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#175-component-graph)  
<a id="176-contract-registry"></a> [17.6 Contract registry](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#176-contract-registry)  
<a id="fh-guest-history-pages"></a> [FH — Guest history pages](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#fh-guest-history-pages)  
<a id="fp-reorder-proposal-from-an-immutable-receipt"></a> [FP — Reorder proposal from an immutable receipt](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#fp-reorder-proposal-from-an-immutable-receipt)  
<a id="fa-reviewed-proposal-application-and-conflict-recovery"></a> [FA — Reviewed proposal application and conflict recovery](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#fa-reviewed-proposal-application-and-conflict-recovery)  
<a id="fd-canonical-discovery-url-and-selection"></a> [FD — Canonical discovery URL and selection](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#fd-canonical-discovery-url-and-selection)  
<a id="fm-searchable-restaurant-menu"></a> [FM — Searchable restaurant menu](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#fm-searchable-restaurant-menu)  
<a id="fv-catalog-grounded-voice-interpretation"></a> [FV — Catalog-grounded voice interpretation](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#fv-catalog-grounded-voice-interpretation)  
<a id="fs-deliberate-microphonetext-input"></a> [FS — Deliberate microphone/text input](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#fs-deliberate-microphonetext-input)  
<a id="feature-integration-gate-contracts-fg1-fg2-fg3"></a> [Feature integration gate contracts FG1, FG2, FG3](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#feature-integration-gate-contracts-fg1-fg2-fg3)  
<a id="177-dependency-dag"></a> [17.7 Dependency DAG](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#177-dependency-dag)  
<a id="178-workstreams-and-execution-waves"></a> [17.8 Workstreams and execution waves](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#178-workstreams-and-execution-waves)  
<a id="179-task-index"></a> [17.9 Task index](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#179-task-index)  
<a id="1710-full-implementation-packets"></a> [17.10 Full implementation packets](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#1710-full-implementation-packets)  
<a id="oh-01-make-guest-history-browseable-beyond-the-first-page"></a> [OH-01 — Make guest history browseable beyond the first page](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#oh-01-make-guest-history-browseable-beyond-the-first-page)  
<a id="oh-02-build-a-safe-reorder-draft-using-todays-catalog"></a> [OH-02 — Build a safe reorder draft using today’s catalog](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#oh-02-build-a-safe-reorder-draft-using-todays-catalog)  
<a id="oh-03-review-and-atomically-apply-reorder-with-safe-recovery"></a> [OH-03 — Review and atomically apply reorder with safe recovery](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#oh-03-review-and-atomically-apply-reorder-with-safe-recovery)  
<a id="g1-accept-history-and-reorder-on-the-integrated-candidate"></a> [G1 — Accept history and reorder on the integrated candidate](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#g1-accept-history-and-reorder-on-the-integrated-candidate)  
<a id="ds-01-freeze-one-discovery-query-url-and-matching-contract"></a> [DS-01 — Freeze one discovery query, URL and matching contract](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#ds-01-freeze-one-discovery-query-url-and-matching-contract)  
<a id="ds-02-make-restaurant-discovery-controls-useful-and-consistent"></a> [DS-02 — Make restaurant discovery controls useful and consistent](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#ds-02-make-restaurant-discovery-controls-useful-and-consistent)  
<a id="ds-03-find-dishes-within-a-restaurant-without-losing-customization"></a> [DS-03 — Find dishes within a restaurant without losing customization](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#ds-03-find-dishes-within-a-restaurant-without-losing-customization)  
<a id="g2-accept-discovery-and-menu-browsing-before-voice-work"></a> [G2 — Accept discovery and menu browsing before voice work](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#g2-accept-discovery-and-menu-browsing-before-voice-work)  
<a id="vo-01-interpret-short-commands-using-the-selected-real-menu"></a> [VO-01 — Interpret short commands using the selected real menu](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#vo-01-interpret-short-commands-using-the-selected-real-menu)  
<a id="vo-02-capture-speech-deliberately-with-an-editable-text-fallback"></a> [VO-02 — Capture speech deliberately with an editable text fallback](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#vo-02-capture-speech-deliberately-with-an-editable-text-fallback)  
<a id="vo-03-review-voice-proposals-through-the-existing-safe-basket-flow"></a> [VO-03 — Review voice proposals through the existing safe basket flow](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#vo-03-review-voice-proposals-through-the-existing-safe-basket-flow)  
<a id="g3-accept-all-three-features-and-real-microphone-behavior"></a> [G3 — Accept all three features and real microphone behavior](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#g3-accept-all-three-features-and-real-microphone-behavior)  
<a id="1711-integration-checkpoints"></a> [17.11 Integration checkpoints](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#1711-integration-checkpoints)  
<a id="1712-test-matrix"></a> [17.12 Test matrix](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#1712-test-matrix)  
<a id="1713-critical-path-and-parallelization-plan"></a> [17.13 Critical path and parallelization plan](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#1713-critical-path-and-parallelization-plan)  
<a id="1714-release-migration-rollback-and-observability-gates"></a> [17.14 Release, migration, rollback, and observability gates](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#1714-release-migration-rollback-and-observability-gates)  
<a id="1715-risks-and-true-blockers"></a> [17.15 Risks and true blockers](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#1715-risks-and-true-blockers)  
<a id="1716-delegation-readiness-report"></a> [17.16 Delegation readiness report](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#1716-delegation-readiness-report)

**Original ticket/milestone bookmarks:** <a id="orderlyapp-development-guide--stabilization-and-product-roadmap"></a>[orderlyapp-development-guide--stabilization-and-product-roadmap](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#orderlyapp-development-guide--stabilization-and-product-roadmap) · <a id="st-01"></a>[st-01](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-01) · <a id="st-02"></a>[st-02](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-02) · <a id="st-03"></a>[st-03](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-03) · <a id="st-04"></a>[st-04](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-04) · <a id="st-05"></a>[st-05](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-05) · <a id="st-06"></a>[st-06](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-06) · <a id="st-07"></a>[st-07](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-07) · <a id="st-08"></a>[st-08](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-08) · <a id="st-09"></a>[st-09](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-09) · <a id="st-10"></a>[st-10](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-10) · <a id="st-11"></a>[st-11](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-11) · <a id="st-12"></a>[st-12](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-12) · <a id="st-13"></a>[st-13](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-13) · <a id="int-01"></a>[int-01](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#int-01) · <a id="int-02"></a>[int-02](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#int-02) · <a id="release-gate"></a>[release-gate](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#release-gate) · <a id="oh-01"></a>[oh-01](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#oh-01) · <a id="oh-02"></a>[oh-02](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#oh-02) · <a id="oh-03"></a>[oh-03](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#oh-03) · <a id="g1"></a>[g1](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#g1) · [ds-01](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#ds-01) · [ds-02](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#ds-02) · [ds-03](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#ds-03) · <a id="g2"></a>[g2](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#g2) · <a id="vo-01"></a>[vo-01](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#vo-01) · <a id="vo-02"></a>[vo-02](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#vo-02) · <a id="vo-03"></a>[vo-03](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#vo-03) · <a id="g3"></a>[g3](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#g3)

### 18.6 Contract registry

Shared schema and CON-01–67: [RS-01 frozen registry](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md). Proposed demo-only contract extension and the corrected execution graph: [contract plan](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-plan.md). Original inlined plan: [archived section 18.6](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#186-contract-registry).

### 18.7 Dependency DAG

[Canonical accepted RF-01 proposed graph](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-plan.md#187-dependency-dag).

### 18.8 Workstreams and execution waves

[Canonical accepted RF-01 30-wave schedule](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-plan.md#188-workstreams-and-execution-waves).

### 18.17.1 Contract corrections required before fixture freeze

[C-A/B/C proposal and detailed acceptance](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#18171-contract-corrections-required-before-fixture-freeze), incorporated into the [frozen shared RS-01 registry](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md). No live provider acceptance is implied.

### 18.17.2 Follow-up index and scheduling

See the RF table above and [archived original estimates](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#18172-follow-up-index-and-scheduling).

### 18.17.3 RF-01 provider-independent DEMO-SALES overlay (proposed, not implemented)

[RF-01 original amendment](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#18173-rf-01-provider-independent-demo-sales-overlay-proposed-not-implemented) and [accepted five-minute handoff](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/demo/restaurant-sales-walkthrough.md).

## Archived detailed-heading compatibility aliases

These links restore legacy `development.md#...` fragments that previously pointed inside long inlined contracts, old individual task descriptions or historical sections. The alias does **not** make the archived copy a second maintained contract or mark a ticket complete.

<a id="c0--mode-and-verification-baseline"></a> [c0  mode and verification baseline](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#c0--mode-and-verification-baseline)  
<a id="c1--guest-session-and-ownership"></a> [c1  guest session and ownership](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#c1--guest-session-and-ownership)  
<a id="c2--password-free-presentation-profile"></a> [c2  password free presentation profile](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#c2--password-free-presentation-profile)  
<a id="c3--canonical-catalog-and-cart-validation"></a> [c3  canonical catalog and cart validation](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#c3--canonical-catalog-and-cart-validation)  
<a id="c4--durable-revisioned-cart"></a> [c4  durable revisioned cart](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#c4--durable-revisioned-cart)  
<a id="c5--server-quote-and-immutable-receipt"></a> [c5  server quote and immutable receipt](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#c5--server-quote-and-immutable-receipt)  
<a id="c6--atomic-idempotent-checkout"></a> [c6  atomic idempotent checkout](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#c6--atomic-idempotent-checkout)  
<a id="c7--web-adapter-and-recovery-state"></a> [c7  web adapter and recovery state](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#c7--web-adapter-and-recovery-state)  
<a id="c8--readiness-lifecycle-and-restart"></a> [c8  readiness lifecycle and restart](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#c8--readiness-lifecycle-and-restart)  
<a id="c5-pricing-and-checkout-details--exact-rules"></a> [c5 pricing and checkout details  exact rules](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#c5-pricing-and-checkout-details--exact-rules)  
<a id="st-01--reproduce-the-baseline-and-publish-executable-contracts"></a> [st 01  reproduce the baseline and publish executable contracts](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-01--reproduce-the-baseline-and-publish-executable-contracts)  
<a id="st-02--give-each-visitor-a-private-server-issued-guest-session"></a> [st 02  give each visitor a private server issued guest session](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-02--give-each-visitor-a-private-server-issued-guest-session)  
<a id="st-03--replace-local-passwords-with-honest-demo-profiles"></a> [st 03  replace local passwords with honest demo profiles](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-03--replace-local-passwords-with-honest-demo-profiles)  
<a id="st-04--validate-and-price-items-from-one-canonical-catalog"></a> [st 04  validate and price items from one canonical catalog](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-04--validate-and-price-items-from-one-canonical-catalog)  
<a id="st-05--persist-baskets-with-revisions-and-no-hidden-failover"></a> [st 05  persist baskets with revisions and no hidden failover](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-05--persist-baskets-with-revisions-and-no-hidden-failover)  
<a id="st-06--save-complete-receipts-with-deterministic-money-rules"></a> [st 06  save complete receipts with deterministic money rules](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-06--save-complete-receipts-with-deterministic-money-rules)  
<a id="st-07--make-checkout-atomic-and-safe-to-retry"></a> [st 07  make checkout atomic and safe to retry](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-07--make-checkout-atomic-and-safe-to-retry)  
<a id="st-08--connect-discovery-customization-and-basket-to-the-api"></a> [st 08  connect discovery customization and basket to the api](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-08--connect-discovery-customization-and-basket-to-the-api)  
<a id="st-09--make-checkout-confirmation-and-history-recover-honestly"></a> [st 09  make checkout confirmation and history recover honestly](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-09--make-checkout-confirmation-and-history-recover-honestly)  
<a id="st-10--finish-address-selection-safe-navigation-and-resilient-ui"></a> [st 10  finish address selection safe navigation and resilient ui](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-10--finish-address-selection-safe-navigation-and-resilient-ui)  
<a id="st-11--make-startup-readiness-retention-and-recovery-truthful"></a> [st 11  make startup readiness retention and recovery truthful](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-11--make-startup-readiness-retention-and-recovery-truthful)  
<a id="st-12--expand-ci-and-refresh-release-dependencies"></a> [st 12  expand ci and refresh release dependencies](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-12--expand-ci-and-refresh-release-dependencies)  
<a id="st-13--reconcile-documentation-and-verify-the-public-candidate"></a> [st 13  reconcile documentation and verify the public candidate](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-13--reconcile-documentation-and-verify-the-public-candidate)  
<a id="int-01--real-manual-ordering-journey--completed-disclosed-separate-local-pass"></a> [int 01  real manual ordering journey  completed disclosed separate local pass](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#int-01--real-manual-ordering-journey--completed-disclosed-separate-local-pass)  
<a id="int-02--release-persistence-and-recovery-rehearsal--not-completed"></a> [int 02  release persistence and recovery rehearsal  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#int-02--release-persistence-and-recovery-rehearsal--not-completed)  
<a id="release-gate--stable-public-mock-demo--not-completed"></a> [release gate  stable public mock demo  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#release-gate--stable-public-mock-demo--not-completed)  
<a id="st-01-implementation-evidence--2026-10-04"></a> [st 01 implementation evidence  2026 10 04](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#st-01-implementation-evidence--2026-10-04)  
<a id="17-product-implementation-roadmap--history-discovery-voice"></a> [17 product implementation roadmap  history discovery voice](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#17-product-implementation-roadmap--history-discovery-voice)  
<a id="fh--guest-history-pages"></a> [fh  guest history pages](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#fh--guest-history-pages)  
<a id="fp--reorder-proposal-from-an-immutable-receipt"></a> [fp  reorder proposal from an immutable receipt](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#fp--reorder-proposal-from-an-immutable-receipt)  
<a id="fa--reviewed-proposal-application-and-conflict-recovery"></a> [fa  reviewed proposal application and conflict recovery](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#fa--reviewed-proposal-application-and-conflict-recovery)  
<a id="fd--canonical-discovery-url-and-selection"></a> [fd  canonical discovery url and selection](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#fd--canonical-discovery-url-and-selection)  
<a id="fm--searchable-restaurant-menu"></a> [fm  searchable restaurant menu](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#fm--searchable-restaurant-menu)  
<a id="fv--catalog-grounded-voice-interpretation"></a> [fv  catalog grounded voice interpretation](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#fv--catalog-grounded-voice-interpretation)  
<a id="fs--deliberate-microphonetext-input"></a> [fs  deliberate microphonetext input](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#fs--deliberate-microphonetext-input)  
<a id="oh-01--make-guest-history-browseable-beyond-the-first-page"></a> [oh 01  make guest history browseable beyond the first page](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#oh-01--make-guest-history-browseable-beyond-the-first-page)  
<a id="oh-02--build-a-safe-reorder-draft-using-todays-catalog"></a> [oh 02  build a safe reorder draft using todays catalog](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#oh-02--build-a-safe-reorder-draft-using-todays-catalog)  
<a id="oh-03--review-and-atomically-apply-reorder-with-safe-recovery"></a> [oh 03  review and atomically apply reorder with safe recovery](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#oh-03--review-and-atomically-apply-reorder-with-safe-recovery)  
<a id="g1--accept-history-and-reorder-on-the-integrated-candidate"></a> [g1  accept history and reorder on the integrated candidate](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#g1--accept-history-and-reorder-on-the-integrated-candidate)  
<a id="ds-01--freeze-one-discovery-query-url-and-matching-contract"></a> [ds 01  freeze one discovery query url and matching contract](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#ds-01--freeze-one-discovery-query-url-and-matching-contract)  
<a id="ds-02--make-restaurant-discovery-controls-useful-and-consistent"></a> [ds 02  make restaurant discovery controls useful and consistent](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#ds-02--make-restaurant-discovery-controls-useful-and-consistent)  
<a id="ds-03--find-dishes-within-a-restaurant-without-losing-customization"></a> [ds 03  find dishes within a restaurant without losing customization](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#ds-03--find-dishes-within-a-restaurant-without-losing-customization)  
<a id="g2--accept-discovery-and-menu-browsing-before-voice-work"></a> [g2  accept discovery and menu browsing before voice work](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#g2--accept-discovery-and-menu-browsing-before-voice-work)  
<a id="vo-01--interpret-short-commands-using-the-selected-real-menu"></a> [vo 01  interpret short commands using the selected real menu](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#vo-01--interpret-short-commands-using-the-selected-real-menu)  
<a id="vo-02--capture-speech-deliberately-with-an-editable-text-fallback"></a> [vo 02  capture speech deliberately with an editable text fallback](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#vo-02--capture-speech-deliberately-with-an-editable-text-fallback)  
<a id="vo-03--review-voice-proposals-through-the-existing-safe-basket-flow"></a> [vo 03  review voice proposals through the existing safe basket flow](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#vo-03--review-voice-proposals-through-the-existing-safe-basket-flow)  
<a id="g3--accept-all-three-features-and-real-microphone-behavior"></a> [g3  accept all three features and real microphone behavior](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#g3--accept-all-three-features-and-real-microphone-behavior)  
<a id="181-project-charter"></a> [181 project charter](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#181-project-charter)  
<a id="182-codebase-reconnaissance"></a> [182 codebase reconnaissance](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#182-codebase-reconnaissance)  
<a id="183-architecture-decision-register"></a> [183 architecture decision register](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#183-architecture-decision-register)  
<a id="184-system-invariants"></a> [184 system invariants](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#184-system-invariants)  
<a id="185-component-graph"></a> [185 component graph](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#185-component-graph)  
<a id="shared-wire-authorization-and-failure-semantics"></a> [shared wire authorization and failure semantics](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#shared-wire-authorization-and-failure-semantics)  
<a id="dto-definitions"></a> [dto definitions](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#dto-definitions)  
<a id="proposed-storage-schema"></a> [proposed storage schema](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#proposed-storage-schema)  
<a id="db-a"></a> [db a](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#db-a)  
<a id="db-b"></a> [db b](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#db-b)  
<a id="db-c"></a> [db c](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#db-c)  
<a id="db-d"></a> [db d](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#db-d)  
<a id="db-e"></a> [db e](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#db-e)  
<a id="db-f"></a> [db f](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#db-f)  
<a id="con-01--freeze-live-v1-envelopes-and-synthetic-consumer-fixtures"></a> [con 01  freeze live v1 envelopes and synthetic consumer fixtures](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-01--freeze-live-v1-envelopes-and-synthetic-consumer-fixtures)  
<a id="con-02--add-live-restaurant-configuration-and-table-storage"></a> [con 02  add live restaurant configuration and table storage](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-02--add-live-restaurant-configuration-and-table-storage)  
<a id="con-03--add-restaurant-owned-order-receipt-and-action-ledgers"></a> [con 03  add restaurant owned order receipt and action ledgers](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-03--add-restaurant-owned-order-receipt-and-action-ledgers)  
<a id="con-04--add-memberships-and-an-explicit-initial-owner-bootstrap"></a> [con 04  add memberships and an explicit initial owner bootstrap](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-04--add-memberships-and-an-explicit-initial-owner-bootstrap)  
<a id="con-05--verify-clerk-session-tokens-in-the-backend"></a> [con 05  verify clerk session tokens in the backend](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-05--verify-clerk-session-tokens-in-the-backend)  
<a id="con-06--authorize-restaurant-roles-and-revoke-staff-membership"></a> [con 06  authorize restaurant roles and revoke staff membership](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-06--authorize-restaurant-roles-and-revoke-staff-membership)  
<a id="con-07--extend-the-same-origin-gateway-for-explicit-live-routes"></a> [con 07  extend the same origin gateway for explicit live routes](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-07--extend-the-same-origin-gateway-for-explicit-live-routes)  
<a id="con-08--provide-staff-sign-in-and-active-restaurant-selection"></a> [con 08  provide staff sign in and active restaurant selection](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-08--provide-staff-sign-in-and-active-restaurant-selection)  
<a id="con-09--read-and-update-restaurant-branding-and-ordering-hours"></a> [con 09  read and update restaurant branding and ordering hours](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-09--read-and-update-restaurant-branding-and-ordering-hours)  
<a id="con-10--publish-owner-menu-edits-and-staff-availability-edits"></a> [con 10  publish owner menu edits and staff availability edits](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-10--publish-owner-menu-edits-and-staff-availability-edits)  
<a id="con-11--freeze-restaurant-specific-pricing-and-receipt-inputs"></a> [con 11  freeze restaurant specific pricing and receipt inputs](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-11--freeze-restaurant-specific-pricing-and-receipt-inputs)  
<a id="con-12--create-active-table-links-without-granting-order-access"></a> [con 12  create active table links without granting order access](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-12--create-active-table-links-without-granting-order-access)  
<a id="con-13--serve-a-scoped-live-menu-and-current-availability"></a> [con 13  serve a scoped live menu and current availability](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-13--serve-a-scoped-live-menu-and-current-availability)  
<a id="con-14--persist-a-separate-revisioned-live-basket"></a> [con 14  persist a separate revisioned live basket](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-14--persist-a-separate-revisioned-live-basket)  
<a id="con-15--calculate-one-versioned-live-quote"></a> [con 15  calculate one versioned live quote](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-15--calculate-one-versioned-live-quote)  
<a id="con-16--store-owner-defined-public-promotion-rules"></a> [con 16  store owner defined public promotion rules](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-16--store-owner-defined-public-promotion-rules)  
<a id="con-17--apply-promotion-checks-to-live-quotes"></a> [con 17  apply promotion checks to live quotes](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-17--apply-promotion-checks-to-live-quotes)  
<a id="con-18--commit-or-replay-one-live-order-atomically"></a> [con 18  commit or replay one live order atomically](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-18--commit-or-replay-one-live-order-atomically)  
<a id="con-19--read-live-receipts-through-revocable-guest-access"></a> [con 19  read live receipts through revocable guest access](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-19--read-live-receipts-through-revocable-guest-access)  
<a id="con-20--read-a-bounded-staff-queue-and-selected-order"></a> [con 20  read a bounded staff queue and selected order](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-20--read-a-bounded-staff-queue-and-selected-order)  
<a id="con-21--apply-versioned-staff-order-transitions"></a> [con 21  apply versioned staff order transitions](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-21--apply-versioned-staff-order-transitions)  
<a id="con-22--record-exactly-one-full-payment"></a> [con 22  record exactly one full payment](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-22--record-exactly-one-full-payment)  
<a id="con-23--append-payment-reversals-and-close-settlement-work"></a> [con 23  append payment reversals and close settlement work](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-23--append-payment-reversals-and-close-settlement-work)  
<a id="con-24--persist-contacts-and-separate-channel-consent-evidence"></a> [con 24  persist contacts and separate channel consent evidence](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-24--persist-contacts-and-separate-channel-consent-evidence)  
<a id="con-25--capture-optional-customer-marketing-consent-independently"></a> [con 25  capture optional customer marketing consent independently](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-25--capture-optional-customer-marketing-consent-independently)  
<a id="con-26--suppress-a-channel-through-an-unguessable-unsubscribe-link"></a> [con 26  suppress a channel through an unguessable unsubscribe link](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-26--suppress-a-channel-through-an-unguessable-unsubscribe-link)  
<a id="con-27--store-campaign-drafts-approvals-and-recipient-work"></a> [con 27  store campaign drafts approvals and recipient work](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-27--store-campaign-drafts-approvals-and-recipient-work)  
<a id="con-28--create-and-edit-owner-campaign-drafts"></a> [con 28  create and edit owner campaign drafts](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-28--create-and-edit-owner-campaign-drafts)  
<a id="con-29--freeze-and-approve-a-bounded-campaign-preview"></a> [con 29  freeze and approve a bounded campaign preview](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-29--freeze-and-approve-a-bounded-campaign-preview)  
<a id="con-30--validate-restaurant-owned-provider-configuration-without-exposing-secrets"></a> [con 30  validate restaurant owned provider configuration without exposing secrets](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-30--validate-restaurant-owned-provider-configuration-without-exposing-secrets)  
<a id="con-31--send-one-approved-sms-through-msg91"></a> [con 31  send one approved sms through msg91](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-31--send-one-approved-sms-through-msg91)  
<a id="con-32--send-one-approved-email-through-sendgrid"></a> [con 32  send one approved email through sendgrid](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-32--send-one-approved-email-through-sendgrid)  
<a id="con-33--claim-recipient-work-with-durable-leases-and-cost-reservations"></a> [con 33  claim recipient work with durable leases and cost reservations](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-33--claim-recipient-work-with-durable-leases-and-cost-reservations)  
<a id="con-34--dispatch-claimed-work-and-reconcile-durable-outcomes"></a> [con 34  dispatch claimed work and reconcile durable outcomes](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-34--dispatch-claimed-work-and-reconcile-durable-outcomes)  
<a id="con-35--authenticate-and-reduce-sendgrid-event-callbacks"></a> [con 35  authenticate and reduce sendgrid event callbacks](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-35--authenticate-and-reduce-sendgrid-event-callbacks)  
<a id="con-36--reconcile-sms-delivery-using-authenticated-provider-evidence"></a> [con 36  reconcile sms delivery using authenticated provider evidence](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-36--reconcile-sms-delivery-using-authenticated-provider-evidence)  
<a id="con-37--pause-campaigns-and-expose-safe-reconciliation-status"></a> [con 37  pause campaigns and expose safe reconciliation status](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-37--pause-campaigns-and-expose-safe-reconciliation-status)  
<a id="con-38--read-operational-and-campaign-summaries-without-revenue-claims"></a> [con 38  read operational and campaign summaries without revenue claims](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-38--read-operational-and-campaign-summaries-without-revenue-claims)  
<a id="con-39--apply-lightdark-tokens-with-pre-paint-preference-restoration"></a> [con 39  apply lightdark tokens with pre paint preference restoration](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-39--apply-lightdark-tokens-with-pre-paint-preference-restoration)  
<a id="con-40--build-live-role-shells-and-stable-accessible-feedback"></a> [con 40  build live role shells and stable accessible feedback](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-40--build-live-role-shells-and-stable-accessible-feedback)  
<a id="con-41--create-a-typed-live-api-adapter-with-safe-uncertainty"></a> [con 41  create a typed live api adapter with safe uncertainty](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-41--create-a-typed-live-api-adapter-with-safe-uncertainty)  
<a id="con-42--render-menu-first-live-ordering-with-fulfillment-context"></a> [con 42  render menu first live ordering with fulfillment context](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-42--render-menu-first-live-ordering-with-fulfillment-context)  
<a id="con-43--render-one-live-basket-with-responsive-summary-and-review"></a> [con 43  render one live basket with responsive summary and review](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-43--render-one-live-basket-with-responsive-summary-and-review)  
<a id="con-44--review-and-submit-a-live-pay-at-restaurant-order"></a> [con 44  review and submit a live pay at restaurant order](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-44--review-and-submit-a-live-pay-at-restaurant-order)  
<a id="con-45--recover-an-uncertain-live-order-across-reload-and-theme-changes"></a> [con 45  recover an uncertain live order across reload and theme changes](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-45--recover-an-uncertain-live-order-across-reload-and-theme-changes)  
<a id="con-46--show-receiptstatus-and-separate-optional-marketing-opt-in"></a> [con 46  show receiptstatus and separate optional marketing opt in](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-46--show-receiptstatus-and-separate-optional-marketing-opt-in)  
<a id="con-47--render-the-staff-queue-with-stale-data-protection"></a> [con 47  render the staff queue with stale data protection](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-47--render-the-staff-queue-with-stale-data-protection)  
<a id="con-48--use-one-order-detail-controller-across-phone-and-wide-layouts"></a> [con 48  use one order detail controller across phone and wide layouts](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-48--use-one-order-detail-controller-across-phone-and-wide-layouts)  
<a id="con-49--record-payment-and-reversal-through-explicit-inline-forms"></a> [con 49  record payment and reversal through explicit inline forms](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-49--record-payment-and-reversal-through-explicit-inline-forms)  
<a id="con-50--provide-owner-settings-tables-and-staff-membership-screens"></a> [con 50  provide owner settings tables and staff membership screens](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-50--provide-owner-settings-tables-and-staff-membership-screens)  
<a id="con-51--provide-owner-menu-pricing-and-staff-availability-controls"></a> [con 51  provide owner menu pricing and staff availability controls](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-51--provide-owner-menu-pricing-and-staff-availability-controls)  
<a id="con-52--create-a-draft-first-marketing-screen"></a> [con 52  create a draft first marketing screen](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-52--create-a-draft-first-marketing-screen)  
<a id="con-53--review-exact-campaign-recipients-content-and-maximum-cost"></a> [con 53  review exact campaign recipients content and maximum cost](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-53--review-exact-campaign-recipients-content-and-maximum-cost)  
<a id="con-54--display-campaign-outcomes-and-owner-activity-summaries"></a> [con 54  display campaign outcomes and owner activity summaries](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-54--display-campaign-outcomes-and-owner-activity-summaries)  
<a id="con-55--capture-editable-browser-speech-with-manual-fallback"></a> [con 55  capture editable browser speech with manual fallback](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-55--capture-editable-browser-speech-with-manual-fallback)  
<a id="con-56--parse-voice-against-only-the-selected-live-catalog"></a> [con 56  parse voice against only the selected live catalog](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-56--parse-voice-against-only-the-selected-live-catalog)  
<a id="con-57--apply-reviewed-voice-proposals-through-the-same-basket-path"></a> [con 57  apply reviewed voice proposals through the same basket path](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-57--apply-reviewed-voice-proposals-through-the-same-basket-path)  
<a id="con-58--isolate-synthetic-role-demos-and-deny-all-external-side-effects"></a> [con 58  isolate synthetic role demos and deny all external side effects](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-58--isolate-synthetic-role-demos-and-deny-all-external-side-effects)  
<a id="con-59--present-a-connected-sales-demo-with-visible-simulation-labels"></a> [con 59  present a connected sales demo with visible simulation labels](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-59--present-a-connected-sales-demo-with-visible-simulation-labels)  
<a id="con-60--expose-live-readiness-safe-logs-and-worker-heartbeat"></a> [con 60  expose live readiness safe logs and worker heartbeat](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-60--expose-live-readiness-safe-logs-and-worker-heartbeat)  
<a id="con-61--declare-an-opt-in-worker-and-compatible-deployment-sequence"></a> [con 61  declare an opt in worker and compatible deployment sequence](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-61--declare-an-opt-in-worker-and-compatible-deployment-sequence)  
<a id="con-62--add-live-contract-and-critical-path-tests-to-existing-ci"></a> [con 62  add live contract and critical path tests to existing ci](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-62--add-live-contract-and-critical-path-tests-to-existing-ci)  
<a id="con-63--specify-retention-export-and-deletion-policy-before-destructive-work"></a> [con 63  specify retention export and deletion policy before destructive work](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-63--specify-retention-export-and-deletion-policy-before-destructive-work)  
<a id="con-64--prove-backup-restore-and-compatible-rollback-in-isolation"></a> [con 64  prove backup restore and compatible rollback in isolation](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-64--prove-backup-restore-and-compatible-rollback-in-isolation)  
<a id="con-65--collect-pilot-pricing-provider-and-real-device-acceptance-evidence"></a> [con 65  collect pilot pricing provider and real device acceptance evidence](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-65--collect-pilot-pricing-provider-and-real-device-acceptance-evidence)  
<a id="con-66--edit-public-offers-in-the-owner-marketing-workspace"></a> [con 66  edit public offers in the owner marketing workspace](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-66--edit-public-offers-in-the-owner-marketing-workspace)  
<a id="con-67--provision-a-disabled-live-restaurant-without-adopting-mock-data"></a> [con 67  provision a disabled live restaurant without adopting mock data](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/contracts/restaurant-service-v1.md#con-67--provision-a-disabled-live-restaurant-without-adopting-mock-data)  
<a id="rs-01--freeze-live-v1-envelopes-and-synthetic-consumer-fixtures--completed-synthetic-freeze-pr-61-provider-work-separate"></a> [rs 01  freeze live v1 envelopes and synthetic consumer fixtures  completed synthetic freeze pr 6](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-01.md)  
<a id="rs-02--add-live-restaurant-configuration-and-table-storage--not-completed"></a> [rs 02  add live restaurant configuration and table storage  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-02.md)  
<a id="rs-03--add-restaurant-owned-order-receipt-and-action-ledgers--not-completed"></a> [rs 03  add restaurant owned order receipt and action ledgers  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-03.md)  
<a id="rs-04--add-memberships-and-an-explicit-initial-owner-bootstrap--not-completed"></a> [rs 04  add memberships and an explicit initial owner bootstrap  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-04.md)  
<a id="rs-05--verify-clerk-session-tokens-in-the-backend--not-completed"></a> [rs 05  verify clerk session tokens in the backend  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-05.md)  
<a id="rs-06--authorize-restaurant-roles-and-revoke-staff-membership--not-completed"></a> [rs 06  authorize restaurant roles and revoke staff membership  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-06.md)  
<a id="rs-07--extend-the-same-origin-gateway-for-explicit-live-routes--not-completed"></a> [rs 07  extend the same origin gateway for explicit live routes  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-07.md)  
<a id="rs-08--provide-staff-sign-in-and-active-restaurant-selection--not-completed"></a> [rs 08  provide staff sign in and active restaurant selection  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-08.md)  
<a id="rs-09--read-and-update-restaurant-branding-and-ordering-hours--not-completed"></a> [rs 09  read and update restaurant branding and ordering hours  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-09.md)  
<a id="rs-10--publish-owner-menu-edits-and-staff-availability-edits--not-completed"></a> [rs 10  publish owner menu edits and staff availability edits  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-10.md)  
<a id="rs-11--freeze-restaurant-specific-pricing-and-receipt-inputs--not-completed"></a> [rs 11  freeze restaurant specific pricing and receipt inputs  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-11.md)  
<a id="rs-12--create-active-table-links-without-granting-order-access--not-completed"></a> [rs 12  create active table links without granting order access  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-12.md)  
<a id="rs-13--serve-a-scoped-live-menu-and-current-availability--not-completed"></a> [rs 13  serve a scoped live menu and current availability  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-13.md)  
<a id="rs-14--persist-a-separate-revisioned-live-basket--not-completed"></a> [rs 14  persist a separate revisioned live basket  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-14.md)  
<a id="rs-15--calculate-one-versioned-live-quote--not-completed"></a> [rs 15  calculate one versioned live quote  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-15.md)  
<a id="rs-16--store-owner-defined-public-promotion-rules--not-completed"></a> [rs 16  store owner defined public promotion rules  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-16.md)  
<a id="rs-17--apply-promotion-checks-to-live-quotes--not-completed"></a> [rs 17  apply promotion checks to live quotes  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-17.md)  
<a id="rs-18--commit-or-replay-one-live-order-atomically--not-completed"></a> [rs 18  commit or replay one live order atomically  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-18.md)  
<a id="rs-19--read-live-receipts-through-revocable-guest-access--not-completed"></a> [rs 19  read live receipts through revocable guest access  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-19.md)  
<a id="rs-20--read-a-bounded-staff-queue-and-selected-order--not-completed"></a> [rs 20  read a bounded staff queue and selected order  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-20.md)  
<a id="rs-21--apply-versioned-staff-order-transitions--not-completed"></a> [rs 21  apply versioned staff order transitions  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-21.md)  
<a id="rs-22--record-exactly-one-full-payment--not-completed"></a> [rs 22  record exactly one full payment  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-22.md)  
<a id="rs-23--append-payment-reversals-and-close-settlement-work--not-completed"></a> [rs 23  append payment reversals and close settlement work  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-23.md)  
<a id="rs-24--persist-contacts-and-separate-channel-consent-evidence--not-completed"></a> [rs 24  persist contacts and separate channel consent evidence  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-24.md)  
<a id="rs-25--capture-optional-customer-marketing-consent-independently--not-completed"></a> [rs 25  capture optional customer marketing consent independently  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-25.md)  
<a id="rs-26--suppress-a-channel-through-an-unguessable-unsubscribe-link--not-completed"></a> [rs 26  suppress a channel through an unguessable unsubscribe link  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-26.md)  
<a id="rs-27--store-campaign-drafts-approvals-and-recipient-work--not-completed"></a> [rs 27  store campaign drafts approvals and recipient work  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-27.md)  
<a id="rs-28--create-and-edit-owner-campaign-drafts--not-completed"></a> [rs 28  create and edit owner campaign drafts  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-28.md)  
<a id="rs-29--freeze-and-approve-a-bounded-campaign-preview--not-completed"></a> [rs 29  freeze and approve a bounded campaign preview  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-29.md)  
<a id="rs-30--validate-restaurant-owned-provider-configuration-without-exposing-secrets--not-completed"></a> [rs 30  validate restaurant owned provider configuration without exposing secrets  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-30.md)  
<a id="rs-31--send-one-approved-sms-through-msg91--not-completed"></a> [rs 31  send one approved sms through msg91  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-31.md)  
<a id="rs-32--send-one-approved-email-through-sendgrid--not-completed"></a> [rs 32  send one approved email through sendgrid  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-32.md)  
<a id="rs-33--claim-recipient-work-with-durable-leases-and-cost-reservations--not-completed"></a> [rs 33  claim recipient work with durable leases and cost reservations  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-33.md)  
<a id="rs-34--dispatch-claimed-work-and-reconcile-durable-outcomes--not-completed"></a> [rs 34  dispatch claimed work and reconcile durable outcomes  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-34.md)  
<a id="rs-35--authenticate-and-reduce-sendgrid-event-callbacks--not-completed"></a> [rs 35  authenticate and reduce sendgrid event callbacks  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-35.md)  
<a id="rs-36--reconcile-sms-delivery-using-authenticated-provider-evidence--not-completed"></a> [rs 36  reconcile sms delivery using authenticated provider evidence  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-36.md)  
<a id="rs-37--pause-campaigns-and-expose-safe-reconciliation-status--not-completed"></a> [rs 37  pause campaigns and expose safe reconciliation status  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-37.md)  
<a id="rs-38--read-operational-and-campaign-summaries-without-revenue-claims--not-completed"></a> [rs 38  read operational and campaign summaries without revenue claims  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-38.md)  
<a id="rs-39--apply-lightdark-tokens-with-pre-paint-preference-restoration--not-completed"></a> [rs 39  apply lightdark tokens with pre paint preference restoration  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-39.md)  
<a id="rs-40--build-live-role-shells-and-stable-accessible-feedback--not-completed"></a> [rs 40  build live role shells and stable accessible feedback  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-40.md)  
<a id="rs-41--create-a-typed-live-api-adapter-with-safe-uncertainty--not-completed"></a> [rs 41  create a typed live api adapter with safe uncertainty  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-41.md)  
<a id="rs-42--render-menu-first-live-ordering-with-fulfillment-context--not-completed"></a> [rs 42  render menu first live ordering with fulfillment context  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-42.md)  
<a id="rs-43--render-one-live-basket-with-responsive-summary-and-review--not-completed"></a> [rs 43  render one live basket with responsive summary and review  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-43.md)  
<a id="rs-44--review-and-submit-a-live-pay-at-restaurant-order--not-completed"></a> [rs 44  review and submit a live pay at restaurant order  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-44.md)  
<a id="rs-45--recover-an-uncertain-live-order-across-reload-and-theme-changes--not-completed"></a> [rs 45  recover an uncertain live order across reload and theme changes  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-45.md)  
<a id="rs-46--show-receiptstatus-and-separate-optional-marketing-opt-in--not-completed"></a> [rs 46  show receiptstatus and separate optional marketing opt in  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-46.md)  
<a id="rs-47--render-the-staff-queue-with-stale-data-protection--not-completed"></a> [rs 47  render the staff queue with stale data protection  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-47.md)  
<a id="rs-48--use-one-order-detail-controller-across-phone-and-wide-layouts--not-completed"></a> [rs 48  use one order detail controller across phone and wide layouts  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-48.md)  
<a id="rs-49--record-payment-and-reversal-through-explicit-inline-forms--not-completed"></a> [rs 49  record payment and reversal through explicit inline forms  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-49.md)  
<a id="rs-50--provide-owner-settings-tables-and-staff-membership-screens--not-completed"></a> [rs 50  provide owner settings tables and staff membership screens  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-50.md)  
<a id="rs-51--provide-owner-menu-pricing-and-staff-availability-controls--not-completed"></a> [rs 51  provide owner menu pricing and staff availability controls  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-51.md)  
<a id="rs-52--create-a-draft-first-marketing-screen--not-completed"></a> [rs 52  create a draft first marketing screen  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-52.md)  
<a id="rs-53--review-exact-campaign-recipients-content-and-maximum-cost--not-completed"></a> [rs 53  review exact campaign recipients content and maximum cost  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-53.md)  
<a id="rs-54--display-campaign-outcomes-and-owner-activity-summaries--not-completed"></a> [rs 54  display campaign outcomes and owner activity summaries  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-54.md)  
<a id="rs-55--capture-editable-browser-speech-with-manual-fallback--not-completed"></a> [rs 55  capture editable browser speech with manual fallback  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-55.md)  
<a id="rs-56--parse-voice-against-only-the-selected-live-catalog--not-completed"></a> [rs 56  parse voice against only the selected live catalog  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-56.md)  
<a id="rs-57--apply-reviewed-voice-proposals-through-the-same-basket-path--not-completed"></a> [rs 57  apply reviewed voice proposals through the same basket path  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-57.md)  
<a id="rs-58--isolate-synthetic-role-demos-and-deny-all-external-side-effects--not-completed"></a> [rs 58  isolate synthetic role demos and deny all external side effects  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-58.md)  
<a id="rs-59--present-a-connected-sales-demo-with-visible-simulation-labels--not-completed"></a> [rs 59  present a connected sales demo with visible simulation labels  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-59.md)  
<a id="rs-60--expose-live-readiness-safe-logs-and-worker-heartbeat--not-completed"></a> [rs 60  expose live readiness safe logs and worker heartbeat  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-60.md)  
<a id="rs-61--declare-an-opt-in-worker-and-compatible-deployment-sequence--not-completed"></a> [rs 61  declare an opt in worker and compatible deployment sequence  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-61.md)  
<a id="rs-62--add-live-contract-and-critical-path-tests-to-existing-ci--not-completed"></a> [rs 62  add live contract and critical path tests to existing ci  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-62.md)  
<a id="rs-63--specify-retention-export-and-deletion-policy-before-destructive-work--not-completed"></a> [rs 63  specify retention export and deletion policy before destructive work  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-63.md)  
<a id="rs-64--prove-backup-restore-and-compatible-rollback-in-isolation--not-completed"></a> [rs 64  prove backup restore and compatible rollback in isolation  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-64.md)  
<a id="rs-65--collect-pilot-pricing-provider-and-real-device-acceptance-evidence--not-completed"></a> [rs 65  collect pilot pricing provider and real device acceptance evidence  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-65.md)  
<a id="rs-66--edit-public-offers-in-the-owner-marketing-workspace--not-completed"></a> [rs 66  edit public offers in the owner marketing workspace  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-66.md)  
<a id="rs-67--provision-a-disabled-live-restaurant-without-adopting-mock-data--not-completed"></a> [rs 67  provision a disabled live restaurant without adopting mock data  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/tickets/restaurant-service/RS-67.md)  
<a id="1811-integration-checkpoints"></a> [1811 integration checkpoints](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#1811-integration-checkpoints)  
<a id="rs-int01--identity-catalog-and-live-checkout--not-completed"></a> [rs int01  identity catalog and live checkout  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#rs-int01--identity-catalog-and-live-checkout--not-completed)  
<a id="rs-int02--customer-and-staff-operationalpayment-handoff--not-completed"></a> [rs int02  customer and staff operationalpayment handoff  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#rs-int02--customer-and-staff-operationalpayment-handoff--not-completed)  
<a id="rs-int03--campaign-approval-worker-and-feedback-handoff--not-completed"></a> [rs int03  campaign approval worker and feedback handoff  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#rs-int03--campaign-approval-worker-and-feedback-handoff--not-completed)  
<a id="rs-int04--whole-synthetic-service-and-compatibility--not-completed"></a> [rs int04  whole synthetic service and compatibility  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#rs-int04--whole-synthetic-service-and-compatibility--not-completed)  
<a id="1812-test-matrix"></a> [1812 test matrix](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#1812-test-matrix)  
<a id="1813-critical-path-and-parallelization-plan"></a> [1813 critical path and parallelization plan](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#1813-critical-path-and-parallelization-plan)  
<a id="1814-release-migration-rollback-and-observability-gates"></a> [1814 release migration rollback and observability gates](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#1814-release-migration-rollback-and-observability-gates)  
<a id="1815-risks-and-true-blockers"></a> [1815 risks and true blockers](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#1815-risks-and-true-blockers)  
<a id="1816-delegation-readiness-report"></a> [1816 delegation readiness report](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#1816-delegation-readiness-report)  
<a id="rf-01--define-an-earlier-complete-synthetic-sales-demo--planning-proposal-in-unmerged-review-branch"></a> [rf 01  define an earlier complete synthetic sales demo  planning proposal in unmerged review bra](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#rf-01--define-an-earlier-complete-synthetic-sales-demo--planning-proposal-in-unmerged-review-branch)  
<a id="rf-02--prepare-the-paid-pilot-offer-and-evidence-checklist--not-completed"></a> [rf 02  prepare the paid pilot offer and evidence checklist  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#rf-02--prepare-the-paid-pilot-offer-and-evidence-checklist--not-completed)  
<a id="rf-03--make-new-and-waiting-orders-noticeable-to-staff--not-completed"></a> [rf 03  make new and waiting orders noticeable to staff  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#rf-03--make-new-and-waiting-orders-noticeable-to-staff--not-completed)  
<a id="rf-04--rehearse-manual-service-during-outages-without-duplicate-orders--not-completed"></a> [rf 04  rehearse manual service during outages without duplicate orders  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#rf-04--rehearse-manual-service-during-outages-without-duplicate-orders--not-completed)  
<a id="rf-05--split-the-master-guide-without-losing-executable-ticket-context--not-completed"></a> [rf 05  split the master guide without losing executable ticket context  not completed](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/docs/plans/orderly-history.md#rf-05--split-the-master-guide-without-losing-executable-ticket-context--not-completed)

<a id="0-intern-execution-handbook"></a> [0-intern-execution-handbook](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#0-intern-execution-handbook)  
<a id="02-establish-a-reproducible-local-baseline"></a> [02-establish-a-reproducible-local-baseline](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#02-establish-a-reproducible-local-baseline)  
<a id="18-restaurant-service-implementation-tickets"></a> [18-restaurant-service-implementation-tickets](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#18-restaurant-service-implementation-tickets)  
<a id="1810-full-implementation-packets"></a> [1810-full-implementation-packets](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#1810-full-implementation-packets)  
<a id="1811-integration-checkpoints-and-release"></a> [1811-integration-checkpoints-and-release](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#1811-integration-checkpoints-and-release)  
<a id="1817-review-amendments-and-follow-up-tickets"></a> [1817-review-amendments-and-follow-up-tickets](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#1817-review-amendments-and-follow-up-tickets)  
<a id="189-task-index"></a> [189-task-index](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#189-task-index)  
<a id="how-to-read-and-execute-the-project"></a> [how-to-read-and-execute-the-project](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#how-to-read-and-execute-the-project)  
<a id="proposed-sequence"></a> [proposed-sequence](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#proposed-sequence)  
<a id="readiness-and-release-gates"></a> [readiness-and-release-gates](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#readiness-and-release-gates)  
<a id="scope-and-decisions"></a> [scope-and-decisions](https://github.com/anmolsansi/OrderlyApp/blob/504e8b54c2b9db9385e7fa49f08fb46af288404c/development.md#scope-and-decisions)


## RS-40 post-checkpoint owner decision and scoped acceptance — 2027-01-02

Owner accepted Cycle 02 PASS and CON-12 scoped provider handoff, then authorized exact-version CON-08 handoff to RS-40 only and necessary theme-header/workspace scope expansion ([issue #92 decision](https://github.com/anmolsansi/OrderlyApp/issues/92#issuecomment-8289623956)). This narrow exception expires with RS-40 completion and does not renew the Cycle 02 blanket exception. [RS-40 evidence](docs/qa/rs40-execution-and-handoff.md) records source, candidate and integrated CI, same-session review and remaining gates. CON-40 and affected Cycle 02 contracts NOT FROZEN; no downstream or hosted approval. RS-40 is the first scoped implementation acceptance of the next cycle; no new comprehensive independent checkpoint claimed.


## RS-13 scoped synthetic catalog acceptance — 2027-01-02

Owner authorized CON-10/12 handoff to RS-13 only and explicit default-deny discovery ([decision](https://github.com/anmolsansi/OrderlyApp/issues/92#issuecomment-8300753343)). RS-13 provider accepted at `d470265a50eca28242c0eab921e1d21b1bd83007` (PR #117), [CI 53260661488](https://github.com/anmolsansi/OrderlyApp/actions/runs/53260661488) 7/7. [Evidence](docs/qa/rs13-execution-and-handoff.md). Second scoped implementation acceptance after Cycle 02; no new independent checkpoint or formal freeze. Input exception expires on completion; CON-13 NOT FROZEN and downstream dispatch not authorized. All hosted/commercial gates remain.


## RS-16 merged promotion provider evidence — 2027-01-02

Implementation and corrective PRs #121/#123/#125 integrated at `271519ce147784dff812579937abd4bb76834fa5` ([integrated CI 53281480446](https://github.com/anmolsansi/OrderlyApp/actions/runs/53281480446) 7/7); scoped synthetic provider acceptance COMPLETE following independent security review and the owner-authorized RS-16-only Graphify exception (not a Graphify PASS); CON-16 NOT FROZEN; downstream runtime dispatch not authorized. [Evidence and handoff](docs/qa/rs16-execution-and-handoff.md). Owner-authorized narrow CON-09/12 handoff and implementation/test scope expansions expire on completion; third post-Cycle 02 scoped provider acceptance packet, formal freeze/independent checkpoint and real consumer/hosted gates remain separate.
