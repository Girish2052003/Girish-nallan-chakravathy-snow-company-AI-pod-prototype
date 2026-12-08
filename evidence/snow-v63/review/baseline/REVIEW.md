# V6.3 focused runtime review — final handoff

## Result

The assigned reporting, clock and power findings have executable counterexamples and scoped corrections. All owned runtime/test files are frozen for root's clean acceptance and publication. The final evidence below establishes **simulation** behavior: real local HTTP signatures, SQLite durability, processes, TLS and CPU-thread stop/readback where the named suite uses them. It is not a new hardware, physical WAN, GPU, multihost or isolated-cluster acceptance result.

| Finding | Retained original witness | Correction and focused result |
|---|---|---|
| Delayed first reporting page was labeled fresh despite a newer queued grid-loss state | `replay-freshness-counterexample.js` and `.log` | Separate signed frontier binds current source head, model-record production time and immutable page hash. Forty-eight actual HTTP/SQLite delay/backlog/ACK/restart cases pass. |
| An expired feed recovery marker restarted a later unrelated fan-only shed | `fan-recovery-counterexample.js` and `.log` | Root binds shed recovery to its feed cause, consumes the completed episode and restarts its stability timer after power interruption. Independent power and source-contract suites pass. |
| A later NOC age read could be followed by clock rollback that revived freshness | `noc-clock-counterexample.js` and `.log` | Global durable receiver clock high-water includes age-evaluating reads and all legacy accepted receipt evidence. Reversal stays uncertain across restart and another pod's first delivery. |
| Coordinator clock rollback revived dispatch eligibility from an already aged observation | `workload-clock-counterexample.js` and `.log` | Separate durable global coordinator clock row, inherited from legacy sessions; one checked epoch per new observation or authorization request. Reversed time denies dispatch and stop/readback without releasing reservations. |

The original witnesses intentionally assert and print the defective pre-fix state. Their exit zero means **counterexample reproduced**, not that the old behavior passed the intended contract. They were retained unchanged. The new contract/workload suites assert the corrected behavior and contain fresh positive controls. The freshness suite also kills three actual implementation mutations in child-process memory; the root power contract kills four. No checkout source is mutated by those controls.

## Frozen files and integration

Owned product changes are limited to `runtime/snow-v6/push-sync.js`, additive freshness logic in `runtime/snow-v6/recovery.js`, exact `/report` frontier-header forwarding in `runtime/snow-v6/fixture-network.js`, and the clock guard in `runtime/snow-v6/workload-bridge.js`. Owned test changes are `tests/snow-v62-sync.js`, `tests/snow-v63-freshness.js` and the new clock cases in `tests/snow-v62-workloads.js`. Email reviewer's separate profile/configuration-history guards in recovery remain preserved. Root owns the power/validation change, documentation, requirement matrix, verification runner and publication.

`runtime/dispatch.js`, the V5 worker and compute executor are unchanged. Exact pending observation bytes and the duplicate ACK fast path remain intact. A new boot cannot inherit or release a previous owner's reservation. Portable destination work still waits for actual old CPU termination and authenticated current-revision release; pinned, tenant and country restrictions remain enforced.

## Exact focused commands and observed outcomes

All commands below ran from the repository root with Node's built-in modules and generated temporary fixture keys/state. Each exited **0**. The named log is relative to this evidence directory.

| Command | Raw log | Scope |
|---|---|---|
| `node --no-warnings tests/snow-v63-freshness.js` | `freshness-frozen.log` | 48 bounded actual transport/storage combinations; 26 malformed/forged/conflicting/future/rollback denials; durable/global clock and legacy partial-meter page tests; three behavioral actual-code mutation kills. |
| `node --no-warnings tests/snow-v62-sync.js` | `sync-clock-review-fix.log` | Real outbound signed loopback reporting, source/NOC process restart, bounded outbox and immutable lost-ACK page handling. Email reviewer independently reran this against the final frozen legacy clock fallback. |
| `node --no-warnings tests/snow-v62-workloads.js` | `workload-clock-first.log` | New coordinator clock controls, plus real CPU execution/termination, initial-send and lost-ACK retry, current observation before dispatch, owner fences and portable transfer. |
| `node --no-warnings tests/snow-v62-deployment.js` | `deployment-frozen.log` | Final actual process/TLS/CPU packaging acceptance after both clock corrections; manifests inspected, no local image build or cluster run. |
| `node --no-warnings tests/snow-v62-demo.js` | `demo-frozen.log` | Final integrated fixture demo: 79 local HTTP calls, all nine checks, actual source-stop/readback before destination CPU, sensors and energy/advisory paths. |
| `node --no-warnings tests/snow-v62-provenance.js` | `provenance-integrated.log` | Configuration/meter/sensor provenance and receiver validation, including preserved email reviewer guards. Email reviewer also reran against frozen reporting code. |
| `node --no-warnings tests/snow-v61-recovery.js` | `recovery-integrated.log` | Preserved historical edge/NOC recovery fixture, real process restart and checkpoint/owner checks. |
| `node --no-warnings tests/snow-v62-power.js` | `root-power-independent.log` | Independent run of root's source-aligned priority and cause-bound recovery changes; 2800 bounded transitions plus boundary scenarios. |
| `node --no-warnings tests/snow-v63-contracts.js` | `root-contracts-independent.log` | Independent run of 2738 actual-code source-contract cases and four runtime mutation negatives. |
| `git diff --check` | No stdout; tool returned exit 0 | Whitespace/error check over the shared pending diff. |

Earlier staged integration/freshness logs are retained rather than overwritten. No failed focused suite occurred in this subtask; the original counterexample logs document defects before correction. Root's full clean run and CI are a separate acceptance step.

## Review coverage and limits

The focused semantic review read the current reporting/recovery path, adapter, complete workload bridge and its tests, V5 dispatch, model power/restart logic, validation changes, relevant focused tests and complete source-contract module/driver. Repo instructions, plan, current task/source mapping, wire documentation and existing handoff informed the scope. The review also checked that root's ascending shed priority matches the public source, fallback recovery is bound to the relevant feed episode, energized stability restarts after outage, and confirmed blocked intake latches the local hold and stops the modeled servers. This is an honest focused review; it does not claim another complete historical repository reread.

Freshness assumes a trusted source key and shared nonregressing fixture clocks. Production record time is not physical sensor capture/attestation. Legacy missing production time stays unknown. The signed page and its original ACK remain immutable; a separately signed frontier supplies current backlog/time context. A key holder can lie about hardware, and separate physical clock quality remains an external requirement. No remote safety-reset authority, credential provisioning policy, device maps or OEM thresholds were invented.

Independent email review approved both frozen reporting and coordinator clock diffs and reran their targeted suites/witnesses. Root separately reviewed the reporting protocol and found the read-clock issue before closure. File and log SHA256 values are recorded in `review-manifest.json`; root is responsible for binding the final clean tree and published commit to the complete acceptance result.
