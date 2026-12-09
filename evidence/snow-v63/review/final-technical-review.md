# Snow Nexus final technical inventory

Reviewed commit: `f45cf51bb7a2588a8807cfcc80d727509dfc670d`. Tree: `fe499db6eee9772b6922232aa56361bb2fc0238a`. Reviewer: `/root/runtime_independent_review`.

**Outcome:** No additional material implementation defect was found in the reviewed critical paths. The omitted IDS independent reporting clause is now implemented and independently checked as W35. The source matrix contains **172 unique rows**, all with `fieldAccepted=false`. The verifier is configured for **47 commands**: 42 Node entrypoints, 2 shell checks and3 browser commands.

**Acceptance boundary at this review:** Fresh complete 47-command and separate isolated-cluster records for this candidate are pending. Historical run47954322738 passed 46 commands on clean tested commit `2cb3e1c47eb3b58b80780d2b7bd1d683dd9b535e`, tree `af9723e8c3441902d03a698a2b2697d3c506ce8c`; PR head3770229 shares that tree. It predates W35 and cannot close the new candidate gate. The parent owns publication and fresh acceptance. No hardware or production acceptance is established.

## Tim’s nine checks

### T01 — verified in simulation

Modeled fibre→4G→fibre and total WAN loss; local safety/model continues; NOC shows last-known/unknown/backlog. Real signed loopback HTTP and SQLite retry/restart retain immutable pages and original ACKs; separately signed current frontier and durable receiver clock prevent delayed arrival, replay or rollback from refreshing old observations.

**Negative checks:** Lost ACK/replay/new source/clock rollback/history gaps remain denied or visibly uncertain; no stale-authority dispatch.

**Still required:** Authorized router/VPN/carrier setup, management/customer VLAN policy, surveyed routes, actual session failover, measured bandwidth and long-loss retention. Separate physical hosts still require approved clock synchronization/skew/quality and device capture-time guarantees; the shared fixture-clock assumption is not hardware attestation.

**Executable references:** `tests/snow-v62-sync.js`, `tests/snow-v62-provenance.js`, `tests/snow-v62-demo.js`, `tests/snow-v62-deployment.js`, `tests/snow-v62-workloads.js`, `tests/snow-v63-freshness.js`.

### T02 — verified in simulation

Real local Modbus TCP FC04 Float32, SNMPv2c UDP GET and Redfish HTTP health fixture reads. Framing, transaction/device correlation, age and quality checks preserve stale/missing/invalid states; reject wrong unit/identity, malformed or conflicting input. Installed SNMPv3/device TLS and register/MIB/resource compatibility are not established.

**Negative checks:** Timeout, bad framing/correlation, wrong unit/device, future time, duplicate conflict and rollback are denied.

**Still required:** Approved PM-01/PDU maps, MIB/OIDs, supported Redfish resources, SNMPv3 and TLS identities, calibrated read-only hardware comparison.

**Executable references:** `tests/snow-v62-telemetry.js`, `tests/snow-v62-demo.js`.

### T03 — verified in simulation

Signed pod approval and per-device enrollment/issuance/rotation/revocation with durable scope, role, version and expiry. XS has separate router, switch and 9 BMC keys; P40 has router, switch and 21 BMC keys. Restored pending proof/permit fields must agree; expired/reused/replayed/revoked/old or substituted identities are denied.

**Negative checks:** Wrong pod/role/key, old or revoked key, reused/expired permit, clock rollback and malformed restored bindings are denied.

**Still required:** Owner-approved production CA/device keystore/attestation and provisioning access, operational rotation/revocation, broker/VPN integration and independent security acceptance.

**Executable references:** `tests/snow-v62-identity.js`, `tests/snow-v62-demo.js`.

### T04 — verified in simulation

Observation-derived predicates cover 42 public alarm groups plus the supplemental IRC condition, grouped members, P1/P2/P3, timing/dwell, unknown quality, lifecycle and signed reporting. Injected alarms remain distinct. Blocked intake at 150 Pa stays P2 and stops modeled compute with a persistent hold; partial unknown fire data cannot de-escalate known severity; PCP blindness cannot clear a leak.

**Negative checks:** Wrong profile, stale/missing/invalid members, contradictory IRC/fire evidence and remote clearing of local holds are denied or held.

