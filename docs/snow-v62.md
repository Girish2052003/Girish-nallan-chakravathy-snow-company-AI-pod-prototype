# Snow Nexus V6.2 — preserved runbook and acceptance

Use this page to repeat a V6.2 test or check how the recorded totals were counted. To try the whole system in the latest version, start with the [main guide](../README.md).

The next release after V6.2 is documented in [V6.3 review](snow-v63-review.md), [V6.3 test steps](snow-v63-runbook.md) and [V6.3 results](../evidence/snow-v63/README.md). Historical acceptance numbers below retain their original source identity.

**Verified in simulation, actual Chromium rendering and the scoped one-node isolated Kubernetes fixture. No physical or production acceptance.** The accepted [43/0/0 software result](../evidence/snow-v62/accepted-20261208/software/manifest.json) and [cluster result](../evidence/snow-v62/accepted-20261208/cluster/ci-result.json) share tested commit `1881911b60a15efc381a5fbc44b9ec186b601cf5`, tree `f40ebfc23ffb17b81347b8a266f8a2f5351fd379`. See [publication results](snow-v62-publication-results.md) and the [combined 171-row matrix](../evidence/snow-v62/accepted-20261208/source-to-test-matrix.md). V5 remains present, and the recovered V6/V6.1 source was integrated before these changes. Earlier records keep their original timestamps, source identities and outcomes.

## Run the integrated demonstration

Requirements: Node.js 24 with built-in SQLite. The preserved V5 mTLS regressions also need OpenSSL. No npm installation, Snow account, API key, production service or device is needed for the new demo.

```sh
node runtime/snow-v6/review-demo.js
node tests/snow-v62-demo.js
```

The first command prints a structured JSON report; progress goes to stderr. It creates private temporary state and removes it when finished. Do not publish private databases, credentials or backups from other demo commands. To save the new report outside the checkout:

```sh
node runtime/snow-v6/review-demo.js > /absolute/private/demo.json 2> /absolute/private/demo.log
node runtime/snow-v6/report-viewer.js /absolute/private/demo.json /absolute/private/demo.html
```

The second command creates a new self-contained, read-only HTML report. It shows the supplied results, all 14 sensor captures, alarm priority and lifecycle, meter/configuration evidence and accounting gaps. It has no scripts, external assets or control actions. It is a historical report, not a live operational dashboard; rendering does not independently replay or attest its input. Source validation and escaping checks are separate from browser execution. The [actual Chromium smoke test](../evidence/snow-v62/accepted-20261208/software/viewer-browser.log) passed at 390 px and 1440 px; operator usability and accessibility acceptance remain open. The standalone demo does not ingest those external CI results: its own simulation labels remain intact, while the combined matrix records the separate proof.

The demo begins with one active XS and one logical NOC, then activates a second P40 site. It uses actual local TCP, UDP, HTTP, Ed25519 signatures, SQLite persistence and CPU worker threads. Plant measurements, power behavior, WAN path selection and elapsed plant time are simulated. The transport carries status, alarms and meter data; the 4G label does not establish a bandwidth limit or a real carrier policy.

The executed sequence demonstrates:

1. Fibre, 4G, complete WAN loss and restoration, with old NOC observations becoming stale while local state advances.
2. Modbus, SNMP and Redfish fixtures, with unusable qualities kept distinct from valid zero.
3. Signed durable enrollment and separate device-key lifecycles. This identity authority and the pod-reporting/workset fixture credentials remain separate local exercises; production PKI/device integration is open.
4. XS cap, explicit cap-path failure, mapped PDU fallback and recovery. Each cap record says `SIMULATED_READBACK`; measured hardware milliseconds are null.
5. Real CPU termination and an authenticated current-revision stop acknowledgment before the destination starts a portable job. A desired move never releases a reservation. Pinned work remains pinned.
6. Grid, UPS and restart milestones, including the P40 compute-fabric exception.
7. Electrical/thermal energy captures with full historical configurations, late delivery, duplicate handling and durable reload.
8. Every 42-row alarm group, plus the separate IRC condition. The alarm suite additionally exercises grouped predicates and ASD branches. Raw numeric derivation, reported local status and directly injected alarm labels remain distinguishable.
9. External advisory uncertainty and shared dependencies, independent of local ash authority.
10. All 14 named XS sensor tags, simultaneous hot and cold rack readings, capture provenance and unknown-data holds.
11. Priority symbols, alarm lifecycle, time-weighted power/energy and unavailable PUE when the independent IT-plus-network denominator is absent.

