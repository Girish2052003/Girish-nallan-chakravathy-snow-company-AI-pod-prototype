# V6.4 engineering handoff

Follow the [acceptance guide](snow-v64-acceptance.md) to reproduce the electrical-design walkthrough and cross-site exercises. Work from a dated source locator in the [manual index](snow-v64-manual-clauses.json) or a normalized [requirement](snow-v62-requirements.json). Check the [evidence map](snow-v64-evidence-map.json) for the executable behavior and the remaining input. Use the raw current workflow artifacts when assigning a result. The commissioning register identifies who can close each field obligation.

# V6.3 acceptance, 9 December 2026

The [matched software and cluster evidence](../evidence/snow-v63/accepted-47967393207/README.md) closes the earlier browser shutdown regression. All 47 commands passed, including three Chromium entry points. The separate disposable cluster passed. The [resolved matrix](../evidence/snow-v63/accepted-47967393207/source-to-test-matrix.md) is the current handoff for prototype coverage and open field work. Earlier entries below preserve their original results.

# V6.3 shutdown regression discovered by complete CI — 8 December 2026

Run47964488331 passed46 commands and the real disposable cluster, but the original browser command timed out180 seconds while awaiting actual demo shutdown. The exact failed artifacts and independent disclosure/hash review are retained under `evidence/snow-v63/failed-47964488331/`. A deterministic real-socket witness shows an existing active connection can continue receiving200 responses while graceful server close remains pending. This is a concrete lifecycle defect; it must be corrected before merge.

`/root/snow_source_review` now owns the narrowly scoped `runtime/server.js` closing-request guard and regression in `tests/edge-process.test.js`, plus necessary `tests/browser.js` cleanup ordering. Root owns integration and all evidence/documentation updates. `/root/runtime_independent_review` will independently review the exact fix. No authorization, workload ownership, protective latch, field control or normal request behavior may be weakened. The earlier claim that every V5 runtime byte is unchanged will be qualified to disclose this justified shutdown fix; all other preserved behavior and gates remain. Fresh complete47-command and matched-cluster evidence is required.

# Active V6.3 completion — 8 December 2026

Continuation starts at public PR #6 head `3770229ebc91ed514095cd38aa009cd6dfff0056`, tree `af9723e8c3441902d03a698a2b2697d3c506ce8c`. Its same-tree GitHub run `47954322738` passed 46 commands and the disposable one-node cluster; those results are retained as the pre-IDS candidate, not acceptance of subsequent source changes. The current review found a previously unseparated `part-ids` clause: IDS-01 reports directly to the NOC on its own path and separately to BMS-01. W35 records that requirement; W34 retains physical equipment authority and acceptance.

Root owns integration, the demo/report, the verifier, the 172-row mapping, evidence and publication. `/root/snow_source_review` owns only the new intrusion-reporting module, its demo and its focused tests; `/root/runtime_independent_review` independently reviews that implementation. `/root/email_and_handoff_review` independently confirmed the full unchanged correspondence, all 166 recovered handoff source paths, and T02/T03/T07 focused tests. Root's local branch is `review/snow-v63-final-20261208`, tracking the existing PR #6 branch. No source owner may overwrite another's file. The IDS fixture is read-only and isolated, with separate signed recipient acknowledgments, durable queues and bounded clock/quality/identity checks. All physical controls, real alert delivery and production/OEM route claims remain excluded. New executable source must pass the complete clean verification and disposable-cluster jobs before merge; the existing user authorization covers push and merge without another confirmation.

# V6.2 publication continuation — 8 December 2026

User authorization now includes publishing and merging the completed changes into GitHub `main`. Root owns integration, public evidence and merge verification; the independent baseline reviewer owns `.github/workflows/snow-v62.yml` and the isolated CI wrapper (T09/FG13 plus preserved regression/browser gates). Both tasks build on locally tested commit `6b52a5`. No production or physical operation, real alert, remote safety reset or contact with Tim is authorized.

The immutable [local evidence](../evidence/snow-v62/README.md) records 40 passed commands, zero failed and two Chromium-blocked browser commands. [The detailed report](snow-v62-verification-report.md) and source matrix retain the original run's scope. New GitHub checks must supply actual results before browser/image/isolated-cluster gates can be closed.

# V6.2 continuation note — 7 December 2026

The existing V5 main baseline and recovered V6/V6.1 handoff were preserved on a local review branch. Current work, source inventory, independent review, reproducible demo and remaining gates are in [V6.2 runbook](snow-v62.md), [work log](snow-v62-work-log.md), [171-row mapping](snow-v62-requirements.json) and [source census](snow-v62-source-register.json). Use the current clean-run manifest for verification; the entries below retain their historical dates and claims. No production/hardware/cluster acceptance, external publication or physical operation is implied.

