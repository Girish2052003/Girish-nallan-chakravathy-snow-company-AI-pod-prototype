# Snow Nexus — V6.3 spec-to-code review

This review connects each request to the code, the test and the work that still needed a site visit. Start with Tim’s nine questions below. For the steps to run the whole current system, open the [main guide](../README.md).

This follow-up continues merged V6.2 main `45df256c1427130ce4446b53dde4bcd06ab8cf06`. It preserves V5 and the recovered V6/V6.1 work. The previous 43-command acceptance is historical evidence; changed code requires the fresh acceptance records linked from the [current evidence index](../evidence/snow-v63/README.md).

## Tim's nine outcomes

The final command outcomes are resolved in the complete source-to-test matrix, rather than inferred from the presence of a file. The following table states the implemented behavior and its evidence boundary. [The runbook](snow-v63-runbook.md) reproduces the current commands.

| Check | Implemented and checked in the available fixture | Remaining field boundary |
|---|---|---|
| T01 WAN and NOC visibility | Fibre/4G/loss/return, signed durable pages, independent process restart, separately signed current source frontier, backlog visibility, capture-age and receiver-clock checks | Real router/carrier/VPN/VLAN behavior, surveyed fibre routes, measured traffic and approved cross-host clock policy |
| T02 Modbus, SNMP, Redfish | Actual local TCP, UDP and HTTP fixtures; framing/identity/correlation and stale/missing/invalid readings | Installed maps/MIB/resources, units/scaling, SNMPv3 and device TLS, calibrated physical comparison |
| T03 Separate device identity | Pod approval; separate router, switch and every BMC key; signed enrollment/rotation/revocation; durable scope/version/expiry checks; pending-record consistency and conservative legacy cleanup | Production provisioning, CA/keystore/attestation and operational IAM acceptance |
| T04 CTL alarms | All 42 public groups and supplemental IRC condition, grouped predicates, timing, priorities, lifecycle, local holds and signed reporting; injected alarms remain distinct | Approved CTL revision/member list/polarity, installed observations, clear/reset/routing authority and physical detection |
| T05 Grid, UPS and jobs | Modeled compute loss, UPS-backed management and timed network shutdown, staggered restart; actual local CPU stop acknowledgment before exclusive portable transfer; pinned/tenant/locality fences | Physical UPS/end-of-life measurements, approved local start/reset, real GPU checkpoint/stop and previous-owner recovery |
| T06 XS caps and fallback | Simulated 11.7/12.2 kW caps and readbacks, cap-path failure, mapped-current fallback with priority1 first, cause-bound recovery, energized five-minute stability; P40 exception | Actual authorized Redfish application/readback and elapsed time, installed current mapping, fan-only recovery policy |
| T07 Capture configuration | Full immutable captured definitions, electrical/thermal quantities, counter epochs, late samples, duplicate/conflict handling and SQLite restart; meter-first profile binding and current-state version guard | Installed meter identity/map/calibration, phase/CT/flow conventions, capture clocks and signed configuration authority |
| T08 Local ash and fleet advisory | Local authority survives WAN loss; external unknown/expired data cannot clear it; shared road/power/fibre risks remain distinct | Approved PM10 thresholds/dwell/recovery, actual intake readback, site geometry and operational feed/notification policy |
| T09 Pod/NOC Kubernetes | Separate signed reporting and CPU processes, fixed pinned-TLS adapter, persistent queues/projections/reservations, local offline reporting and durable reconnect | The fresh isolated-cluster result is separate from local tests. Production/multi-host storage/PKI, real GPU work and recovery of a cold worker's old reservation remain open |

No row is hardware-accepted. Physical protection commands and remote resets are absent. A local fixture pass is labeled **verified in simulation**; only the separately executed disposable-cluster records can establish **verified in an isolated cluster** for their stated scope.

## Corrections found by this review

These are behavior changes supported by retained counterexamples and regression assertions, not a renaming of earlier passing results.

