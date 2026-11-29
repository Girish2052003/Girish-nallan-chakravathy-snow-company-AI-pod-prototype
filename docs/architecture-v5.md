# Snow Nexus V5 — implementation increment for the 17 partial and one externally blocked requirements

This is an independent operational **local demonstrator**, not Snow's deployed production system. V5 does not delete or replace the existing infrastructure and company design, original wire 1.0, protective latches, application catalog or previous evidence.

## Verified scope

The clean checkout of runtime commit `5425c7f645575515a218333ec98297ba12d44a44` passed the [full investor acceptance](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/46212865590) and [eight-specialist verification](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/46212865595). The [36-requirement V5 ledger](architecture-status-v5.json) records the exact local increment, implementation, test and remaining obligation for every previous yellow/grey item. V4's whole-requirement classification is retained rather than relabeling physical or commercial obligations as done. All 18 targeted requirements received tested local software increments; the externally supplied engineering documents and physical approvals remain blocked. The original eighteen offline suites and both browser suites passed.

| Requirement | New implementation | Actual tested scope |
|---|---|---|
| R02 | 35 registered bindings now use actual read-only TCP Modbus and HTTP Redfish fixture transport in gateway capture; 134 total synthetic inventory retained. | `tests/device-bench-v5.js` |
| R06 | Host-backed shared CPU admission, dedicated/colocation reservation accounting and optional explicitly selected CUDA training provider; existing fenced fleet worksets preserved. | `tests/compute-provider-v5.js`, `tests/investor-fleet.js` |
| R08 | Signed hazard footprint plus site-survey import, coordinate-frame and validity checks, review-only dependency intersection. | `tests/commissioning-v5.js`, `tests/hazards.test.js` |
| R14 | Exclusive fleet supervisor/DB locks, offline complete five-gateway backup/restore and opt-in automatic recovery of a killed local central process. | `tests/fleet-ha-v5.js`, `tests/energy-fleet-backup-v5.js` |
| R15 | Transactional, digest-checked modeled kWh ledger records each committed model tick exactly once; generation and demand conservation verified. | `tests/energy-fleet-backup-v5.js` |
| R16 | Offline local token rotation and revocation, strict credential roster, signed local audit checkpoints and local data purge approval, mTLS regional transport. | `tests/governance-v5.js`, `tests/catalog-v5.js`, `tests/regional-tls-v5.js` |
| R18 | Actual HTTP/SQLite load test: five authorized simulated gateway identities, 500 accepted telemetry writes and 1,024 reads across 32 concurrent reader loops. | `tests/fleet-load-v5.js` |
| R20 | Executable private signed dossier gate: 19 categories, scope/role/hash/signature/expiry checks, explicit missing/invalid states, review-only output. | `tests/commissioning-v5.js` |
| C03 | Shared actual local host capacity, idle dedicated/colocation reservation accounting, optional CUDA selection and explicit GPU inventory parsing. | `tests/compute-provider-v5.js`, `tests/architecture-v4.js` |
| C04 | Seven regional subprocesses can accept actual mutually authenticated TLS 1.3 network requests with distinct pinned site/controller certificates and persisted signed command fences. | `tests/regional-tls-v5.js`, `tests/catalog-v5.js` |
| C05 | Durable operator-authorized partner registry, scoped/expiring entitlements, revocation, local signed tenant usage statements. | `tests/governance-v5.js` |
| C06 | Profile-specific local generated dataset adapters and signed manifests; distinct owner/approver purge with actual local file deletion and active/rollback guards. | `tests/catalog-v5.js`, `tests/architecture-v4.js` |
| C09 | All five enabled fisheries profiles execute training, held-out checks, approved delivery and inference using distinct synthetic numerical adapters. Two data-dependent profiles remain disabled. | `tests/catalog-v5.js` |
| C10 | All six care and five veterinary profiles execute the generic learning lifecycle on distinct fictional features; no diagnosis or treatment automation. | `tests/catalog-v5.js` |
| C11 | All fifteen enabled mine profiles execute local synthetic pipelines across three separately scoped logical mine sites. Two hazardous-control profiles stay disabled. | `tests/catalog-v5.js` |
| C12 | All four community profiles execute the generic learning lifecycle using distinct fictional feature adapters. | `tests/catalog-v5.js` |
| C13 | Typed neutral V2 circuit review includes voltage, phase count, capacity/reserve and source-digest matching against signed supplied export evidence; review only. | `tests/commissioning-v5.js`, `tests/investor.js` |
| C14 | Modeled energy ledger, existing durable history, scoped signed local usage evidence and audit-chain checkpoint export. | `tests/energy-fleet-backup-v5.js`, `tests/governance-v5.js` |

