# Snow Nexus V6.3 review — current combined acceptance matrix

## Tim’s nine results

| Check | Verification level | Actual result | Remaining gap |
|---|---|---|---|
| T01 | verified in simulation | LOCAL_CHECKS_PASSED | Authorized router/VPN/carrier setup, management/customer VLAN policy, surveyed routes, actual session failover, measured bandwidth and long-loss retention. Separate physical hosts still require approved clock synchronization/skew/quality and device capture-time guarantees; the shared fixture-clock assumption is not hardware attestation. |
| T02 | verified in simulation | LOCAL_CHECKS_PASSED | Approved PM-01/PDU maps, MIB/OIDs, supported Redfish resources, SNMPv3 and TLS identities, calibrated read-only hardware comparison. |
| T03 | verified in simulation | LOCAL_CHECKS_PASSED | Owner-approved production CA/device keystore/attestation and provisioning access, operational rotation/revocation, broker/VPN integration and independent security acceptance. |
| T04 | verified in simulation | LOCAL_CHECKS_PASSED | Approved CTL-601 revision, exact installed point membership/polarity, commissioned timers/clear semantics, alarm routing and witnessed physical detection/readback. |
| T05 | verified in simulation | LOCAL_CHECKS_PASSED | Authorized UPS/end-of-life load rig, approved BMC/PLC startup sequence and local reset authority, actual GPU scheduler stop/checkpoint/readback, process-isolated field deployment. Actual NOC-leased CPU work stops conservatively during authority/transport loss; persistent local reporting/model operation is separate. A cold edge boot cannot recover an outstanding old reservation without authenticated previous-owner release or separately approved fencing. |
| T06 | verified in simulation | LOCAL_CHECKS_PASSED | Authorized measured Redfish write/readback and mapping, instrumented <=10second result, mapped PDU currents/priorities; fan-only shed recovery needs approved local policy. Simulation timing is not hardware timing. |
| T07 | verified in simulation | LOCAL_CHECKS_PASSED | Approved installed identity/map, phase reference, CT/scaling/units, capture clocks, calibration, signed configuration source and authorized meter comparison; no guessed allocation across a config boundary. |
| T08 | verified in simulation | LOCAL_CHECKS_PASSED | Approved PM10 entry/clear thresholds, dwell/hysteresis/recirculation limits, actual AT-101/damper readback, site topology/geometry, official feed policy and local incident authority. |
| T09 | verified in an isolated cluster | SOFTWARE_AND_ISOLATED_CLUSTER_FIXTURE_PASSED | The recorded one-node isolated fixture has built and executed the image, CNI cut/recovery, both Pod replacements, durable projection and exclusive CPU transfer. See evidence/snow-v62/github-acceptance/47937458882/cluster-independent-review.md for exact tested source and limits. Production/multi-host placement and previous-owner recovery remain open: a cold edge preserves unresolved old ownership and requires authenticated previous-owner release or a separately approved fencing protocol. Actual GPU/tenant checkpoint and hardware acceptance remain separate. Separate physical hosts still require approved clock synchronization/skew/quality and device capture-time guarantees; the shared fixture-clock assumption is not hardware attestation. Current matched-tree acceptance retains all of those field limitations. Cold-edge telemetry recovery does not release a previous CPU owner; multi-host resilience, production storage/PKI/operations, physical plant and GPU or tenant-checkpoint execution remain open. |

## Evidence and bounds

All **47 commands passed; 0 failed; 0 blocked**, from one clean, unchanged tested commit `d0b9cd16d04fd2954291683fa24872358657a055`, tree `7201f9fe62df32764a63b57af64423a2175694a0`.
The cluster job tested the same commit, tree and complete source hash inventory. One disposable kind node with Calico NetworkPolicy, separate XS/NOC/P40 pods and durable PVCs; pinned fixture image built and loaded; signed outbound reporting, actual synthetic CPU work, enforced transport cut, NOC replacement while source unreachable, durable reconnect, exclusive portable-job transfer and cold-edge ownership denial. No GPU, physical equipment, real carrier, multi-host failure, tenant checkpoint restoration or previous-owner recovery is certified.

[Software manifest](software/manifest.json) · [Cluster manifest](cluster/ci-result.json) · [Cluster acceptance log](cluster/acceptance/run.log)
[GitHub run](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/47967393207/attempts/1) · [Software job](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/47967393207/job/147144513170) · [Cluster job](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/47967393207/job/147144513635) · [Software artifact](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/47967393207/artifacts/16125748207) · [Cluster artifact](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/47967393207/artifacts/16125758418) · [Tested commit](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/commit/d0b9cd16d04fd2954291683fa24872358657a055)

Actual Chromium fixture rendering/layout checks are simulation/browser evidence only; no operator, accessibility or hardware certification.

Every fieldAccepted value remains false. Requirement, profile, source, implementation and positive/negative check wording is preserved from the tested 172-row mapping. Four background/correspondence rows have no executable proof implied.

## Complete requirement rows

### T01 — XS then P40

Carry BMS-01 reporting over operator fibre, fall back to 4G, show changes in cellular mode, fibre restoration, complete WAN loss and what the NOC can still observe.

