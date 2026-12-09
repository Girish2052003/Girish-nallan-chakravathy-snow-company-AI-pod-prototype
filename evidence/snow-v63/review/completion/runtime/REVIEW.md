# V6.3 independent runtime and bounded-contract review

**Result: no additional material defect found in the reviewed critical paths.**

Reviewer: `/root/runtime_independent_review`. Candidate: `3770229ebc91ed514095cd38aa009cd6dfff0056`, tree `af9723e8c3441902d03a698a2b2697d3c506ce8c`. This reviewer authored none of the reviewed implementation changes. No repository source was edited. `review-result.json` pins ten reviewed critical files and the raw logs by SHA-256; those files remained unchanged during this review.

## Reviewed contracts

The power/intake verifier calls the actual transition implementation. Its shedding oracle independently chooses the lowest numeric priority and then the lowest server ID. Its 2,738 cases cover the stated finite mappings, priorities, fault modes, qualities, age/current/intake boundaries, recovery episodes and grid histories. Four deliberately modified runtime expressions are rejected by the expected behavioral assertions. This is bounded executable verification, with explicit atomic-transition and synthetic-observation assumptions.

The reporting path signs immutable page bytes separately from the current source frontier. A new frontier can expose that the NOC is catching up without changing the historical page acknowledgment. Old capture time cannot be refreshed by transport arrival or replay. A separate durable receiver clock high-water mark protects aging across reads, restart and other pods. The freshness suite crosses real local HTTP and SQLite, provides both fresh and stale controls, and kills three actual-code mutants on the intended assertions.

The local CPU bridge retains previous-owner reservations until an authenticated current-revision stop/readback. A desired move, expired local lease, replay, clock rollback or replacement boot does not itself release ownership. The coordinator uses one checked receiver epoch per authority request, and the historical duplicate-ACK path does not reconnect or refresh an observation. Actual CPU stop/transfer checks passed in the reviewed candidate.

The meter-first configuration path binds the source profile before a snapshot arrives and rejects current-state configuration rollback. The local model preserves separate power/fan recovery causes, energized feed-stability time and the P2 blocked-intake classification with a latched modeled server stop.

## Independently executed commands

| Command | Result |
|---|---|
| `node --no-warnings tests/snow-v63-contracts.js` | Exit 0; 2,738 actual transition cases and four killed runtime mutations. |
| `node --no-warnings tests/snow-v63-freshness.js` | Exit 0; 48 real signed HTTP/SQLite cases, 26 rejection cases, clock/legacy checks and three killed runtime mutations. |
| `node --no-warnings tests/snow-v62-workloads.js` | Exit 0; current-clock fences, lost first observation/lost ACK, actual CPU termination, owner release, restart and tenant/locality denials. |

Complete stdout/stderr is retained in the adjacent `.log` files. Commands ran against the candidate checkout and used temporary isolated fixture state. These focused independent checks do not replace the root integrator's complete clean software/browser and isolated-cluster acceptance.

## Claim boundaries

This result supports the reviewed implementation and bounded properties in simulation. It is not an unbounded machine-checked proof that the entire JavaScript, SQLite, network and hardware stack refines an unavailable complete private specification. Honest scoped fixture key holders, one durable coordinator authority, finite retention, atomic model transitions and shared fixture-clock assumptions remain material. Physical sensor truth, installed device mappings, measured Redfish timing, UPS behavior, clock synchronization, GPU checkpoints, multi-host failover and qualified field acceptance remain separate gates.

The final publication should retain these limits and verify that the downloaded software/browser and cluster artifacts match the candidate commit/tree and source hashes. This reviewer did not independently create a cluster or inspect a physical system.
