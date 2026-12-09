# Snow Nexus V6.2 — publication results, 8 December 2026

Read the first table to see how each of Tim’s nine questions did in this release. “Still open” means the run left work for a later test or a site visit. Use the [main guide](../README.md) to run the version you have now.

## Tim’s nine requirements: result first

These are evidence labels for the scopes stated below. Every field-acceptance flag remains `false`. The [171-row source-to-test matrix](../evidence/snow-v62/accepted-20261208/source-to-test-matrix.md) records each source, normalized requirement, applicable profile, implementation, positive and negative check, actual result and remaining gap.

| Tim check | Result | What was actually verified | What remains open |
|---|---|---|---|
| T01 — fibre → 4G → fibre, total WAN loss and NOC visibility | **Verified in simulation** | Link selection, complete loss, visibly aging NOC observations, continuing local modeled state/outbox and durable signed replay. Real local process and transport fixtures support the modeled WAN scenarios. | Router/carrier/VPN behavior, traffic limits, physical dependencies and tenant/management isolation; FG02. A Kubernetes policy cut is not a carrier test. |
| T02 — Modbus, SNMP and Redfish | **Verified in simulation** | TCP/UDP/HTTP fixtures, framing and order checks, identity, units and stale/missing/invalid readings. A newer unavailable sample prevents an older good sample from restoring health. | Approved OEM register maps, MIB/OIDs, supported Redfish resources, authenticated field identities and calibrated comparison; FG03. |
| T03 — enrollment and separate device keys | **Verified in simulation** | Durable signed one-use enrollment, distinct router/switch/per-BMC identities for both profiles, issuance, rotation, revocation, expiry, replay and restart negatives. | Actual device keystores/attestation, production CA and credential provisioning/rotation/revocation through the deployed transport; FG04. |
| T04 — CTL-601 P1/P2/P3 alarms | **Verified in simulation** | Typed observation evaluation for all 42 public alarm groups and the separate IRC rule, with timing, priority, freshness, recovery and latches. Numeric derivation, reported local status, composite rules and direct injection are explicitly different evidence types. | Approved CTL-601 revision, grouped member inventory, local polarity/latching, and real delivered/acknowledged alarm evidence; FG05. A reported status is not proof of the physical predicate. |
| T05 — grid/UPS, shutdown/restart and ownership | **Verified in simulation**; CPU ownership also exercised in the isolated fixture | Exact modeled shutdown/restart boundaries and portable/pinned behavior. Actual synthetic CPU source release preceded destination offer, with no transfer of pinned work. NOC-leased CPU stopped during real fixture transport loss. | Measured electrical/UPS/PLC behavior, GPU checkpoint/stop proof and operational fencing; FG07/FG10. Cold-edge telemetry recovery does not release a previous CPU owner. |
| T06 — XS caps, failure/fallback and P40 exception | **Verified in simulation** | Per-server 11.7 kW one-feed and 12.2 kW fan cases, workload response, simulated cap failure, fresh mapped-PDU fallback, interrupted recovery and the P40 feed exception. | Authorized Redfish application/readback with measured elapsed time, installed server/PDU mapping and approved fallback/recovery policies; FG08. Simulated timing remains explicitly labeled. |
| T07 — electrical/heat measurements and capture configuration | **Verified in simulation** | Sixteen normalized measurement quantities and immutable configuration active at capture, including late arrivals, duplicates/conflicts, energy counter epochs, activation conflicts and durable restart. | Installed PM-01 and HM-FARM/PCP-01 identity, calibration, actual wire units/scaling and trusted capture/configuration authority; FG09. |
| T08 — local ash, fleet advisories and shared dependencies | **Verified in simulation** | Local protection remains authoritative. Missing/stale regional information cannot mean all-clear, clear a local hold or change physical controls. Shared road/power/fibre dependencies remain visible. | Approved ash entry/clear thresholds, dwell/hysteresis, mapped site geometry/dependencies, official product contracts and safe local intake tests; FG06/FG12. |
| T09 — pod/NOC Kubernetes, offline behavior and reconnect | **Verified in an isolated cluster** | Actual image build/load and execution on one disposable kind node with Calico, separate XS/NOC/P40 pods and durable PVCs; signed outbound reporting, actual synthetic CPU jobs, enforced network cut/reconnect, NOC replacement with exact retained projection/ownership, exclusive portable transfer and cold-edge ownership denial. | Multi-host/host-loss behavior, production storage/PKI/operations, GPUs, tenant checkpoints and authorized previous-owner recovery; FG13/FG15. The fixture is not a production or physical acceptance certificate. |

