# Snow Nexus V6.2 — implementation and verification report

Read this page when you need to explain why an early test run and the later GitHub run show different totals. Each total belongs to its own code version. The [main guide](../README.md) shows how to get a new result on your computer.

> **Historical local verification record.** The report below preserves the original **40 passed, 0 failed, 2 blocked** local result and its original scope. It is not the current publication outcome. The accepted GitHub result is **43 passed, 0 failed, 0 blocked**, with actual Chromium rendering at 390 px and 1440 px and a separately verified one-node Kubernetes fixture. See the [current publication results](snow-v62-publication-results.md) and [accepted combined 171-row matrix](../evidence/snow-v62/accepted-20261208/source-to-test-matrix.md) for the exact tested source and raw proof. Hardware, operator usability, accessibility, multi-host resilience and previous-owner recovery remain open.

This report records the local verification completed before publication authorization. On 8 December 2026 the user explicitly authorized publishing and merging the completed work into GitHub `main`. Later CI evidence is separate from this frozen local run.

## Tim’s nine requirements: result first

| Requirement | Result | Verified scope | Remaining evidence |
|---|---|---|---|
| 1. WAN and NOC visibility | Verified in simulation | Fibre → 4G → fibre and complete WAN loss; local modeled control and the reporting outbox continue, NOC observations age visibly, and signed durable replay resumes. Real TCP/HTTP and independent OS processes were used locally. | Real router/carrier/VPN behavior, traffic limits and tenant/management isolation; FG02. |
| 2. Modbus, SNMP and Redfish | Verified in simulation | Actual loopback TCP, UDP and HTTP fixtures with stale, missing, invalid, wrong-device, framing and order checks. A newer unavailable sample prevents an older good sample from restoring health. | Approved register maps, MIBs, Redfish resources, authenticated field transport and calibrated device comparison; FG03. |
| 3. Enrollment and device keys | Verified in simulation | Durable signed one-use enrollment and independent router, switch and per-BMC identities for both profiles; rotation, revocation, replay, expiry, capacity and restart negatives. | Production CA, keystores/attestation and connection to actual device and transport credentials; FG04. |
| 4. CTL-601 alarms | Verified in simulation | All 42 public alarm groups plus the separate IRC rule have typed observation evaluation. Raw numeric derivation, reported local status, composite rules and direct injection remain distinct; timing, priority, quality, recovery and latches are checked. | Approved CTL-601 export, grouped member inventory, local polarity/latching and real alarm delivery/acknowledgment; FG05. |
| 5. Grid, UPS and workload ownership | Verified in simulation | Simulated grid/UPS/network shutdown and staggered recovery, including exact timer boundaries. Real local CPU work stops and produces the authenticated current-revision release before destination execution; pinned jobs remain pinned. | Measured UPS/PLC behavior, GPU checkpoint/stop proof and operational fencing. A lost previous owner is retained as a possible owner; FG07/FG10. |
| 6. XS caps, fallback and 40 ft exception | Verified in simulation | Per-server 11.7 kW one-feed and 12.2 kW fan cases; failed cap path, fresh mapped PDU fallback, workload response, interrupted recovery and P40 feed exception. Cap records explicitly say simulated readback. | Authorized Redfish writes/readback with measured latency and approved fallback/recovery policies. No hardware application time was fabricated; FG08. |
| 7. Meter and configuration provenance | Verified in simulation | Sixteen normalized electrical/heat quantities and full immutable capture configuration; late arrivals, duplicates/conflicts, energy counter epochs, activation conflicts and durable restart are checked. | Installed PM-01/HM-FARM/PCP-01 identity, calibration, actual wire units/scaling and trusted capture/configuration authority; FG09. |
| 8. Local ash, fleet advisories and dependencies | Verified in simulation | Local ash authority remains separate from fleet advisories and road/power/fibre dependencies. Stale or absent external data cannot mean all-clear, reset a local hold or change physical controls. | Approved ash entry/clear thresholds, dwell/hysteresis, mapped site dependencies and local intake behavior; FG06/FG12. |
| 9. Pod/NOC Kubernetes placement | Still open for isolated-cluster acceptance | The signed reporting and CPU worker/coordinator deployment package and its local process behavior are included. Durable reporting, offline modeled control/outbox and ownership fences have local evidence. NOC-leased CPU work stops conservatively on authority/transport loss. | Run the supplied acceptance in a dedicated disposable cluster with enforcing CNI, persistent storage and a locally loaded image. No actual cluster was used; FG13. |