**Still required:** Approved CTL-601 revision, exact installed point membership/polarity, commissioned timers/clear semantics, alarm routing and witnessed physical detection/readback.

**Executable references:** `tests/snow-v62-alarms.js`, `tests/snow-v62-alarm-integration.js`, `tests/snow-v62-reporting.js`, `tests/snow-v62-demo.js`, `tests/snow-v63-contracts.js`.

### T05 — verified in simulation

Grid loss stops modeled compute; modeled management/network UPS milestones include 480 s shutdown and BMS 4 h timeline. Stable return requires 120 s before one-server-per30s restart, subject to local holds. Real local CPU destination execution requires current authenticated prior-owner stop acknowledgment; desired moves, lost ACKs, expired leases, new boots and stale stop flags do not release reservations. Pinned, tenant and locality restrictions remain enforced.

**Negative checks:** No destination grant while an old possible owner remains; pinned/cross-tenant/locality moves and new-boot implicit release are denied.

**Still required:** Authorized UPS/end-of-life load rig, approved BMC/PLC startup sequence and local reset authority, actual GPU scheduler stop/checkpoint/readback, process-isolated field deployment. Actual NOC-leased CPU work stops conservatively during authority/transport loss; persistent local reporting/model operation is separate. A cold edge boot cannot recover an outstanding old reservation without authenticated previous-owner release or separately approved fencing.

**Executable references:** `tests/snow-v62-power.js`, `tests/snow-v62-workloads.js`, `tests/snow-v62-alarm-integration.js`, `tests/snow-v62-demo.js`, `tests/snow-v6.js`, `tests/snow-v62-deployment.js`, `tests/snow-v63-contracts.js`.

### T06 — verified in simulation

XS models 11.7 kW one-feed and 12.2 kW fan caps, requests/readbacks and workload throttling. Failure uses explicitly mapped fresh PDU current strictly above 25.6 A, shedding every 10 s with rank 1 first, then ascending valid ordinal and deterministic ID tie-break. Only feed-caused shedding recovers after 300 uninterrupted energized seconds with both feeds restored; consumed or unrelated episodes cannot release fan-only sheds. P40 one-feed exception remains distinct.

**Negative checks:** 25.6A exactly does not trigger strict overcurrent; stale current, invalid priority, unrelated feed recovery and darkness-as-stability are denied.

**Still required:** Authorized measured Redfish write/readback and mapping, instrumented <=10second result, mapped PDU currents/priorities; fan-only shed recovery needs approved local policy. Simulation timing is not hardware timing.

**Executable references:** `tests/snow-v62-power.js`, `tests/snow-v62-workloads.js`, `tests/snow-v62-demo.js`, `tests/snow-v63-contracts.js`.

### T07 — verified in simulation

PM-01 electrical and P40 HM-FARM/PCP-01 thermal readings retain 16 normalized channels, cumulative counters/epochs and complete immutable configuration definition/hash/version/active interval. Late valid capture survives current-state advancement; duplicate/conflict and restart behavior are checked. Meter-first ingestion binds profile; present state cannot regress below a newer already-known configuration.

**Negative checks:** Conflicting duplicates, wrong units/profile/hash, same-version redefinition, retrospective configuration and present-state rollback are rejected.

**Still required:** Approved installed identity/map, phase reference, CT/scaling/units, capture clocks, calibration, signed configuration source and authorized meter comparison; no guessed allocation across a config boundary.

**Executable references:** `tests/snow-v62-provenance.js`, `tests/snow-v62-meter-quantities.js`, `tests/snow-v62-demo.js`, `tests/snow-v61-meters.js`.

### T08 — verified in simulation

AT-101/local ash protection continues during WAN loss; external VALS/VONA fixtures and road/power/fibre shared dependencies remain separate advisory evidence. Missing, stale or contradictory external information never becomes all-clear, resets local protection or writes dampers. Old transport success cannot refresh original capture evidence.

**Negative checks:** Missing/stale/contradictory advisories cannot clear local ash or infer healthy local observation.

**Still required:** Approved PM10 entry/clear thresholds, dwell/hysteresis/recirculation limits, actual AT-101/damper readback, site topology/geometry, official feed policy and local incident authority.

**Executable references:** `tests/snow-v62-sync.js`, `tests/snow-v62-provenance.js`, `tests/snow-v62-sensors.js`, `tests/snow-v62-demo.js`, `tests/snow-v61-advisories.js`, `tests/hazards.test.js`, `tests/exposure.js`, `tests/snow-v63-freshness.js`.