- Source: ["TIM-2026-12-01","Current user verification and isolation instructions",{"url":"https://power.snowpod.eu/","locator":"See corresponding W rows and source census"}]
- Classification: EXPLICIT_TIM_CHECK
- Implementation: `runtime/snow-v6/model.js`, `runtime/snow-v6/push-sync.js`, `runtime/snow-v6/recovery.js`, `runtime/snow-v6/fixture-network.js`, `runtime/snow-v6/deployment-process.js`
- Positive check: Fibre to 4G to fibre; offline local ash; ordered signed durable reconciliation after independent process termination/restart.; isolated process package also verifies pinned TLS reporting and disk projection preservation while the edge transport is cut Initial observation failure before NOC startup and an accepted observation with lost acknowledgment retain exact pending bytes/sequence; after retry, a current observation precedes dispatch. Actual process acceptance starts XS before NOC. A separately signed current frontier binds immutable queued-page receipts to source production time, current head and durable delivery sequence; complete current capture is required for usable fixture freshness.
- Negative check: Wrong keys, source replacement, rollback, lost ACK, replay, history gaps and stale observations are rejected or visibly uncertain. Duplicate acknowledgment cannot refresh stale authority, changed-payload replay and new-boot owner replacement remain denied, and a safety change during the second publication blocks dispatch with a maximum of two observation sends per cycle. Delayed first delivery, multi-page catch-up, lost ACK, replay and restart cannot refresh old observations. Clock rollback remains uncertain through NOC restart and across pods; legacy captures without production time remain unknown.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-sync.js` → PASSED ([raw log](software/snow-v62-sync.log)); `tests/snow-v62-provenance.js` → PASSED ([raw log](software/snow-v62-provenance.log)); `tests/snow-v62-demo.js` → PASSED ([raw log](software/snow-v62-demo.log)); `tests/snow-v62-deployment.js` → PASSED ([raw log](software/snow-v62-deployment.log)); `tests/snow-v62-workloads.js` → PASSED ([raw log](software/snow-v62-workloads.log)); `tests/snow-v63-freshness.js` → PASSED ([raw log](software/snow-v63-freshness.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Authorized router/VPN/carrier setup, management/customer VLAN policy, surveyed routes, actual session failover, measured bandwidth and long-loss retention. Separate physical hosts still require approved clock synchronization/skew/quality and device capture-time guarantees; the shared fixture-clock assumption is not hardware attestation.
- Field accepted: **false**.

### T02 — XS then P40

Collect Modbus, SNMP and Redfish, preserving stale, missing and invalid states.

- Source: ["TIM-2026-12-01","Current user verification and isolation instructions",{"url":"https://power.snowpod.eu/","locator":"See corresponding W rows and source census"}]
- Classification: EXPLICIT_TIM_CHECK
- Implementation: `runtime/snow-v6/bench.js`, `runtime/snow-v6/telemetry.js`
- Positive check: Actual loopback Modbus TCP FC04 Float32, SNMPv2c UDP GET and Redfish HTTP health reads normalize as simulated/fresh.
- Negative check: Timeout, corrupt framing/correlation, wrong unit/device, future time, quality degradation, duplicate conflict and rollback after unavailable are denied.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-telemetry.js` → PASSED ([raw log](software/snow-v62-telemetry.log)); `tests/snow-v62-demo.js` → PASSED ([raw log](software/snow-v62-demo.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved PM-01/PDU maps, MIB/OIDs, supported Redfish resources, SNMPv3 and TLS identities, calibrated read-only hardware comparison.
- Field accepted: **false**.

### T03 — XS then P40

Enroll a new pod securely; issue, rotate and revoke separate router, management-switch and every BMC key.

- Source: ["TIM-2026-12-01","Current user verification and isolation instructions",{"url":"https://power.snowpod.eu/","locator":"See corresponding W rows and source census"}]
- Classification: EXPLICIT_TIM_CHECK
- Implementation: `runtime/snow-v6/identity.js`
- Positive check: Durable signed enrollment; separate XS 9 and P40 21 BMC plus router/switch inventories; signed rotation/revocation and fresh-process restart. Restored pending state preserves exact approved permit/proof bindings; a legacy orphaned superseded challenge is discarded without widening or losing its valid replacement permit.
- Negative check: Used/expired permits, wrong role/pod/key, replay, unsigned durable mode, rotation substitution, old/revoked key, clock rollback and 1024-device race denied. Eight detached inconsistent persisted-record copies are rejected before use. This consistency guard does not claim integrity against arbitrary administrator rewriting.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-identity.js` → PASSED ([raw log](software/snow-v62-identity.log)); `tests/snow-v62-demo.js` → PASSED ([raw log](software/snow-v62-demo.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Owner-approved production CA/device keystore/attestation and provisioning access, operational rotation/revocation, broker/VPN integration and independent security acceptance.
- Field accepted: **false**.

### T04 — XS then P40

Deliver CTL-601 ordered P1/P2/P3 alarms to the NOC, with timing and recovery; distinguish injected from observation-derived evidence.

- Source: ["TIM-2026-12-01","Current user verification and isolation instructions",{"url":"https://power.snowpod.eu/","locator":"See corresponding W rows and source census"}]
- Classification: EXPLICIT_TIM_CHECK
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`, `runtime/snow-v6/model.js`, `runtime/snow-v6/reporting.js`
- Positive check: All 42 source rows plus supplemental IRC condition, grouped clauses, boundaries, UPS escalation, low-air dwell, signed delivery and alarm lifecycle. Blocked intake at150Pa retains P2 while stopping modeled servers and holding work. Fire stages retain prior severity with explicit uncertainty until usable complete evidence supports recovery.
- Negative check: Wrong profile, stale/missing/invalid evidence, conflicting/late captures, all-IRC contradictory counts, ASD fire versus negative summary, and severe-latch clearing denied or held. Partial UNKNOWN fire clauses cannot de-escalate even when the optional aggregate unknown list is omitted; clear intake readings cannot reset a confirmed local protective latch.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log)); `tests/snow-v62-reporting.js` → PASSED ([raw log](software/snow-v62-reporting.log)); `tests/snow-v62-demo.js` → PASSED ([raw log](software/snow-v62-demo.log)); `tests/snow-v63-contracts.js` → PASSED ([raw log](software/snow-v63-contracts.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601 revision, exact installed point membership/polarity, commissioned timers/clear semantics, alarm routing and witnessed physical detection/readback.
- Field accepted: **false**.

### T05 — XS then P40

On grid loss preserve UPS-backed management until8 minutes; after return wait2stableminutes and restart one server every30 seconds; show job ownership and pinned/portable behavior.

- Source: ["TIM-2026-12-01","Current user verification and isolation instructions",{"url":"https://power.snowpod.eu/","locator":"See corresponding W rows and source census"}]
- Classification: EXPLICIT_TIM_CHECK
- Implementation: `runtime/snow-v6/model.js`, `runtime/snow-v6/workload-bridge.js`, `runtime/snow-v6/push-sync.js`
- Positive check: Compute stops in model; network/battery milestones and staged restart; actual local CPU stop acknowledgment precedes destination execution; coordinator restart retains reservations.; deployed process entrypoints retain possible owners across NOC/edge SIGKILL and deny new-boot implicit release Initial observation failure before NOC startup and an accepted observation with lost acknowledgment retain exact pending bytes/sequence; after retry, a current observation precedes dispatch. Actual process acceptance starts XS before NOC. Both-feeds recovery requires300 uninterrupted energized seconds; grid loss interrupts the interval and a return while unpowered cannot start it.
- Negative check: No transfer from desired move, stale/wrong-revision or forged stop flag; pinned/cross-tenant/locality moves denied; renewed grid loss resets wait; missing IRC holds stagger. Duplicate acknowledgment cannot refresh stale authority, changed-payload replay and new-boot owner replacement remain denied, and a safety change during the second publication blocks dispatch with a maximum of two observation sends per cycle. History-sensitive cases prevent counting a grid outage as stable feed operation, or reusing consumed recovery authority; legacy sheds with unknown cause stay held.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-power.js` → PASSED ([raw log](software/snow-v62-power.log)); `tests/snow-v62-workloads.js` → PASSED ([raw log](software/snow-v62-workloads.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log)); `tests/snow-v62-demo.js` → PASSED ([raw log](software/snow-v62-demo.log)); `tests/snow-v6.js` → PASSED ([raw log](software/snow-v6.log)); `tests/snow-v62-deployment.js` → PASSED ([raw log](software/snow-v62-deployment.log)); `tests/snow-v63-contracts.js` → PASSED ([raw log](software/snow-v63-contracts.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Authorized UPS/end-of-life load rig, approved BMC/PLC startup sequence and local reset authority, actual GPU scheduler stop/checkpoint/readback, process-isolated field deployment. Actual NOC-leased CPU work stops conservatively during authority/transport loss; persistent local reporting/model operation is separate. A cold edge boot cannot recover an outstanding old reservation without authenticated previous-owner release or separately approved fencing.
- Field accepted: **false**.

### T06 — XS then P40

Respond to XS one-feed 11.7 kW/server cap within10 seconds, fan 12.2 kW cap, cap failure/fallback and recovery; preserve P40 one-feed exception. Configured shed priority1 is first; lower valid ordinal ranks are shed first. Equal ranks use ascending server ID as an explicit fixture tie policy; the accepted1..1000 bound is a fixture limit.

- Source: ["TIM-2026-12-01","Current user verification and isolation instructions",{"url":"https://power.snowpod.eu/","locator":"See corresponding W rows and source census"}]
- Classification: EXPLICIT_TIM_CHECK
- Implementation: `runtime/snow-v6/model.js`, `runtime/snow-v6/workload-bridge.js`
- Positive check: Simulated per-server request/readback, workload throttling, explicit overloaded-PDU lowest-priority shedding every10 seconds and 5 minute stable feed restoration. Shed events record their recovery cause; only feed-related sheds can use feed restoration. Both-feeds recovery requires300 uninterrupted energized seconds; grid loss interrupts the interval and a return while unpowered cannot start it.
- Negative check: Strict25.6 A boundary, stale/missing current, unavailable cap path, one-to-zero-to-two feed sequence and P40 one-feed negative case. Completed old feed episodes and later unrelated feed episodes cannot release fan-only sheds; rank0 and invalid ranks are rejected. History-sensitive cases prevent counting a grid outage as stable feed operation, or reusing consumed recovery authority; legacy sheds with unknown cause stay held.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-power.js` → PASSED ([raw log](software/snow-v62-power.log)); `tests/snow-v62-workloads.js` → PASSED ([raw log](software/snow-v62-workloads.log)); `tests/snow-v62-demo.js` → PASSED ([raw log](software/snow-v62-demo.log)); `tests/snow-v63-contracts.js` → PASSED ([raw log](software/snow-v63-contracts.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Authorized measured Redfish write/readback and mapping, instrumented <=10second result, mapped PDU currents/priorities; fan-only shed recovery needs approved local policy. Simulation timing is not hardware timing.
- Field accepted: **false**.

### T07 — XS then P40

Bind PM-01 electrical and P40 HM-FARM/PCP-01 heat readings to the exact configuration active at capture, including late arrivals, duplicates and restart.

- Source: ["TIM-2026-12-01","Current user verification and isolation instructions",{"url":"https://power.snowpod.eu/","locator":"See corresponding W rows and source census"}]
- Classification: EXPLICIT_TIM_CHECK
- Implementation: `runtime/snow-v6/model.js`, `runtime/snow-v6/meter-schema.js`, `runtime/snow-v6/validation.js`, `runtime/snow-v6/recovery.js`
- Positive check: Cumulative electrical/thermal energy and16 normalized measurement channels retain full captured definition/hash/version, counter epoch and active interval through restart. Meter-first configuration receipts bind the source profile durably, and older legitimately captured meter samples remain admissible after current state advances.
- Negative check: Conflicting duplicate, wrong unit/channel/profile/hash, impossible snapshot, changed same-version definition, retrospective activation conflict and clock regression after de-duplication denied. A meter-first profile switch and present-state configuration rollback below an already accepted meter configuration are rejected after SQLite checkpoint reopen.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-provenance.js` → PASSED ([raw log](software/snow-v62-provenance.log)); `tests/snow-v62-meter-quantities.js` → PASSED ([raw log](software/snow-v62-meter-quantities.log)); `tests/snow-v62-demo.js` → PASSED ([raw log](software/snow-v62-demo.log)); `tests/snow-v61-meters.js` → PASSED ([raw log](software/snow-v61-meters.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved installed identity/map, phase reference, CT/scaling/units, capture clocks, calibration, signed configuration source and authorized meter comparison; no guessed allocation across a config boundary.
- Field accepted: **false**.

### T08 — XS then P40

Add fleet hazard and shared-dependency visibility to local AT-101/ash mode without letting external uncertainty clear local protection.

- Source: ["TIM-2026-12-01","Current user verification and isolation instructions",{"url":"https://power.snowpod.eu/","locator":"See corresponding W rows and source census"}]
- Classification: EXPLICIT_TIM_CHECK
- Implementation: `runtime/snow-v6/advisories.js`, `runtime/snow-v6/manual-sensors.js`, `runtime/snow-v6/model.js`, `runtime/snow-v6/push-sync.js`, `runtime/hazards.js`, `model/exposure.js`
- Positive check: Local ash during WAN loss; separate VALS/VONA fixtures, shared power/fibre/road dependencies, AT-101 raw value and visibly last-known NOC state.
- Negative check: Missing/stale/contradictory public data never becomes all-clear, resets protection or operates a damper; old transport success cannot refresh plant observation.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-sync.js` → PASSED ([raw log](software/snow-v62-sync.log)); `tests/snow-v62-provenance.js` → PASSED ([raw log](software/snow-v62-provenance.log)); `tests/snow-v62-sensors.js` → PASSED ([raw log](software/snow-v62-sensors.log)); `tests/snow-v62-demo.js` → PASSED ([raw log](software/snow-v62-demo.log)); `tests/snow-v61-advisories.js` → PASSED ([raw log](software/snow-v61-advisories.log)); `tests/hazards.test.js` → PASSED ([raw log](software/all.log)); `tests/exposure.js` → PASSED ([raw log](software/all.log)); `tests/snow-v63-freshness.js` → PASSED ([raw log](software/snow-v63-freshness.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved PM10 entry/clear thresholds, dwell/hysteresis/recirculation limits, actual AT-101/damper readback, site topology/geometry, official feed policy and local incident authority.
- Field accepted: **false**.

### T09 — XS then P40

Explain pod versus NOC Kubernetes placement and what remains available offline; verify durable reconnection and execute a real isolated cluster test when an authorized disposable environment exists.

- Source: ["TIM-2026-12-01","Current user verification and isolation instructions",{"url":"https://power.snowpod.eu/","locator":"See corresponding W rows and source census"}]
- Classification: EXPLICIT_TIM_CHECK
- Implementation: `runtime/snow-v6/push-sync.js`, `runtime/snow-v6/recovery.js`, `runtime/snow-v6/workload-bridge.js`, `runtime/snow-v6/deployment-config.js`, `runtime/snow-v6/fixture-network.js`, `runtime/snow-v6/deployment-process.js`, `deploy/snow-v62/fixture.json`, `deploy/snow-v62/check-cluster.sh`, `deploy/snow-v62/Dockerfile`, `deploy/snow-v62/README.md`, `deploy/snow-v61/fixture.yaml`, `deploy/snow-v61/check-cluster.sh`
- Positive check: One XS and one NOC OS process first, then P40: pinned TLS 1.3, signed durable reporting, real CPU stop/readback/reassignment, cap failure, transport cut and exact NOC disk preservation through SIGKILL; edge restart retains source identity and cannot release an older possible job owner. Deployment source pins separate durable StatefulSets, default-deny policies and no edge network ingress. Initial observation failure before NOC startup and an accepted observation with lost acknowledgment retain exact pending bytes/sequence; after retry, a current observation precedes dispatch. Actual process acceptance starts XS before NOC. A separately signed current frontier binds immutable queued-page receipts to source production time, current head and durable delivery sequence; complete current capture is required for usable fixture freshness.
- Negative check: Wrong TLS identity/source binding, wrong NOC pin, remote reset route, nonfixture target, pinned move and new-boot implicit release are denied. CNI/storage/image/restart acceptance requires the actual disposable cluster; local processes and manifest inspection cannot mark it passed. Duplicate acknowledgment cannot refresh stale authority, changed-payload replay and new-boot owner replacement remain denied, and a safety change during the second publication blocks dispatch with a maximum of two observation sends per cycle. Delayed first delivery, multi-page catch-up, lost ACK, replay and restart cannot refresh old observations. Clock rollback remains uncertain through NOC restart and across pods; legacy captures without production time remain unknown.
- Actual result: **SOFTWARE_AND_ISOLATED_CLUSTER_FIXTURE_PASSED**; verified in an isolated cluster.
- Tests and raw results: `tests/snow-v62-sync.js` → PASSED ([raw log](software/snow-v62-sync.log)); `tests/snow-v62-demo.js` → PASSED ([raw log](software/snow-v62-demo.log)); `tests/snow-v61-recovery.js` → PASSED ([raw log](software/snow-v61-recovery.log)); `tests/snow-v6-placement.js` → PASSED ([raw log](software/snow-v6-placement.log)); `tests/snow-v62-deployment.js` → PASSED ([raw log](software/snow-v62-deployment.log)); `tests/snow-v62-workloads.js` → PASSED ([raw log](software/snow-v62-workloads.log)); `tests/snow-v63-freshness.js` → PASSED ([raw log](software/snow-v63-freshness.log))
- Cluster evidence: [acceptance log](cluster/acceptance/run.log), [result](cluster/acceptance/result.json), [complete hash manifest](cluster/ci-result.json), [job](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/47967393207/job/147144513635).
- Verified scope: One disposable kind node with Calico NetworkPolicy, separate XS/NOC/P40 pods and durable PVCs; pinned fixture image built and loaded; signed outbound reporting, actual synthetic CPU work, enforced transport cut, NOC replacement while source unreachable, durable reconnect, exclusive portable-job transfer and cold-edge ownership denial. No GPU, physical equipment, real carrier, multi-host failure, tenant checkpoint restoration or previous-owner recovery is certified.
- Remaining gap: The recorded one-node isolated fixture has built and executed the image, CNI cut/recovery, both Pod replacements, durable projection and exclusive CPU transfer. See evidence/snow-v62/github-acceptance/47937458882/cluster-independent-review.md for exact tested source and limits. Production/multi-host placement and previous-owner recovery remain open: a cold edge preserves unresolved old ownership and requires authenticated previous-owner release or a separately approved fencing protocol. Actual GPU/tenant checkpoint and hardware acceptance remain separate. Separate physical hosts still require approved clock synchronization/skew/quality and device capture-time guarantees; the shared fixture-clock assumption is not hardware attestation. Current matched-tree acceptance retains all of those field limitations. Cold-edge telemetry recovery does not release a previous CPU owner; multi-host resilience, production storage/PKI/operations, physical plant and GPU or tenant-checkpoint execution remain open.
- Field accepted: **false**.

### W01 — BOTH

Reporting selects operator fibre, then 4G. During total WAN loss, local controls remain autonomous and NOC last-known state is visibly stale.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["path-10-bms","part-router"]}]
- Classification: ENGINEERING
- Implementation: `runtime/snow-v6/model.js`, `runtime/snow-v6/push-sync.js`, `runtime/snow-v6/recovery.js`
- Positive check: WAN transitions and last-known NOC projection A separately signed current frontier binds immutable queued-page receipts to source production time, current head and durable delivery sequence; complete current capture is required for usable fixture freshness.
- Negative check: Complete loss, replay and fresh HTTP with old state Delayed first delivery, multi-page catch-up, lost ACK, replay and restart cannot refresh old observations. Clock rollback remains uncertain through NOC restart and across pods; legacy captures without production time remain unknown.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-sync.js` → PASSED ([raw log](software/snow-v62-sync.log)); `tests/snow-v62-provenance.js` → PASSED ([raw log](software/snow-v62-provenance.log)); `tests/snow-v63-freshness.js` → PASSED ([raw log](software/snow-v63-freshness.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Authorized router/VPN/carrier setup, management/customer VLAN policy, surveyed routes, actual session failover, measured bandwidth and long-loss retention. Separate physical hosts still require approved clock synchronization/skew/quality and device capture-time guarantees; the shared fixture-clock assumption is not hardware attestation.
- Field accepted: **false**.

### W02 — BOTH

Use outbound VPN and separate customer VLAN and out-of-band management. Management carries BMCs, PDUs, tap-offs and BMS; its loss prevents Redfish reachability.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["part-router","part-mgmt_sw","part-fibre"]}]
- Classification: ENGINEERING
- Implementation: `runtime/snow-v6/model.js`, `runtime/snow-v6/push-sync.js`, `runtime/snow-v6/recovery.js`
- Positive check: Edge-originated signed reporting; no edge listener in push module
- Negative check: Bad endpoint/key/source denied; no inbound edge control route
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-sync.js` → PASSED ([raw log](software/snow-v62-sync.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Outbound-only loopback direction is verified; encrypted VPN, actual VLAN isolation and bandwidth policy are still open with the network owner.
- Field accepted: **false**.

### W03 — BOTH

PM-01 Modbus readings include power, electrical units, phase and neutral currents and cumulative kWh. Preserve device identity and configuration at capture.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["part-meter"]}]
- Classification: ENGINEERING
- Implementation: `runtime/snow-v6/model.js`, `runtime/snow-v6/meter-schema.js`, `runtime/snow-v6/validation.js`, `runtime/snow-v6/recovery.js`
- Positive check: All electrical quantity/channel fixtures preserve capture configuration Meter-first configuration receipts bind the source profile durably, and older legitimately captured meter samples remain admissible after current state advances.
- Negative check: Wrong units/channels, impossible values, conflicting duplicates A meter-first profile switch and present-state configuration rollback below an already accepted meter configuration are rejected after SQLite checkpoint reopen.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-meter-quantities.js` → PASSED ([raw log](software/snow-v62-meter-quantities.log)); `tests/snow-v62-provenance.js` → PASSED ([raw log](software/snow-v62-provenance.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved installed identity/map, phase reference, CT/scaling/units, capture clocks, calibration, signed configuration source and authorized meter comparison; no guessed allocation across a config boundary.
- Field accepted: **false**.

### W04 — P40

PCP-01 gateways HM-FARM ultrasonic flow, supply and return temperatures, thermal power and thermal energy. Do not assume HM-FARM on XS.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["part-pcp01","part-heatmeter"]}]
- Classification: ENGINEERING
- Implementation: `runtime/snow-v6/model.js`, `runtime/snow-v6/meter-schema.js`, `runtime/snow-v6/validation.js`, `runtime/snow-v6/recovery.js`
- Positive check: P40 thermal power/energy/flow/supply/return fixtures Meter-first configuration receipts bind the source profile durably, and older legitimately captured meter samples remain admissible after current state advances.
- Negative check: HM-FARM on XS denied; bad flow/temperature/units rejected A meter-first profile switch and present-state configuration rollback below an already accepted meter configuration are rejected after SQLite checkpoint reopen.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-meter-quantities.js` → PASSED ([raw log](software/snow-v62-meter-quantities.log)); `tests/snow-v62-provenance.js` → PASSED ([raw log](software/snow-v62-provenance.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved installed identity/map, phase reference, CT/scaling/units, capture clocks, calibration, signed configuration source and authorized meter comparison; no guessed allocation across a config boundary.
- Field accepted: **false**.

### W05 — XS

Losing one XS feed caps every server to 11.7 kW within 10 seconds. Both feeds must remain restored for five minutes before the feed cap lifts.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["path-06-busways"]}]
- Classification: ENGINEERING
- Implementation: `runtime/snow-v6/model.js`, `runtime/snow-v6/workload-bridge.js`
- Positive check: XS feed cap and 5 minute lift Both-feeds recovery requires300 uninterrupted energized seconds; grid loss interrupts the interval and a return while unpowered cannot start it.
- Negative check: Repeated feed loss resets restoration; one-to-zero-to-two retained History-sensitive cases prevent counting a grid outage as stable feed operation, or reusing consumed recovery authority; legacy sheds with unknown cause stay held.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-power.js` → PASSED ([raw log](software/snow-v62-power.log)); `tests/snow-v63-contracts.js` → PASSED ([raw log](software/snow-v63-contracts.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Authorized measured Redfish write/readback and mapping, instrumented <=10second result, mapped PDU currents/priorities; fan-only shed recovery needs approved local policy. Simulation timing is not hardware timing.
- Field accepted: **false**.

### W06 — XS

Failed XS supply fan caps each server to 12.2 kW. The source does not specify a fan recovery timer.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["path-10-bms"]}]
- Classification: ENGINEERING
- Implementation: `runtime/snow-v6/model.js`, `runtime/snow-v6/workload-bridge.js`
- Positive check: Fan loss requests12.2 kW simulation
- Negative check: Fan-only shed recovery stays blocked pending local policy
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-power.js` → PASSED ([raw log](software/snow-v62-power.log)); `tests/snow-v63-contracts.js` → PASSED ([raw log](software/snow-v63-contracts.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Authorized measured Redfish write/readback and mapping, instrumented <=10second result, mapped PDU currents/priorities; fan-only shed recovery needs approved local policy. Simulation timing is not hardware timing.
- Field accepted: **false**.

### W07 — XS

If capping is disabled or unreachable, shed the lowest-priority server on a PDU above 25.6 A, one server every 10 seconds. Actual mapped current is required. Configured shed priority1 is first; lower valid ordinal ranks are shed first. Equal ranks use ascending server ID as an explicit fixture tie policy; the accepted1..1000 bound is a fixture limit.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["path-06-busways"]},{"url":"https://power.snowpod.eu/","locator":"part-b200 Settings: numeric shed-priority ordering"},{"url":"https://power.snowpod.eu/","locator":"part-b200l Settings: numeric shed-priority ordering"}]
- Classification: ENGINEERING
- Implementation: `runtime/snow-v6/model.js`, `runtime/snow-v6/workload-bridge.js`
- Positive check: Lowest-priority mapped server shed every10 s when PDU>25.6 A Shed events record their recovery cause; only feed-related sheds can use feed restoration.
- Negative check: At25.6 A, missing/stale current and absent map do not invent a shed input Completed old feed episodes and later unrelated feed episodes cannot release fan-only sheds; rank0 and invalid ranks are rejected.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-power.js` → PASSED ([raw log](software/snow-v62-power.log)); `tests/snow-v63-contracts.js` → PASSED ([raw log](software/snow-v63-contracts.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Authorized measured Redfish write/readback and mapping, instrumented <=10second result, mapped PDU currents/priorities; fan-only shed recovery needs approved local policy. Simulation timing is not hardware timing.
- Field accepted: **false**.

### W08 — P40

The 40 ft profile has no one-feed capping. Preserve this exception.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["path-10-bms"]}]
- Classification: ENGINEERING
- Implementation: `runtime/snow-v6/model.js`, `runtime/snow-v6/workload-bridge.js`
- Positive check: P40 one-feed condition leaves no feed cap
- Negative check: XS one-feed policy is never applied to P40
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-power.js` → PASSED ([raw log](software/snow-v62-power.log)); `tests/snow-v6.js` → PASSED ([raw log](software/snow-v6.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Authorized measured Redfish write/readback and mapping, instrumented <=10second result, mapped PDU currents/priorities; fan-only shed recovery needs approved local policy. Simulation timing is not hardware timing.
- Field accepted: **false**.

### W09 — BOTH

Compute is not UPS-backed and stops on grid loss. Management UPS is P2 for the first 120 seconds, then P1. Network shutdown occurs at 480 seconds.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["path-08-ups","part-ups"]}]
- Classification: ENGINEERING
- Implementation: `runtime/snow-v6/model.js`, `runtime/snow-v6/workload-bridge.js`, `runtime/snow-v6/push-sync.js`
- Positive check: Grid loss stops model compute; UPS120/480 s boundaries
- Negative check: No compute supplied by management UPS
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v6.js` → PASSED ([raw log](software/snow-v6.log)); `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-demo.js` → PASSED ([raw log](software/snow-v62-demo.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Authorized UPS/end-of-life load rig, approved BMC/PLC startup sequence and local reset authority, actual GPU scheduler stop/checkpoint/readback, process-isolated field deployment.
- Field accepted: **false**.

### W10 — BOTH

After supply returns, wait 120 stable seconds, then release one server every 30 seconds. A new loss interrupts that stable return.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["path-08-ups"]}]
- Classification: ENGINEERING
- Implementation: `runtime/snow-v6/model.js`, `runtime/snow-v6/workload-bridge.js`, `runtime/snow-v6/push-sync.js`
- Positive check: Stable120 s plus 30 s server stagger
- Negative check: Renewed loss resets timer; IRC blocking does not accumulate burst restart
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v6.js` → PASSED ([raw log](software/snow-v6.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log)); `tests/snow-v62-demo.js` → PASSED ([raw log](software/snow-v62-demo.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Authorized UPS/end-of-life load rig, approved BMC/PLC startup sequence and local reset authority, actual GPU scheduler stop/checkpoint/readback, process-isolated field deployment.
- Field accepted: **false**.

### W11 — PROFILE_SPECIFIC

XS 6 kVA UPS supports fabric, storage, router and management. P40 10 kVA UPS supports router and management on A1 only. Ten minutes at end-of-battery life is a physical design obligation.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["part-ups","part-r1pdu","part-r1pdu3"]}]
- Classification: ENGINEERING
- Implementation: `runtime/snow-v6/model.js`, `runtime/snow-v6/workload-bridge.js`, `runtime/snow-v6/push-sync.js`
- Positive check: Profile-specific UPS fabric state
- Negative check: P40 compute fabric unavailable on UPS
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v6.js` → PASSED ([raw log](software/snow-v6.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Need the approved UPS load schedule (XS6 kVA; P4010 kVA/A1 management only), measured10 minute end-of-life runtime and qualified power test.
- Field accepted: **false**.

### W12 — BOTH

BMS has a four-hour battery; FACP has an independent battery. Local controls continue during WAN loss; battery health is observed.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["part-bms","part-facp"]}]
- Classification: PHYSICAL_OBSERVE_ONLY
- Implementation: `runtime/snow-v6/model.js`, `runtime/snow-v6/workload-bridge.js`, `runtime/snow-v6/push-sync.js`
- Positive check: BMS4h model boundary and independent reported local battery status
- Negative check: WAN failure cannot remove local control authority; no FACP autonomy time invented
- Actual result: **LOCAL_CHECKS_PASSED**; still open.
- Tests and raw results: `tests/snow-v6.js` → PASSED ([raw log](software/snow-v6.log)); `tests/snow-v62-power.js` → PASSED ([raw log](software/snow-v62-power.log)); `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Need installed BMS/FACP independent battery map, approved autonomy/health signals and a witnessed four-hour BMS battery test; source text is not a measured runtime.
- Field accepted: **false**.

### W13 — PROFILE_SPECIFIC

Track all 42 alarm table groups and subordinate clauses with source priorities. Missing, stale or invalid evidence never becomes healthy. Exact predicates are in the alarm source catalog.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["field-alarms"]}]
- Classification: ENGINEERING
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`, `runtime/snow-v6/model.js`, `runtime/snow-v6/reporting.js`
- Positive check: Every 42 row and subordinate clause has source predicate Blocked intake at150Pa retains P2 while stopping modeled servers and holding work. Fire stages retain prior severity with explicit uncertainty until usable complete evidence supports recovery.
- Negative check: All quality classes, conflicts and profile mismatches Partial UNKNOWN fire clauses cannot de-escalate even when the optional aggregate unknown list is omitted; clear intake readings cannot reset a confirmed local protective latch.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log)); `tests/snow-v63-contracts.js` → PASSED ([raw log](software/snow-v63-contracts.log)); `tests/snow-v62-reporting.js` → PASSED ([raw log](software/snow-v62-reporting.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601 revision, exact installed point membership/polarity, commissioned timers/clear semantics, alarm routing and witnessed physical detection/readback.
- Field accepted: **false**.

### W14 — P40

All in-row coolers failed, or none running, is an additional P1. Hold staged restarts until one IRC runs.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["p40-05-air"]}]
- Classification: ENGINEERING
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`, `runtime/snow-v6/model.js`, `runtime/snow-v6/reporting.js`
- Positive check: All 3 IRC failed OR none running ->P1 and restart hold
- Negative check: Contradictory failed 3/running 1 cannot look healthy; no restart burst
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601 revision, exact installed point membership/polarity, commissioned timers/clear semantics, alarm routing and witnessed physical detection/readback.
- Field accepted: **false**.

### W15 — P40

Observe leak detection and NOC reporting. The public source specifies neither leak alarm priority nor remote reset or valve authority. A negative leak indication is usable only with a fresh available PCP dependency and a negative capture at or after its latest recovery; a blind interval cannot establish all-clear.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["p40-06-leaks","part-pcp01","part-leak"]}]
- Classification: PHYSICAL_OBSERVE_ONLY
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`, `runtime/snow-v6/model.js`, `runtime/snow-v6/reporting.js`
- Positive check: Reported P40 leak is visible unclassified and latches local work hold Recovery watermark persists through JSON reconstruction and healthy heartbeats; a fresh post-recovery negative can clear uncertainty. Positive leak evidence remains protective and priority remains unassigned.
- Negative check: Missing leak holds without inventing CTL priority or remote reset Missing, stale, invalid, conflicting or unavailable PCP evidence produces unknown leak visibility; restoring PCP alone cannot revive an earlier leak-clear reading.
- Actual result: **LOCAL_CHECKS_PASSED**; still open.
- Tests and raw results: `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log)); `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Need PCP-01/leak mapping and approved alarm priority/recovery procedure; priority remains null, and no protective reset is exposed.
- Field accepted: **false**.

### W16 — XS

Ash is a local PM10-based mode with intake closed and recirculation. Entry and clear thresholds, persistence and hysteresis remain unspecified.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["field-alarms","part-sensor","part-md01"]}]
- Classification: ENGINEERING
- Implementation: `runtime/snow-v6/advisories.js`, `runtime/snow-v6/manual-sensors.js`, `runtime/snow-v6/model.js`, `runtime/snow-v6/push-sync.js`, `runtime/hazards.js`, `model/exposure.js`
- Positive check: AT-101 retained and explicit BMS ashmode remains separate
- Negative check: No numeric PM10 threshold guessed; external feed cannot set/clear it
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-sensors.js` → PASSED ([raw log](software/snow-v62-sensors.log)); `tests/snow-v62-sync.js` → PASSED ([raw log](software/snow-v62-sync.log)); `tests/snow-v62-demo.js` → PASSED ([raw log](software/snow-v62-demo.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Need approved PM10 entry/clear thresholds, dwell, hysteresis and validated recirculation duration; raw PM10 is not an ash decision.
- Field accepted: **false**.

### W17 — XS

MD-01 spring-closes within 20 seconds on gas, power loss, ash or blocked intake. MD-02 spring-opens for R1 recirculation on UPS. These are physical controls.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["part-md01","part-md02"]}]
- Classification: PHYSICAL_OBSERVE_ONLY
- Implementation: `runtime/snow-v6/advisories.js`, `runtime/snow-v6/manual-sensors.js`, `runtime/snow-v6/model.js`, `runtime/snow-v6/push-sync.js`, `runtime/hazards.js`, `model/exposure.js`
- Positive check: Synthetic local ash/intake state and preserved local authority
- Negative check: No physical damper write/reset path; spring timing is not claimed tested
- Actual result: **LOCAL_CHECKS_PASSED**; still open.
- Tests and raw results: `tests/edge.test.js` → PASSED ([raw log](software/all.log)); `tests/snow-v62-demo.js` → PASSED ([raw log](software/snow-v62-demo.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Qualified MD-01/MD-02 mechanical/wiring proof and20second spring action test; observation does not verify physical movement.
- Field accepted: **false**.

### W18 — XS

Observe outside and intake temperatures, humidity, PM10, filter/intake/aisle pressure, rack inlets, exhaust and power room. Retain the 14 sensor tags.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["path-09-air","part-sensor"]}]
- Classification: ENGINEERING
- Implementation: `runtime/snow-v6/manual-sensors.js`, `runtime/snow-v6/model.js`, `runtime/snow-v6/validation.js`, `runtime/snow-v6/recovery.js`
- Positive check: All 14 named XS sensors with per-rack and capture-configured evidence PDT-102 exactly150Pa stops the modeled servers independently of its P2 alarm class; unknown pressure holds work without fabricating a confirmed physical stop.
- Negative check: Simultaneous hot/cold, missingtag, badunit, stale, late/replayed/conflicting frames
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-sensors.js` → PASSED ([raw log](software/snow-v62-sensors.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log)); `tests/snow-v63-contracts.js` → PASSED ([raw log](software/snow-v63-contracts.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: All 14 public tags are represented; exact OEM addresses, units/scales, calibration, sampling and commissioned criticality remain open.
- Field accepted: **false**.

### W19 — P40

CDU-01 leads heat delivery to the farm; CDU-02 rejects the remainder. Either pumps all racks, but CDU-02 alone can cool independently of farm demand.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["p40-02-cdus","part-cdu_farm","part-cdu_gly"]}]
- Classification: PHYSICAL_OBSERVE_ONLY
- Implementation: `engine.js`, `runtime/edge.js`, `runtime/devices.js`, `docs/snow-v62-source-register.json`
- Positive check: CDU redundancy statuses; preserved independent heat-rejection model
- Negative check: Farm demand cannot clear local cooling holds
- Actual result: **LOCAL_CHECKS_PASSED**; still open.
- Tests and raw results: `tests/integration-model.js` → PASSED ([raw log](software/all.log)); `tests/service.test.js` → PASSED ([raw log](software/all.log)); `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Need approved two-CDU hydraulics/lead-lag logic, capacity and local controller readback; Nexus does not pump farm water or operate CDUs.
- Field accepted: **false**.

