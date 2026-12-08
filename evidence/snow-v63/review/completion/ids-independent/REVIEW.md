# W35 IDS reporting — independent implementation review

**Result: no remaining material finding in the reviewed new implementation.**

Reviewer: `/root/runtime_independent_review`, independent of the author of the IDS implementation and its original test suite. The review covers the three new files named and hashed in `final-review.json`, based on parent commit `3770229ebc91ed514095cd38aa009cd6dfff0056`. Those files were unchanged during the final verification. No repository source was edited by this reviewer.

## Source-to-runtime boundary

The new reporting relationship has two recipient identities, two HTTP listeners, separate receiver checkpoints, separate source delivery cursors and independent pending positions. The same immutable IDS capture can reach the direct NOC path while the BMS listener is down, and reach BMS while direct NOC is down. Neither recipient acknowledgment advances the other's cursor. Generated Ed25519 keys, exact recipient/scope binding and SQLite checkpoints are exercised locally; none establishes physical network or power diversity.

The BMS demonstration consumes `BMS_LOCAL` receiver observation readback through the existing `model.step` observation path. The current armed-and-triggered predicate derives intrusion P1, places the existing fixture job in `THROTTLED`, and retains the protective latch when a later capture reports clear. The NOC or BMS acknowledgment supplies no reset authority.

A signed delivery carries a current source head separately from immutable capture identity and timestamps. Delivering an older clear capture while a newer alarm is queued yields `BACKLOG` and `UNKNOWN`, not an all-clear. A delayed or retried capture retains its observed time and original first-received time. Exact replay of the same delivery envelope returns its original cached acknowledgment. A new delivery attempt has a new signed frontier and new delivery acknowledgment; that does not alter the accepted capture or first-received time.

Receiver freshness reads persist a high-water clock; rollback remains uncertain after restart. A source rejects regressing clock use. Quality loss retains prior known alarm status and cannot fabricate a clear observation. Finite history and per-recipient backpressure are explicit: new capture refusal preserves unacknowledged records instead of silently overwriting them.

## Independently executed evidence

| Check | Actual result |
|---|---|
| `node --no-warnings tests/snow-v63-intrusion.js` | Exit 0. Includes 64 finite delivery histories, 256 actual loopback deliveries, two profiles, restart/no restart, recipient outages, ACK loss, capture age/backlog/clock controls, queue limits, and three rejected actual-runtime mutations. |
| Detached independent probe script `probes.js` | Exit 0. 108 assertions, including 28 invalid authenticated-report cases and nine malicious acknowledgment variants. |

The independent probes exercise wrong source keys, destination/identity/scope, control messages, sequence and frontier bounds, future time, invalid capture types, exact original receipt replay, immutable first capture receipt, queued-clear suppression, positive alarm recovery, stale and regressed receiver clocks across restart, unavailable control endpoints, and correct pinned recipient acknowledgment as a positive control.

The three authored mutation controls change specific runtime expressions in memory: a shared destination cursor, receipt-age freshness in place of capture-age freshness, and removal of destination binding. Each must fail its intended behavioral assertion. The suite does not count compilation failure or a mocked success as a killed behavior mutation.

Complete final output is in `authored-suite.log` and `independent-probes-final.log`. `final-review.json` records exact commands, exit codes, durations and SHA-256 hashes. `probes-first.log` retains the earlier independent probe result. A test-harness issue identified during authoring—using synchronous `assert.throws` for an async call—was corrected by the author before the final run; no product rule was weakened.

## Limits and publication gate

This establishes bounded fixture behavior using actual local HTTP, Ed25519 and SQLite. It is not an unbounded whole-stack proof, real IDS detection, a commissioned IDS protocol, an operational alarm service or physical path diversity. Source keys and local state are trusted; hash and signature validation do not protect against a fully privileged local administrator replacing the trusted configuration. Queue capacity and the finite episode limit are deliberate fixture bounds.

No new runtime defect was found. Root must retain the exact hashes and perform fresh complete software/browser and isolated-cluster acceptance for the combined candidate; the earlier 46-command candidate did not include this new path. Installed IDS interfaces, recipient policy, route/power survey and witnessed hardware testing remain open under W35.