### Actual runtime evidence

- 35 registered bindings across the five gateways now cross actual TCP Modbus FC04 or HTTP Redfish read-only fixture transport. All 134 synthetic points remain in the registry. Other protocol families remain fixture adapters. No write function is allowed and no real device map is asserted.
- Seven regional workers have real TLS 1.3 listeners when regional TLS is enabled. Both leaf certificates are pinned by site; signed and expiring commands, durable sequence fencing and signed receipts remain in force. All listeners bind loopback. This is not international networking or production PKI.
- All 35 enabled application profiles and one compute benchmark executed real training, validation, delivery and inference. Each uses a distinct synthetic normalized-feature fixture, not a real image, speech, geological, clinical, robotics or other domain-specific product. Four data-dependent or hazardous-control profiles stay disabled. Actual file purge requires owner request and separate approver, denies active/rollback-dependent models, and does not delete backups or prove statutory erasure.
- Host capacity is derived from actual available logical CPUs; active operations and idle dedicated/colocation reservations share the same admission budget. The optional CUDA adapter explicitly probes NVIDIA inventory and requires a selected device, an allowed site, a local ownership lock and a successful PyTorch CUDA probe. The CUDA code passed syntax and selection-policy tests; **no physical CUDA training was executed in CI**. It is not a production GPU fleet scheduler. The local CPU demo remains the tested default.
- The energy ledger records committed model ticks rather than polling intervals: 13 committed ticks (3.25 modeled hours) exercised conservation and reset persistence. This is modeled kWh, not measured electricity or thermal delivery.
- Offline backup of central fleet DB and all five gateway states was restored to a new directory; prior protective latch and energy history survived. Company backup remains separate and includes private keys. No copying live state; no overwriting destinations; no automatically deleting unknown orphan locks.
- Opt-in supervised central process mode really kills and restarts the known local child, reopens the same port, rotates gateway transport credentials and reconciles receipts. The supervisor checks the exact previous lock record and positively known child exit before recovery. A known child's orphan lock alone may be removed. Unknown locks require manual investigation. All five gateways reconnected; a previous protective hold remained set. Intentional stop does not auto-restart. Recovery is bounded to three restarts; not replicated cross-host HA.
- The actual HTTP load fixture exercised five authorized simulated gateway identities, 500 authenticated telemetry writes, 1,024 reads with 32 concurrent reader loops, zero errors. The observed run took 4,176 ms with read p50 87 ms, p95 120 ms and p99 578 ms on that CI runner. These are one local test's results, not a production throughput guarantee or thousands of real gateways.
- Local partner records are explicitly synthetic; registration and revocation enforce tenant/site scope. Signed usage statements are illustrative micro-units, not invoices or actual billing. Credential rotation and revocation are offline and never print replacement tokens. A signed local audit head is not independently anchored; independent reviewers must retain a trusted signer fingerprint and checkpoint outside the state directory.
- The commissioning dossier checks 19 evidence categories, role-pinned distinct Ed25519 keys, actual file digests, expiry and scope. Signed hazard geometry is evaluated for review only; neutral V2 circuit mapping requires provenance and never grants switching authority. The synthetic dossier test does not supply real specifications or approve field operation.

## Run

Use Node 22.13+, OpenSSL for mutual TLS, no npm dependency to run the demo. The existing V3/V4 commands remain valid.

```sh
node runtime/investor.js --showcase-all --mtls --ha --state-dir .nexus-investor
```