### W20 — P40

The farmer owns the farm-water circulator; the pod never pumps farm water. Backup and supplementary heat remain farm-owned. Heat demand cannot override safe cooling.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["p40-03-hveragerdi","part-gh_water","part-farm_pipe"]},{"url":"https://snowpod.eu/harvest/","locator":"The heat we throw away, step6","classification":"CONCEPT_AND_OWNER_BOUNDARY"}]
- Classification: PHYSICAL_OBSERVE_ONLY
- Implementation: `engine.js`, `runtime/edge.js`, `runtime/devices.js`, `docs/snow-v62-source-register.json`, `runtime/commissioning.js`
- Positive check: Separate farm pump/backup/heat-demand fixtures
- Negative check: Unavailable farm pump removes heat credit; no farmer control authority
- Actual result: **LOCAL_CHECKS_PASSED**; still open.
- Tests and raw results: `tests/integration-model.js` → PASSED ([raw log](software/all.log)); `tests/edge.test.js` → PASSED ([raw log](software/all.log)); `tests/service.test.js` → PASSED ([raw log](software/all.log)); `tests/commissioning-v5.js` → PASSED ([raw log](software/commissioning-v5.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Need approved piping diagram, farmer permission, actual backup/pump feedback and calibrated transfer tests.
- Field accepted: **false**.

### W21 — P40

Glycol mixing avoids cooler supply below 20 degrees C. The dry cooler cannot cool below ambient temperature. Ambient capacity limits must be retained.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["p40-04-glycol","part-hm01","part-dc01"]}]
- Classification: PHYSICAL_OBSERVE_ONLY
- Implementation: `engine.js`, `runtime/edge.js`, `runtime/devices.js`, `docs/snow-v62-source-register.json`
- Positive check: Cooling quality, glycol warning and separate rejection constraints
- Negative check: No guarantee that dry cooler cools below ambient; no valve actuation
- Actual result: **LOCAL_CHECKS_PASSED**; still open.
- Tests and raw results: `tests/integration-model.js` → PASSED ([raw log](software/all.log)); `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Need approved cooler curve, ambient data, glycol blend/mixing sequence and independent thermal verification; no guaranteed subambient cooling.
- Field accepted: **false**.

### W22 — P40

The public model caps at 9 kW above 50 degrees C TCS and 7 kW above 53. Self-throttling above 55 and shutdown at 60 are OEM/local protections, not Nexus commands.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["p40-04-glycol","part-b200l"]}]
- Classification: MODEL_ONLY
- Implementation: `runtime/snow-v6/thermal-reference.js`
- Positive check: Read-only educational P40 TCS 9 kW/7 kW envelope with source provenance
- Negative check: Unknown/stale observations, invalid values and one-feed exception remain explicit
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-thermal.js` → PASSED ([raw log](software/snow-v62-thermal.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: These are public educational-model numbers. Approved OEM TCS limits, cap semantics and witnessed hardware evidence remain open.
- Field accepted: **false**.

### W23 — P40

P40 room temperature above 29 degrees C produces P2 and above 32 P1. Self-throttling above 40 and shutdown above 45 are local protections requiring OEM evidence.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["p40-05-air"]}]
- Classification: PHYSICAL_OBSERVE_ONLY
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`, `runtime/snow-v6/model.js`, `runtime/snow-v6/reporting.js`
- Positive check: P40 room29/32C warning/P1 and separately reported local protection envelope
- Negative check: Do not invent numeric room cap step or claim OEM throttle/shutdown measurement
- Actual result: **LOCAL_CHECKS_PASSED**; still open.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-thermal.js` → PASSED ([raw log](software/snow-v62-thermal.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Public source supplies alarm levels but no numeric room-based cap steps. OEM/local throttle and shutdown require authorized evidence.
- Field accepted: **false**.

### W24 — XS

The XS greenhouse has a 900 mm gap, never encloses the pod exhaust and uses independently powered EF-01. No water heat exchanger or thermal store is assumed.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["heat-bambahus","part-bambahus"]},{"url":"https://snowpod.eu/harvest/","locator":"The heat we throw away, step3","classification":"ENERGY_ACCOUNTING_RATIONALE"},{"url":"https://snowpod.eu/harvest/","locator":"The heat we throw away, step6","classification":"CONCEPT_AND_OWNER_BOUNDARY"}]
- Classification: PHYSICAL_OBSERVE_ONLY
- Implementation: `engine.js`, `runtime/edge.js`, `runtime/devices.js`, `docs/snow-v62-source-register.json`, `runtime/snow-v6/reporting.js`, `runtime/commissioning.js`
- Positive check: XS air heat has separate extractor and no water tank binding
- Negative check: No default water buffer/exchanger or full exhaust capture
- Actual result: **LOCAL_CHECKS_PASSED**; still open.
- Tests and raw results: `tests/integration-model.js` → PASSED ([raw log](software/all.log)); `tests/points.test.js` → PASSED ([raw log](software/all.log)); `tests/service.test.js` → PASSED ([raw log](software/all.log)); `tests/snow-v62-reporting.js` → PASSED ([raw log](software/snow-v62-reporting.log)); `tests/commissioning-v5.js` → PASSED ([raw log](software/commissioning-v5.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Need as-built900mm gap/extractor supply and airflow/capture verification; no implicit water store or exchanger.
- Field accepted: **false**.

### W25 — BOTH

Alarm priorities have text and symbols. The header must not look healthy during active P1/P2. Record raised, escalated and cleared events; use time-weighted averages, energy integration and explicit PUE boundaries.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["start-console","start-trend"]},{"url":"https://snowpod.eu/harvest/","locator":"The heat we throw away, step2","classification":"BACKGROUND"},{"url":"https://snowpod.eu/harvest/","locator":"The heat we throw away, step3","classification":"ENERGY_ACCOUNTING_RATIONALE"}]
- Classification: DISPLAY_ACCOUNTING
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`, `runtime/snow-v6/model.js`, `runtime/snow-v6/reporting.js`, `runtime/snow-v6/report-viewer.js`, `engine.js`
- Positive check: P1/P2/P3 text+symbol header and lifecycle; time-weighted accounting and explicit PUE inputs; render an escaped self-contained report from actual demo output with all sensor captures, priority/lifecycle, full capture configuration and window-end accounting Actual generated-report Chromium smoke checks desktop/mobile body width, all sensor and requirement labels, priority text/symbols and missing accounting boundaries, with no scripts, external requests or operational controls. Fire stages retain prior severity with explicit uncertainty until usable complete evidence supports recovery.
- Negative check: Unknown observations, gaps, changed config and absent IT/network boundary never yield false-normal or invented PUE; reject malformed or contradictory report fields and escape untrusted text without scripts, external assets or controls Partial UNKNOWN fire clauses cannot de-escalate even when the optional aggregate unknown list is omitted.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-reporting.js` → PASSED ([raw log](software/snow-v62-reporting.log)); `tests/snow-v62-demo.js` → PASSED ([raw log](software/snow-v62-demo.log)); `tests/snow-v62-viewer.js` → PASSED ([raw log](software/snow-v62-viewer.log)); `tests/snow-v62-viewer-browser.js` → PASSED ([raw log](software/viewer-browser.log)); `tests/integration-model.js` → PASSED ([raw log](software/all.log))
- Verified scope: Local synthetic plant and loopback processes only Current Chromium runs verify only the fixture rendering/layout assertions named in their logs; no operator approval, accessibility audit or hardware certification is implied.
- Remaining gap: Current raw browser results determine the generated-report rendering smoke status. Operator and accessibility acceptance remain open (R19). Accounting uses declared fixture interpolation/freshness policies. Calibrated synchronous PM-01 and IT+network boundaries are required for an actual PUE claim.
- Field accepted: **false**.

### W26 — BOTH

FACP owns the two-independent-device sequence: HVAC off at zero seconds, Q0 and UPS off at 25, gas release at 30. HOLD pauses; LOCK-OFF or open door inhibits release. No remote Nexus actuation or reset.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["path-11-fire","part-facp","part-ig55","part-asd"]}]
- Classification: PHYSICAL_OBSERVE_ONLY
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`, `runtime/snow-v6/model.js`, `runtime/snow-v6/reporting.js`
- Positive check: Reported fire/ASD status produces priority and local workhold
- Negative check: No synthesized gas release/confirmed fire fromone ASD and no remote FACP actuation/reset
- Actual result: **LOCAL_CHECKS_PASSED**; still open.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: FACP owns0/25/30 s sequence, HOLD/LOCK-OFF/door interlocks. Only qualified isolated fire-system tests can verify those physical actions.
- Field accepted: **false**.

### W27 — BOTH

EPO removes designated loads but leaves some upstream equipment live. Qualified staff own lockout, inspection and physical reset. Nexus must not reset it.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["part-epo","field-epo-test"]}]
- Classification: PHYSICAL_OBSERVE_ONLY
- Implementation: `runtime/snow-v6/model.js`, `runtime/snow-v6/workload-bridge.js`, `runtime/snow-v6/push-sync.js`
- Positive check: Local trip dominates compute and restart
- Negative check: No model reset event or remote breaker/EPO reclose
- Actual result: **LOCAL_CHECKS_PASSED**; still open.
- Tests and raw results: `tests/snow-v6.js` → PASSED ([raw log](software/snow-v6.log)); `tests/edge.test.js` → PASSED ([raw log](software/all.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Qualified EPO/lockout acceptance and remaining-live-circuit assessment; no software test establishes electrical isolation.
- Field accepted: **false**.

### W28 — BOTH

Protective earth, RCDs, selectivity, touch hazards and earthing verification are physical electrical protections. Nexus only observes approved status interfaces.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["field-earthing","phys-earthing","phys-rcd","part-earth","part-met"]}]
- Classification: PHYSICAL_OBSERVE_ONLY
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`, `runtime/snow-v6/model.js`, `runtime/snow-v6/reporting.js`
- Positive check: Explicit earth/touch/branch status remains observable
- Negative check: No electrical setting, touch threshold or protection study inferred
- Actual result: **LOCAL_CHECKS_PASSED**; still open.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved earthing/protection/selectivity study, measurements and local status maps; qualified electrician acceptance remains mandatory.
- Field accepted: **false**.

### W29 — BOTH