The report contains separate requirement entries and remaining gates. A process, cryptographic or CPU result is real local software evidence; it does not turn a synthetic meter, link or pod into hardware evidence.

## Tim's nine checks and implementation

| Check | Main implementation | Evidence scope and remaining gate |
|---|---|---|
| T01 WAN/NOC | `push-sync.js`, `recovery.js`, `model.js` | Outbound signed loopback reporting, durable independent process restart and freshness. Real router/VPN/carrier/VLAN behavior remains open. |
| T02 Protocols | `bench.js`, `telemetry.js` | Actual TCP/UDP/HTTP against local synthetic devices. OEM maps, SNMPv3, production TLS/authentication and physical comparison remain open. |
| T03 Identity | `identity.js` | Durable one-use signed enrollment, separate roles/keys, signed rotation, revocation and restart fences. Actual device keystores, attestation and operational IAM remain open. |
| T04 Alarms | `alarm-observations.js`, `alarms.js`, `reporting.js` | 42 public rows plus one supplemental IRC rule, source predicates and quality-aware presentation. Approved CTL-601/device evidence remains open. |
| T05 Grid/jobs | `model.js`, `workload-bridge.js` | Simulated plant sequence plus actual CPU stop/readback/reassignment over the preserved dispatcher. UPS and GPU/PLC field proof remains open. |
| T06 Caps | `model.js`, `workload-bridge.js` | Per-server simulated cap/readback, current-based fallback and workload response. No Redfish power-cap write or measured hardware timing occurred. |
| T07 Provenance | `meter-schema.js`, `model.js`, `validation.js`, `recovery.js` | Full capture configuration and durable de-duplication, counter epochs and late data. Actual maps, clocks/calibration and signed configuration authority remain open. |
| T08 Hazards | `advisories.js`, `manual-sensors.js`, preserved hazard/exposure modules | Local ash, public-advisory fixtures and shared dependencies stay separate. Approved thresholds, geometry and physical intake behavior remain open. |
| T09 Kubernetes | New `deploy/snow-v62` signed-reporting/CPU package and process entrypoints; preserved legacy fixture | Local processes and the [executed one-node isolated Kubernetes fixture](../evidence/snow-v62/accepted-20261208/independent-review/cluster-47942842366-evidence-review.md) verify pinned TLS, traffic cut, PVC restart and conservative ownership fences. Production/multi-host design and authorized previous-owner recovery remain open. |

## Additional source coverage

[The source register](snow-v62-source-register.json) records 121 rendered public manual articles, all ten indexed English Harvest articles, relevant company/compute pages and explicit access limitations. The fresh review reads nine complete relevant threads containing29 messages, including the unchanged25 retained messages and four additional CI notifications. The original source review read five threads/25 messages. Private bodies, headers, attachments and exact private source captures are excluded from this repository.

[The requirement matrix](snow-v62-requirements.json) has 171 rows: nine explicit checks, 54 additional public items, 43 alarm predicate rows, 36 preserved V5 requirements, 12 older user clauses, seven additional email scope/background items and ten current user constraints. The 42-row CTL-style table and supplemental IRC row are counted separately. The matrix preserves source, exact normalized requirement, profile, implementation, positive/negative check, verification level and remaining gap. The evidence renderer resolves actual results from current raw logs; a mapping test is not a behavior test.

The additional implementation includes all 14 public XS tags and 16 normalized PM-01/HM-FARM measurement channels. `Cel`, `m3/h`, `kWhth`, phase labels and other normalization choices are fixture contracts, not claimed vendor wire units or register addresses. Phase-voltage reference, power-factor direction, CT scaling and heat-meter flow units need approved maps. P40 heat measurement is not silently assigned to XS.

`thermal-reference.js` supplies a read-only interpretation of the public P40 educational model: TCS above 50°C suggests a 9 kW model cap, above 53°C a 7 kW model cap, and separately identifies published local-protection temperature ranges. The room-temperature source gives cap/escalation conditions without numeric cap steps; those remain null. These fields do not issue a cap, confirm OEM throttling/shutdown or alter the P40 no-one-feed-cap rule. Their original observations accompany the snapshot, and ingestion recomputes the reference and rejects contradictory safety fields.