**This release implements and verifies the available isolated software scope, with explicit field, browser, cluster and ownership-recovery gates. It is not a hardware or production acceptance certificate.** No item is labeled “verified in an isolated cluster” or “verified on authorized hardware.” The matrix retains `fieldAccepted: false` throughout.

## What was preserved and what was delivered

The work continued the existing repository. The live V5 baseline was `7021425cc08297d6edfc8d6bbfbd1e42615bee49`. The recovered V6/V6.1 handoff was applied locally on `review/snow-v62-requirements`; all 166 recovered tracked files matched the handoff source archive byte for byte before new edits. Its SHA-256 was `e83de1518d93bdf70f4faad4f3ef68d5cfdca2ad4fd02319e3e0563cf777706e`. The recovered V6.1 content is at local commit `f42695b05ad6845d91f983a27757e9fd4fd80488`; local integration commit metadata can differ from the original mail patch without changing the source content.

The tested V6.2 commit is **`6b52a50057a09a58eb863e0ec64f23b5e1520450`**, tree `b4226d6f996bd21164533ed88821a2cfaa4fb715`, with **210 tracked files** in the verification inventory. Original V5 runtime, tenant/locality boundaries, launchers and field-acceptance flags were preserved. The release includes the full source archive, a combined patch from V5, an incremental patch from recovered V6.1, the reproducible runbook, demo JSON/HTML, this report, a resolved matrix, source census, raw current logs and retained earlier failures/review witnesses. At the recorded local verification point, nothing had been pushed, merged, deployed externally or sent to Tim. GitHub publication was authorized afterward; production/physical operations and contact with Tim were not.

## Complete source coverage and its limits

The source review covered all five relevant complete email threads, including Girish’s replies: 25 messages across searches of three connected accounts. No technical specification attachment or private engineering link was found in those relevant threads. Private bodies, email headers and downloaded email captures are excluded from this release.

The public corpus contains **121 rendered Snow Power manual articles**, all **10 indexed English Harvest articles**, relevant company/compute pages and seven accessible map tours containing 44 steps. Every recovered repository file was reviewed: 165 text files, including historical evidence, and one image. The source census distinguishes 79 manual articles mapped to requirements, 39 physical/component background articles and three supporting-context articles. Background and editor instructions remain visible in the census instead of being silently converted into actuator requirements.

This is completeness over the inventoried corpus. Private supplier specifications were behind an access wall; the independent team route was not verified and the heat tour did not open. No complete sitemap, all translations/assets, hidden map data or every third-party bibliography target was obtained. Those limits are recorded in [the source census](../evidence/snow-v62/final/source-census.json), with per-article disposition in [the manual census](../evidence/snow-v62/final/manual-article-census.csv). A blocked source was not guessed.

The register retains conflicting public numbers: HTR-103 rating versus stage totals; early XS monthly energy versus later average and nominal power; P40 article versus manual power figures; seven schematic server tags versus 21 declared physical servers; and trend-color differences. Source revision, quantity and boundary must resolve those conflicts before commissioning.

## Additional A-to-Z items

The [complete matrix](../evidence/snow-v62/final/source-to-test-matrix.md) contains **171 rows**: nine explicit checks, 54 additional public items, 43 alarm predicate rows, 36 preserved V5 requirements, 12 earlier user clauses, seven additional email scope/background items and ten current user constraints. Each row has source, exact normalized engineering requirement, applicable profile, implementation, positive test, negative test, actual current command evidence and remaining gap. “Exact requirement” is the normalized engineering clause; it is not represented as a verbatim quotation of private correspondence.

Beyond the nine checks, this release implements or preserves:

- **All 14 named XS sensor tags**, with independent simultaneous rack readings, missing/stale/invalid quality, conflict detection, original capture configuration, late delivery and restart. Missing required data conservatively holds dummy work under an explicitly declared fixture policy; the source does not assign that policy to every physical tag.
- **Sixteen electrical and heat measurement channels**, including power, energy, apparent power, power factor, phase voltages/currents, neutral current, heat flow and supply/return temperatures. Normalized units and channel names are fixture contracts; vendor registers, CT polarity and calibration remain gates. P40 heat measurement is not silently assigned to XS.
- **Read-only P40 thermal reference values**, including published 50°C/53°C cap references and higher local protection ranges. Original observations accompany the projection and ingestion recomputes it. Unpublished room cap steps remain absent. The projection is not a physical cap, OEM shutdown confirmation or remote reset.
- **Priority text and shapes, lifecycle history and a self-contained HTML report.** Raised/escalated/cleared and lost/restored evidence remain distinct. The HTML has no remote control action or external asset dependency. Renderer/escaping checks establish software output behavior; browser layout and operator acceptance remain open.
- **Time-weighted power/energy accounting** with explicit expiry, gaps, configuration boundaries and counter epochs. A complete-window result is withheld when coverage is incomplete. Window-end values are labeled as such. PUE remains unavailable without an independent complete IT-plus-network denominator; the demo does not invent one.
- **Signed outbound reporting and workload placement packaging** with durable volumes and isolated fixture identities. Existing loopback behavior remains distinct from the explicit isolated deployment transport. A restart cannot fabricate a release from a previous possible workload owner.
- **Preserved V5 fleet, thermal/farm, commissioning, governance, tenant/locality and sector-workload behavior.** Synthetic domain adapters, mock meter values and educational profiles do not establish clinical, industrial, financial or commercial product accuracy.

Physical obligations remain with qualified local systems: fire/gas release, EPO, earthing/RCD protection, damper/pump/valve control and approved commissioning. These are represented as observed requirements or open evidence gates, with no Nexus authority to bypass or remotely reset them.

## What actually ran

The final verifier ran from a clean detached checkout of the exact commit above. It recorded commands, cwd, exit status, duration, raw stdout/stderr, source SHA-256 values and log SHA-256 values. The source and Git status were checked again at completion and remained unchanged.

- **40 commands passed; 0 commands failed; 2 browser commands were blocked.**
- The run includes 38 Node entrypoints, including the preserved 18-suite `tests/all.js` aggregator, and two shell-syntax checks. The aggregator’s suites are not counted as another 18 shell commands.
- Runtime: `v24.22.3`; `OpenSSL 3.5.9 29 Sep 2026 (Library: OpenSSL 3.5.9 29 Sep 2026)`.
- Both existing browser commands were actually attempted. Playwright’s Chromium executable was unavailable; the earlier official installation attempt was denied by network policy. A dependency block is not a browser pass.
- No Kubernetes/container runtime or authorized physical rig was available. YAML/source review and local process tests do not establish CNI, storage-controller or hardware behavior.
- The recovered V6.1 baseline separately passed all 22 selected entrypoints before implementation. Baseline evidence is retained as historical comparison and does not replace the final run.

The current [verification summary](../evidence/snow-v62/final/verification-summary.md) lists every command and links its [raw manifest](../evidence/snow-v62/final/manifest.json) and logs. Resolved matrix verification levels are: {"verified in simulation": 118, "still open": 20, "not applicable — background/editor": 3, "documented and traced": 28, "not applicable — superseded instruction": 1, "not applicable — correspondence": 1}. Actual row dispositions are: {"LOCAL_CHECKS_PASSED": 134, "NO_EXECUTABLE_CHECK_APPLICABLE": 4, "MAPPING_CHECK_PASSED": 28, "PARTIAL_BLOCKED": 5}. These are row-level traceability dispositions, not a count of physical devices or independent experiments.

## Executable invariants and declared bounds

| Check | Bound | Practical meaning |
|---|---|---|
| V6 plant exploration | Depth four, 160-second time steps, both profiles; 32,208 transition visits | Grid/trip/feed, compute, queue, cap and priority invariants in that domain; exact timers checked separately |
| V6 ownership exploration | Depth four; 1,865 transition visits | No duplicate modeled local owner or release without receipt; pinned work is retained |
| V6.2 fallback exploration | Seven actions, depth four, ten-second steps; 2,800 visits; one job and one explicitly mapped PDU | Failed-cap/fallback ordering and priority/cap invariants in the stated fixture |
| Alarm quality exploration | Five quality classes, depth four; 780 transition visits | Missing, stale or invalid evidence cannot become healthy by that path |
| Original grid oracle | 81 capacity combinations × 27 ordered request sequences; 6,561 transitions | Serialized reservations agree with an independent arithmetic oracle |
| Actual CPU ownership | At most eight sites and 128 immutable jobs; one durable authority; five-second observation and worker leases | Source CPU termination and accepted current-revision release precede destination execution, assuming honest workers and trusted fixture endpoints |
| Accounting oracle | 81 bounded irregular sample cases versus an independent one-second oracle | Declared interpolation/integration preserves missing coverage and configuration boundaries |

