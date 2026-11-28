# Engineering progress and handoff
Date: 2026-11-29. This ledger is deliberately evidence-based. Do not mark open work complete merely because it appears in PLAN.md.

## Initial implementation
- Master PLAN.md: written, covers public source traceability, design, protocol, field gates, R01–R20 and A0–A11 workstreams.
- engine.js: implemented, deterministic synthetic five-pod model, portable restartable units, pinned slots, region/feeder/pod limits, heat-demand scoring, water buffer and independent backup accounting, regional hazard events, connectivity and recovery hold.
- index.html: implemented, interactive local dashboard, scenario buttons, job/incident ledger, modeled sensor/fault indicators, test runner.
- tests/run.js: Node entrypoint for the same tested engine functions.
- Verified 17/17 engine checks in JavaScript execution environment; fetched committed engine re-executed for UI mock-DOM smoke test (initial render, severe-event display, test output, reset). Real browser visual/end-to-end check and Node CLI run not performed in that environment. No hardware, live APIs, independent safety assessment, authenticated transport or production services were tested.

## What is not implemented
Protocol envelopes and MQTT/mTLS broker; real backend/DB, identity/RBAC, command fencing or durable leases; actual hardware connectors, live official alert adapter or geospatial intersection; network throughput routing and realistic GPU checkpoints; measured sensor physics or thermal control; formal proofs, production HA/DR, tenancy enforcement beyond synthetic pinned markers, real alarm delivery. Model uses fictional sites, capacities, storage, fixed coefficients, simplified power priority and no thermal losses. Offline allocations are conservatively held, not a distributed consensus implementation. Forecast scheduler is simplified, no optimizer benchmark. UI shows modeled state, not actual measurements. All are open work.

## Task ledger (claim one bounded task, record branch/owner)
| Task | Owner | Dependencies | Status / next evidence |
|---|---|---|---|
| A0 | unassigned | none | IN PROGRESS: initial integration; add ADR ledger and traceability JSON |
| A1 | unassigned | none | BLOCKED for production: authorized specs, revision conflict and commissioning checklist; source register can proceed |
| A2 | unassigned | A0/A1 initial contracts | OPEN: schemas, validator, idempotency/fencing models, broker auth tests |
| A3 | unassigned | initial model | PARTIAL: browser model exists; improve thermal physics and calibration interface, property tests |
| A4 | unassigned | A2/A3 | OPEN: gateway, simulated device driver contracts, read-only connector fixtures, offline tests |
| A5 | unassigned | A2/A3 | PARTIAL: deterministic heuristic and shared caps exist; graph, reservation concurrency, tenancy and checkpoint mock needed |
| A6 | unassigned | A2 | PARTIAL: synthetic hazard scenarios only; official fixture adapter, geography, expiry and incident pipeline |
| A7 | unassigned | A2 | OPEN: authenticated backend, persistent audit/state/leases, APIs and migrations |
| A8 | unassigned | A3/A7 | PARTIAL: browser control room exists; real frontend E2E, accessibility, role views and backend integration |
| A9 | unassigned | initial plan | OPEN: independent threat/safety review and model of critical properties |
| A10 | unassigned | initial model | PARTIAL: 17 deterministic model checks; run Node CLI/browser CI, test coverage, chaos/scale benchmarks |
| A11 | unassigned | A0/A10 | PARTIAL: local run instructions; local compose, CI, release/runbooks and HIL checklist needed |
No tasks are approved for production.

## Initial test evidence (JavaScript engine checks)
1. Normal fleet balances.
2. Cold front changes placement feasibly.
3. Severe regional event isolates both scoped pods.
4. Pinned capacity interrupted, not moved.
5. Single fibre failure retains reachability.
6. Dual fibre failure holds prior work without duplicate assignment.
7. Shared power curtailment remains feasible.
8. Invalid critical input causes modeled hold.
9. XS unsafe air path causes hold, no physical vent command.
10. Stale hazard blocks new movable work.
11. Buffer depletion with missing backup exposes unmet heat.
12. Restore does not automatically clear protection.
13. Simulated review cannot clear active severe event.
14. Explicit simulated review releases cleared modeled hold.
15. Central partition holds work; local fault still trips.
16. Combined fault sequence preserves modeled balances.
17. Reset is deterministic.

Run node tests/run.js to reproduce. The test set does not prove real-world safety, availability, energy efficiency, or security. Record independent test runs, dates, exact commit, environment and raw outputs separately. Add a CI gate only after validating workflow permissions and tool versions.