| Finding | Correction | Main executable evidence |
|---|---|---|
| A queued first delivery could look fresh because its arrival was recent | Keep its immutable signed page/ACK; bind each delivery to a separate signed current head and original fixture-record production time | `snow-v63-freshness`, `snow-v62-sync` |
| A receiver clock could move backward and make an already stale projection fresh again | Persist a global NOC clock high-water mark, including age-evaluating reads, other pods and legacy accepted-page times; report clock uncertainty after rollback | `snow-v63-freshness` |
| Meter-first receipts did not bind the pod profile | Every validated historical configuration establishes the same durable source profile | `snow-v62-provenance` |
| A snapshot could regress below a newer configuration already established by a meter | Current-state version must not trail any accepted configuration; legitimately late captures retain their older definition | `snow-v62-provenance` |
| A parseable pending enrollment record could disagree with the original proof fields | Validate exact pod/device/role/scope/key/expiry/payload bindings on restore; discard only unusable orphaned legacy enrollment challenges | `snow-v62-identity` |
| The P2 blocked-intake alarm did not stop modeled compute | At150Pa, preserve P2 and stop modeled servers/work; unknown pressure holds work; a confirmed local stop remains latched | `snow-v62-alarm-integration`, `snow-v62-sensors`, `snow-v63-contracts` |
| Numeric shedding order contradicted the documented ordinal setting | Rank1 is first; lower valid ranks precede higher ranks; equal ranks use a declared ascending-ID fixture tie-break | `snow-v62-power`, `snow-v63-contracts` |
| A completed or later unrelated feed episode could release a fan-only shed | Record the shed's recovery cause, release only feed-related sheds, and consume a completed feed episode; unknown legacy causes stay held | `snow-v62-power`, `snow-v63-contracts` |
| Darkness counted as stable operation on both feeds | Grid loss interrupts the return interval; only energized return starts a new300-second interval | `snow-v62-power`, `snow-v63-contracts` |
| Partial fire evidence could imply de-escalation | Retain the last known severe stage with UNKNOWN confidence until usable complete evidence supports recovery; explicit UNKNOWN clauses count even without a redundant aggregate | `snow-v62-reporting` |
| A negative leak reading could imply clearance while PCP was blind, or reappear after PCP returned | Require usable PCP continuity and a negative capture at/after dependency recovery; positive leak evidence remains protective and no priority is invented | `snow-v62-alarms`, `snow-v62-alarm-integration` |
| A governance test raced the scheduler between contract release and approval | Hold the old entitlement-denial probe through the existing consent API; approve the new contract before creating its separate metering job; keep the V5 `INVENTORY_BUSY` guard | `governance-v5` |
| Full acceptance found the original browser waiting indefinitely for fleet shutdown | Refuse new requests on retained HTTP connections during CLOSING with503 and Connection:close; preserve admitted-request completion and await original cleanup promises | `edge-process.test`, `browser`; [shutdown contract](snow-v63-shutdown-contract.md) |

The workload bridge also receives a regression for the related expired-observation/clock-rollback authorization case. A durable coordinator clock fence preserves the existing source-owner reservation and exact duplicate acknowledgment rules; it adds no owner-release permission. Its final implementation and raw results are included in `snow-v62-workloads` and the acceptance archive.

## Independent IDS reporting added during final reconciliation

The final source review separated one additional applicable clause from `part-ids`: IDS-01 reports directly to the NOC over its own path and separately to BMS-01. The earlier intrusion predicate did not implement that delivery relationship. [W35 and its executable contract](snow-v63-intrusion-contract.md) add two independently acknowledged, read-only signed fixture routes, durable retry/restart, explicit capture freshness and negative authentication/path tests. W34 retains physical equipment authority. No panel set/unset or real alert is implemented. The final matrix now has 172 rows; the earlier 171-row candidate and its green checks are historical evidence.

## Fresh source census and complete mapping

The [source-review inventory](snow-v63-source-review.json) records capture times, article IDs, classifications and hashes. The [172-row normative mapping](snow-v62-requirements.json) retains source → exact normalized requirement → profile → implementation → positive/negative check → resolved result → remaining gap.

| Source | Current review |
|---|---|
| Mail | Three accounts searched, all pagination followed;29 messages in9 threads read. All25 retained MIME bodies are unchanged. Four additions are GitHub CI notifications, including a test-race failure retained in this review. No new engineering attachment was obtained. |
| Snow Power | All121 visible English manual articles,119,000 rendered characters |
| Snow/Harvest articles | All10 full English articles and rendered notes,164,578 characters |
| Company/compute/team/roles |31 page/overlay views across30 URLs; this includes the supplier sign-in wall, not access to the private specs behind it |
| Harvest tours | All8 tours and50 steps, including the formerly inaccessible six-step Heat tour |
| Handoff and repository | Original V6.1 handoff, field gates and prior audit/ledger remain the starting evidence; current main and the changed implementation were inspected, with independent review of critical authored fixes |