Represent power ancestors, ratings and shared failure domains. Actual as-built ratings and protection settings must be revisioned, not inferred from illustrative circuits.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["path-01-station","path-02-grid","path-03-kiosk","path-04-cable-earth","path-05-msb"]}]
- Classification: TOPOLOGY
- Implementation: `model/scheduling.js`, `model/network.js`, `runtime/commissioning.js`, `engine.js`
- Positive check: Shared electrical/network capacity and neutral-design review
- Negative check: Oversubscribed ancestors, unknown topology and unapproved source revision rejected
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/scheduling.js` → PASSED ([raw log](software/all.log)); `tests/network.js` → PASSED ([raw log](software/all.log)); `tests/commissioning-v5.js` → PASSED ([raw log](software/commissioning-v5.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Need as-built ancestor ratings, non-pod loads/reserves, shared grid/network topology, approved protection settings and configuration revisions; verify admission against actual contracted limits.
- Field accepted: **false**.

### W30 — BOTH

Energising, tripping and fault exercises are editor simulations or qualified commissioning procedures. They do not authorize remote execution.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["field-energise","field-faults","field-numbers"]}]
- Classification: PHYSICAL_OBSERVE_ONLY
- Implementation: `runtime/snow-v6/model.js`, `runtime/snow-v6/workload-bridge.js`, `runtime/snow-v6/push-sync.js`
- Positive check: Simulation/commissioning scope remains explicit
- Negative check: No authority to energize an actual installation
- Actual result: **LOCAL_CHECKS_PASSED**; still open.
- Tests and raw results: `tests/snow-v6.js` → PASSED ([raw log](software/snow-v6.log)); `tests/commissioning-v5.js` → PASSED ([raw log](software/commissioning-v5.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Qualified commissioning authorization and as-built procedure; editor exercises do not authorize actual energization.
- Field accepted: **false**.

### W31 — BOTH

Editor palettes, keyboard controls, wire inspection and import/export explain the circuit model. They are not new Nexus actuator requirements.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["start-here","start-controls","start-wires"]}]
- Classification: EDITOR_ONLY
- Implementation: `docs/snow-v62-source-register.json`, `docs/snow-v62.md`
- Positive check: Manual editor instructions classified as editor behavior
- Negative check: No editor action translated into physical authority
- Actual result: **NO_EXECUTABLE_CHECK_APPLICABLE**; not applicable — background/editor.
- Tests and raw results: Reviewed background, editorial instruction or correspondence; no executable proof.
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: No executable Nexus requirement is created by this background/editor material.
- Field accepted: **false**.

### W32 — BOTH

Electrical education establishes units and constraints. It does not provide approved device settings or commissioning measurements.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["phys-why-high-voltage","phys-three-phase","phys-kw-kva","phys-volt-drop","phys-fault-current","phys-selectivity","phys-derating"]}]
- Classification: BACKGROUND
- Implementation: `docs/snow-v62-source-register.json`, `docs/snow-v62.md`
- Positive check: Units and educational material retained as source background
- Negative check: No pedagogical examples promoted to accepted settings
- Actual result: **NO_EXECUTABLE_CHECK_APPLICABLE**; not applicable — background/editor.
- Tests and raw results: Reviewed background, editorial instruction or correspondence; no executable proof.
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: No executable Nexus requirement is created by this background/editor material.
- Field accepted: **false**.

### W33 — BOTH

Alternate generation, battery and transfer-switch components are available editor scenarios. Do not assume they are installed at every pod.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["part-plant_geo","part-plant_hydro","part-gen_dsl","part-bess","part-ats","path-13-other-sources"]}]
- Classification: BACKGROUND
- Implementation: `docs/snow-v62-source-register.json`, `docs/snow-v62.md`
- Positive check: Conditional generation/ATS/battery examples retained as background
- Negative check: No assumption all pods contain alternative source equipment
- Actual result: **NO_EXECUTABLE_CHECK_APPLICABLE**; not applicable — background/editor.
- Tests and raw results: Reviewed background, editorial instruction or correspondence; no executable proof.
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: No executable Nexus requirement is created by this background/editor material.
- Field accepted: **false**.

### W34 — BOTH

Access, fire, security and lighting fittings remain physical equipment under authorized local control. Retain relevant observed alarms without physical writes.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["part-door","part-ids","part-pir","part-batten","part-emlum","part-socket","part-sd","part-sounder","part-fbs"]}]
- Classification: PHYSICAL_OBSERVE_ONLY
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`, `runtime/snow-v6/model.js`, `runtime/snow-v6/reporting.js`
- Positive check: Observed intrusion/fire/panel state has explicit source priority
- Negative check: No lock, light, fire station or door actuator endpoint
- Actual result: **LOCAL_CHECKS_PASSED**; still open.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Installed inventory, circuit ownership, local authority and witnessed equipment acceptance remain open.
- Field accepted: **false**.

### W35 — BOTH

IDS-01 reports observed intrusion alarms to the control room over its own path and separately to BMS-01. A failure, acknowledgment or recovery of either reporting path must not be treated as delivery on the other. Nexus observes these reports; it must not set, unset, clear or operate the physical panel.