## Acceptance evidence and exact source

[GitHub run 47942842366](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/47942842366) passed both jobs: **43 software commands passed, zero failed, zero blocked**, and the real isolated-cluster acceptance passed. The [Investor workflow](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/47942842553) and [specialist workflow](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/47942842386) also succeeded for the candidate. The specialist workflow is deterministic repository verification, not a claim that it executed AI reviewers; independent agent reviews are retained separately.

The software count consists of 38 Node suite entrypoints, two shell-syntax commands and three actual browser entrypoints. `tests/all.js` itself contains 18 suites. These are command counts, not a claim of 43 hardware tests or 43 independent requirements.

| Provenance | Exact value |
|---|---|
| Published executable candidate | `2e3c2a85bfe2a2a521144cd13eb7e2af717cfd3a` |
| Actual tested PR merge commit | `1881911b60a15efc381a5fbc44b9ec186b601cf5` |
| Common tested Git tree | `f40ebfc23ffb17b81347b8a266f8a2f5351fd379` |
| Equivalent local source commit | `68c4c3eb2560e1d474f3149386e1b1a714ab0d0a` |
| Software job / artifact | `147060528541` / `16116265278` |
| Cluster job / artifact | `147060528066` / `16114777549` |

The local and connector-created commits have different metadata but identical trees. Both accepted jobs used the same clean, unchanged source. Independent review matched all **730 source hashes**, all **43 software command logs**, all **41 hashed cluster files**, and both downloaded artifact ZIP digests. The complete raw records are retained under [accepted-20261208](../evidence/snow-v62/accepted-20261208/README.md), including the [software manifest](../evidence/snow-v62/accepted-20261208/software/manifest.json), [cluster result](../evidence/snow-v62/accepted-20261208/cluster/ci-result.json), [artifact receipt](../evidence/snow-v62/accepted-20261208/github-artifact-receipt.json) and independent reviews. No private correspondence, credentials, reusable signed download URLs, private keys, kubeconfig or runtime databases are included.