Physical protections and instructions remain owned by qualified local systems. FACP gas release, EPO, protective earth/RCDs, spring dampers, pump/valve control and commissioning procedures are observed or recorded as external obligations. Editor palettes, educational electrical calculations, optional generation components and business/sector examples receive an explicit disposition. They are not new remote actuator permissions.

## Architecture and authority

The core reporting edge originates signed `/report` pages to a loopback NOC and verifies signed receipts. It exposes no reporting listener. The NOC pins source pod/profile/origin/public key; local registration is trusted fixture administration. This core HTTP exercise is unencrypted and is not an outbound VPN. The explicit V6.2 deployment adapter preserves those APIs: an edge-internal listener binds only to 127.0.0.1 and forwards four allowed protocol routes to the fixed fixture NOC over pinned mutually authenticated TLS 1.3. No edge listener is reachable from the cluster network. Fixture credentials are generated offline and kept outside the image/source; they are not production device provisioning.

The workload bridge reuses V5 `createDispatch`, `createWorker`, placement policy and the CPU executor. Job identity, tenant, origin, allowed pods/countries and portability are immutable. Requests are signed and scoped. Source work is terminated before an accepted current-revision empty/replacement workset can release ownership. Coordinator restart retains possible owners. A worker timeout alone does not grant another site ownership. During transport/authority loss, actual NOC-leased CPU work stops conservatively while the local modeled plant state and reporting outbox continue. After a cold edge restart, telemetry resumes but the new worker boot cannot release or inherit an unresolved old reservation. Authenticated previous-owner release or separately approved fencing is still required. There is no physical write or remote safety reset route.

The model has separate grid supply, downstream feed, management/fabric, local ash, local protective latch, job ownership, cap/readback and NOC-knowledge state. External advisories cannot mutate these states. Missing critical observed inputs conservatively hold local dummy work. Confirmed severe indications latch it for the exercise; the new model offers no reset event. The all-14-tag hold rule and signal freshness limits are explicit conservative fixture policies, not newly attributed Snow protection requirements.

The original V5 fleet and investor launchers, tenant/locality policy, wire 1.0, runtime storage and 36 field-acceptance flags remain intact. None of those field flags is promoted to accepted.

## Configuration and persistence decision

V6.2 uses `snow-fixture-sync-2`. Capture configuration hashes include the full fixture profile, limits, settings and measurement/sensor/reference schema versions. A version cannot be rebound to a different definition or activation time. When a later activation is learned, it cannot silently invalidate an already accepted earlier-version capture. At an equal simulated second, the explicit capture version disambiguates ordering; this is a declared integer-time modeling limitation.

Old V6/V6.1 checkpoint identities and hashes are deliberately incompatible with the stricter stream. Keep old evidence/state separately; use a new temporary directory for V6.2. There is no silent migration, forced overwrite or fabricated recertification of an old capture. V5 state formats are unchanged. Authorized migration of real records would require an explicit provenance-preserving tool and original configuration definitions.

Checksums and SQLite protect this local workflow against detected corruption and stale writers under the stated assumptions. They do not prove resistance to a privileged attacker rewriting the database and checksum, a simultaneous rollback of both peers, a malicious device signing false measurements, or replicated cross-region consensus.

## Bounded invariants and assumptions

