# Verification record · 29 November 2026, Helsinki

The tested tree extends Git baseline `8c87c80942613eb5107b7e6b31d0348c93bccead`. These commands were run against the published revision's implementation. The build and tests use fictional pod/site IDs and an isolated local network. The live advisory read is recorded separately from the offline suite.

| Run | Observed result | Evidence |
|---|---|---|
| `node tests/all.js` on Node v24.22.3, Linux, OpenSSL 3.5.9 | **16/16 suites passed**. Includes a two-way point inventory audit, durable warnings and cabinet receipts, the original 17 scenarios, model and protocol tests, fixture geometry, binary Modbus/TCP, mTLS, SQLite replay and actual five-process failure/recovery exercises. | [Full stdout](offline-run.txt) |
| `node tests/browser.js` using Playwright 1.62.1 with headless Chromium 131 | Standalone file, desktop/mobile layout and scenario controls passed. Distributed mode connected five actual gateways; a local sensor fault, two-stage recovery and service-loss read-only view passed. All ground and aviation records remained accessible, including late rows. Cabinet receipts and operator acknowledgement were verified separately from protective release. | [Browser stdout](browser-run.txt) and [desktop capture](control-room.jpg) |
| `node verification/ownership.js` | Complete exploration of the declared two-gateway, one-job abstraction reached **56 states and 536 transitions**. The stated safety invariants held. Deliberately releasing ownership early yielded a duplicate-execution trace. | [Executable model](../verification/ownership.js) and [raw output](offline-run.txt) |
| `node tests/scheduling.js` | **2,187 bounded grid traces**, 6,561 evaluated transitions against an arithmetic oracle. A separate seeded fleet experiment covers 1–10,000 synthetic sites under independent and correlated shocks. | [Bounds and units](../docs/assurance.md) |
| `node tests/integration-model.js` | In one paired cold-front fixture both policies placed 30 jobs. Direct useful heat was **394.24 kW** for heat-aware placement and **333.04 kW** for capacity-only placement. Electrical draw was **522 kW** and **510 kW**, respectively. | [Paired comparison and assumptions](../docs/assurance.md) |
| `node runtime/hazards.js --live` | An initial attempt timed out and produced unavailable status. A subsequent request succeeded for both products and normalized 33 VALS entries and 33 VONA entries. Each entry represents the latest returned record for a volcanic system. | [Retrieval summary](imo-retrieval.json) and [adapter semantics](../docs/hazards.md) |

## Pre-merge acceptance review

The initial pull-request implementation was committed at `839e2d6`. The acceptance review found a display limit that could hide the aviation product, startup-only advisory checks, undocumented sensor coverage gaps, circular work-package dependencies and heat accounting that could credit a closed or unavailable delivery path. The revised implementation and documentation were checked against these cases:

| Question | Check and result |
|---|---|
| Can every modeled point be accounted for? | `tests/points.test.js` compares the registry and documented inventory in both directions. It covers 34 logical points and 134 installed bindings in the five fictional pods. The [remaining point families](../docs/points.json) name the input, owner and acceptance checks for field work. |
| Can a warning survive disconnection and restart? | `tests/warnings.test.js` exercises periodic checks against a local test publisher, durable revision history, deduplication, source loss and recovery, authenticated cabinet delivery and idempotent operator acknowledgement. The Chromium exercise checks an acknowledgement while the two exposed pods remain on hold. |
| Can compute and heat fail independently? | The service and edge tests distinguish dry-cooler loss, farm pump or XS extractor loss, valid adverse signals, unavailable feedback and thermostat position. In the synthetic plumbing model an unavailable delivery path gets zero direct heat credit. |
| Is there a trace for each original outcome? | `tests/traceability.js` resolves twelve request clauses to R01–R20, validates source IDs and referenced files, and checks the autonomous task dependency graph for cycles. This is a documentation consistency result. |
| Are the published wire schemas usable? | A Draft 2020-12 validator accepted telemetry, a dispatch offer and its applied readback captured from the executable components. It rejected an unexpected telemetry field, an offer missing its expiry and nonempty applied work on a local hold. |

The [coverage ledger](../docs/coverage.json) keeps these results separate from engineering inputs awaiting Snow and site owners. The [ownership model](../verification/ownership.js) checks its declared finite state space. The broader software is supported by test evidence.

## Reproduction

Use Node 22.13+ with built-in SQLite. OpenSSL on PATH is needed for the TLS suites. Run `node tests/all.js` from the repository root. Each failing suite sets a nonzero exit for the full run. For browser acceptance, make the `playwright` module available to Node, then use its installed Chromium or set `CHROMIUM_PATH` to a compatible local executable. Run `node tests/browser.js`. Serving the dashboard to an ordinary browser does not require Playwright.

The 10,000-site experiment exercises the model, not 10,000 connected worker processes. The five-process run exercises real process separation, loopback networking and restart. All sensor values, actuator feedback and computing jobs are synthetic. The bounded ownership result applies to its abstraction. For production hardware, guarantees and site evidence, see [the commissioning gates](../docs/decisions.md).
