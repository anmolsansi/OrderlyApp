# Cycle 02 independent synthetic/provider acceptance — 2027-01-01

**Independent Cycle 02 synthetic/provider checkpoint PASS at `00754665dde212e1216751ce8b8b74988f5db57a` after remediation C02-F01 (PR #113); CON-12 scoped provider accepted, NOT FROZEN.** Downstream full live consumer evidence, formal freeze/owner dispatch decision, hosted and commercial readiness remain separate.

## Review identity and scope

Owner explicitly authorized a separate reviewer agent, `cycle02_independent_security_reviewer`, distinct from implementation/integration agent. Original exact six-provider baseline-to-integration review: [ledger](rs12-execution-and-handoff.md#5-cycle-02-independent-review-request--required-not-yet-passed), accepted RS-06 baseline `7f58b4f4b37456cb23057431ae33c388b4bd4bc3` and original integrated source `9dabf41d22159762f111b85793b2df9400547dd1`. The independent reviewer verified exact tree, required CI and cumulative application/permission/transaction/tenant/contract changes. Final reviewed implementation is `00754665dde212e1216751ce8b8b74988f5db57a` ([cumulative diff](https://github.com/anmolsansi/OrderlyApp/compare/7f58b4f4b37456cb23057431ae33c388b4bd4bc3...00754665dde212e1216751ce8b8b74988f5db57a)), including RS-07/09/08/10/41/12 and the two-file security correction. Documentation-only revisions after this do not change reviewed runtime.

## Initial verdict: FAIL; C02-F01 (P2 medium)

The independent reviewer reproduced a mismatch between W6-C/W7-C/D exact effective privilege policy and the guard on `restaurants`, `live_restaurants`, `menu_items`, and `live_menu_items`. Original guard accepted unexpected effective REFERENCES and grant-option privileges, including direct column-level and PUBLIC grants. A synthetic actual restricted login could delegate an unexpected UPDATE right in a disposable PG16.2 database; rollback and teardown verified. No application-level authorization bypass, tenant escape or production privilege evidence. Operator regrant removed direct excess rights but PUBLIC drift remained effective and passed the old guard. Review FAIL recorded, not waived. No changes to hosted secrets, grants, migrations or deployment state.

## Remediation and retest

- [PR #113](https://github.com/anmolsansi/OrderlyApp/pull/113), exact head `7459449228b0ecbe13be8a2bc69fe7c1f82e32a5`, tree `f1a55b5eb0220e8eddd39be498129f65875498cd`; base documentation closeout `42a75b7aaca4943a9865f315f58fc72c94bd0a56`. Only `backend/app/staff_db_security.py` and `backend/tests/test_live_tables.py`; no new permission or migration. Guard checks unauthorized effective REFERENCES and delegation across the four settings/menu tables, including table, column and PUBLIC rights. Original CON-12 guard unchanged.
- Initial local re-test inadvertently used original editable Python import (135 passed, 1 expected failure); explicit `PYTHONPATH=$PWD/backend` confirmed corrected module source and 136 focused PG16.2 table/settings/menu/membership tests passed. No initial failure counted as pass.
- Independent fresh PG16.2 actual-login regression 1/1 passed (20+ drift probes); intended login PASS, unexpected column UPDATE grant option, direct REFERENCES, PUBLIC REFERENCES, PUBLIC remaining after regrant all returned 503, restored grants PASS. No unauthorized write; synthetic DB teardown. Provisional technical verdict PASS, conditional on exact candidate/integrated CI.
- [Candidate CI 53185817333](https://github.com/anmolsansi/OrderlyApp/actions/runs/53185817333) 7/7. Merge `00754665dde212e1216751ce8b8b74988f5db57a`, exact identical tree and zero candidate-to-integrated file diff. [Integrated main CI 53186493549](https://github.com/anmolsansi/OrderlyApp/actions/runs/53186493549) 7/7, PG16/Redis7, 522 backend pass, no skips/one warning; 471 frontend, 2 contract, 63 API E2E, 2 preview E2E, full receipt backup/restore, 11 checksums; dependency audits green, 3 moderate npm and 19 pre-existing lint warnings. Optional hosted migration preflight not a synthetic required gate; skipped.
- Reviewer's final independent verdict on `00754665dde212e1216751ce8b8b74988f5db57a`: **PASS for Cycle 02 synthetic/provider checkpoint only**. Reviewer independently verified exact head/base/merge tree, both 7/7 CI runs and logs, and repeat actual restricted-login retests. C02-F01 resolved; no other confirmed non-deferrable checkpoint blockers. No formal contract freeze, downstream runtime acceptance, or production approval granted.

## Residuals and handoff

| Residual | Status / required follow-up |
|---|---|
| Prior baseline history/membership TRUNCATE privilege drift guard coverage (live_memberships, live_receipts) | Pre-existing baseline gap; clean intended runtime grants do not include these rights; track remediation before hosted activation or history provider scope. |
| Legacy mock gateway forwards full cookie header, including synthetic Clerk session when present | W6-A legacy retained; live guest/staff credentials separated. Review/minimize legacy cookie forwarding before real/hosted staff activation. |
| BIGINT version interoperability | Backend can represent version outside JS safe integer range; client fails closed. Align range/serialization via authorized contract change before relying on full range. |
| Shared runtime login | Application-enforced tenancy, no per-actor RLS; keep current controls and real activation gates. |
| Moderate npm advisories / lint warnings | 3 moderate findings / 19 existing warnings; high audit gate green. Continue tracking. |
| Actual guest UI, live quote/checkout, live multi-guest order/receipt journey | RS-42/15/17 and owning future consumers must verify; do not mark RS-12 criteria 1–3 full journey passed. |

CON-12 provider accepted for scoped synthetic development, with owner-authorized handoff and independent Cycle 02 PASS. No formal freeze claimed: separate owner decision/documentation and applicable consumer evidence required. RS-40, RS-13, RS-16, RS-50 not started or dispatched; the independent checkpoint blocker is cleared, but dispatch must obey applicable entry gates and owner freeze/dispatch decision. Hosted #98 and #99/OPE-359 remain open, real credentials/onboarding, production grants/migration, commercial ordering, U1–U4 and paid infrastructure not approved. The review does not authorize any hosted action.