### T09 — still open for current-candidate isolated-cluster acceptance; local process portions verified in simulation

One XS and one NOC process first, then P40; pinned TLS 1.3, separate signed reporting/workload processes, SQLite queues/projections/reservations, actual CPU receipts, offline local state/outbox and durable reconnect. Fixed deployment source uses separate persistent StatefulSets and deny-by-default networking. NOC-leased CPU work stops conservatively during lost authority. A cold replacement cannot release an unresolved old reservation. Actual new-candidate cluster execution remains a separate gate.

**Negative checks:** Wrong TLS/source pins, nonfixture targets, reset routes, pinned moves and implicit owner release are denied; local processes are not counted as cluster execution.

**Still required:** The recorded one-node isolated fixture has built and executed the image, CNI cut/recovery, both Pod replacements, durable projection and exclusive CPU transfer. See evidence/snow-v62/github-acceptance/47937458882/cluster-independent-review.md for exact tested source and limits. Production/multi-host placement and previous-owner recovery remain open: a cold edge preserves unresolved old ownership and requires authenticated previous-owner release or a separately approved fencing protocol. Actual GPU/tenant checkpoint and hardware acceptance remain separate. Separate physical hosts still require approved clock synchronization/skew/quality and device capture-time guarantees; the shared fixture-clock assumption is not hardware attestation.

**Executable references:** `tests/snow-v62-sync.js`, `tests/snow-v62-demo.js`, `tests/snow-v61-recovery.js`, `tests/snow-v6-placement.js`, `tests/snow-v62-deployment.js`, `tests/snow-v62-workloads.js`, `tests/snow-v63-freshness.js`.

## Additional implemented requirement W35

Distinct pinned identities, per-recipient cursors and durable ACK/retry state, immutable capture freshness, restart and separate path outages; BMS receiver observation feeds actual existing model predicate, producing P1/THROTTLED/local latch that later clear cannot reset. W34 retains physical protection; real IDS protocol, production identity, carriers and actual operations delivery remain FG05/FG15..

The independent IDS suite passed 64 histories/256 deliveries and three runtime mutation controls. Detached independent probes passed 108 assertions, 28 rejected reports and 9 rejected malicious ACK variants. The reviewed three IDS files match their frozen hashes at the candidate commit. This establishes logical path isolation in local HTTP/SQLite fixtures; it does not establish independent physical carriers or real alert delivery.

## Formal evidence and bounds

| Check | Bound | Practical limit |
|---|---|---|
| V6.3 actual power/intake contracts | 2738 cases; Three candidate servers; seven PDU mappings; six priority permutations plus equal priorities; two profiles; two fault kinds; two cap states; four qualities; current/age/intake boundaries; bounded prior/future feed episodes and nine grid histories. | Actual model.step under finite synthetic observations; no physical timing or unbounded proof. |
| V6.3 signed reporting freshness | 48 cases; Four capture ages 0/30000/30001/90000 ms × three update counts 0/1/10 × ACK loss/no loss × restart/no restart; 26 rejected requests and additional clock/legacy cases. | Real loopback HTTP/SQLite and cryptography, shared nonregressing fixture epoch, trusted source, finite history. |
| IDS independent recipient paths | 64 histories / 256 accepted deliveries; Two profiles × restart/no restart × 16 delivery schedules for two captures/two recipients; maximum 256 captures, 128 unacknowledged per route, 32 cached delivery receipts, 16 KiB body and 1 s timeout. | Separate loopback HTTP listeners and SQLite states, logical path isolation; no physical IDS/carrier diversity/real notification claim. |
| Preserved V6 plant/ownership bounded exploration | 32208 plant transitions / 1865 ownership transitions; Plant: 11 actions, depth ≤ 4, 160 s steps, both profiles. Ownership: 8 actions, depth ≤ 4, 160 s steps, two jobs; invalid edges skipped. | Historical matching implementation; finite synthetic transitions, not runtime refinement proof. |
| Existing fallback power exploration | 2800 transitions; Seven actions, depth 4, 10 s steps, one job and one synthetic PDU. | Synthetic policy transitions; no hardware timing claim. |
| Alarm quality exploration | 780 transitions; Five quality/value inputs at depth 4 for one inlet point; 780=5+25+125+625. | Finite point-quality histories, not proof of installed physical alarm membership. |
| Grid capacity exploration | 81 configurations / 2187 traces / 6561 transitions; 81 capacity configurations × 27 three-step traces; 1 kW allocation unit, fixed paths, serial writer and no failures. | Declared scheduling model only. |
| Abstract ownership exploration | 56 states / 536 transitions; One job, two honest gateways, one durable authority, atomic transitions, arbitrary message loss; reachable-state search. | Abstract safety model; neither liveness nor a complete runtime/hardware refinement proof. |