| Check | Declared bound | What it establishes within the model |
|---|---|---|
| V6 plant exploration | Four actions deep, 160-second time steps, both profiles; 32,208 transition visits | No compute with grid loss/trip/zero feeds, latched trip, WAN selection, queue bound, profile cap and alarm order invariants. Exact timer boundaries are tested separately. |
| V6 job exploration | Four actions deep; 1,865 transition visits | Per-server allocation, no duplicate local owner, no release without receipt, no pinned release in the modeled domain. |
| V6.2 fallback exploration | Seven actions, depth four, ten-second steps; 2,800 visits, one job and one explicitly mapped PDU | Cap-path failure/fallback ordering and priority/cap invariants for that fixture space. |
| Alarm quality exploration | Five quality classes, depth four; 780 transition visits | Missing/stale/invalid evidence cannot become healthy by that path. |
| Original grid oracle | 81 capacity combinations ×27 ordered request sequences; 6,561 transitions | Serialized reservations agree with an independent arithmetic oracle in the original bounded topology. |
| Actual ownership integration | At most 8 sites and 128 immutable jobs; one durable authority; five-second observation and worker leases | Real local CPU stop precedes accepted source release and destination execution, assuming honest workers and trusted loopback responses. |
| Workload observation delivery | One immutable pending message; at most two observation publications per sync cycle; each transport request has a 1,500 ms deadline | First-contact failure and lost acknowledgment retry exact bytes. Only a fresh acknowledgment of current local state permits dispatch; a changing safety state fails closed. Pending worker observations stay within that process boot; cold-boot ownership recovery remains separately gated. |
| Accounting oracle | 81 bounded irregular sample cases compared with a one-second oracle | Declared left-hold time weighting/integration, with gaps and configuration boundaries retained. |

Transition counts are not counts of unique states, proof over all executions, physical timing or a formal refinement proof of every JavaScript/SQLite/network instruction. Each exploration executes its stated code/model and independent negative checks expose weakened behavior. Unbounded liveness, arbitrary clock behavior, Byzantine devices, actual GPU checkpoints and geographic failover remain outside these bounds.

Other explicit limits: 128 queued source rows; eight rows and 512 KiB per signed page; 64 registered sources; 64 retained NOC rows and 64 accepted signed receipts per source; 4,096 meter identities and 256 configuration versions; an eight MiB checkpoint ceiling; 1,024 enrolled device identities; 64 retained tagged-sensor capture summaries; 4,096 power-window samples and at most 31 days per window. Exhaustion is visible, rejected or reported as a history gap according to the corresponding module. These are demonstration limits, not sizing promises.

## Reproduce the full verification run

Run the following from a **clean checkout**. The output directory must be new and outside the source tree. No downloads or external deployment are performed.

```sh
node scripts/verify-snow-v62.js /absolute/private/new-snow-v62-evidence
node scripts/render-snow-v62-evidence.js /absolute/private/new-snow-v62-evidence/manifest.json /absolute/private/new-snow-v62-evidence
```

The current verifier runs41 Node entrypoints, including the preserved 18-suite `tests/all.js` runner, two cluster-script shell-syntax checks, both existing browser entrypoints and `node tests/snow-v62-viewer-browser.js`:46 commands in total (the archived V6.2 run below contains its original43). The new browser check renders an actual generated V6.2 report in Chromium at desktop and mobile widths; it does not certify accessibility or operator acceptance. The verifier records exact commands, stdout/stderr, exit codes, durations, source hashes and checkout cleanliness. Exit 0 means every requested command passed; exit 1 means a failure or source drift; exit 2 means at least one browser dependency was blocked and no behavioral command failed. Hardware gates and the separately executed cluster job are recorded independently; a standalone verifier exit 0 never implies a cluster or physical pass.

The browser runners require an installed Chromium/Playwright environment. In accepted [run 47942842366](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/47942842366), both preserved browser suites and the new report smoke test passed on the same tested source as the cluster job. Chromium 145.0.7632.6 measured document/body widths of **390/390 px** at a 390 px viewport and **1440/1440 px** at a 1440 px viewport; three narrow-screen tables retain internal scrolling. The [raw browser log](../evidence/snow-v62/accepted-20261208/software/viewer-browser.log) records zero external requests and zero browser errors. This closes the rendering smoke portion of FG14, not operator usability or accessibility acceptance.

Earlier local Chromium attempts were blocked, and earlier CI candidates exposed a 390 px report overflow. Those blocks and failures remain historical evidence under `evidence/snow-v62/final/` and `evidence/snow-v62/github-acceptance/`; the corrected candidate passed the same strict width assertions. Historical results never substitute for the accepted current-source evidence.

Individual new checks are `tests/snow-v62-{identity,telemetry,alarms,power,provenance,alarm-integration,workloads,sync,meter-quantities,sensors,thermal,reporting,demo,viewer,deployment,traceability}.js`. Read each test for its exact scope. The JSON/CSV/Markdown matrix generated from the manifest states which evidence was actually available; traceability-only rows are labeled accordingly.

## Executed isolated Kubernetes fixture