Equal manual article counts and character totals are not a complete old/new byte-equality claim: the older full rendered body was not retained locally. The current complete capture has per-article hashes. Source bodies, private correspondence and runtime credentials are excluded from the public repository.

The six Heat-tour steps map to existing accounting, useful/rejected heat, demand, infrastructure and owner-boundary requirements. They introduce no new actuator authority or numeric protection threshold. The newly read team and career material assigns responsibilities rather than proving commissioned systems. The mine hot-water hygiene note remains a local physical owner responsibility, not a Nexus heater command or P40 cap.

The V5 server shutdown correction is an explicit exception to the earlier byte-identical runtime claim. All original requirement IDs and wording remain; R13’s implementation and test mapping now records this lifecycle correction. Core dispatch, worker ownership, model and local protection remain preserved.

The mapping contains 9 Tim checks, 55 additional public items,43 alarm predicates,36 preserved V5 rows,12 earlier user clauses,7 email scope/background items and10 current user constraints. The source review does not pretend that editor instructions, marketing claims, clinical/mining illustrations or physical protections are executable Nexus requirements.

## What “formally verified” means here

The review provides explicit contracts, independently computed oracles, bounded exploration of the actual transition implementation, negative controls that change actual runtime expressions, integration tests, raw logs and source hashes. It does **not** provide an unbounded machine-checked proof that every JavaScript, SQLite, network and hardware execution refines a complete private specification.

| Evidence | Bound and assumption |
|---|---|
| New power/intake contracts |2,738 cases: three candidate servers, seven PDU mappings, six priority permutations plus equal priorities, two profiles, two fault kinds, cap availability, four qualities, current/age/intake boundaries, bounded prior/future feed episodes and nine grid histories |
| Actual-code negative controls | Four mutations must fail: reversed priority, unrelated recovery, missing intake stop and missing energized stability |
| Signed freshness contracts |48 real loopback HTTP/SQLite scenarios: four capture ages ×three update counts ×ACK loss/no loss ×restart/no restart;26 rejected requests; three actual-code mutations; global read-clock and legacy checkpoint cases |
| IDS independent reporting | 64 actual-code histories and 256 accepted deliveries across two recipients, two captures, all 16 delivery schedules, both profiles and restart/no restart; three runtime mutation controls. Independent adversarial review adds 108 assertions, including 28 rejected reports and nine rejected acknowledgments. |
| Existing exploration | Preserved V6 plant/job, alarm quality, grid capacity, ownership and2,800 fallback transition checks retain their original bounds |
| Actual ownership | Honest local workers, signed scoped fixture requests, durable single authority, current revision stop proof; no grant to a destination while a previous possible owner remains |
| Clock and capture | Fixture clocks share an epoch; recorded source and receiver time cannot regress without an explicit uncertain/denied result. Production time means creation of a simulated record, not calibrated hardware capture or attestation. |
| Reporting helper | Strict same-commit/tree/source-hash, complete command census, raw log/hash, row mapping and cluster-record checks. Its synthetic guard tests are reporting tests, not fabricated product acceptance. |

The signed page schema remains `snow-signed-push-1`; a separate `snow-signed-frontier-1` header/receipt supplies freshness evidence. Both reporting peers must be updated together. Old queued records missing production time remain unknown until a valid new capture arrives. Existing immutable pending pages, original acknowledgments, model/profile configuration schemas and ownership fences are preserved. The tested Git commit identifies the implementation; a captured configuration hash is not software or hardware attestation.

## Remaining access and acceptance

[The field gate table](snow-v62-field-gates.md) names the exact artifacts, access, test and accepting owner for each open item. Invited supplier specifications, approved installed point maps, real clock/calibration evidence, physical protections, carrier behavior, measured Redfish application, actual UPS autonomy, GPU checkpoint handling, multi-host resilience and operational/domain acceptance remain open. No missing value is guessed.

The team route and Heat tour source-access gaps are now closed. The [subsequent V6.4 audit](snow-v64-source-and-editor.md) checked the public native v3 format and both supplied reference layouts. Installed and future variants still need their own evidence. No complete recursive sitemap, translations, every animated/canvas state, arbitrary map query or every external bibliography source is claimed as read.

The user explicitly authorized repository publication and merge to main on 8 December 2026 without another confirmation. That authorization does not change the exclusions on contacting Tim, production deployment, real alerts, physical writes or remote safety resets.