The new power/intake oracle is independently computed and invokes actual `model.step`; four actual runtime expression mutations fail on behavior assertions. Signed-freshness checks use real local HTTP and SQLite, not schema-only evidence. Three freshness and three IDS actual-code mutation controls also fail as expected. All thirteen critical runtime/verification files in the prior independent reviews match their frozen hashes at this candidate.

There is no unbounded machine-checked proof that the full JavaScript, SQLite, network and hardware stack refines an unavailable private specification. Fixture clocks share an epoch; source/receiver rollback produces denied or uncertain state. An authenticated simulated capture timestamp is not physical capture attestation.

## V5 preservation

Compared with merged V6.2 base `45df256c1427130ce4446b53dde4bcd06ab8cf06`, the original V5 runtime/model/engine/UI paths are unchanged. The 36-row V5 architecture status and core dispatch, worker, workset compute and engine files are byte-identical; exact hashes are retained in the JSON inventory. Existing V5 regression entrypoints remain in the full verifier.

The governance regression correction uses the existing consent API to hold its old entitlement probe and approves the new contract before creating its metering job. The runtime `INVENTORY_BUSY` guard remains intact. This corrects test scheduling without weakening authorization.

## Remaining FG01–FG17 acceptance

| Gate | Required access/artifact | Closing evidence |
|---|---|---|
| FG01 source baseline | Authorized latest P-002/P-001, CTL-601, ELE-301/302, FIR-401, MEC-101/102/103, GRH-001; revision/supersession map and installed BOM | Reconcile every public-model row, source conflict, as-built tag and control owner against signed revisions |
| FG02 WAN and segmentation | Isolated router/NOC test path, approved outbound VPN, firewall/customer-VLAN/management design, carrier policy and surveyed fibre dependencies | Witness fibre→4G→fibre, both links lost, restart/reconnect, actual traffic/latency/bandwidth, tenant-to-management isolation |
| FG03 device telemetry | PM-01/PDU/PLC register maps, SNMP MIB/OIDs, supported Redfish resources, units/scales/CT polarity, firmware and authorized read identities | Compare reference readings; exercise wrong units/identity, missing/stale/invalid values and readback after restart; no physical writes |
| FG04 device identity | Production CA/provisioning design, router/switch/every-BMC keystore/attestation support, operational revocation/rotation and audit custody | Enroll each actual device; rotate/revoke during outage/reconnect; reject old/replayed credentials across restart in the real transport |
| FG05 alarm definitions | Approved CTL-601 export, all grouped subalarms/member inventory, polarity, timing, freshness, clear/latch/escalation and routing definitions; installed IDS-01 independent NOC route and separate BMS-01 link | Replay each approved event from an isolated rig; verify priority, observation derivation, missing data and delivered/acknowledged alarm evidence, including independent IDS delivery with either path down and separate recipient receipts |
| FG06 ash/local protections | AT-101 approved map/calibration and PM10 entry/clear thresholds, dwell/hysteresis, MD-01/02 readbacks and validated recirculation duration | Witness local behavior under controlled safe conditions; stale regional data cannot clear it; qualified local recovery only |
| FG07 UPS and startup | Approved XS/P40 backed-load schedules, battery health/end-of-life load rig, BMS/FACP independent supply data and staged-start authority | Measure compute loss, UPS management, 120/480 s events, BMS 4 h autonomy, 10 minute UPS design condition and 120 s + 30 s restart |
| FG08 cap and fallback | Authorized isolated servers, approved Redfish action/readback and PDU→server map, priority policy, management-loss behavior and fan-only shed recovery | Measure per-server 11.7/12.2 kW request/application/readback elapsed time, strict 25.6 A fallback/10 s ordering and five minutes with both feeds restored; fan-only recovery has no source-defined timer and requires approved local policy; retain failures |
| FG09 meter/configuration | Installed PM-01 and HM-FARM/PCP-01 identity, calibration, capture clock and cross-host synchronization/skew/quality policy, phase reference, CT/scaling/flow units and signed immutable configurations | Cross-check electrical and delivered heat counters/flow/temperatures, late samples, duplicate/conflict, reset epochs and restart against independent references |
| FG10 workloads | Disposable authorized GPU scheduler/worker environment, tenant consent/locality, checkpoint format/integrity and authenticated actual stop proof | Interrupt a real consented job; retain possible owner until current source stop is verified; start eligible destination only afterward; pinned job never moves |
| FG11 thermal/farm | Approved piping/air drawings, two-CDU/group-control logic, dry-cooler curves/ambient envelope, farm pump/backup authority, XS gap/extractor/capture evidence | Calibrated heat balance/no-demand rejection, independent backup, pump/cooling failures and actual OEM/local protection; never synthesize unpublished room cap steps |
| FG12 hazards | Authorized site/road/power/fibre geometry, valid official product contracts and operations policy, named local responsibility | Replay scoped valid/expired/contradictory advisories and shared dependencies; local control remains independent; separately authorized notification drills |
| FG13 Kubernetes — fixture verified; remaining production/recovery gate | Production cluster, identity, CNI, storage and placement design; a separate authorized multi-host test environment; approved previous-owner recovery/fencing policy | The one-node fixture passed the checks linked above. Remaining tests must witness host loss, multi-host persistence/failover and authorized recovery of a cold worker's prior-owner reservation under the approved policy. Continuing local state/outbox must remain distinct from conservatively stopped NOC-leased CPU work; retain exact versions and logs |
| FG14 browser smoke verified; operator/accessibility open | Representative operators, an agreed usability protocol and an accessibility review with assistive-technology coverage | The three browser entrypoints passed on the accepted source, including report widths of 390 px and 1440 px. Remaining work is witnessed operator task acceptance and accessibility evaluation; rerun the smoke checks for later executable revisions |
| FG15 production security/reliability | Independent IAM/tenant isolation, encrypted transport/storage/backups, key recovery, replica/quorum design, resource sizing and operational threat review | Independent security tests, long-loss retention, backup/restore, multi-host failover and staffing drills under agreed scope |
| FG16 sector/commercial use | Lawful licensed domain datasets, trained domain models, independent evaluations, clinical/industrial approval where applicable, actual entitlements/contracts and meter settlement boundaries | Site/tenant-scoped lifecycle and domain acceptance, delivery/rollback, measured usage and human approval; no fabricated product accuracy or financial claims |
| FG17 additional sources and native format | Team pages and all8 Harvest tours/50 steps are now read and reconciled. Additional undiscovered/translated material and approved native Snow Power export/schema remain unavailable or outside the inventoried corpus. | Reconcile any newly supplied applicable source; validate authorized native format against approved examples before claiming interoperability |

