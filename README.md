# Snow Nexus

A working, independent prototype for Snow's proposed farm-hosted AI network. Start five simulated pod gateways, watch the central scheduler move eligible jobs toward useful heat, then interrupt power, cooling or communications. The gateway console and dashboard show what each side knew during the interruption.

## Demonstrate Tim’s engineering brief

Start with **[the XS → NOC → 40 ft walkthrough](docs/snow-v64-acceptance.md)**. Download the [completed sample report](evidence/snow-v64/showcase/report.html) or use the command in the walkthrough to generate a fresh one. The guide also links the live multi-farm dashboard, operator console, source-by-source requirement trace and outstanding site decisions.

![Central dashboard showing five simulated farm gateways and modeled heat and power](evidence/control-room.jpg)

## Run the investor demonstration (V3 operational candidate)

Requires Node.js 22.13+ and OpenSSL for the original mTLS gateways. No npm install or paid API.

```sh
node runtime/investor.js --showcase --mtls --state-dir .nexus-investor
```

The launcher opens two local services: the preserved fleet control room (normally port 8000) and the new investor control room (normally port 8001), with five existing simulated pod gateways and seven independent regional CPU worker processes. Open the investor URL printed in the terminal and enter the **viewer** token from the private access file it prints. The showcase executes eight generated-data learning, review, signed artifact delivery and inference workflows through the real authenticated API. Model training and persistence are real; locations, physical infrastructure, sector data, pricing and approvals are illustrative. These are not eight domain-validated AI products. The new company service reads fleet context but does not issue fleet workset leases or control hardware.

See [launch and presentation guide](docs/investor-release.md) and [V3 verification evidence](evidence/investor-v3.md). Full-checkout [GitHub acceptance](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/46207685081) passed the original 18 offline suites, both browser suites, the real company backend, the integrated mTLS fleet and eight-workflow showcase, and leased CPU workset execution. The initial local Chromium attempt was blocked, but GitHub Chromium subsequently passed. Gateway workset receipts are measured local CPU batches; their power/thermal effects are still modeled. The combined terminal preserves gateway status, fault, repair, local review, central restart and quit; a dedicated launcher acceptance check is included. Never publish the private access file or state directory.

## Run the interview demo

Use Node.js **22.13 or later** with built-in SQLite. The default run uses local processes, synthetic data and the loopback network. No accounts, API keys or npm installation are needed.

```sh
node runtime/demo.js
```

Open **http://127.0.0.1:8000/**. Wait for all five gateways to report. A port conflict can be avoided with `node runtime/demo.js --port 0`. The launcher prints the address. Enter `quit` in the same terminal to stop the processes. Supply `--state-dir /path/to/demo-state` to preserve local records across restarts. A fresh run otherwise gets its own temporary state.

| Try this | What to show |
|---|---|
| Select **Cold front** and compare the eastern water pod before and after | The destination changes with useful heat, within capacity and tenant constraints. Compare planned jobs with the gateways' last reported worksets. |
| Trigger the **volcanic exercise** | A fictional footprint affects a pod and shared infrastructure. Check which other farm loses capacity, where portable work goes, whether a pinned reservation moves, and how much heat remains available. Open the warning inbox to compare operator acknowledgement and the affected cabinet's actual gateway receipt. The pod stays on hold after acknowledgement. |
| Enter `offline L-03`, then `fault L-03`, then `status L-03` in the terminal | One isolated edge detects its own cooling fault, sounds its simulated cabinet alarm and stops its dummy jobs. The centre can only report information it has received. |
| Enter `online L-03`, `repair L-03`, then `review L-03` | Inspect ordered delivery after reconnect. Local clearance and the separate central simulated review are both observable. Use the dashboard's restore and review controls for an outstanding fleet exercise. |
| Enter `temp XS-01 15` and inspect the pod's device readings | The greenhouse thermostat requests heat locally. Its simulated feedback follows on a later sample. Both readings reach the fleet view. |

