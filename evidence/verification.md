# Verification record · 29 November 2026, Helsinki

The tested tree extends Git baseline `8c87c80942613eb5107b7e6b31d0348c93bccead`. These commands were run against the published revision's implementation. The build and tests use fictional pod/site IDs and an isolated local network. The live advisory read is recorded separately from the offline suite.

| Run | Observed result | Evidence |
|---|---|---|
| `node tests/all.js` on Node v24.22.3, Linux, OpenSSL 3.5.9 | **14/14 suites passed**. Includes the original 17 scenarios, model and protocol tests, fixture geometry, binary Modbus/TCP, mTLS, SQLite replay and actual five-process failure/recovery exercises. | [Full stdout](offline-run.txt) |
| `node tests/browser.js` using Playwright 1.62.1 with headless Chromium 131 | Standalone file, desktop/mobile layout and scenario controls passed. Distributed mode connected five actual gateways; a local sensor fault, two-stage recovery and service-loss read-only view passed. | [Browser stdout](browser-run.txt) and [desktop capture](control-room.jpg) |
| `node verification/ownership.js` | Complete exploration of the declared two-gateway, one-job abstraction reached **56 states and 536 transitions**. The stated safety invariants held. Deliberately releasing ownership early yielded a duplicate-execution trace. | [Executable model](../verification/ownership.js) and [raw output](offline-run.txt) |
| `node tests/scheduling.js` | **2,187 bounded grid traces**, 6,561 evaluated transitions against an arithmetic oracle. A separate seeded fleet experiment covers 1–10,000 synthetic sites under independent and correlated shocks. | [Bounds and units](../docs/assurance.md) |
| `node tests/integration-model.js` | In one paired cold-front fixture both policies placed 30 jobs. Direct useful heat was **394.24 kW** for heat-aware placement and **333.04 kW** for capacity-only placement. Electrical draw was **522 kW** and **510 kW**, respectively. | [Paired comparison and assumptions](../docs/assurance.md) |
| `node runtime/hazards.js --live` | An initial attempt timed out and produced unavailable status. A subsequent request succeeded for both products and normalized 33 VALS entries and 33 VONA entries. Each entry represents the latest returned record for a volcanic system. | [Retrieval summary](imo-retrieval.json) and [adapter semantics](../docs/hazards.md) |

## Reproduction

Use Node 22.13+ with built-in SQLite. OpenSSL on PATH is needed for the TLS suites. Run `node tests/all.js` from the repository root. Each failing suite sets a nonzero exit for the full run. For browser acceptance, make the `playwright` module available to Node, then use its installed Chromium or set `CHROMIUM_PATH` to a compatible local executable. Run `node tests/browser.js`. Serving the dashboard to an ordinary browser does not require Playwright.

The 10,000-site experiment exercises the model, not 10,000 connected worker processes. The five-process run exercises real process separation, loopback networking and restart. All sensor values, actuator feedback and computing jobs are synthetic. The bounded ownership result applies to its abstraction. For production hardware, guarantees and site evidence, see [the commissioning gates](../docs/decisions.md).