FG13 has historical one-node fixture evidence and FG14 historical browser smoke evidence; production/multi-host/owner recovery and operator/accessibility portions stay open. Current executable changes require fresh exact-source records. None of these gates authorizes physical writes, real alerts or remote safety resets.

## Claim and count cross-check

The current review, runbook, README and evidence index consistently state 172 rows and 47 commands. References to 171 rows/46 commands and 43 commands are marked historical. Normative matrix rows deliberately store `RESOLVE_FROM_RAW_VERIFICATION_MANIFEST`; presence of a mapping is not a pass. T09 retains an earlier historical cluster locator; the final public report should use the newly matched acceptance record once available.

The source corpus claims rendered English pages/articles/tours actually inventoried. It does not claim all translations, every recursive site state or restricted supplier documents. Missing private specifications remain FG01/FG17. No new material missing implementation beyond the now implemented IDS clause was identified within this review scope.

## Review evidence

- `runtime-independent-review/review-result.json` and focused raw logs: critical power/freshness/workload checks, all exit0.
- `ids-independent-review/final-review.json`, authored-suite and detached probes: all exit0.
- `accepted-v63-47954322738/software/manifest.json` and raw logs: historical 46-command acceptance only.
- `final-technical-review.json`: complete structured outcomes, gates and frozen hashes.