# Agent handoff

The original browser-only revision is `8c87c80`. For the current branch, use [the master plan](../PLAN.md), [requirement ledger](coverage.json) and [reproducible evidence](../evidence/verification.md). “Implemented” refers to the environment named in each ledger entry.

## Working demonstration

One launcher runs the local central server and five child processes. Its dashboard distinguishes fleet plans from timestamped edge receipts. The two pod families use separate sensor inventories. The Modbus read-only frequency bench is on the default gateway path. The scheduler, local thermostat, independent fault latch, durable receipt/dispatch journals, optional mutual TLS, synthetic exposure polygons and optional read-only IMO adapter are connected to the demo. Running a canned hazard scenario and fetching an official advisory are separate operations.

## Pick up a work package

A0–A11 are continuing responsibilities. A dependency below is a **completed output from a particular ticket**. For example, A7 can start from the frozen wire examples supplied by A2 while A2 continues to review later protocol extensions. When an implementation needs an interface change, open a new versioned ticket and keep the accepted baseline available to other agents.

**Starting point.** The public requirement inventory, current wire contract and reference model are available at `839e2d6`. For work that keeps those interfaces, cite the existing files and version in the ticket. A0's continuing integration work and Snow's outstanding hardware information do not block fixture development. Use `git rev-parse HEAD` to record the actual checkout on every new claim.

| Ticket | Wave | Owner | Requires | Scope and acceptance evidence | Software reviewer |
|---|---|---|---|---|---|
| T00 | W0 | A0 | — | Baseline available. Pin the revision, affected requirement IDs and integration interfaces for the change. Record the accepted wire and profile versions in the issue or PR. R11, R20. | A10 checks reproducibility. |
| T01 | W0 | A1 | — | Public source baseline available. For a changed requirement, identify the source section, hardware family, units, revision and unknowns. Keep both XS energy estimates visible. R01, R08, R20. | A0 checks the mapping. |
| T02 | W1 | A2 | T00, T01 | Freeze message shape, version, identity, receipt and failure semantics for any proposed extension. Supply a passing and a rejected fixture. Existing 1.0 telemetry and dispatch contracts are available for compatible changes. R02, R11, R14, R16. | A7 checks the shared contract against an independent consumer fixture. |
| T03 | W1 | A3 | T00, T01 | Freeze model inputs, units, time step and boundaries. Publish an air case and a water case whose conservation equations can be recomputed from the stated inputs. R01, R07, R15, R17. | A10 checks the arithmetic independently. |
| T09D | W1 | A9 | T00, T01 | Identify the property, trust assumptions, fault model and failure witness for the proposed change. The existing ownership abstraction is available as a worked example. R03, R06, R11, R13, R14, R16. | A0 records what the claim covers. |
| T04 | W2 | A4 | T02, T03 | Extend one read-only connector or farm interface against an explicit fixture. Exercise good, missing and adverse readings, disconnect, latch, replay and local recovery in the five-pod launcher. R02, R03, R09, R13, R17. | A9 reviews local authority and fault behavior. |
| T05 | W2 | A5 | T02, T03 | Exercise one change to job, power or fibre admission. Show the accepted placement, the nearest infeasible case, and ownership of outstanding reservations during a partition. R04–R06, R10, R18. | A10 checks a separate oracle or reference calculation. |
| T06 | W2 | A6 | T01, T02 | Exercise a notice, revision, failure and clearance separately. Retain source and timestamps, show direct and shared exposure on fictional assets, and demonstrate that acknowledgement alone cannot release work. R08–R10, R12, R13. | A9 reviews hazard authority and clearance. |
| T07 | W2 | A7 | T02 | Implement compatible storage/API changes against the frozen contract. Demonstrate scoped identities, retry deduplication, service outage, restart and replay with preserved receipts. R11, R14, R16. | A2 checks wire compatibility. |
| T08 | W3 | A8 | T04, T06, T07 | Connect the operator view to the integrated services. Browser evidence must show the last observed gateway state, independent exercise and source labels, and the applicable fault/acknowledgement path. R12, R19. | A10 runs the browser acceptance case. |
| T10 | W3 | A10 | T04, T05, T06, T07 | Exercise the change across an independent process boundary with a failing and a passing case. Save commands, versions, scope and output. For scale, state the simulated site count separately from the connected process count. R05, R14, R18. | A0 checks that the recorded run matches the revision. |
| T09R | W4 | A9 | T08, T09D, T10 | Review the frozen candidate against the stated properties. Record accepted evidence, counterexamples, bounds and unresolved field dependencies. A bounded proof claim names the model, checked properties, assumptions and explored space. | An independent reviewer signs the review record. A9 must not approve behavior it authored. |
| T11 | W4 | A11 | T09R | Publish the demo and restoration instructions, evidence paths and a fresh-checkout run on the candidate revision. R19, R20. | A0 accepts the software handoff after checking the package against the review. |