- Source: [{"url":"https://power.snowpod.eu/","manualArticles":["part-ids"],"locator":"IDS-01 independent control-room alarm path and BMS-01 reporting"},"Current user instruction: no production connections, physical writes, real alerts or remote safety resets."]
- Classification: INDEPENDENT_READ_ONLY_REPORTING
- Implementation: `runtime/snow-v6/intrusion-reporting.js`, `runtime/snow-v6/intrusion-demo.js`, `runtime/snow-v6/review-demo.js`, `docs/snow-v63-intrusion-contract.md`
- Positive check: Actual isolated signed local deliveries reach NOC_DIRECT while BMS_LOCAL is unavailable and reach BMS_LOCAL while NOC_DIRECT is unavailable; both retain immutable capture identity through durable retry, lost acknowledgment and restart.
- Negative check: Reject forged, cross-target, reordered, conflicting and unauthorized writes; delayed delivery cannot make stale or missing input all-clear; one recipient acknowledgment cannot consume the other recipient backlog. Finite backpressure and receiver-clock regression remain explicit.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v63-intrusion.js` → PASSED ([raw log](software/snow-v63-intrusion.log)); `tests/snow-v62-demo.js` → PASSED ([raw log](software/snow-v62-demo.log))
- Verified scope: Read-only synthetic IDS observations, real isolated loopback signed deliveries and SQLite persistence. The independent listeners model two logical routes; they do not prove separate physical carriers or real intrusion detection.
- Remaining gap: Approved installed IDS-01 model/interface, independent NOC route and BMS link, device power/network dependencies, keystore/identity, alarm policies and actual witnessed end-to-end delivery. Remote set/unset and physical actuation are not implemented or authorized.
- Field accepted: **false**.

### A01 — PROFILE_SPECIFIC

Use separate cooling and rejection limits for each profile; verify safe heat removal when the farm accepts no heat.

- Source: [{"url":"https://snowpod.eu/blog/lessons-from-life-on-earth/","section":"1–2"},{"url":"https://snowpod.eu/harvest/","locator":"The heat we throw away, step3","classification":"ENERGY_ACCOUNTING_RATIONALE"},{"url":"https://snowpod.eu/harvest/","locator":"The heat we throw away, step4","classification":"BACKGROUND"},{"url":"https://snowpod.eu/harvest/","locator":"The heat we throw away, step5","classification":"PLANNING_RATIONALE"},{"url":"https://snowpod.eu/harvest/","locator":"The heat we throw away, step6","classification":"CONCEPT_AND_OWNER_BOUNDARY"}]
- Classification: DESIGN_REQUIREMENT
- Implementation: `engine.js`, `model/scheduling.js`, `model/network.js`, `model/exposure.js`, `runtime/commissioning.js`, `runtime/snow-v6/reporting.js`
- Positive check: Distinct air/liquid heat and no-demand rejection
- Negative check: Unavailable cooling and farm transfer cannot produce useful-heat credit
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/integration-model.js` → PASSED ([raw log](software/all.log)); `tests/service.test.js` → PASSED ([raw log](software/all.log)); `tests/snow-v62-reporting.js` → PASSED ([raw log](software/snow-v62-reporting.log)); `tests/architecture-v4.js` → PASSED ([raw log](software/architecture-v4.log)); `tests/commissioning-v5.js` → PASSED ([raw log](software/commissioning-v5.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Actual capacity, forecasts, geography and shared-failure maps; bounded fixture verification only. Related retained requirements: R01|R07|R17
- Field accepted: **false**.

### A02 — PROFILE_SPECIFIC

Shared substation failure can remove multiple pods. Disclose remaining capacity and unmet commitments.

- Source: [{"url":"https://snowpod.eu/blog/lessons-from-life-on-earth/","section":"3"},{"url":"https://snowpod.eu/harvest/","locator":"The heat we throw away, step1","classification":"BACKGROUND"}]
- Classification: DESIGN_REQUIREMENT
- Implementation: `engine.js`, `model/scheduling.js`, `model/network.js`, `model/exposure.js`, `runtime/commissioning.js`
- Positive check: Shared feeder/substation consequences visible
- Negative check: A physically unaffected pod sharing failed power still loses capacity
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/exposure.js` → PASSED ([raw log](software/all.log)); `tests/integration-model.js` → PASSED ([raw log](software/all.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Actual capacity, forecasts, geography and shared-failure maps; bounded fixture verification only. Related retained requirements: R05|R10
- Field accepted: **false**.

### A03 — PROFILE_SPECIFIC

Keep indivisible, tightly coupled work inside approved latency and locality limits. Portable work moves only after prior ownership release.

- Source: [{"url":"https://snowpod.eu/blog/lessons-from-life-on-earth/","section":"4"}]
- Classification: DESIGN_REQUIREMENT
- Implementation: `engine.js`, `model/scheduling.js`, `model/network.js`, `model/exposure.js`, `runtime/commissioning.js`
- Positive check: Whole-server/tight-job fit and actual release-gated CPU move
- Negative check: Pinned/tenant/country mismatch or unconfirmed owner denies move
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-workloads.js` → PASSED ([raw log](software/snow-v62-workloads.log)); `tests/scheduling.js` → PASSED ([raw log](software/all.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Actual capacity, forecasts, geography and shared-failure maps; bounded fixture verification only. Related retained requirements: R06|R11
- Field accepted: **false**.

### A04 — PROFILE_SPECIFIC

Admission checks residual capacity at every power ancestor, including existing reservations and non-pod load.

- Source: [{"url":"https://snowpod.eu/blog/lessons-from-life-on-earth/","section":"5"},{"url":"https://snowpod.eu/harvest/","locator":"The heat we throw away, step6","classification":"CONCEPT_AND_OWNER_BOUNDARY"}]
- Classification: DESIGN_REQUIREMENT
- Implementation: `engine.js`, `model/scheduling.js`, `model/network.js`, `model/exposure.js`, `runtime/commissioning.js`
- Positive check: Atomic reservation across every ancestor
- Negative check: Capacity/reserve/external-load overcommit rejected
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/scheduling.js` → PASSED ([raw log](software/all.log)); `tests/integration-model.js` → PASSED ([raw log](software/all.log)); `tests/commissioning-v5.js` → PASSED ([raw log](software/commissioning-v5.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Actual capacity, forecasts, geography and shared-failure maps; bounded fixture verification only. Related retained requirements: R05
- Field accepted: **false**.

### A05 — PROFILE_SPECIFIC

The target is at least two fibre routes on different ground. Shared trenches are common failure domains. Fibre-to-4G pilot behavior does not prove surveyed route diversity.

- Source: [{"url":"https://snowpod.eu/blog/lessons-from-life-on-earth/","section":"6"}]
- Classification: DESIGN_REQUIREMENT
- Implementation: `engine.js`, `model/scheduling.js`, `model/network.js`, `model/exposure.js`, `runtime/commissioning.js`
- Positive check: Distinct synthetic paths and shared-risk groups
- Negative check: Shared trench and deficient checkpoint bandwidth hold admission
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/network.js` → PASSED ([raw log](software/all.log)); `tests/exposure.js` → PASSED ([raw log](software/all.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Actual capacity, forecasts, geography and shared-failure maps; bounded fixture verification only. Related retained requirements: R10
- Field accepted: **false**.

### A06 — PROFILE_SPECIFIC

Independent-load scaling assumptions do not establish resilience to correlated weather, power or network failures.

- Source: [{"url":"https://snowpod.eu/blog/lessons-from-life-on-earth/","section":"7"},{"url":"https://snowpod.eu/harvest/","locator":"The heat we throw away, step1","classification":"BACKGROUND"}]
- Classification: DESIGN_REQUIREMENT
- Implementation: `engine.js`, `model/scheduling.js`, `model/network.js`, `model/exposure.js`, `runtime/commissioning.js`
- Positive check: Bounded topology/model and actual local HTTP/SQLite load
- Negative check: Correlated shock does not get independent-load resilience claim
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/scheduling.js` → PASSED ([raw log](software/all.log)); `tests/fleet-load-v5.js` → PASSED ([raw log](software/fleet-load-v5.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Actual capacity, forecasts, geography and shared-failure maps; bounded fixture verification only. Related retained requirements: R18
- Field accepted: **false**.

### A07 — PROFILE_SPECIFIC

Placement considers local time, heat demand, temperature, forecasts and deadlines while preserving ownership and locality restrictions.

- Source: [{"url":"https://snowpod.eu/blog/lessons-from-life-on-earth/","section":"8"},{"url":"https://snowpod.eu/harvest/","locator":"The heat we throw away, step5","classification":"PLANNING_RATIONALE"}]
- Classification: DESIGN_REQUIREMENT
- Implementation: `engine.js`, `model/scheduling.js`, `model/network.js`, `model/exposure.js`, `runtime/commissioning.js`
- Positive check: Forecast and IANA/calendar/deadline fixtures
- Negative check: Unknown locality, missed window, unavailable capacity held
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/integration-model.js` → PASSED ([raw log](software/all.log)); `tests/architecture-v4.js` → PASSED ([raw log](software/architecture-v4.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Actual capacity, forecasts, geography and shared-failure maps; bounded fixture verification only. Related retained requirements: R04|C07
- Field accepted: **false**.

### A08 — PROFILE_SPECIFIC

Model only finite, physically compatible storage and independent backup. The 10 cubic metre, 25 K, approximately 290 kWh water example is not an XS water-storage capability.

- Source: [{"url":"https://snowpod.eu/blog/lessons-from-life-on-earth/","section":"9"},{"url":"https://snowpod.eu/harvest/","locator":"The heat we throw away, step4","classification":"BACKGROUND"},{"url":"https://snowpod.eu/harvest/","locator":"The heat we throw away, step5","classification":"PLANNING_RATIONALE"}]
- Classification: DESIGN_REQUIREMENT
- Implementation: `engine.js`, `model/scheduling.js`, `model/network.js`, `model/exposure.js`, `runtime/commissioning.js`
- Positive check: Finite water buffer, backup and explicit unmet heat
- Negative check: No energy from empty store; no XS water-store assumption
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/run.js` → PASSED ([raw log](software/all.log)); `tests/integration-model.js` → PASSED ([raw log](software/all.log)); `tests/architecture-v4.js` → PASSED ([raw log](software/architecture-v4.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Actual capacity, forecasts, geography and shared-failure maps; bounded fixture verification only. Related retained requirements: R07
- Field accepted: **false**.

### A09 — PROFILE_SPECIFIC

Keep road access, utilities and ash exposure separate. Distinguish XS air cooling from P40 liquid cooling; external advisories cannot alter local controls.

- Source: [{"url":"https://snowpod.eu/blog/lessons-from-life-on-earth/","section":"10"}]
- Classification: DESIGN_REQUIREMENT
- Implementation: `engine.js`, `model/scheduling.js`, `model/network.js`, `model/exposure.js`, `runtime/commissioning.js`
- Positive check: Separate road/power/fibre hazard impacts
- Negative check: External stale advice cannot act or clear local ash
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/hazards.test.js` → PASSED ([raw log](software/all.log)); `tests/exposure.js` → PASSED ([raw log](software/all.log)); `tests/snow-v62-sync.js` → PASSED ([raw log](software/snow-v62-sync.log)); `tests/snow-v62-demo.js` → PASSED ([raw log](software/snow-v62-demo.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Actual capacity, forecasts, geography and shared-failure maps; bounded fixture verification only. Related retained requirements: R08|R09|R10
- Field accepted: **false**.

### A10 — PROFILE_SPECIFIC

Site onboarding records seasonal useful heat, electrical headroom, fibre and backup. A 10,000-pod illustration is not a measured scale result.

- Source: [{"url":"https://snowpod.eu/blog/lessons-from-life-on-earth/","section":"11–12"},{"url":"https://snowpod.eu/harvest/","locator":"The heat we throw away, step6","classification":"CONCEPT_AND_OWNER_BOUNDARY"}]
- Classification: DESIGN_REQUIREMENT
- Implementation: `engine.js`, `model/scheduling.js`, `model/network.js`, `model/exposure.js`, `runtime/commissioning.js`
- Positive check: Screening/dossier gates and finite scale evidence
- Negative check: Screening cannot approve a site or claim measured10000-pod operations
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/investor.js` → PASSED ([raw log](software/investor.log)); `tests/commissioning-v5.js` → PASSED ([raw log](software/commissioning-v5.log)); `tests/integration-model.js` → PASSED ([raw log](software/all.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Actual capacity, forecasts, geography and shared-failure maps; bounded fixture verification only. Related retained requirements: R18|R20|C01
- Field accepted: **false**.

### H000 — SOURCE_SPECIFIC

Community solar, batteries, local inference, farmer data kept local unless shared with consent, and midday heavy jobs are proposed new profiles. Public decisions remain human-accountable; these are not the current XS/P40 supply specifications.

- Source: ["https://snowpod.eu/blog/african-solarpunk/"]
- Classification: BACKGROUND_OR_WORKLOAD_CONSTRAINT
- Implementation: `model/company.js`, `runtime/investor.js`, `runtime/domain-data.js`, `runtime/commissioning.js`, `engine.js`
- Positive check: Generated community workflow constraints
- Negative check: No current XS/P40 solar/battery hardware assumed
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/catalog-v5.js` → PASSED ([raw log](software/catalog-v5.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Domain validation, customer approval, lawful datasets and delivery evidence; public examples remain illustrative. Related retained requirements: C12
- Field accepted: **false**.

### H001 — SOURCE_SPECIFIC

Data ownership, permission, license provenance and aggregate transparency are relevant background. AI-economy opinions, prices, model rankings and legal claims do not create Nexus protection thresholds.

- Source: ["https://snowpod.eu/blog/you-are-the-oil/",{"url":"https://snowpod.eu/harvest/","locator":"The heat we throw away, step1","classification":"BACKGROUND"},{"url":"https://snowpod.eu/harvest/","locator":"The heat we throw away, step2","classification":"BACKGROUND"}]
- Classification: BACKGROUND_OR_WORKLOAD_CONSTRAINT
- Implementation: `model/company.js`, `runtime/investor.js`, `runtime/domain-data.js`, `runtime/commissioning.js`, `engine.js`
- Positive check: Permission/provenance and local purge workflow
- Negative check: Unknown rights/revoked access denied; economic opinions not control inputs
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/governance-v5.js` → PASSED ([raw log](software/governance-v5.log)); `tests/catalog-v5.js` → PASSED ([raw log](software/catalog-v5.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Domain validation, customer approval, lawful datasets and delivery evidence; public examples remain illustrative. Related retained requirements: C06
- Field accepted: **false**.

### H002 — SOURCE_SPECIFIC

The P40 farm-water interface uses roughly 53/28 degrees C, the farmer owns the pump, and independent backup and surplus rejection are required. Preserve electrical versus thermal quantities and design revisions.

- Source: ["https://snowpod.eu/blog/agriculture-intelligence/"]
- Classification: BACKGROUND_OR_WORKLOAD_CONSTRAINT
- Implementation: `model/company.js`, `runtime/investor.js`, `runtime/domain-data.js`, `runtime/commissioning.js`, `engine.js`
- Positive check: P40 heat/farm pump boundary
- Negative check: No pod authority over farm pump/backup
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/integration-model.js` → PASSED ([raw log](software/all.log)); `tests/service.test.js` → PASSED ([raw log](software/all.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Domain validation, customer approval, lawful datasets and delivery evidence; public examples remain illustrative. Related retained requirements: R01|R17
- Field accepted: **false**.

### H003 — SOURCE_SPECIFIC

XS requires a site, power and fibre survey. Its earlier energy estimate differs from later designs; retain quantity, time basis and revision.

- Source: ["https://snowpod.eu/blog/agriculture-intelligence-xs/"]
- Classification: BACKGROUND_OR_WORKLOAD_CONSTRAINT
- Implementation: `model/company.js`, `runtime/investor.js`, `runtime/domain-data.js`, `runtime/commissioning.js`, `engine.js`
- Positive check: Source revision and screening kept separate
- Negative check: Conflicting early energy examples not silently reconciled
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/commissioning-v5.js` → PASSED ([raw log](software/commissioning-v5.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Domain validation, customer approval, lawful datasets and delivery evidence; public examples remain illustrative. Related retained requirements: C01|R01
- Field accepted: **false**.

### H004 — SOURCE_SPECIFIC

XS air heat crosses a 900 mm gap with partial capture and seasonal demand. Independent fan power and local farmer outage notification are described; no measured delivery SLA is supplied.

- Source: ["https://snowpod.eu/blog/the-bambahus/",{"url":"https://snowpod.eu/harvest/","locator":"The heat we throw away, step3","classification":"ENERGY_ACCOUNTING_RATIONALE"},{"url":"https://snowpod.eu/harvest/","locator":"The heat we throw away, step4","classification":"BACKGROUND"},{"url":"https://snowpod.eu/harvest/","locator":"The heat we throw away, step5","classification":"PLANNING_RATIONALE"},{"url":"https://snowpod.eu/harvest/","locator":"The heat we throw away, step6","classification":"CONCEPT_AND_OWNER_BOUNDARY"}]
- Classification: BACKGROUND_OR_WORKLOAD_CONSTRAINT
- Implementation: `model/company.js`, `runtime/investor.js`, `runtime/domain-data.js`, `runtime/commissioning.js`, `engine.js`, `runtime/snow-v6/reporting.js`, `model/scheduling.js`
- Positive check: Partial XS capture, separate fan/backup and synthetic cabinet receipt
- Negative check: No physical heat/alert SLA claimed
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/integration-model.js` → PASSED ([raw log](software/all.log)); `tests/warnings.test.js` → PASSED ([raw log](software/all.log)); `tests/service.test.js` → PASSED ([raw log](software/all.log)); `tests/snow-v62-reporting.js` → PASSED ([raw log](software/snow-v62-reporting.log)); `tests/architecture-v4.js` → PASSED ([raw log](software/architecture-v4.log)); `tests/commissioning-v5.js` → PASSED ([raw log](software/commissioning-v5.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Domain validation, customer approval, lawful datasets and delivery evidence; public examples remain illustrative. Related retained requirements: R01|R12|R17
- Field accepted: **false**.

### H005 — SOURCE_SPECIFIC

Fisheries examples use weekly vessel/site training and overnight packing deadlines. Cold-store and transport data are explicitly absent future inputs. Scripted success figures are not measured product results.

- Source: ["https://snowpod.eu/blog/icelandic-solarpunk/"]
- Classification: BACKGROUND_OR_WORKLOAD_CONSTRAINT
- Implementation: `model/company.js`, `runtime/investor.js`, `runtime/domain-data.js`, `runtime/commissioning.js`, `engine.js`
- Positive check: Enabled fisheries workflows, deadlines and site-owned synthetic records
- Negative check: Two absent-data future workflows stay disabled
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/catalog-v5.js` → PASSED ([raw log](software/catalog-v5.log)); `tests/architecture-v4.js` → PASSED ([raw log](software/architecture-v4.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Domain validation, customer approval, lawful datasets and delivery evidence; public examples remain illustrative. Related retained requirements: C09
- Field accepted: **false**.

### H006 — SOURCE_SPECIFIC

All twelve architecture sections are mapped to A01–A10 and the existing R requirements.

- Source: ["https://snowpod.eu/blog/lessons-from-life-on-earth/"]
- Classification: BACKGROUND_OR_WORKLOAD_CONSTRAINT
- Implementation: `model/company.js`, `runtime/investor.js`, `runtime/domain-data.js`, `runtime/commissioning.js`, `engine.js`
- Positive check: All12 architecture sections mapped
- Negative check: Mapping consistency does not establish operational acceptance
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/traceability.js` → PASSED ([raw log](software/all.log)); `tests/snow-v62-traceability.js` → PASSED ([raw log](software/snow-v62-traceability.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Domain validation, customer approval, lawful datasets and delivery evidence; public examples remain illustrative. Related retained requirements: A01|A02|A03|A04|A05|A06|A07|A08|A09|A10
- Field accepted: **false**.

### H007 — SOURCE_SPECIFIC

Six care workflows retrain from their own ward data. Patient data stays in Iceland, which is stricter than EEA. Medical-device ambitions do not prove validation or authorize clinical actuation.

- Source: ["https://snowpod.eu/blog/applied-robotics/"]
- Classification: BACKGROUND_OR_WORKLOAD_CONSTRAINT
- Implementation: `model/company.js`, `runtime/investor.js`, `runtime/domain-data.js`, `runtime/commissioning.js`, `engine.js`
- Positive check: Six care workflows require Iceland/locality in fixture policy
- Negative check: EEA outside Iceland, unapproved release and autonomous clinical action excluded
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/company.js` → PASSED ([raw log](software/all.log)); `tests/catalog-v5.js` → PASSED ([raw log](software/catalog-v5.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Domain validation, customer approval, lawful datasets and delivery evidence; public examples remain illustrative. Related retained requirements: C10
- Field accepted: **false**.

### H008 — SOURCE_SPECIFIC

Seventeen mine workflows use mine-owned records and return models before the morning shift. Hot-climate mines use the liquid pod. Spare hours require explicit contract rights. Coal-mine robot certification is expressly absent; hazardous plant controls remain excluded.

- Source: ["https://snowpod.eu/blog/applied-ai-to-africas-mines/"]
- Classification: BACKGROUND_OR_WORKLOAD_CONSTRAINT
- Implementation: `model/company.js`, `runtime/investor.js`, `runtime/domain-data.js`, `runtime/commissioning.js`, `engine.js`
- Positive check: Separate mine sites/deadlines/entitlements and15enabled workflows
- Negative check: Cross-mine data, unconsented spare capacity and hazardous-control workflows denied
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/company.js` → PASSED ([raw log](software/all.log)); `tests/catalog-v5.js` → PASSED ([raw log](software/catalog-v5.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Domain validation, customer approval, lawful datasets and delivery evidence; public examples remain illustrative. Related retained requirements: C11 Mine article note63 describes locally owned water-heater hygiene/temperature protection; it is a physical mine hot-water boundary, not a Nexus heater command or generic P40 cap. Qualified design and commissioning remain required.
- Field accepted: **false**.

### H009 — SOURCE_SPECIFIC

Five local clinic workflows use overnight model delivery and recurrent local training on XS. Other customers may use spare hours only with explicit entitlement. Illustrative performance is not clinical validation.

- Source: ["https://snowpod.eu/blog/applied-ai-in-a-vet-clinic/"]
- Classification: BACKGROUND_OR_WORKLOAD_CONSTRAINT
- Implementation: `model/company.js`, `runtime/investor.js`, `runtime/domain-data.js`, `runtime/commissioning.js`, `engine.js`
- Positive check: Five clinic workflows with local recurrent lifecycle
- Negative check: Unapproved spare use, cross-site records and autonomous clinical release excluded
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/company.js` → PASSED ([raw log](software/all.log)); `tests/catalog-v5.js` → PASSED ([raw log](software/catalog-v5.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Domain validation, customer approval, lawful datasets and delivery evidence; public examples remain illustrative. Related retained requirements: C10
- Field accepted: **false**.

### ALARM-grid-lost — XS,P40

[{"id": "supply-absent", "predicate": {"point": "pm01_supply_live", "op": "eq", "value": false}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for grid-lost; priority 1.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-incomer-trip — XS,P40

[{"id": "incomer-status", "predicate": {"point": "incomer_trip", "op": "eq", "value": true}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for incomer-trip; priority 1.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-inlet-hot — XS

[{"id": "above-32", "predicate": {"point": "rack_inlet_c", "op": "gt", "value": 32}, "observationKind": "RAW_NUMERIC_PREDICATE"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for inlet-hot; priority 1.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-inlet-cold — XS

[{"id": "below-10", "predicate": {"point": "rack_inlet_c", "op": "lt", "value": 10}, "observationKind": "RAW_NUMERIC_PREDICATE"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for inlet-cold; priority 1.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-sustained-low-air — XS

[{"id": "below-demand-over-15s", "predicate": {"timer": "lowAir", "op": "gt", "seconds": 15}, "observationKind": "RAW_NUMERIC_PREDICATE"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for sustained-low-air; priority 1.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-supply-fan-failed — XS

[{"id": "failed-status", "predicate": {"point": "supply_fan_failed", "op": "eq", "value": true}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for supply-fan-failed; priority 1.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-feed-lost — XS,P40

[{"id": "feed-down-with-meter-live", "predicate": {"all": [{"point": "pm01_supply_live", "op": "eq", "value": true}, {"any": [{"point": "busway_a_live", "op": "eq", "value": false}, {"point": "busway_b_live", "op": "eq", "value": false}]}]}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for feed-lost; priority 1.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-ups-prolonged — XS,P40

[{"id": "battery-at-least-120s", "predicate": {"timer": "upsBattery", "op": "gte", "seconds": 120}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for ups-prolonged; priority 1.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-ups-output-off — XS,P40

[{"id": "output-off", "predicate": {"point": "ups_output_live", "op": "eq", "value": false}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for ups-output-off; priority 1.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-server-trip — XS,P40

[{"id": "trip-reported", "predicate": {"point": "server_trip", "op": "eq", "value": true}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for server-trip; priority 1.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-room-hot — P40

[{"id": "above-32", "predicate": {"point": "server_room_c", "op": "gt", "value": 32}, "observationKind": "RAW_NUMERIC_PREDICATE"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for room-hot; priority 1.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-coolant-hot — P40

[{"id": "above-55", "predicate": {"point": "tcs_supply_c", "op": "gt", "value": 55}, "observationKind": "RAW_NUMERIC_PREDICATE"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for coolant-hot; priority 1.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-coolant-flow-or-level — P40

[{"id": "flow-zero", "predicate": {"point": "coolant_flow_l_min", "op": "eq", "value": 0}, "observationKind": "RAW_NUMERIC_PREDICATE"}, {"id": "low-level", "predicate": {"point": "coolant_low", "op": "eq", "value": true}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for coolant-flow-or-level; priority 1.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-glycol-flow — P40

[{"id": "flow-zero", "predicate": {"point": "glycol_flow_l_min", "op": "eq", "value": 0}, "observationKind": "RAW_NUMERIC_PREDICATE"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for glycol-flow; priority 1.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-bms-unavailable — XS,P40

[{"id": "bms-unavailable", "predicate": {"point": "bms_available", "op": "eq", "value": false}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for bms-unavailable; priority 1.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-transformer-overload — XS,P40

[{"id": "above-100", "predicate": {"point": "transformer_load_pct", "op": "gt", "value": 100}, "observationKind": "RAW_NUMERIC_PREDICATE"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for transformer-overload; priority 1.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-no-protective-earth — XS,P40

[{"id": "earth-status", "predicate": {"point": "protective_earth_present", "op": "eq", "value": false}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for no-protective-earth; priority 1.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-touch-hazard — XS,P40

[{"id": "local-hazard-status", "predicate": {"point": "touch_hazard", "op": "eq", "value": true}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for touch-hazard; priority 1.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-intrusion — XS,P40

[{"id": "armed-and-triggered", "predicate": {"all": [{"point": "intrusion_armed", "op": "eq", "value": true}, {"point": "intrusion_triggered", "op": "eq", "value": true}]}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for intrusion; priority 1.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-fire-escalation — XS,P40

[{"id": "alarm", "predicate": {"point": "fire_alarm", "op": "eq", "value": true}, "observationKind": "REPORTED_LOCAL_STATUS"}, {"id": "confirmed", "predicate": {"point": "fire_confirmed", "op": "eq", "value": true}, "observationKind": "REPORTED_LOCAL_STATUS"}, {"id": "released", "predicate": {"point": "gas_released", "op": "eq", "value": true}, "observationKind": "REPORTED_LOCAL_STATUS"}, {"id": "asd-fire1", "predicate": {"point": "asd_level", "op": "eq", "value": "FIRE1"}, "observationKind": "REPORTED_LOCAL_STATUS"}, {"id": "asd-fire2", "predicate": {"point": "asd_level", "op": "eq", "value": "FIRE2"}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"},{"url":"https://power.snowpod.eu/","article":"path-11-fire","role":"ASD single-device fire evidence"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for fire-escalation; priority 1.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-suppression-depleted — XS,P40

[{"id": "cylinder-discharged", "predicate": {"point": "suppression_cylinder_discharged", "op": "eq", "value": true}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for suppression-depleted; priority 1.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-branch-trip — XS,P40

[{"id": "branch-status", "predicate": {"point": "branch_trip", "op": "eq", "value": true}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for branch-trip; priority 2.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-inlet-warning — XS

[{"id": "above-30", "predicate": {"point": "rack_inlet_c", "op": "gt", "value": 30}, "observationKind": "RAW_NUMERIC_PREDICATE"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for inlet-warning; priority 2.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-fan-signal — XS

[{"id": "power-without-signal", "predicate": {"all": [{"point": "fan_powered", "op": "eq", "value": true}, {"point": "fan_speed_signal_present", "op": "eq", "value": false}]}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for fan-signal; priority 2.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-ups-initial — XS,P40

[{"id": "battery-before-120s", "predicate": {"timer": "upsBattery", "op": "lt", "seconds": 120}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for ups-initial; priority 2.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-ups-bypass — XS,P40

[{"id": "bypass-status", "predicate": {"point": "ups_bypass", "op": "eq", "value": true}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for ups-bypass; priority 2.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-server-capped — XS,P40

[{"id": "nonzero-cap-count", "predicate": {"point": "servers_capped_count", "op": "gt", "value": 0}, "observationKind": "RAW_NUMERIC_PREDICATE"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for server-capped; priority 2.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-thermal-warning — XS,P40

[{"id": "inlet-above-30", "predicate": {"point": "rack_inlet_c", "op": "gt", "value": 30}, "observationKind": "RAW_NUMERIC_PREDICATE", "profiles": ["XS"]}, {"id": "room-above-29", "predicate": {"point": "server_room_c", "op": "gt", "value": 29}, "observationKind": "RAW_NUMERIC_PREDICATE", "profiles": ["P40"]}, {"id": "tcs-above-50", "predicate": {"point": "tcs_supply_c", "op": "gt", "value": 50}, "observationKind": "RAW_NUMERIC_PREDICATE", "profiles": ["P40"]}, {"id": "glycol-above-27", "predicate": {"point": "glycol_supply_c", "op": "gt", "value": 27}, "observationKind": "RAW_NUMERIC_PREDICATE", "profiles": ["P40"]}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for thermal-warning; priority 2.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-liquid-redundancy — P40

[{"id": "one-cdu", "predicate": {"point": "cdus_running", "op": "eq", "value": 1}, "observationKind": "RAW_NUMERIC_PREDICATE"}, {"id": "cdu-pump-fault", "predicate": {"point": "cdu_pump_fault", "op": "eq", "value": true}, "observationKind": "REPORTED_LOCAL_STATUS"}, {"id": "irc-failed", "predicate": {"point": "ircs_failed", "op": "gt", "value": 0}, "observationKind": "RAW_NUMERIC_PREDICATE"}, {"id": "one-glycol-pump", "predicate": {"point": "glycol_pumps_running", "op": "eq", "value": 1}, "observationKind": "RAW_NUMERIC_PREDICATE"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for liquid-redundancy; priority 2.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-dry-cooler-fault — P40

[{"id": "fans-failed", "predicate": {"point": "dry_cooler_fans_failed", "op": "eq", "value": true}, "observationKind": "REPORTED_LOCAL_STATUS"}, {"id": "no-power", "predicate": {"point": "dry_cooler_powered", "op": "eq", "value": false}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for dry-cooler-fault; priority 2.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-pcp-unavailable — P40

[{"id": "pcp-dead", "predicate": {"point": "pcp_available", "op": "eq", "value": false}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for pcp-unavailable; priority 2.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-server-single-feed — XS,P40

[{"id": "server-feed-status", "predicate": {"point": "server_single_feed", "op": "eq", "value": true}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for server-single-feed; priority 2.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-pdu-current — XS,P40

[{"id": "above-25-6", "predicate": {"point": "pdu_phase_max_a", "op": "gt", "value": 25.6}, "observationKind": "RAW_NUMERIC_PREDICATE"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for pdu-current; priority 2.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-blocked-intake — XS

[{"id": "at-least-150", "predicate": {"point": "intake_dp_pa", "op": "gte", "value": 150}, "observationKind": "RAW_NUMERIC_PREDICATE"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for blocked-intake; priority 2.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-ash-mode — XS

[{"id": "local-ash-mode", "predicate": {"point": "ash_mode", "op": "eq", "value": true}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for ash-mode; priority 2.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-controller-battery — XS,P40

[{"id": "bms-battery", "predicate": {"point": "bms_on_battery", "op": "eq", "value": true}, "observationKind": "REPORTED_LOCAL_STATUS"}, {"id": "facp-battery", "predicate": {"point": "fire_panel_on_battery", "op": "eq", "value": true}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for controller-battery; priority 2.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-transformer-warning — XS,P40

[{"id": "above-80", "predicate": {"point": "transformer_load_pct", "op": "gt", "value": 80}, "observationKind": "RAW_NUMERIC_PREDICATE"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for transformer-warning; priority 2.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-fire-panel-absent — XS,P40

[{"id": "panel-absent", "predicate": {"point": "fire_panel_present", "op": "eq", "value": false}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for fire-panel-absent; priority 2.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-smoke-prealarm — XS,P40

[{"id": "asd-alert", "predicate": {"point": "asd_level", "op": "eq", "value": "ALERT"}, "observationKind": "REPORTED_LOCAL_STATUS"}, {"id": "asd-action", "predicate": {"point": "asd_level", "op": "eq", "value": "ACTION"}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for smoke-prealarm; priority 2.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-storm — XS

[{"id": "local-storm-mode", "predicate": {"point": "storm_mode", "op": "eq", "value": true}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for storm; priority 3.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-cellular — XS,P40

[{"id": "4g-reporting", "predicate": {"all": [{"point": "wan_fibre_available", "op": "eq", "value": false}, {"point": "noc_reporting_transport", "op": "eq", "value": "4G"}]}, "observationKind": "REPORTED_LOCAL_STATUS"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for cellular; priority 3.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-source-offline — XS,P40

[{"id": "source-down", "predicate": {"point": "source_offline_count", "op": "gt", "value": 0}, "observationKind": "RAW_NUMERIC_PREDICATE"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"field-alarms","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for source-offline; priority 3.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### ALARM-irc-unavailable — P40

[{"id": "all-ircs-failed", "predicate": {"point": "ircs_failed", "op": "eq", "value": 3}, "observationKind": "RAW_NUMERIC_PREDICATE"}, {"id": "no-irc-running", "predicate": {"point": "ircs_running", "op": "eq", "value": 0}, "observationKind": "RAW_NUMERIC_PREDICATE"}]

- Source: [{"url":"https://power.snowpod.eu/","article":"p40-05-air","reviewedAt":"2026-12-07","basis":"PUBLIC_EDUCATIONAL_MANUAL"}]
- Classification: ALARM_PREDICATE
- Implementation: `runtime/snow-v6/alarm-observations.js`, `runtime/snow-v6/alarm-source-catalog.json`, `runtime/snow-v6/alarms.js`
- Positive check: Positive predicate and grouped-clause cases for irc-unavailable; priority 1.
- Negative check: Inactive predicate and missing/stale/invalid evidence for this row; numeric boundaries and wrong-profile rejection where applicable. Shared evaluator tests cover conflicting/late captures. Separate integration tests enforce latches only for the documented severe-indication set, not every alarm.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/snow-v62-alarms.js` → PASSED ([raw log](software/snow-v62-alarms.log)); `tests/snow-v62-alarm-integration.js` → PASSED ([raw log](software/snow-v62-alarm-integration.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved CTL-601/OEM mapping, polarity, member inventory, calibration, clear/latch semantics and physical evidence; declared maxAge is fixture policy.
- Field accepted: **false**.

### R01 — Original V5 synthetic fleet/company profiles

Pod family and sink model

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `engine.js`, `runtime/devices.js`
- Positive check: Existing acceptance and specialist regression retained.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/integration-model.js` → PASSED ([raw log](software/all.log)); `tests/points.test.js` → PASSED ([raw log](software/all.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Approved XS revision, as-built air/liquid/optional chemical sink design, measured capture and rejection. No chemical-storage design invented.
- Field accepted: **false**.

### R02 — Original V5 synthetic fleet/company profiles

Point registry and read connectors

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `runtime/devices.js`, `runtime/connectors.js`, `runtime/modbus.js`, `runtime/device-bench.js`, `runtime/edge.js`
- Positive check: 35 registered bindings now use actual read-only TCP Modbus and HTTP Redfish fixture transport in gateway capture; 134 total synthetic inventory retained.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/points.test.js` → PASSED ([raw log](software/all.log)); `tests/modbus.js` → PASSED ([raw log](software/all.log)); `tests/device-bench-v5.js` → PASSED ([raw log](software/device-bench-v5.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Actual OEM maps, calibration, instrument wiring, approved installed devices and remaining protocol-specific field adapters (OPC UA/BACnet/MQTT/SNMP/DCGM) still required.
- Field accepted: **false**.

### R03 — Original V5 synthetic fleet/company profiles

Independent local protection

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `runtime/edge.js`, `runtime/worker.js`, `runtime/workset-compute.js`
- Positive check: Existing acceptance and specialist regression retained.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/edge.test.js` → PASSED ([raw log](software/all.log)); `tests/workset-compute.js` → PASSED ([raw log](software/workset-compute.log)); `tests/investor-fleet.js` → PASSED ([raw log](software/investor-fleet.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Simulated latch and local CPU shutdown; actual independent PLC, interlocks and hardware-in-loop tests required.
- Field accepted: **false**.

### R04 — Original V5 synthetic fleet/company profiles

Heat-aware and forecast placement

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `engine.js`, `model/scheduling.js`
- Positive check: Existing acceptance and specialist regression retained.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/integration-model.js` → PASSED ([raw log](software/all.log)); `tests/scheduling.js` → PASSED ([raw log](software/all.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Calibrated weather and demand forecasting, actual workload traces and optimization evaluation.
- Field accepted: **false**.

### R05 — Original V5 synthetic fleet/company profiles

Hierarchical electricity constraints

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `model/scheduling.js`, `engine.js`
- Positive check: Existing acceptance and specialist regression retained.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/scheduling.js` → PASSED ([raw log](software/all.log)); `tests/integration-model.js` → PASSED ([raw log](software/all.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Actual contracted capacities, external loads, protection study, shared-inventory reservation concurrency at scale.
- Field accepted: **false**.

### R06 — Original V5 synthetic fleet/company profiles

Dedicated tenancy and workload mobility

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `runtime/dispatch.js`, `runtime/investor.js`, `model/scheduling.js`, `runtime/compute-provider.js`, `runtime/cuda-train.py`
- Positive check: Host-backed shared CPU admission, dedicated/colocation reservation accounting and optional explicitly selected CUDA training provider; existing fenced fleet worksets preserved.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/dispatch.js` → PASSED ([raw log](software/all.log)); `tests/architecture-v4.js` → PASSED ([raw log](software/architecture-v4.log)); `tests/compute-provider-v5.js` → PASSED ([raw log](software/compute-provider-v5.log)); `tests/investor-fleet.js` → PASSED ([raw log](software/investor-fleet.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Actual GPU execution on a selected physical GPU is not CI-tested. Production GPU inventory, scheduler integration across real pods, customer rights, checkpoint mobility and geographic isolation remain.
- Field accepted: **false**.

### R07 — Original V5 synthetic fleet/company profiles

Heat buffer and backup

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `engine.js`
- Positive check: Existing acceptance and specialist regression retained.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/run.js` → PASSED ([raw log](software/all.log)); `tests/integration-model.js` → PASSED ([raw log](software/all.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Physical storage, heat-transfer losses, backup source, calibration and qualified operating bounds.
- Field accepted: **false**.

### R08 — Original V5 synthetic fleet/company profiles

Official hazard intake and exercise

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `runtime/hazards.js`, `model/exposure.js`, `runtime/commissioning.js`, `investor-ui.js`
- Positive check: Signed hazard footprint plus site-survey import, coordinate-frame and validity checks, review-only dependency intersection.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/hazards.test.js` → PASSED ([raw log](software/all.log)); `tests/exposure.js` → PASSED ([raw log](software/all.log)); `tests/commissioning-v5.js` → PASSED ([raw log](software/commissioning-v5.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Authoritative Snow site geometry, source agreements, official regional hazard data and approved ongoing response process remain; no field actuation from import.
- Field accepted: **false**.

### R09 — Original V5 synthetic fleet/company profiles

Volcanic exposure and cooling protection

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `runtime/edge.js`, `model/exposure.js`, `engine.js`
- Positive check: Existing acceptance and specialist regression retained.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/edge.test.js` → PASSED ([raw log](software/all.log)); `tests/exposure.js` → PASSED ([raw log](software/all.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Actual ash filtration and validated shutdown, cooling and restart procedures.
- Field accepted: **false**.

### R10 — Original V5 synthetic fleet/company profiles

Correlated grid, fibre and geographic failures

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `model/network.js`, `model/exposure.js`
- Positive check: Existing acceptance and specialist regression retained.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/network.js` → PASSED ([raw log](software/all.log)); `tests/exposure.js` → PASSED ([raw log](software/all.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Surveyed routes, electrical dependencies and authoritative geographic coverage.
- Field accepted: **false**.

### R11 — Original V5 synthetic fleet/company profiles

Authenticated communications and intent protocol

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `runtime/mtls.js`, `runtime/protocol.js`, `runtime/regional-protocol.js`
- Positive check: Existing acceptance and specialist regression retained.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/mtls.js` → PASSED ([raw log](software/all.log)); `tests/dispatch.js` → PASSED ([raw log](software/all.log)); `tests/architecture-v4.js` → PASSED ([raw log](software/architecture-v4.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Real deployment trust anchors, enrollment/revocation/rotation, remote service transport and broker or equivalent commissioning. V4 regional signing is local IPC.
- Field accepted: **false**.

### R12 — Original V5 synthetic fleet/company profiles

Warning delivery and acknowledgment

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `runtime/warnings.js`, `runtime/edge.js`
- Positive check: Existing acceptance and specialist regression retained.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/warnings.test.js` → PASSED ([raw log](software/all.log)); `tests/browser.js` → PASSED ([raw log](software/browser.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed. Current Chromium runs verify only the fixture rendering/layout assertions named in their logs; no operator approval, accessibility audit or hardware certification is implied.
- Remaining gap: Real notification recipients, consent, escalation channels, delivery drill and site policy.
- Field accepted: **false**.

### R13 — Original V5 synthetic fleet/company profiles

Controlled recovery

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `runtime/edge.js`, `runtime/demo.js`, `engine.js`, `runtime/server.js`, `docs/snow-v63-shutdown-contract.md`
- Positive check: Existing controlled-recovery assertions retained. The gateway process test waits at most3seconds for same-boot central telemetry at or after the acknowledged local sequence before checking the unchanged heat/trip assertions. The real HTTP shutdown regression completes an admitted request, rejects a subsequent GET or POST on the same connection with503 and Connection:close, awaits actual socket/service closure, verifies listener refusal and lock release, and reopens the unchanged persisted state.
- Negative check: Original strict negative-path assertions are preserved and rerun. Missing, stale, wrong-boot, old-sequence or wrong-value observation cannot satisfy the bounded delivery wait; field acceptance remains false. A retained keep-alive socket must not admit new observations or commands after shutdown begins; partial browser PASS messages cannot establish suite completion. Browser cleanup retains and awaits the original demo-close promise.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/edge-process.test.js` → PASSED ([raw log](software/all.log)); `tests/investor-launcher.js` → PASSED ([raw log](software/investor-launcher.log)); `tests/browser.js` → PASSED ([raw log](software/browser.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed. Current Chromium runs verify only the fixture rendering/layout assertions named in their logs; no operator approval, accessibility audit or hardware certification is implied.
- Remaining gap: Qualified inspections and local reset rights, measured restart sequence.
- Field accepted: **false**.

### R14 — Original V5 synthetic fleet/company profiles

Control-plane failure, persistence, restore

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `runtime/store.js`, `runtime/investor.js`, `runtime/backup.js`, `runtime/state-lock.js`, `runtime/fleet-ha.js`, `runtime/fleet-backup.js`, `runtime/demo.js`
- Positive check: Exclusive fleet supervisor/DB locks, offline complete five-gateway backup/restore and opt-in automatic recovery of a killed local central process.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/service.test.js` → PASSED ([raw log](software/all.log)); `tests/investor-fleet.js` → PASSED ([raw log](software/investor-fleet.log)); `tests/architecture-v4.js` → PASSED ([raw log](software/architecture-v4.log)); `tests/fleet-ha-v5.js` → PASSED ([raw log](software/fleet-ha-v5.log)); `tests/energy-fleet-backup-v5.js` → PASSED ([raw log](software/energy-fleet-backup-v5.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Same-host supervised restart is not replicated cross-host HA or distributed quorum. Independent disaster recovery sites, replication, key recovery and operational drills remain.
- Field accepted: **false**.

### R15 — Original V5 synthetic fleet/company profiles

Energy and useful-heat evidence

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `engine.js`, `runtime/fleet-history.js`, `runtime/energy-ledger.js`, `runtime/store.js`
- Positive check: Transactional, digest-checked modeled kWh ledger records each committed model tick exactly once; generation and demand conservation verified.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/integration-model.js` → PASSED ([raw log](software/all.log)); `tests/architecture-v4.js` → PASSED ([raw log](software/architecture-v4.log)); `tests/energy-fleet-backup-v5.js` → PASSED ([raw log](software/energy-fleet-backup-v5.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Measured electrical and thermal meters, calibration, verified boundary/loss model and real signed settlement evidence remain.
- Field accepted: **false**.

### R16 — Original V5 synthetic fleet/company profiles

Security, governance and recoverability

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `runtime/investor.js`, `runtime/regional-protocol.js`, `runtime/backup.js`, `runtime/state-lock.js`, `runtime/local-access.js`, `runtime/evidence-signing.js`, `runtime/regional-tls.js`
- Positive check: Offline local token rotation and revocation, strict credential roster, signed local audit checkpoints and local data purge approval, mTLS regional transport.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/mtls.js` → PASSED ([raw log](software/all.log)); `tests/architecture-v4.js` → PASSED ([raw log](software/architecture-v4.log)); `tests/governance-v5.js` → PASSED ([raw log](software/governance-v5.log)); `tests/catalog-v5.js` → PASSED ([raw log](software/catalog-v5.log)); `tests/regional-tls-v5.js` → PASSED ([raw log](software/regional-tls-v5.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Production IAM, service key rotation/revocation, per-tenant OS isolation, external audit anchor custody and independent security/privacy/safety assessments remain.
- Field accepted: **false**.

### R17 — Original V5 synthetic fleet/company profiles

Farm autonomy and independent heat

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `runtime/devices.js`, `runtime/edge.js`, `engine.js`
- Positive check: Existing acceptance and specialist regression retained.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/edge.test.js` → PASSED ([raw log](software/all.log)); `tests/integration-model.js` → PASSED ([raw log](software/all.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Real interfaces, farmer permissions, backup and measured heat acceptance.
- Field accepted: **false**.

### R18 — Original V5 synthetic fleet/company profiles

Fleet scale

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `model/scheduling.js`, `runtime/demo.js`, `tests/fleet-load-v5.js`
- Positive check: Actual HTTP/SQLite load test: five authorized simulated gateway identities, 500 accepted telemetry writes and 1,024 reads across 32 concurrent reader loops.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/scheduling.js` → PASSED ([raw log](software/all.log)); `tests/investor-fleet.js` → PASSED ([raw log](software/investor-fleet.log)); `tests/fleet-load-v5.js` → PASSED ([raw log](software/fleet-load-v5.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Not a sustained 1,000-gateway or geographically distributed test. Scale, network failure, DB contention and field workload performance need appropriate deployed infrastructure.
- Field accepted: **false**.

### R19 — Original V5 synthetic fleet/company profiles

Operator and investor views

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `index.html`, `investor.html`, `investor-ui.js`, `runtime/snow-v6/report-viewer.js`
- Positive check: Existing operator/investor browser acceptance suites retained; new self-contained V6.2 report generation, source labeling and escaping are checked separately. Actual generated-report Chromium smoke checks desktop/mobile body width, all sensor and requirement labels, priority text/symbols and missing accounting boundaries, with no scripts, external requests or operational controls.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; still open.
- Tests and raw results: `tests/browser.js` → PASSED ([raw log](software/browser.log)); `tests/investor-browser.py` → PASSED ([raw log](software/investor-browser.log)); `tests/snow-v62-viewer.js` → PASSED ([raw log](software/snow-v62-viewer.log)); `tests/snow-v62-viewer-browser.js` → PASSED ([raw log](software/viewer-browser.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed. Current Chromium runs verify only the fixture rendering/layout assertions named in their logs; no operator approval, accessibility audit or hardware certification is implied.
- Remaining gap: Earlier local browser attempts were blocked by unavailable Chromium. The current verifier executes both preserved UI suites and the new generated-report desktop/mobile smoke check; only its actual results establish browser verification. Field usability, accessibility and operational role acceptance remain required.
- Field accepted: **false**.

### R20 — Original V5 synthetic fleet/company profiles

Authorized engineering and field acceptance

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `docs/source-register.md`, `docs/decisions.md`, `runtime/commissioning.js`, `investor-ui.js`
- Positive check: Executable private signed dossier gate: 19 categories, scope/role/hash/signature/expiry checks, explicit missing/invalid states, review-only output.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; still open.
- Tests and raw results: `tests/traceability.js` → PASSED ([raw log](software/all.log)); `tests/commissioning-v5.js` → PASSED ([raw log](software/commissioning-v5.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Actual restricted specifications, native electrical export, approved OEM maps, site evidence, qualified field and commissioning approval remain unavailable. No generated fixture may close this gate.
- Field accepted: **false**.

### C01 — Original V5 synthetic fleet/company profiles

Host intake

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `runtime/investor.js`
- Positive check: Existing acceptance and specialist regression retained.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/investor.js` → PASSED ([raw log](software/investor.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Real survey, consent, approved heat and power infrastructure, commercial terms.
- Field accepted: **false**.

### C02 — Original V5 synthetic fleet/company profiles

Reservation and contract lifecycle

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `runtime/investor.js`
- Positive check: Existing acceptance and specialist regression retained.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/investor.js` → PASSED ([raw log](software/investor.log)); `tests/architecture-v4.js` → PASSED ([raw log](software/architecture-v4.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Local nonbinding and illustrative contracts only; real agreements, legal terms and activation.
- Field accepted: **false**.

### C03 — Original V5 synthetic fleet/company profiles

Dedicated and colocated capacity

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `runtime/investor.js`, `model/company.js`, `runtime/compute-provider.js`
- Positive check: Shared actual local host capacity, idle dedicated/colocation reservation accounting, optional CUDA selection and explicit GPU inventory parsing.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/company.js` → PASSED ([raw log](software/all.log)); `tests/architecture-v4.js` → PASSED ([raw log](software/architecture-v4.log)); `tests/compute-provider-v5.js` → PASSED ([raw log](software/compute-provider-v5.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Whole-GPU-server contracts, approved inventory and actual fleet scheduler/GPU resource reservation and mobility remain.
- Field accepted: **false**.

### C04 — Original V5 synthetic fleet/company profiles

Regional federation and locality

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `runtime/investor.js`, `runtime/regional-protocol.js`, `runtime/regional-tls.js`, `runtime/investor-worker.js`
- Positive check: Seven regional subprocesses can accept actual mutually authenticated TLS 1.3 network requests with distinct pinned site/controller certificates and persisted signed command fences.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/investor-fleet.js` → PASSED ([raw log](software/investor-fleet.log)); `tests/architecture-v4.js` → PASSED ([raw log](software/architecture-v4.log)); `tests/regional-tls-v5.js` → PASSED ([raw log](software/regional-tls-v5.log)); `tests/catalog-v5.js` → PASSED ([raw log](software/catalog-v5.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Loopback only; geographic deployment, independent regional storage/IAM and cross-host networking and leases are not established.
- Field accepted: **false**.

### C05 — Original V5 synthetic fleet/company profiles

On-demand, budget and partner channels

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `runtime/investor.js`, `runtime/evidence-signing.js`
- Positive check: Durable operator-authorized partner registry, scoped/expiring entitlements, revocation, local signed tenant usage statements.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/investor.js` → PASSED ([raw log](software/investor.log)); `tests/architecture-v4.js` → PASSED ([raw log](software/architecture-v4.log)); `tests/governance-v5.js` → PASSED ([raw log](software/governance-v5.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Actual marketplace/partner integration, signed commercial agreements, GPU billing, invoicing/payment and finance/legal review remain.
- Field accepted: **false**.

### C06 — Original V5 synthetic fleet/company profiles

Dataset provenance and rights

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `runtime/site-data.js`, `runtime/investor-worker.js`, `runtime/investor.js`, `runtime/domain-data.js`
- Positive check: Profile-specific local generated dataset adapters and signed manifests; distinct owner/approver purge with actual local file deletion and active/rollback guards.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/architecture-v4.js` → PASSED ([raw log](software/architecture-v4.log)); `tests/catalog-v5.js` → PASSED ([raw log](software/catalog-v5.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Actual licensed source datasets and domain ingestion, tenant isolation, retention policies, legal deletion (including backups/replicas) and residency proof remain.
- Field accepted: **false**.

### C07 — Original V5 synthetic fleet/company profiles

Recurring training and deadlines

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `runtime/calendar.js`, `runtime/investor.js`
- Positive check: Existing acceptance and specialist regression retained.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/investor.js` → PASSED ([raw log](software/investor.log)); `tests/architecture-v4.js` → PASSED ([raw log](software/architecture-v4.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Interval and IANA schedules, missed windows and pause/resume; actual workload deadlines and GPU placement/economics remain.
- Field accepted: **false**.

### C08 — Original V5 synthetic fleet/company profiles

Governed model delivery

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `runtime/investor-worker.js`, `runtime/investor.js`, `runtime/regional-protocol.js`
- Positive check: Existing acceptance and specialist regression retained.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/investor.js` → PASSED ([raw log](software/investor.log)); `tests/architecture-v4.js` → PASSED ([raw log](software/architecture-v4.log)); `tests/investor-browser.py` → PASSED ([raw log](software/investor-browser.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed. Current Chromium runs verify only the fixture rendering/layout assertions named in their logs; no operator approval, accessibility audit or hardware certification is implied.
- Remaining gap: Actual generic CPU learning on generated data, held-out checks, signed delivery and rollback; real domain models, artifact attestation, independent validation, drift and customer deployment.
- Field accepted: **false**.

### C09 — Original V5 synthetic fleet/company profiles

Fisheries profiles

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `model/company.js`, `runtime/investor-showcase.js`, `runtime/domain-data.js`
- Positive check: All five enabled fisheries profiles execute training, held-out checks, approved delivery and inference using distinct synthetic numerical adapters. Two data-dependent profiles remain disabled.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/company.js` → PASSED ([raw log](software/all.log)); `tests/investor-fleet.js` → PASSED ([raw log](software/investor-fleet.log)); `tests/catalog-v5.js` → PASSED ([raw log](software/catalog-v5.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Actual vessel/plant/salmon sensors and authorized media, validated sector models and operational review remain.
- Field accepted: **false**.

### C10 — Original V5 synthetic fleet/company profiles

Care and veterinary profiles

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `model/company.js`, `runtime/investor-showcase.js`, `runtime/domain-data.js`
- Positive check: All six care and five veterinary profiles execute the generic learning lifecycle on distinct fictional features; no diagnosis or treatment automation.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/company.js` → PASSED ([raw log](software/all.log)); `tests/investor-fleet.js` → PASSED ([raw log](software/investor-fleet.log)); `tests/catalog-v5.js` → PASSED ([raw log](software/catalog-v5.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Authorized care/veterinary datasets, appropriate clinical/domain models, privacy, device approval, clinical validation and human controls remain.
- Field accepted: **false**.

### C11 — Original V5 synthetic fleet/company profiles

Mine profiles and site heat

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `model/company.js`, `runtime/investor-showcase.js`, `runtime/domain-data.js`
- Positive check: All fifteen enabled mine profiles execute local synthetic pipelines across three separately scoped logical mine sites. Two hazardous-control profiles stay disabled.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/company.js` → PASSED ([raw log](software/all.log)); `tests/investor-fleet.js` → PASSED ([raw log](software/investor-fleet.log)); `tests/catalog-v5.js` → PASSED ([raw log](software/catalog-v5.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Actual site-specific data, domain validation, safe qualified mine integration and calibrated thermal/heat design remain. No autonomous hazardous operations.
- Field accepted: **false**.

### C12 — Original V5 synthetic fleet/company profiles

Community compute

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `model/company.js`, `runtime/investor-showcase.js`, `runtime/domain-data.js`
- Positive check: All four community profiles execute the generic learning lifecycle using distinct fictional feature adapters.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/company.js` → PASSED ([raw log](software/all.log)); `tests/investor-fleet.js` → PASSED ([raw log](software/investor-fleet.log)); `tests/catalog-v5.js` → PASSED ([raw log](software/catalog-v5.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Local community consent, actual data, energy, language and domain-specific evaluation remain.
- Field accepted: **false**.

### C13 — Original V5 synthetic fleet/company profiles

Electrical design interoperability

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `runtime/investor.js`, `runtime/commissioning.js`
- Positive check: Typed neutral V2 circuit review includes voltage, phase count, capacity/reserve and source-digest matching against signed supplied export evidence; review only.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/investor.js` → PASSED ([raw log](software/investor.log)); `tests/commissioning-v5.js` → PASSED ([raw log](software/commissioning-v5.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Native Snow Power export syntax/schema still unavailable; no native parser or protection study/field control claim.
- Field accepted: **false**.

### C14 — Original V5 synthetic fleet/company profiles

Operational transparency and metering

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `runtime/fleet-history.js`, `runtime/investor.js`, `investor-ui.js`, `runtime/energy-ledger.js`, `runtime/evidence-signing.js`
- Positive check: Modeled energy ledger, existing durable history, scoped signed local usage evidence and audit-chain checkpoint export.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/architecture-v4.js` → PASSED ([raw log](software/architecture-v4.log)); `tests/investor.js` → PASSED ([raw log](software/investor.log)); `tests/energy-fleet-backup-v5.js` → PASSED ([raw log](software/energy-fleet-backup-v5.log)); `tests/governance-v5.js` → PASSED ([raw log](software/governance-v5.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Actual power and heat meters, verified value distribution, emissions baselines, signed settlement and consented external publication remain.
- Field accepted: **false**.

### C15 — Original V5 synthetic fleet/company profiles

Company API and roles

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `runtime/investor.js`, `investor-ui.js`, `runtime/regional-protocol.js`
- Positive check: Existing acceptance and specialist regression retained.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/investor.js` → PASSED ([raw log](software/investor.log)); `tests/architecture-v4.js` → PASSED ([raw log](software/architecture-v4.log)); `tests/investor-browser.py` → PASSED ([raw log](software/investor-browser.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed. Current Chromium runs verify only the fixture rendering/layout assertions named in their logs; no operator approval, accessibility audit or hardware certification is implied.
- Remaining gap: Local token roles and signed worker IPC; actual accounts, regional IAM, customer contact, internet-facing hardening and operator approval.
- Field accepted: **false**.

### C16 — Original V5 synthetic fleet/company profiles

Regression and field governance

- Source: ["PLAN.md","docs/source-register.md","docs/company-coverage.md","docs/architecture-status-v5.json"]
- Classification: PRESERVED_V5_REQUIREMENT
- Implementation: `AGENTS.md`, `PLAN.md`, `docs/architecture-status-v4.json`, `.github/workflows/investor-acceptance.yml`
- Positive check: Existing acceptance and specialist regression retained.
- Negative check: Original named negative-path tests remain unchanged and are rerun; field acceptance remains false.
- Actual result: **LOCAL_CHECKS_PASSED**; verified in simulation.
- Tests and raw results: `tests/architecture-v4.js` → PASSED ([raw log](software/architecture-v4.log)); `tests/traceability.js` → PASSED ([raw log](software/all.log))
- Verified scope: Preserved V5 behavior only. Earlier historical CI is not evidence that the present checkout browser tests passed.
- Remaining gap: Full clean-checkout regression executed. Qualified independent safety/security reviews and field sign-offs remain open.
- Field accepted: **false**.

### U01 — User process/scope

design a complete end to end perfect protocol for their company's mission

- Source: ["Original user wording retained in docs/coverage.json"]
- Classification: LEGACY_USER_CLAUSE
- Implementation: `PLAN.md`, `docs/snow-v62.md`, `docs/snow-v62-requirements.json`
- Positive check: Follow a simulated pod reading from registration to an authenticated receipt, placement, applied job IDs and restart reconciliation.
- Negative check: Review linked requirements and their actual negative evidence; no claim of perfection from mapping checks.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/traceability.js` → PASSED ([raw log](software/all.log)); `tests/snow-v62-traceability.js` → PASSED ([raw log](software/snow-v62-traceability.log))
- Verified scope: Documentation coverage is distinct from behavioral verification.
- Remaining gap: Scope is the reference protocol, documented invariants and tests. Whole-system perfection and field safety have no proof here.
- Field accepted: **false**.

### U02 — User process/scope

cover their entire documented design in their website

- Source: ["Original user wording retained in docs/coverage.json"]
- Classification: LEGACY_USER_CLAUSE
- Implementation: `PLAN.md`, `docs/snow-v62.md`, `docs/snow-v62-requirements.json`
- Positive check: Locate every section of the public distributed-design article and every Harvest index entry in the dated source register. Follow each design topic to a requirement or an explicit contextual disposition.
- Negative check: Review linked requirements and their actual negative evidence; no claim of perfection from mapping checks.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/traceability.js` → PASSED ([raw log](software/all.log)); `tests/snow-v62-traceability.js` → PASSED ([raw log](software/snow-v62-traceability.log))
- Verified scope: Documentation coverage is distinct from behavioral verification.
- Remaining gap: The specifications portal requires authorization. A site-specific design or unseen revision can introduce further requirements.
- Field accepted: **false**.

### U03 — User process/scope

show them a working prototype for them to see their central orchestration system connecting all the pods around

- Source: ["Original user wording retained in docs/coverage.json"]
- Classification: LEGACY_USER_CLAUSE
- Implementation: `PLAN.md`, `docs/snow-v62.md`, `docs/snow-v62-requirements.json`
- Positive check: Start five separate gateway processes. See distinct receipts and job readbacks at central. Stop the central process, fault an isolated gateway, restart and inspect recovery.
- Negative check: Review linked requirements and their actual negative evidence; no claim of perfection from mapping checks.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/traceability.js` → PASSED ([raw log](software/all.log)); `tests/snow-v62-traceability.js` → PASSED ([raw log](software/snow-v62-traceability.log))
- Verified scope: Documentation coverage is distinct from behavioral verification.
- Remaining gap: Five modeled pod profiles at three fictional sites share one host; the 10,000-site experiment is a separate mathematical simulation.
- Field accepted: **false**.

### U04 — User process/scope

all the sensors, thermal reuglators and everything

- Source: ["Original user wording retained in docs/coverage.json"]
- Classification: LEGACY_USER_CLAUSE
- Implementation: `PLAN.md`, `docs/snow-v62.md`, `docs/snow-v62-requirements.json`
- Positive check: Check every configured point across the five pods. Set greenhouse temperature locally and inspect thermostat demand, next-cycle feedback and the effect on useful-heat placement.
- Negative check: Review linked requirements and their actual negative evidence; no claim of perfection from mapping checks.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/traceability.js` → PASSED ([raw log](software/all.log)); `tests/snow-v62-traceability.js` → PASSED ([raw log](software/snow-v62-traceability.log))
- Verified scope: Documentation coverage is distinct from behavioral verification.
- Remaining gap: The registry covers the complete synthetic fleet; actual vendor tags, physical actuators, calibration and grower authority require signed site inputs.
- Field accepted: **false**.

### U05 — User process/scope

valconic eurrotions so there should be proper warning systems

- Source: ["Original user wording retained in docs/coverage.json"]
- Classification: LEGACY_USER_CLAUSE
- Implementation: `PLAN.md`, `docs/snow-v62.md`, `docs/snow-v62-requirements.json`
- Positive check: View both official product types, observe periodic feed checks, exercise correlated site impacts, inspect central and simulated cabinet warning receipts, acknowledge a warning and verify the protective hold remains latched.
- Negative check: Review linked requirements and their actual negative evidence; no claim of perfection from mapping checks.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/traceability.js` → PASSED ([raw log](software/all.log)); `tests/snow-v62-traceability.js` → PASSED ([raw log](software/snow-v62-traceability.log))
- Verified scope: Documentation coverage is distinct from behavioral verification.
- Remaining gap: Live notices are informational. Synthetic exposure drives the exercise. Real emergency notification and hazard-to-site policy require approved geographic and operational inputs.
- Field accepted: **false**.

### U06 — User process/scope

automating loadbalancing

- Source: ["Original user wording retained in docs/coverage.json"]
- Classification: LEGACY_USER_CLAUSE
- Implementation: `PLAN.md`, `docs/snow-v62.md`, `docs/snow-v62-requirements.json`
- Positive check: Change the forecast, a shared capacity limit or an eligible site's health. Observe automatic reallocation of portable job IDs, queueing of infeasible jobs and retained ownership during partitions.
- Negative check: Review linked requirements and their actual negative evidence; no claim of perfection from mapping checks.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/traceability.js` → PASSED ([raw log](software/all.log)); `tests/snow-v62-traceability.js` → PASSED ([raw log](software/snow-v62-traceability.log))
- Verified scope: Documentation coverage is distinct from behavioral verification.
- Remaining gap: The prototype does not execute or migrate real tenant GPU jobs. Eligibility and capacity are synthetic.
- Field accepted: **false**.

### U07 — User process/scope

all sensor connectors and everything a to z

- Source: ["Original user wording retained in docs/coverage.json"]
- Classification: LEGACY_USER_CLAUSE
- Implementation: `PLAN.md`, `docs/snow-v62.md`, `docs/snow-v62-requirements.json`
- Positive check: Resolve every configured binding to an adapter and a negative-path test. Identify the status and evidence needed for every additional interface family in the plan.
- Negative check: Review linked requirements and their actual negative evidence; no claim of perfection from mapping checks.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/traceability.js` → PASSED ([raw log](software/all.log)); `tests/snow-v62-traceability.js` → PASSED ([raw log](software/snow-v62-traceability.log))
- Verified scope: Documentation coverage is distinct from behavioral verification.
- Remaining gap: Current V6.2 Modbus TCP, SNMP UDP and Redfish HTTP fixtures cross actual loopback sockets. Other families and all installed OEM inventory/maps/calibration remain fixture or external obligations; see T02.
- Field accepted: **false**.

### U08 — User process/scope

read their company website throughly he told the compnay website has its complete design that his system and protocol wants to obey

- Source: ["Original user wording retained in docs/coverage.json"]
- Classification: LEGACY_USER_CLAUSE
- Implementation: `PLAN.md`, `docs/snow-v62.md`, `docs/snow-v62-requirements.json`
- Positive check: Review the source-to-decision mappings, public number discrepancies, inventory constraints and open commissioning questions.
- Negative check: Review linked requirements and their actual negative evidence; no claim of perfection from mapping checks.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/traceability.js` → PASSED ([raw log](software/all.log)); `tests/snow-v62-traceability.js` → PASSED ([raw log](software/snow-v62-traceability.log))
- Verified scope: Documentation coverage is distinct from behavioral verification.
- Remaining gap: Published planning examples do not supply numerical protection settings or proprietary field interfaces.
- Field accepted: **false**.

### U09 — User process/scope

build it completely from scratch

- Source: ["Original user wording retained in docs/coverage.json"]
- Classification: LEGACY_USER_CLAUSE
- Implementation: `PLAN.md`, `docs/snow-v62.md`, `docs/snow-v62-requirements.json`
- Positive check: Clone the repository, launch the central/gateway system locally, run the acceptance checks, and operate the demonstration without a Snow account.
- Negative check: Review linked requirements and their actual negative evidence; no claim of perfection from mapping checks.
- Actual result: **LOCAL_CHECKS_PASSED**; not applicable — superseded instruction.
- Tests and raw results: `tests/traceability.js` → PASSED ([raw log](software/all.log)); `tests/snow-v62-traceability.js` → PASSED ([raw log](software/snow-v62-traceability.log))
- Verified scope: Documentation coverage is distinct from behavioral verification.
- Remaining gap: Superseded by current explicit instruction to continue the existing repo/V6.1 and never start over. The implementation extends your existing seven-file foundation in the actual repository and uses standard platform libraries.
- Field accepted: **false**.

### U10 — User process/scope

put new planning doc inside it so other agents can follow your plan and they can also autonomously work

- Source: ["Original user wording retained in docs/coverage.json"]
- Classification: LEGACY_USER_CLAUSE
- Implementation: `PLAN.md`, `docs/snow-v62.md`, `docs/snow-v62-requirements.json`
- Positive check: Start in PLAN.md, locate a ready task with one owner and named dependencies, and reproduce the specified tests without another agent's private context.
- Negative check: Review linked requirements and their actual negative evidence; no claim of perfection from mapping checks.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/traceability.js` → PASSED ([raw log](software/all.log)); `tests/snow-v62-traceability.js` → PASSED ([raw log](software/snow-v62-traceability.log))
- Verified scope: Documentation coverage is distinct from behavioral verification.
- Remaining gap: Autonomous work is scoped to the prototype and approved interfaces. The named field owners decide real commissioning and release.
- Field accepted: **false**.

### U11 — User process/scope

IMPLEMENT IT MANUALLY AND DESIGN AND ARCHITECTURE EVERYTHING INSIDE THE ACTUAL REPO'S DOC THAT CHATGPT CREATED EDIT THE PLAN

- Source: ["Original user wording retained in docs/coverage.json"]
- Classification: LEGACY_USER_CLAUSE
- Implementation: `PLAN.md`, `docs/snow-v62.md`, `docs/snow-v62-requirements.json`
- Positive check: Find the existing PLAN.md on the default branch, the scope matrix and protocol contracts, the engineering choices and runnable code, and the evidence needed to close every residual obligation.
- Negative check: Review linked requirements and their actual negative evidence; no claim of perfection from mapping checks.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/traceability.js` → PASSED ([raw log](software/all.log)); `tests/snow-v62-traceability.js` → PASSED ([raw log](software/snow-v62-traceability.log))
- Verified scope: Documentation coverage is distinct from behavioral verification.
- Remaining gap: Field-only work remains assigned to the owners in the gate table.
- Field accepted: **false**.

### U12 — User process/scope

I WANT FORMAL A TO Z COVEREAGE

- Source: ["Original user wording retained in docs/coverage.json"]
- Classification: LEGACY_USER_CLAUSE
- Implementation: `PLAN.md`, `docs/snow-v62.md`, `docs/snow-v62-requirements.json`
- Positive check: Traverse each request clause to engineering requirements, reviewed sources, code or documents, executable checks and open gates. Reproduce the bounded ownership proof and its counterexample when release ordering is weakened.
- Negative check: Review linked requirements and their actual negative evidence; no claim of perfection from mapping checks.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/traceability.js` → PASSED ([raw log](software/all.log)); `tests/snow-v62-traceability.js` → PASSED ([raw log](software/snow-v62-traceability.log))
- Verified scope: Documentation coverage is distinct from behavioral verification.
- Remaining gap: Traceability is comprehensive across these twelve requested outcomes. The proof covers its stated model and assumptions; it does not certify a physical installation.
- Field accepted: **false**.

### TIM-PROFILE — Scope/background

Use both public pod profiles: XS 9 B200/about136 kW/air and40 ft21 B200/about257 kW/liquid.

- Source: ["Tim/Snow correspondence reviewed in complete private threads; bodies excluded"]
- Classification: EMAIL_SCOPE_OR_BACKGROUND
- Implementation: `docs/snow-v62.md`, `docs/snow-v62-source-register.json`
- Positive check: model profile and explicit configuration provenance
- Negative check: Does not authorize external deployment, private-document access, plant control or contacting others.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/snow-v6.js` → PASSED ([raw log](software/snow-v6.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Approved revisioned P-001/P-002 and actual inventory remain required.
- Field accepted: **false**.

### TIM-PARTS — Scope/background

Treat modeled parts as real pod component classes; resolve approved identities and authority before field integration.

- Source: ["Tim/Snow correspondence reviewed in complete private threads; bodies excluded"]
- Classification: EMAIL_SCOPE_OR_BACKGROUND
- Implementation: `docs/snow-v62.md`, `docs/snow-v62-source-register.json`
- Positive check: public manual census and point/authority split
- Negative check: Does not authorize external deployment, private-document access, plant control or contacting others.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/snow-v62-traceability.js` → PASSED ([raw log](software/snow-v62-traceability.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: A public component is not an approved installed address or safe remote actuator.
- Field accepted: **false**.

### TIM-READ-FIRST — Scope/background

Read UPS/network, BMS/controller and the complete alarm manual sections first.

- Source: ["Tim/Snow correspondence reviewed in complete private threads; bodies excluded"]
- Classification: EMAIL_SCOPE_OR_BACKGROUND
- Implementation: `docs/snow-v62.md`, `docs/snow-v62-source-register.json`
- Positive check: 121 article source census and source ledger
- Negative check: Does not authorize external deployment, private-document access, plant control or contacting others.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/snow-v62-traceability.js` → PASSED ([raw log](software/snow-v62-traceability.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Reading alone provides no operational proof.
- Field accepted: **false**.

### TIM-DEMO-ORDER — Scope/background

Start with one XS reporting to one NOC, then add a second site.

- Source: ["Tim/Snow correspondence reviewed in complete private threads; bodies excluded"]
- Classification: EMAIL_SCOPE_OR_BACKGROUND
- Implementation: `docs/snow-v62.md`, `docs/snow-v62-source-register.json`
- Positive check: integrated review demo
- Negative check: Does not authorize external deployment, private-document access, plant control or contacting others.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/snow-v62-demo.js` → PASSED ([raw log](software/snow-v62-demo.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: All sites are local simulated profiles.
- Field accepted: **false**.

### TIM-MEETING — Scope/background

Meeting proposal and requested times are correspondence, not implementation acceptance.

- Source: ["Tim/Snow correspondence reviewed in complete private threads; bodies excluded"]
- Classification: EMAIL_SCOPE_OR_BACKGROUND
- Implementation: `docs/snow-v62.md`, `docs/snow-v62-source-register.json`
- Positive check: classified nontechnical correspondence
- Negative check: Does not authorize external deployment, private-document access, plant control or contacting others.
- Actual result: **NO_EXECUTABLE_CHECK_APPLICABLE**; not applicable — correspondence.
- Tests and raw results: Reviewed background, editorial instruction or correspondence; no executable proof.
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: No meeting invite or message sent; current user prohibits contacting Tim.
- Field accepted: **false**.

### SNOW-THERMOCHEMICAL — Scope/background

Review Bambahus material; do not infer a chemical storage design from the correspondence label.

- Source: ["Tim/Snow correspondence reviewed in complete private threads; bodies excluded"]
- Classification: EMAIL_SCOPE_OR_BACKGROUND
- Implementation: `docs/snow-v62.md`, `docs/snow-v62-source-register.json`
- Positive check: source review and distinct XS air/water storage boundaries
- Negative check: Does not authorize external deployment, private-document access, plant control or contacting others.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/integration-model.js` → PASSED ([raw log](software/all.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Actual chemical sink would need a separate approved physical specification.
- Field accepted: **false**.

### SNOW-AGRI-COMPUTE — Scope/background

Prepare high-latitude distributed compute/heat/grid architecture discussion.

- Source: ["Tim/Snow correspondence reviewed in complete private threads; bodies excluded"]
- Classification: EMAIL_SCOPE_OR_BACKGROUND
- Implementation: `docs/snow-v62.md`, `docs/snow-v62-source-register.json`
- Positive check: preserved R/C system plus updated architecture/runbook
- Negative check: Does not authorize external deployment, private-document access, plant control or contacting others.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/scheduling.js` → PASSED ([raw log](software/all.log))
- Verified scope: Local synthetic plant and loopback processes only
- Remaining gap: Physical capacities, weather/heat calibration and commercial data remain external gates.
- Field accepted: **false**.

### CUR01 — Project process

Continue existing V5/V6.1; preserve work and integrate the recovered combined patch only after checking branch content.

- Source: ["Current user instruction"]
- Classification: CURRENT_USER_CONSTRAINT
- Implementation: `docs/snow-v62-work-log.md`
- Positive check: 166baseline files exactly match recovered source; V5 regressions rerun.
- Negative check: Traceability test checks document integrity only; the manifest/tool audit and delivered artifacts supply process evidence.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/snow-v62-traceability.js` → PASSED ([raw log](software/snow-v62-traceability.log))
- Verified scope: Process evidence, not a physical or cluster test.
- Remaining gap: Production/hardware/cluster gates remain as recorded; GitHub publication/merge and isolated repository CI are now user-authorized; production/physical operations and contact with Tim remain excluded.
- Field accepted: **false**.

### CUR02 — Project process

Read actual email, public manual, applicable website and tracked repo; inventory inaccessible material.

- Source: ["Current user instruction"]
- Classification: CURRENT_USER_CONSTRAINT
- Implementation: `docs/snow-v62-source-register.json`, `docs/snow-v63-source-review.json`
- Positive check: 5 threads / 25 messages, 121 manual articles, 10 Harvest articles, 166 baseline files; explicit access and scope limits.
- Negative check: Traceability test checks document integrity only; the manifest/tool audit and delivered artifacts supply process evidence.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/snow-v62-traceability.js` → PASSED ([raw log](software/snow-v62-traceability.log))
- Verified scope: Process evidence, not a physical or cluster test.
- Remaining gap: Production/hardware/cluster gates remain as recorded; GitHub publication/merge and isolated repository CI are now user-authorized; production/physical operations and contact with Tim remain excluded.
- Field accepted: **false**.

### CUR03 — Project process

Implement safe available requirements, not only an audit, and track each of the nine separately.

- Source: ["Current user instruction"]
- Classification: CURRENT_USER_CONSTRAINT
- Implementation: `docs/snow-v62-requirements.json`
- Positive check: Executable model, identity, protocols, reporting, ownership and demo; each source maps to actual tests or open gates.
- Negative check: Traceability test checks document integrity only; the manifest/tool audit and delivered artifacts supply process evidence.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/snow-v62-traceability.js` → PASSED ([raw log](software/snow-v62-traceability.log))
- Verified scope: Process evidence, not a physical or cluster test.
- Remaining gap: Production/hardware/cluster gates remain as recorded; GitHub publication/merge and isolated repository CI are now user-authorized; production/physical operations and contact with Tim remain excluded.
- Field accepted: **false**.

### CUR04 — Project process

No production connection, physical write, real alert or remote protective reset.

- Source: ["Current user instruction"]
- Classification: CURRENT_USER_CONSTRAINT
- Implementation: `docs/snow-v62.md`
- Positive check: Loopback fixtures and local CPU only; physical authority is excluded.
- Negative check: Traceability test checks document integrity only; the manifest/tool audit and delivered artifacts supply process evidence.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/snow-v62-traceability.js` → PASSED ([raw log](software/snow-v62-traceability.log))
- Verified scope: Process evidence, not a physical or cluster test.
- Remaining gap: Production/hardware/cluster gates remain as recorded; GitHub publication/merge and isolated repository CI are now user-authorized; production/physical operations and contact with Tim remain excluded.
- Field accepted: **false**.

### CUR05 — Project process

The current user explicitly authorizes publication and merge to main without another confirmation. Do not contact Tim, connect production, physically actuate equipment, issue real alerts, remotely reset protection, or deploy externally beyond that repository authorization.

- Source: ["Current user instruction","User publication authorization, 8 December 2026","Current user instruction: push and merge directly without waiting for another approval, reaffirmed8December2026"]
- Classification: CURRENT_USER_CONSTRAINT
- Implementation: `docs/snow-v62-work-log.md`
- Positive check: Earlier local-only work and immutable evidence are retained; the later user instruction explicitly authorizes publication/merge into main and isolated repository CI. Actual remote results are recorded separately.
- Negative check: Traceability test checks document integrity only; the manifest/tool audit and delivered artifacts supply process evidence.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/snow-v62-traceability.js` → PASSED ([raw log](software/snow-v62-traceability.log))
- Verified scope: Process evidence, not a physical or cluster test.
- Remaining gap: Production/hardware/cluster gates remain as recorded; GitHub publication/merge and isolated repository CI are now user-authorized; production/physical operations and contact with Tim remain excluded.
- Field accepted: **false**.

### CUR06 — Project process

Use executable invariants and bounded checks; state their bounds and assumptions.

- Source: ["Current user instruction"]
- Classification: CURRENT_USER_CONSTRAINT
- Implementation: `docs/snow-v62.md`, `verification/snow-v63-contracts.js`, `runtime/snow-v6/push-sync.js`, `runtime/snow-v6/recovery.js`
- Positive check: Bounded plant, ownership, power and quality transitions plus actual local process tests. Actual transition contracts enumerate2738 bounded cases and reject four in-memory mutations of the real model code. Signed HTTP/SQLite freshness scenarios independently check source age and frontier completeness, plus mutated freshness predicates.
- Negative check: Traceability test checks document integrity only; the manifest/tool audit and delivered artifacts supply process evidence.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/snow-v62-traceability.js` → PASSED ([raw log](software/snow-v62-traceability.log)); `tests/snow-v63-freshness.js` → PASSED ([raw log](software/snow-v63-freshness.log)); `tests/snow-v63-contracts.js` → PASSED ([raw log](software/snow-v63-contracts.log))
- Verified scope: Process evidence, not a physical or cluster test.
- Remaining gap: Production/hardware/cluster gates remain as recorded; GitHub publication/merge and isolated repository CI are now user-authorized; production/physical operations and contact with Tim remain excluded. The finite ownership abstraction and bounded implementation checks are not a complete unbounded formal refinement proof; all domains, timing and trust assumptions are stated in the executable verifier and follow-up report.
- Field accepted: **false**.

### CUR07 — Project process

Run preserved and new checks from a clean checkout and keep commands, outputs and failures.

- Source: ["Current user instruction"]
- Classification: CURRENT_USER_CONSTRAINT
- Implementation: `scripts/verify-snow-v62.js`, `scripts/snow-v63-combine-acceptance.js`
- Positive check: Manifest with exact command/exit/duration/commit/hash and retained prior failures; blocked checks distinguished.
- Negative check: Traceability test checks document integrity only; the manifest/tool audit and delivered artifacts supply process evidence.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/snow-v62-traceability.js` → PASSED ([raw log](software/snow-v62-traceability.log)); `tests/snow-v63-evidence.js` → PASSED ([raw log](software/snow-v63-evidence.log))
- Verified scope: Process evidence, not a physical or cluster test.
- Remaining gap: Production/hardware/cluster gates remain as recorded; GitHub publication/merge and isolated repository CI are now user-authorized; production/physical operations and contact with Tim remain excluded.
- Field accepted: **false**.

### CUR08 — Project process

Deliver code/patch, reproducible runbook, raw logs and a complete source-to-test matrix.

- Source: ["Current user instruction"]
- Classification: CURRENT_USER_CONSTRAINT
- Implementation: `docs/snow-v62.md`, `scripts/snow-v63-combine-acceptance.js`
- Positive check: Source archive, combined/incremental patches and evidence bundle accompany the final report.
- Negative check: Traceability test checks document integrity only; the manifest/tool audit and delivered artifacts supply process evidence.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/snow-v62-traceability.js` → PASSED ([raw log](software/snow-v62-traceability.log)); `tests/snow-v63-evidence.js` → PASSED ([raw log](software/snow-v63-evidence.log))
- Verified scope: Process evidence, not a physical or cluster test.
- Remaining gap: Production/hardware/cluster gates remain as recorded; GitHub publication/merge and isolated repository CI are now user-authorized; production/physical operations and contact with Tim remain excluded.
- Field accepted: **false**.

### CUR09 — Project process

Start final report with all nine outcomes, then A-to-Z; distinguish simulation/cluster/hardware/open.

- Source: ["Current user instruction"]
- Classification: CURRENT_USER_CONSTRAINT
- Implementation: `docs/snow-v62-requirements.json`
- Positive check: Report follows requested order; no fieldAccepted flag promoted.
- Negative check: Traceability test checks document integrity only; the manifest/tool audit and delivered artifacts supply process evidence.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/snow-v62-traceability.js` → PASSED ([raw log](software/snow-v62-traceability.log))
- Verified scope: Process evidence, not a physical or cluster test.
- Remaining gap: Production/hardware/cluster gates remain as recorded; GitHub publication/merge and isolated repository CI are now user-authorized; production/physical operations and contact with Tim remain excluded.
- Field accepted: **false**.

### CUR10 — Project process

Treat missing private specs as blockers; do not guess thresholds, maps or permissions.

- Source: ["Current user instruction"]
- Classification: CURRENT_USER_CONSTRAINT
- Implementation: `docs/snow-v62-field-gates.md`
- Positive check: Explicit source conflicts, exact missing artifacts and required field tests.
- Negative check: Traceability test checks document integrity only; the manifest/tool audit and delivered artifacts supply process evidence.
- Actual result: **MAPPING_CHECK_PASSED**; documented and traced.
- Tests and raw results: `tests/snow-v62-traceability.js` → PASSED ([raw log](software/snow-v62-traceability.log))
- Verified scope: Process evidence, not a physical or cluster test.
- Remaining gap: Production/hardware/cluster gates remain as recorded; GitHub publication/merge and isolated repository CI are now user-authorized; production/physical operations and contact with Tim remain excluded.
- Field accepted: **false**.

