# V6.3 independent final review

Recorded 8 December 2026 (Europe/Helsinki). Base commit: `45df256c1427130ce4446b53dde4bcd06ab8cf06`.

**Result: no remaining material finding in the reviewed deltas.** All five findings below are resolved within the stated scope. The companion [JSON record](independent-final-review.json) pins 17 reviewed files by SHA-256 and records observed command outcomes.

This review covered changes authored by the other implementation owners. Earlier contributions to baseline modules and the separate T07 guards are not represented as independent review of the reviewer's own authorship. No source files were edited during these reviews.

## Findings and disposition

| Area | Finding or source requirement | Final review result |
|---|---|---|
| PCP/leak | Restoring PCP previously reused a leak-clear capture from before the outage. | Fixed. Persisted continuity fences old negatives. The unchanged model trace keeps work throttled after PCP recovery and through JSON restart; a fresh post-recovery negative permits recovery only without a retained protective latch. Positive leak evidence remains protective. |
| Fire reporting | Explicit UNKNOWN clauses could be ignored when the optional aggregate was omitted. | Fixed. The reporter retains stage 3 with UNKNOWN confidence and records EVIDENCE_LOST, without false de-escalation. Complete fresh evidence can later support recovery. |
| Blocked intake | The manual assigns 150 Pa-or-higher intake blockage to P2 and separately requires servers to stop. | Source semantics preserved. P2 remains P2; modeled compute/work stops, and a later clear reading cannot reset the confirmed local latch. |
| Identity restore | An old checkpoint could retain an unusable challenge after its permit was superseded. | Fixed by source inspection. A pure helper removes only matching orphan enrollment challenges whose permits are absent, preserving current permits/scopes and validating everything else. **This reviewer performed source and detached-fixture inspection only. Ordinary identity unit execution was owned by root.** |
| Signed reporting clock | A snapshot already shown stale could become FIXTURE after clock rollback and restart. | Fixed. A separate durable global NOC clock mark preserves aged evaluations. Legacy fallback includes original page ACK times, including a page ending on a meter before the next state. |
| Workload clock | Dispatch eligibility for the same expired observation could return after coordinator clock rollback. | Fixed. One checked epoch and a durable coordinator-wide mark fence dispatch/results. Duplicate ACKs do not reconnect or refresh evidence; reservations remain held. The original finding did not demonstrate duplicate execution or owner release. |

The public-source comparison used the relevant Snow Power articles: path-09-air, field-alarms, path-11-fire, part-facp, p40-06-leaks and start-trend. This record contains no copied full articles or private correspondence.

## Independently executed commands

Commands ran from the repository root. These are transcriptions of observed tool results, **not complete raw verification logs**.

| Command | Actual result |
|---|---|
| `node --no-warnings tests/snow-v62-alarms.js` | Exit 0; 58 passed, 0 failed. |
| `node --no-warnings tests/snow-v62-reporting.js` | Exit 0; 24 passed, 0 failed. |
| `node --no-warnings tests/snow-v62-sensors.js` | Exit 0. |
| `node --no-warnings tests/snow-v62-alarm-integration.js` | Exit 0. |
| `node --no-warnings tests/snow-v63-freshness.js` | Exit 0; 48 actual HTTP/SQLite scenarios, 26 rejected-request cases and 3 actual-code mutation kills. |
| `node --no-warnings tests/snow-v62-sync.js` | Exit 0, including independent OS processes and SIGKILL/restart recovery. |
| `node --no-warnings tests/snow-v62-provenance.js` | Exit 0; profile/configuration guards and legitimate late capture remain intact. |
| `node --no-warnings tests/snow-v62-workloads.js` | Exit 0, including actual CPU stop/readback and previous-owner reservation checks. |

Additional ordinary inline Node reproductions confirmed the two PCP/fire corrections, the NOC clock correction, and the workload clock correction. The JSON records their exact scenario times and observed outcomes.

For the NOC trace, receipt 1000 → evaluation 40002 → rollback 1001 → restart now produces FIXTURE → STALE_OBSERVATION → CLOCK_UNCERTAIN → CLOCK_UNCERTAIN. For the coordinator trace, dispatch after rollback 2000 returns 409 BRIDGE_CLOCK before and after restart, while the original reservation remains present.

## Scope and final gate

Executed evidence is **verified in simulation**, including actual local HTTP, SQLite persistence and the CPU worker exercised by the existing workload suite. This review performed no field or isolated-cluster acceptance.

Fixture-record production time is not OEM sensor capture time or hardware clock attestation. Trusted source keys, a shared nonregressing fixture epoch, bounded history/replay retention, and the declared freshness policies remain assumptions. Installed mappings, calibration, clock synchronization, leak priority and physical protection/reset authority remain separate field inputs.

The root integrator's clean-checkout verification and subsequent exact-commit CI are the final release gates. This record contains no private email bodies, addresses, notification links, credential material or runtime databases.