The reviewer column identifies an acceptance responsibility. It does not create a dependency on that reviewer's separate work package. For a correction in an existing component, open a scoped issue using the applicable ticket ID and reuse accepted prerequisite outputs. For a change crossing several components, list each affected owner and the agreed version or fixture before either side changes the interface.

**Claim and handoff.** Use one implementation owner per active ticket instance. Record its issue or PR, owner, checkout, requirement IDs, prerequisite evidence references, affected interfaces, acceptance test and reviewer. An owner can mark work `ready for review` with exact commands and output. Record the reviewer's decision and residual obligations before marking it `accepted`. A failed test or missing input stays visible with the next action and its owner.

## External acceptance

W5 read-only bench and field work requires the approved equipment inventory, utility/carrier survey, and site authority relevant to that ticket. W6 bounded field control requires the applicable engineering and operational approvals and rollback procedure. The [acceptance table](decisions.md) names the responsible parties for G0–G8. Agents can prepare fixtures, tests, draft procedures and redacted evidence references in parallel. Only the named qualified parties can confirm the real installation, approve actuation, or sign the field release.


## Company extension work queue
The company-wide architecture and C-T01–C-T12 dependency/ownership table are in [company-platform.md](company-platform.md#9-agent-work-packages--additive-no-cyclic-prerequisites). Use the [C01–C16 ledger](company-coverage.md) alongside the unchanged R01–R20 ledger. The model, catalog and page are starting fixtures for C-T03/04/06/07/09/10; no production work package is accepted. C-T01 and C-T02 are the next contract/source tasks; independent fixtures can proceed without restricted documents. A0 coordinates original and extension boundaries. A9 and A10 review in the actual connected environment. Preserve baseline evidence and append new evidence, including failures.


## V3 investor extension status

The [investor runbook](investor-release.md) and [V3 evidence](../evidence/investor-v3.md) supersede only the V2 in-memory company implementation status, not its requirements. V3 adds durable HTTP, SQLite, seven worker processes, real generated-data CPU training, evaluation, signed model receipt, inference, rollback, recurring jobs, local auth, contracts and engineering review. Actual HTTP integration (controlled fleet API and locally reproduced source catalog) and eight-job showcase passed; real five-gateway integration and browser acceptance remain open. A0/A10: run the actual checkout suite; A9: independent security review; A2/A5/A7: real scheduler and tenant/region integration; A1/A3/A4/A6: authorized physical design and bench inputs; A8/A11: browser and presentation rehearsal. See named field gates. No production acceptance is implied.


**Verified V3.1 clean checkout:** [GitHub run 46207685081](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/46207685081) passed the existing 18 offline suites, actual company worker tests, five CPU workset checks, mTLS integrated five-gateway/seven-worker demo including central loss and all CPU leases stopping, original browser acceptance and investor browser acceptance. The local browser/clone blockers are resolved for these GitHub checks. A separate CLI smoke test now covers the combined launcher and local recovery console. No change to field acceptance or domain-model obligations.


## V4 actual software increment and residual work
[Architecture audit](architecture-v4.md) and [36-requirement ledger](architecture-status-v4.json) record the new implementation and all remaining obligations. [Full V4 acceptance](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/46210616105) and [eight-specialist acceptance](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/46210616089) passed the implementation candidate. A0/A10 maintain the ledger; A2/A7 preserve signed command and receipt fencing, state lock and restart; A5/A7 maintain entitlement and recurrence; A9 review the local trust and backup assumptions; A3/A4/A6 continue field evidence acquisition with Snow; A8/A11 maintain truthful history and presentation. No external field or production acceptance is implied.


## V5 integration increment

[Architecture audit](architecture-v5.md) and [36-requirement ledger](architecture-status-v5.json) preserve all remaining obligations. The clean-checkout [runtime acceptance](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/46212865590) and [specialist verification](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/46212865595) passed. A0/A10 maintain evidence; A2/A5/A7 own regional transport and capacity/provider work; A3/A4 own read-only connector and modeled energy/restore tests; A6/A1 own authorized hazard and design dossier input; A9 owns independent review, access/partner and privacy gates; A8/A11 own UI and demonstration. Real field/production validation requires the documented external inputs and responsible owners.

## Snow Power V6 simulator addendum

Owner: integration author. Branch snow-v6-verification, parent 7021425. Scope: public manual source disposition and Tim’s T01–T09 as additive software fixtures; no field endpoints or change to V5 contracts. The [V6 runbook](snow-v6.md) maps each requirement to evidence and remaining obligations; the [source ledger](snow-v6-source-ledger.md) lists all 121 public manual article IDs. Do not mark accepted until independent safety/security review, a cluster run where required, and appropriate hardware sign-off.

## Snow Power V6.1 recovery
The additive recovery follow-up uses separate edge/NOC processes and SQLite checkpoints; see [proof, scope and commands](snow-v61.md) and [external acceptance gates](snow-v61-field-gates.md). A locally tested fixture is not production acceptance.

## V6.2 current acceptance and authorized main publication — 8 December 2026

Root owns final integration/publication for T01–T09 and all 171 traceability rows on `review/snow-v62-requirements`; independent baseline, website and email/source reviewers covered the implementation, security/ownership, rendering, evidence integrity and public-data boundaries. GitHub run47942842366 passed43 software commands with0failed/0blocked and the one-node kind/Calico cluster exercise. Investor47942842553 and specialist47942842386 also passed. Actual tested commit1881911b60a15efc381a5fbc44b9ec186b601cf5, treef40ebfc23ffb17b81347b8a266f8a2f5351fd379; clean/unchanged source and raw hashes were independently verified.

The [current report](snow-v62-publication-results.md) starts with each of Tim’s nine results. The [171-row combined matrix](../evidence/snow-v62/accepted-20261208/source-to-test-matrix.md), actual command/log manifests, cluster records, fresh local demo and reproducible evidence-combination helper are retained under `evidence/snow-v62/accepted-20261208/`. Only T09 receives the narrowly defined isolated-cluster level. All field flags remain false. Actual browser rendering at1440/390px passed; operator/accessibility acceptance remains open. Production/multi-host/physical/GPU and previous-owner recovery require the [named gates](snow-v62-field-gates.md). Earlier failed and blocked runs remain intact.

The user explicitly authorized publishing and merging PR#5 into main, including disposable CI, without another approval request. Final publication changes documentation/evidence only relative to the accepted executable tree. GitHub records the PR merge commit and subsequent main CI. No production connection, physical write, real alert, remote safety reset or contact with Tim is authorized or performed by this publication.

## V6.3 spec-to-code completeness review — 8 December 2026

Base: merged main `45df256c1427130ce4446b53dde4bcd06ab8cf06`; branch `review/snow-v63-spec-code-20261208`. The user explicitly requested another complete source-to-code check, implementation of safely resolvable gaps and publication/merge without further approval. Root owns integration, executable contract/evidence tooling, the 171-row mapping and documentation. Baseline reviewer owns the T01/T05/T06/T09 state/ownership review; email/source reviewer owns refreshed correspondence and T02/T03/T07; website reviewer owns public-source reconciliation, T04/T08 and additional public clauses. Each starts with read-only findings and an executable counterexample before a coordinated fix. Separate independent review is required for authored critical changes.

The existing V5/V6/V6.1/V6.2 implementation and historical raw evidence remain the baseline. This review distinguishes source traceability, scenario tests, bounded executable contracts, isolated-cluster evidence and physical acceptance. No unknown specification, hardware timing, private OEM mapping, local protection authority or previous-owner release will be guessed. Tests must preserve original failures and state their exact scope, bounds, assumptions and observed results. Full clean-checkout regression/browser and disposable-cluster verification will follow any changed executable source before merge. Production operations, physical writes, real alerts, remote safety resets and contact with Tim remain outside scope.

### V6.3 candidate freeze —8December2026

Root integrated the source/code corrections, fresh121-article/10-blog/8-tour inventory,171-row mappings and bounded actual-code contracts. Baseline authored signed frontier/global clocks and narrow coordinator freshness, independently reviewed root power/intake changes, and retained four pre-fix witnesses. Email reviewer fixed T07 provenance and independently reviewed final alarm/reporting, restored-state consistency, reporting freshness and coordinator-clock changes. Website reviewer authored uncertainty/PCP/sensor fixes, reconciled all54 public rows, independently reviewed root power/contracts and the promoted strict evidence combiner. Critical file hashes and exact focused outputs are retained under evidence/snow-v63/review; no material finding remains in those bounded reviews.

The full clean checkout run, actual disposable cluster and current publication verification are the next gates. The user has already authorized push/merge; no new confirmation is required. Historical evidence remains unchanged. V5 runtime/dispatch/worker/model behavior is preserved; only the governance test interleaving was corrected through existing APIs. No field acceptance flags were promoted.