Publication is through [PR #5](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/pull/5); GitHub records its merge status and final commit. The user explicitly authorized main publication and disposable repository CI on 8 December 2026. The final publication records change documentation/evidence only; the accepted application, tests, workflows and deployment configuration remain unchanged. The retained manifest identifies its historical tested tree rather than pretending that later documentation existed during that run.

### Actual browser result

Chromium **145.0.7632.6** rendered the report at 1440 px and 390 px. At both sizes the document and body matched the viewport width, all 14 sensor rows and nine requirement rows appeared, and there were zero external requests and zero browser errors. The mobile layout retained three internally scrolling tables. Text/shape priority labels, missing/stale readings, unavailable PUE and the absence of scripts or control actions passed. See the [actual browser log](../evidence/snow-v62/accepted-20261208/software/viewer-browser.log). This closes the rendering smoke test, while human operator usability and accessibility acceptance remain open.

### Actual cluster result

The exercise started with one XS and one NOC, then added P40. The actual run exercised the repaired startup path: XS recorded four failed adapter requests; NOC accepted retained sequence 1 captured at model time 1, then fresh sequence 2 at time 3, before offering work. The XS worker completed actual generated-data CPU jobs.

The enforced CNI cut stopped NOC-leased CPU work while local modeled ash state and the reporting outbox continued. During NOC replacement, the source was unreachable; the replacement retained the exact projection and owner reservations before accepting any new adapter request. Portable source release at audit 50 preceded destination offer at audit 52; P40 completed the actual synthetic calculation, while pinned work remained reserved to XS. A cold XS restart restored telemetry but received `409` for the old CPU ownership: no lease and zero completed jobs. All three pods were Ready and all three PVCs Bound. A canceled readiness probe on the deliberately deleted old XS pod remains in the raw evidence; replacement readiness passed. See the [independent cluster review](../evidence/snow-v62/accepted-20261208/independent-review/cluster-47942842366-evidence-review.md).

## Additional A-to-Z coverage

The matrix contains **171 rows**: nine explicit Tim checks, 54 additional public requirements, 43 alarm predicate rows, 36 preserved V5 requirements, 12 earlier user clauses, seven additional email scope/background items and ten current user constraints. The requirements are normalized engineering clauses; they are not represented as verbatim quotations of private email. Background, editor instructions and local physical protections retain their own classifications and are not converted into remote-control authority.

The review inventoried five complete relevant email threads with replies, totaling 25 messages across searches of three connected accounts; 121 rendered Snow Power manual articles; ten indexed English Harvest articles; relevant company/compute material; and seven accessible map tours with 44 steps. All 166 recovered handoff files were reviewed. See the [source census](../evidence/snow-v62/final/source-census.json), [article dispositions](../evidence/snow-v62/final/manual-article-census.csv) and [source register](snow-v62-source-register.json). Completeness is bounded by that inventory: private supplier specifications, the independent team route and the unavailable Harvest heat tour remain explicit access gaps. Public source conflicts remain recorded for approved revision/as-built reconciliation.

The implemented additional scope includes all 14 named XS sensor tags with independent capture and quality; sixteen electrical/heat quantities; read-only P40 thermal references; time-weighted accounting with coverage gaps and counter/configuration epochs; priority/history/quality presentation; durable enrollment and provenance; signed process boundaries; tenant/locality/capacity protections; and the preserved V5 fleet, company, workload and safety behavior. Thermal references do not imply physical actuation or verified OEM shutdown. There is no invented XS water store, unpublished room cap step, fabricated native Snow Power import or fabricated domain-model accuracy.

Against the original V5 baseline `7021425cc08297d6edfc8d6bbfbd1e42615bee49`, none of its 142 tracked paths was deleted: 138 were unchanged; only `PLAN.md`, `README.md`, `docs/progress.md` and the synchronization in `tests/edge-process.test.js` changed. All original V5 runtime/model/engine code remains unchanged. V6/V6.1 was recovered and continued rather than replaced. All 36 V5 field flags and all 171 current matrix field flags remain false.

## Bounded invariants and assumptions

| Executed check | Bound and interpretation |
|---|---|
| V6 plant exploration | Depth four, 160-second time steps, both profiles; 32,208 transition visits. Exact timer boundaries have separate checks. |
| V6 workload exploration | Depth four; 1,865 transition visits for allocation, exclusive ownership, release receipts and pinned work. |
| V6.2 cap/fallback exploration | Seven actions, depth four, ten-second steps; 2,800 visits with one job and one explicitly mapped PDU. |
| Alarm quality exploration | Five quality classes, depth four; 780 transition visits. Missing/stale/invalid evidence cannot become healthy through that path. |
| Original grid oracle | 81 capacity combinations × 27 ordered request sequences; 6,561 transitions compared with an independent arithmetic oracle. |
| Accounting oracle | 81 irregular sample cases compared with a one-second oracle, retaining gaps and configuration boundaries. |
| Real synthetic CPU ownership | At most eight sites and 128 immutable jobs; one durable authority; five-second observation and worker leases, honest workers and trusted fixture responses. |
| Observation delivery | One immutable pending message, at most two publication attempts per sync cycle, 1,500 ms deadline per request; only fresh acknowledgment of current state permits dispatch. |

These are executable checks in stated domains, not proof over all executions, physical elapsed timing or a formal refinement proof of every runtime instruction. Transition visits are not unique states. Arbitrary clocks, Byzantine devices, unbounded liveness, real GPU checkpoints and geographic failover are outside the evidence. Queue/history/storage limits and exhaustion behavior are listed in the [runbook](snow-v62.md#bounded-invariants-and-assumptions).

## Failures found, corrected and retained

1. **Workflow context error:** the first V6.2 workflow did not create jobs because `runner.temp` was used in an unsupported context. Browser-path preparation moved into an execution step. The original validation result and fix check remain under [publication-review](../evidence/snow-v62/publication-review/).
2. **Existing V5 test race:** a local command reply could precede NOC acceptance. Real Gateway/HTTP/SQLite interleaving reproduced the stale heat reading. The test now waits at most three seconds for matching boot, sequence and valid source observation, then applies the unchanged strict heat/trip/power/worker assertions. V5 runtime behavior was not changed.
3. **Mobile report overflow:** the 390 px report rendered at 622 px. The first panel/grid correction was insufficient; a later run exposed a long provenance label outside the panel. Paragraph wrapping fixed the remaining cause. The viewport assertion was retained, bounded diagnostic output was added, and actual Chromium then passed at both widths.
4. **First-observation delivery defect:** when the first transport attempt failed before NOC startup, the client skipped required sequence 1 and could remain rejected. It now retains exact pending bytes/sequence until a valid acknowledgment, then publishes current state before dispatch. Duplicate acknowledgment cannot refresh stale authority; altered replay, new-boot owner replacement and state changes during the bounded publication cycle still fail closed. Receiver, replay/freshness and old-owner fences were not loosened. Real HTTP/SQLite/process/CPU witnesses and the final cluster run exercised the correction.

The earlier failed runs [47937458882](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/47937458882) and [47940055215](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/47940055215), their raw artifacts, local browser blocks and corrected test-fixture failures remain historical evidence. A failed software run was never combined with an older passing cluster to manufacture acceptance.

For precise navigation, T09's frozen entrypoint list is supplemented by the actual [workload retry/security log](../evidence/snow-v62/accepted-20261208/software/snow-v62-workloads.log) and [independent changing-state publication witness](../evidence/snow-v62/publication-review/workload-startup-retry/independent-review/independent-publish-race.log). These cover accepted-but-lost acknowledgment, changed-payload replay and the second-publication protection race; the accepted source mapping has not been silently rewritten.

## Remaining access, artifacts and tests

The [17 field gates](snow-v62-field-gates.md) retain exact required artifacts, closure tests and accepting owners. Their current disposition is:

| Gate | Required next input or test |
|---|---|
| FG01 source baseline | Authorized current engineering drawings/specifications, revision/supersession map and installed BOM; reconcile every as-built tag and owner. |
| FG02 WAN/segmentation | Isolated authorized router/carrier/VPN path and approved VLAN/firewall design; witness failover, total loss and tenant/management isolation. |
| FG03 telemetry | Approved registers/MIBs/Redfish resources, firmware and read identities; compare with calibrated references. |
| FG04 identity | Actual CA, provisioning, keystores/attestation and audit custody; exercise device rotation/revocation through outage and restart. |
| FG05 alarms | Approved CTL-601 and complete member/polarity/timing/latch/routing definitions; witness derivation and delivered/acknowledged alarms on an isolated rig. |
| FG06 ash/protection | Approved AT-101 calibration/thresholds/dwell/hysteresis and damper readbacks; qualified safe local behavior/recovery test. |
| FG07 UPS/startup | Backed-load schedules and electrical/UPS/BMS rig; measure autonomy, shutdown and staged restart. |
| FG08 cap/fallback | Authorized isolated servers, approved Redfish/PDU mapping and recovery policy; measure request/application/readback and fallback order. |
| FG09 meter/configuration | Installed meter identities, calibration, clocks, CT/scaling/flow references and signed configuration authority; compare captured quantities and epochs. |
| FG10 workloads | Disposable authorized GPU scheduler, consent/locality and checkpoint contract; prove real stop and exclusive destination execution. |
| FG11 thermal/farm | Approved mechanical/control drawings, curves and farm backup authority; calibrated heat balance, no-demand rejection and failure tests. |
| FG12 hazards | Authorized site/dependency geometry and official data contracts; scoped advisory replay and separately authorized notification drills. |
| FG13 Kubernetes | **One-node fixture verified.** Remaining: authorized multi-host/host-loss tests and approved previous-owner recovery/fencing, storage and production placement design. |
| FG14 browser/human acceptance | **Three browser entrypoints passed.** Remaining: operator usability and accessibility review against agreed acceptance criteria. |
| FG15 production security/reliability | Independent IAM/tenant, transport/storage/backup and recovery design review; long-loss, backup/restore, multi-host and staffing exercises. |
| FG16 sector/commercial use | Licensed data, trained domain models, independent evaluations, required clinical/industrial approval, entitlements and settlement contracts. |
| FG17 unverified sources/formats | Access to the independent team route, working Harvest heat tour and any private applicable sources; approved native format/schema examples before interoperability claims. |

No production connection, physical write, real alert, remote safety reset or contact with Tim occurred. The available software and disposable fixture work is evidenced; the named external gates are still open.

## Reproduce and inspect

Use the [demo and verification runbook](snow-v62.md), [guarded cluster instructions](../deploy/snow-v62/README.md) and [accepted evidence README](../evidence/snow-v62/accepted-20261208/README.md). The current [demo HTML](../evidence/snow-v62/accepted-20261208/demo/demo.html) and [JSON](../evidence/snow-v62/accepted-20261208/demo/demo.json) were freshly generated from the accepted executable tree. They describe their local simulation only; the separate combined matrix supplies the actual CI/cluster proof. The reporting helper checks and joins retained records; it does not rerun the product or certify another checkout.