The new [`deploy/snow-v62` package](../deploy/snow-v62/README.md) runs the signed reporting path and preserved V5-backed CPU coordinator/worker in separate NOC/edge processes. It includes a fixture-only pinned TLS 1.3 adapter, separate credentials and persistent volumes, non-root read-only containers, exec probes and default-deny policies. There is no cluster-reachable edge listener. One XS and one NOC start first; the second P40 StatefulSet initially has zero replicas.

`tests/snow-v62-deployment.js` runs the actual process entrypoints locally, including three child processes, real CPU results, signed reporting over TLS, transport interruption, a stale NOC projection, exact disk retention during NOC SIGKILL, exclusive portable transfer and conservative cold-edge ownership fencing. It reads the manifest and checks the package's declared structure. That local command alone does not test Kubernetes. The separate [GitHub cluster evidence](../evidence/snow-v62/accepted-20261208/cluster/ci-result.json) records an actual image build, Calico policy cut, persistent-volume restart and Pod replacements on one disposable kind node. It establishes only the recorded fixture scope, not production placement or hardware acceptance.

The local model and bounded reporting outbox continue offline. Actual NOC-leased CPU work stops conservatively on transport/authority loss. A cold edge boot cannot inherit or release old possible ownership; successful telemetry recovery does not close that workload recovery gap. An authenticated previous-owner release or separately approved fencing protocol is required.

Only in a separately authorized disposable environment with an enforcing CNI, DNS, a compatible persistent StorageClass, Node/OpenSSL/build tools and the fixture image already loaded, follow the package README. Its explicit commands include:

```sh
node runtime/snow-v6/deployment-config.js /absolute/private/new-snow-v62-keys
bash deploy/snow-v62/check-cluster.sh kind-snow-v62-exercise /absolute/private/new-snow-v62-keys/secrets.json /absolute/private/new-snow-v62-cluster-evidence
```

Generate credentials outside the checkout; they expire after one day and must never enter the image or release. The cluster acceptance script requires a dedicated context name, a fresh namespace and a new private evidence directory. It cuts the actual policy path, replaces the NOC while the edge remains unreachable, restores reporting, adds P40 and checks both portable transfer and the replaced-edge ownership fence. It retains resources, raw status comparisons and execution evidence for review. It does not erase existing namespaces or perform cleanup.

The recovered `deploy/snow-v61` polling fixture remains available separately. Its script was corrected to distinguish connection success from observation freshness and to check NOC persistence while the source is blocked. It is not the new signed reporting/CPU package and does not establish a full V5 deployment. Both scripts receive shell-syntax checks. The new V6.2 package separately passed the actual one-node cluster exercise linked above. No executed Kubernetes result is claimed for the preserved V6.1 polling fixture, and production/multi-host placement and previous-owner recovery remain open.

## Open evidence and source limits

[The field gate table](snow-v62-field-gates.md) names the exact artifacts/access/tests needed. Supplier engineering specifications remain inaccessible without authorized access. The V6.3 source review has now read the independent team route and all eight Harvest tours/50 steps, including the previously inaccessible six-step Heat tour. The former gaps are retained only in historical evidence. No complete sitemap, translations, all downloadable assets, hidden map data or every third-party bibliography target was inspected. The corpus is exhaustive over the explicitly inventoried public English/manual sources, not a claim that inaccessible or undiscovered material was read.

Retained source conflicts include HTR-103 rating/stage totals, older XS monthly energy versus later average/nominal power, P40 article versus manual power figures, seven schematic server tags versus 21 physical servers, and trend color differences. No numerical field limit was silently chosen to reconcile them. Public educational-model values retain their own provenance.

The final package contains the clean-run manifest/logs, prior failures and independent review witnesses, the resolved matrix, source census, runbook, code archive and both patch bases. At the recorded local verification point no push, merge, external deployment or message to Tim had been performed. On 8 December 2026 the user authorized GitHub publication/merge and the repository CI checks; production/physical operations and contacting Tim remain excluded. See the [accepted evidence index](../evidence/snow-v62/README.md), [publication results](snow-v62-publication-results.md) and [detailed verification report](snow-v62-verification-report.md). The accepted raw evidence remains tied to its exact tested commit; publication-only documentation does not rewrite it.