To demonstrate a full control-plane outage, enter `stop-central`. The five gateways continue sampling. Inject a fault or inspect the local cabinet, then enter `start-central` to restart the central service on the same address and reconcile buffered reports.

For a certificate-authenticated run, use `node runtime/demo.js --mtls` with OpenSSL installed. The local relay verifies both endpoints using TLS 1.3 and forwards only the gateway routes. The operator dashboard remains on loopback. See [transport details](docs/transport.md).

To present without Node, open `index.html` with the repository files beside it. That mode runs the deterministic model in one browser. Use the launcher when presenting gateway communications, sensor receipts and job readbacks.

## Evidence and handoff

- [Master engineering plan](PLAN.md) and [requirement-by-requirement status](docs/coverage.json)
- [Public design evidence register](docs/source-register.md), including the 12 architecture topics and ten Harvest articles
- [Wire protocol](docs/wire.md), [device inventory](docs/devices.md), [read-only Modbus bench](docs/connector-bench.md) and [hazard sources](docs/hazards.md)
- [Architecture decisions and acceptance gates](docs/decisions.md), [verification boundaries](docs/assurance.md), [agent handoff](docs/progress.md) and [agent instructions](AGENTS.md)

```sh
node tests/all.js
node runtime/hazards.js
```

The first command runs the offline checks. The second prints the advisory fixture. Add `--live-hazards` to the launcher for a read-only request to the Icelandic Meteorological Office. In live mode the service checks both official products periodically. All available VALS and VONA entries can be inspected. A failed initial retrieval appears as unavailable; a later failure marks cached records stale. Official notices do not automatically operate the simulated farm. Browser testing has a separate optional runner documented in the verification evidence.

All five pod profiles and their three host sites, equipment addresses, operating thresholds, portfolio jobs and site geometry are fictional. Snow's restricted engineering documents, calibrated devices and field acceptance remain necessary for any real installation.


## Company-wide platform extension

The original fleet demonstration is preserved. Open **Company platform** from the fleet navigation or visit `http://127.0.0.1:8000/company.html` with the same launcher. It also works standalone from `company.html`. This separate, simulation-only layer adds 39 sector profiles, regional/site locality policies, recurring model-delivery scenarios, approval/rollback, customer reservation and budget fixtures, farm screening and neutral electrical topology review. It reads the fleet's snapshot via GET only; it cannot dispatch workloads or reserve actual fleet capacity. The fixture catalog illustrates AI workflows. The electrical review also imports current Snow Power v3 board files, validates catalog endpoints and retains a read-only review summary. For the source and parser scope see [public-source audit](docs/snow-v64-source-and-editor.md).

Start with [company architecture, protocol and agent packages](docs/company-platform.md), [company source/requirements audit](docs/company-coverage.md) and [extension evidence](evidence/company-extension.md). Keep the original R01–R20 and all gateway contracts and safety gates. Run `node tests/company.js` and `node tests/company-ui.js`; the combined suite includes both. The original process/browser acceptance logs are baseline evidence, not a guarantee that a subsequent revision passes.


## Engineering agent team
Eight native Codex specialists and eight deterministic GitHub Actions verification lanes are configured. See [agent team](docs/agent-team.md). Run `node agents/launch.js --prompt` to print the first-wave audit assignment, or `node agents/launch.js` from a trusted project with a compatible ChatGPT-signed-in Codex CLI. No model API key or cloud agent daemon is provisioned. The specialist workflow automatically runs the existing tests by domain, independent of Codex.


## V4 architecture audit and resilience

The existing investor launcher also includes site-local dataset manifests, IANA calendar workflows, durable idempotency, signed and sequence-fenced regional commands, worker restart, exclusive state ownership, history and offline company-state backup/restore. See [V4 architecture audit](docs/architecture-v4.md), [36-requirement status](docs/architecture-status-v4.json) and [actual CI output](evidence/architecture-v4-ci.txt). Run `node tests/architecture-v4.js` and `node tests/architecture-coverage-v4.js`. Stop the company service before backup; the backup contains private credentials and must stay outside the public repository. Field, GPU, geographic deployment and domain-validation gates remain open.