These are executable bounded checks, not a proof over all executions or a formal refinement proof of every runtime instruction. Transition visits are not unique states. Real GPU checkpoints, arbitrary clocks, Byzantine devices, multi-region consensus, physical elapsed timing and unbounded liveness are outside these bounds. Queue/history/storage limits are documented in the runbook and fail visibly or report a history gap.

## Important defects found and corrected

Independent review produced concrete negative witnesses. The corrected behavior rejects unsigned durable enrollment overrides and enrollment commits beyond the 1,024-device bound; prevents stale good telemetry from overtaking newer unavailable evidence; covers all-IRC-failed and individual ASD fire predicates; preserves protective/unknown holds; rejects configuration forks and retroactive activation conflicts; retains duplicate receipt clock fences; and recomputes tagged-sensor/thermal projections instead of trusting forged derived fields.

The renderer review also fixed contradictory quality/freshness claims. Deployment review corrected atomic command publication, boot identity and the namespace-read failure guard. The raw earlier failures remain in `evidence/history/`. The first full clean run at `71d3ae7` recorded 39 passes, one failure and two browser blocks; it is retained in `evidence/first-clean-run`. Its provenance test manually changed a snapshot time without recomputing the newly validated thermal reference. The valid test fixture was corrected to advance through the actual clock transition; validation and the retrospective configuration-conflict negative were unchanged. An independent old/new witness and focused pass are retained in `evidence/final-fixture-correction`, followed by the complete new clean run reported above. Two earlier failures were incorrect test expectations, which were corrected and are identified as such. A suspected V5 reset defect was disproved and no such runtime edit remains. Earlier successful “first” runs are not mislabeled as failures. [The historical evidence index](../evidence/snow-v62/Historical-Evidence-Index.md) explains these dispositions; its earlier packaging-open statement is superseded by this release’s new package. The final clean manifest takes precedence over intermediate hashes and logs.

## Remaining gates and exact next evidence

[Field-Gates.md](snow-v62-field-gates.md) records 17 gates with artifact/access, acceptance test and accepting owner. The next inputs are concrete:

1. Approved revision-controlled P-002/P-001, CTL-601, ELE-301/302, FIR-401, MEC-101/102/103 and GRH-001 material, installed BOM and supersession map. Reconcile all public-model conflicts, signal ownership and missing mappings.
2. Authorized isolated router/switch/BMC/meter/PLC access and vendor maps. Verify read values against references, provision actual keys, exercise outage/rotation/revocation and measure network isolation and Redfish application/readback timing. Physical write tests require separately authorized rigs and owners.
3. Qualified electrical/thermal evidence for UPS load/autonomy, staggered restart, cap fallback, local fire/ash protections, farm heat/no-demand rejection, independent backup and meter calibration. Approved ash thresholds, fan-only shed recovery and unpublished P40 cap steps must come from owners.
4. A dedicated disposable Kubernetes context, NetworkPolicy-enforcing CNI, persistent storage, build/runtime tools and locally loaded fixture image. Execute the new placement/reconnect/restart acceptance and retain versions, exact commands and outputs. A killed or unreachable previous job owner needs authenticated release or a separately approved fencing proof before reassignment.
5. A working authorized Chromium/Playwright environment. Run both existing browser suites and visually accept the new report with operators; local HTML generation is not that acceptance.
6. For production use, independently accepted encrypted transport/PKI, key custody, replica/quorum design, backup/restore, capacity, role/tenant review, lawful domain data, validated sector models and actual entitlement/settlement boundaries.

No inaccessible private artifact, physical test or missing cluster was silently replaced by a mock pass. All available local implementation and verification evidence is supplied; field acceptance remains explicitly open.