Open the printed fleet and investor URLs. Use the private access file for viewer, operator, owner, reviewer and approver roles. `--showcase-all` exercises all enabled profiles and compute benchmark, while `--showcase` retains the shorter eight-profile walkthrough. Scripted approvals are illustrative, not independent human or domain approval. A clean state directory avoids reuse of prior demo models; keep state outside public git. `--mtls` enables both original gateway TLS relay and regional TLS. `--regional-tls` can enable the latter independently. `--ha` enables supervised process recovery. Console: `ha-status`, `crash-central` (synthetic child only), `stop-central`, `start-central`, existing local fault/repair/review commands and `quit`.

### Optional physical GPU provider

Inventory command, run only on the authorized local machine:

```sh
node runtime/compute-provider.js inventory
```

If a compatible NVIDIA GPU, driver and preinstalled PyTorch are actually available and the machine owner authorizes the benchmark, use the reported GPU UUID with:

```sh
node runtime/investor.js --mtls --ha --cuda-device GPU-REPLACE-WITH-OBSERVED-UUID --cuda-site FI-FIXTURE --state-dir .nexus-investor
```

The displayed placeholder is not a real GPU UUID. This path fails closed without detected hardware and a successful CUDA probe. A custom trusted Python executable can be supplied via `--cuda-python`. No automatic package installation or CPU fallback on a selected CUDA job. Only one explicitly selected local GPU is assigned by this optional provider. No actual Snow asset access is implied. The CPU admission cap can be lowered via `--cpu-slots N` within the observed limit.

### Offline recovery and access

Stop the launcher completely; use new private destinations outside the repository. To preserve the complete combined demonstration, back up **both** the company and fleet directories while offline; restore them into the respective subdirectories of a new private launcher state directory. Fleet backup never contains company artifacts; company backup never claims to contain fleet state.

```sh
node runtime/fleet-backup.js export .nexus-investor/fleet /private/path/fleet-backup
node runtime/fleet-backup.js verify /private/path/fleet-backup
node runtime/fleet-backup.js restore /private/path/fleet-backup /private/path/restored/fleet
node runtime/backup.js export .nexus-investor/company /private/path/company-backup
node runtime/backup.js verify /private/path/company-backup
node runtime/backup.js restore /private/path/company-backup /private/path/restored/company
node runtime/local-access.js .nexus-investor/company list
node runtime/local-access.js .nexus-investor/company rotate viewer
node runtime/local-access.js .nexus-investor/company revoke fish-co:owner
```

The paths above are examples; existing private parent directories are required. Rotation issues a new credential in the private access file and revocation disables an actor. These operations are offline and require local state ownership. Never commit access files, private keys, runtime state or backups.

### Grey requirement — supplying authorized evidence

Default status is `BLOCKED_MISSING_EVIDENCE`. If Snow provides an authorized dossier, an operator can run `node runtime/commissioning.js PRIVATE_DOSSIER_DIR PRIVATE_TRUST_JSON` or pass `--commissioning-dir` and `--commissioning-trust` to the launcher. The trust file must be supplied independently by accountable owners, not derived from the documents it purports to verify. The dossier's `manifest.json` uses version 1, site, profile (FLEET/XS/40FT), scope, and a list of record kinds, revisions, relative file basenames, SHA-256, issue and expiry times, signer IDs and signatures; inspect `runtime/commissioning.js` and the synthetic test for exact shapes. Real documents must remain private and may not be uploaded without permission. Signed records become REVIEWABLE only. No field acceptance or actuation is ever granted by this module. The actual Snow specifications and native export format could not be retrieved; neither was fabricated.

### Reproduce tests

```sh
node tests/device-bench-v5.js
node tests/regional-tls-v5.js
node tests/compute-provider-v5.js
node tests/catalog-v5.js
node tests/energy-fleet-backup-v5.js
node tests/commissioning-v5.js
node tests/governance-v5.js
node tests/fleet-load-v5.js
node tests/fleet-ha-v5.js
node tests/architecture-coverage-v5.js
```

The existing V4, full fleet/company and browser tests remain mandatory. See [actual V5 CI evidence](../evidence/architecture-v5-ci.txt). The software prototype increments do not replace authorized field design, actual sector datasets, real GPU deployment, geographically independent infrastructure, full protocol driver conformance, physical metering, replicated HA, independent safety/security assessment or commercial commissioning.