## V5 remaining architecture implementation

Run `node runtime/investor.js --showcase-all --mtls --ha --state-dir .nexus-investor` for the expanded local demo. [V5 runbook and remaining architecture audit](docs/architecture-v5.md), [36-requirement ledger](docs/architecture-status-v5.json), and [actual CI evidence](evidence/architecture-v5-ci.txt) describe executable increments for all 18 previously partial/blocked items. Actual CUDA hardware, geographic deployment, native Snow Power, domain validation and authorized commissioning remain separate; never claim them from local tests.

### Snow Power reference demo (V6; simulation only)
Run node runtime/snow-v6/demo.js for the one-XS/one-NOC timeline and second-site fixture. The [runbook](docs/snow-v6.md) describes the tests, source traceability and what is not verified. All previous V5 entry points remain unchanged.

### Current spec-to-code follow-up (V6.3)

The [current review](docs/snow-v63-review.md), [reproducible runbook](docs/snow-v63-runbook.md), [fresh source census](docs/snow-v63-source-review.json) and [verification evidence](evidence/snow-v63/README.md) cover the follow-up from merged V6.2. The complete verifier now runs 47 commands, including actual-code bounded power contracts and signed freshness/clock regressions. All nine Tim checks remain individually mapped within 172 requirements. [Accepted V6.3 results](evidence/snow-v63/accepted-47967393207/README.md) record all 47 commands and the separate disposable cluster passing on the same source tree. The [resolved matrix](evidence/snow-v63/accepted-47967393207/source-to-test-matrix.md) identifies 15 open rows and the evidence required for field acceptance. The 43-command records below are historical V6.2 results.

### Complete source review and integrated demonstration (V6.2)

Run `node runtime/snow-v6/review-demo.js` for one XS reporting to one NOC, followed by a second P40 site. It executes local protocol reads, signed durable reporting and enrollment, real CPU stop/ownership acknowledgments, all 42 alarm groups plus the separate IRC condition, capture-configured meters, 14 named XS sensors and quality-aware accounting. Plant values, links and power timing remain simulated. See the [reproducible runbook](docs/snow-v62.md), [172-row source-to-test mapping](docs/snow-v62-requirements.json), [complete inventoried source corpus](docs/snow-v62-source-register.json) and [remaining evidence gates](docs/snow-v62-field-gates.md). The full verifier records raw current-checkout results; it never substitutes historical CI, YAML validation or a mock for a real cluster or hardware test. V5 commands and its 36 field-acceptance flags remain unchanged.

The runbook also covers the self-contained read-only HTML report and the [isolated V6.2 deployment package](deploy/snow-v62/README.md). The [accepted one-node cluster review](evidence/snow-v62/accepted-20261208/independent-review/cluster-47942842366-evidence-review.md) records actual image, CNI, PVC and synthetic CPU ownership evidence. The same tested commit passed all three browser entrypoints, including the report at 390 px and 1440 px. Operator, accessibility, physical and production acceptance remain separate gates.

### V6.2 verification evidence and publication

**Accepted evidence: 43 commands passed, 0 failed, 0 blocked, plus a passed isolated one-node Kubernetes exercise on the same clean commit and source tree.** [The publication results](docs/snow-v62-publication-results.md), [nine-requirement verification report](docs/snow-v62-verification-report.md), [combined 171-row matrix](evidence/snow-v62/accepted-20261208/source-to-test-matrix.md) and [evidence index](evidence/snow-v62/README.md) identify the exact tested source and raw results from [run 47942842366](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/47942842366). Actual Chromium reports document/body widths of 390 px at the 390 px viewport and 1440 px at the 1440 px viewport, with no external requests or browser errors.

[The fresh read-only demo report](evidence/snow-v62/accepted-20261208/demo/demo.html) retains its own simulation-only scope; the separate combined matrix records the browser and cluster evidence. Earlier local browser blocks and failed CI candidates remain historical evidence. Publication does not change any field-acceptance flag or certify hardware, operator usability, accessibility, multi-host availability or recovery of an unresolved previous worker owner.
