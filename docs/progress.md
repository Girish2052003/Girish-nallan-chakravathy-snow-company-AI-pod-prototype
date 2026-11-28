# Agent handoff

The original browser-only revision is `8c87c80`. For the current branch, use [the master plan](../PLAN.md), [requirement ledger](coverage.json) and [reproducible evidence](../evidence/verification.md). “Implemented” refers to the environment named in each ledger entry.

## Working demonstration

One launcher runs the local central server and five child processes. Its dashboard distinguishes fleet plans from timestamped edge receipts. The two pod families use separate sensor inventories. The Modbus read-only frequency bench is on the default gateway path. The scheduler, local thermostat, independent fault latch, durable receipt/dispatch journals, optional mutual TLS, synthetic exposure polygons and optional read-only IMO adapter are connected to the demo. Running a canned hazard scenario and fetching an official advisory are separate operations.

## Work packages

Claim a single row in a branch or PR, record the affected requirement IDs and freeze the interface before dependent work. Keep a public reference to private approval evidence, without copying the private record. Each row names the next independently reviewable deliverable.

| Owner | Dependencies | Current evidence and next completion criterion |
|---|---|---|
| A0 Integration | A1 + A9 | Source, wire and R01–R20 ledgers exist. Accept incoming changes only with matching interface, positive/negative checks and a recorded residual risk. |
| A1 Source analysis | Snow + host + utility | Public article census complete. Obtain authorized design revisions, reconcile XS electrical inputs and confirm whether any chemical storage subsystem exists. Publish only approved facts. |
| A2 Protocol and identity | A1 + A7 | Local wire version, receipt ledger and certificate transport exercised. Implement field broker topics/ACLs, key revocation, schema negotiation and recovery from a lost device identity. Verify with a separately administered trust domain. |
| A3 Thermal model | A1 + grower | Distinct air/water balances, limits, spill and shortfall exercised. Ingest calibrated air/water heat meters, fit loss and storage parameters, validate against withheld site periods. |
| A4 Device integration | A1 + A2 | 134 fixture bindings, actual loopback FC04, local thermostat and cabinets. Obtain a signed point list; commission one read-only vendor interface with known bad readings and reboots on a bench. |
| A5 Scheduling | A2 + A3 | Admission and handoff exercised with synthetic jobs and capacity topology. Add actual task/checkpoint runtime, contracts, bandwidth measurements, latency budgets and hardware topology for a consenting test tenant. |
| A6 Iceland hazards | A1 + A2 | Versioned VALS/VONA parser, weather/hazard distinctions and model exposure. One successful live retrieval is retained in the evidence. Confirm the licensed footprint source, surveyed routes, operational monitoring, authoritative clearance and escalation responsibilities. |
| A7 Central service | A2 | SQLite durable messages, restart and single-writer fencing exercised. Build and test quorum failover, unauthorized-role denial and restoration of state and keys on separate hosts. |
| A8 Operator and farm interface | A4 + A6 + A7 | Local operator browser, last-sample age, controls and cabinet path exercised. Test farm-only and tenant-only views with representative users, consented notifications and acknowledgement escalation. |
| A9 Independent assurance | Frozen design from A0 | Bounded ownership abstraction, negative tests and stated trust assumptions. Independently review counterexamples, threat model, farm authority and test-to-claim boundaries. Keep the review separate from authorship. |
| A10 Reliability | A2–A8 | Model, process, wire, replay, browser and synthetic scale checks. Add prolonged queue saturation, partition/rejoin across hosts, operational benchmarks, and loss-of-storage restoration drills. |
| A11 Delivery and field readiness | A9 + A10 | One-command reproducible demo and acceptance plan. Produce signed release artifacts, on-call roles, change control and HIL evidence with the named owners in [the gate table](decisions.md). |

The next external dependency is Snow's approved pilot equipment profile, the host farm's heat interface and the utility/carrier survey. Work on fixtures, contracts and reproducibility can proceed independently of these inputs.
