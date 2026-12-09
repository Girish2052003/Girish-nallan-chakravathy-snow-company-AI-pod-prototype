# V6.3 public-source and implementation review

## Result

The fresh public-source review found substantive software defects, preserved their failing witnesses, and coordinated focused corrections. The website reviewer’s six edited runtime/test files are frozen and independently reviewed. The root-owned blocked-intake, priority, cause-bound recovery and energized-feed stability changes also passed this reviewer’s source/code inspection and focused executions. No additional safely implementable behavior was found in the newly accessible Heat tour. Physical/OEM, private specification, actual sensor/clock and operator gates remain open.

This is a bounded source-to-code review. It does not claim that every possible circuit/editor state, translated page, linked third-party bibliography, real device, physical protection or production cluster has been inspected or accepted.

## Fresh source census and comparison limits

| Source | Freshly read content | Capture |
|---|---|---|
| Snow Power Manual | All 121 visible English manual articles, 119,000 rendered characters | `manual-articles.json` |
| Snow/Harvest blog | All 10 English articles and their rendered notes, 164,578 characters | `blog-articles.json` |
| Company/compute/site pages | 31 page or overlay views across 30 URLs, 43,549 characters, including the team page/profiles and role detail pages | `company-pages.json` |
| Harvest map tours | All 8 tours, all 50 steps, plus visible landing/assumptions/legend material | `harvest-tours.json` |

`current-source-inventory.json` records article IDs, classifications, applicable requirement IDs, capture times and hashes. All 121 ordered manual IDs and the total character count match the earlier census. The old complete text is not retained as a local body; earlier local artifacts contain selected exact excerpts and census metadata. Therefore this review does **not** claim a complete old/new byte-equality comparison. The fresh complete rendered capture and per-article hashes now provide that baseline for a later review.

The supplier specification page still requires invited supplier sign-in. No private CTL/ELE/MEC/FIR/GRH or installed device specifications were obtained. No sign-in, submission, contact, physical control or production connection was attempted. Public educational details cannot substitute for those inputs.

The Harvest review captures every named tour step, not every arbitrary map query, individual node or hidden graph state. The map’s monetary figures are examples, not site billing or real-time measurements. Website source counts should not be presented as an exhaustive recursive crawl of translations, animated models or every external reference.

## Newly accessible Heat tour

The earlier review could not open this tour and covered 7 tours / 44 steps. This review opened and read all six Heat steps; current coverage is 8 tours / 50 steps. The per-step record is `heat-tour-reconciliation.json`.

| Step | Meaning and classification | Existing requirements |
|---|---|---|
| 1 | Virginia data-centre concentration is background for correlated infrastructure exposure. | A02, A06, H001 |
| 2 | Subscription money contributes to power costs; no tariff or billing algorithm is specified. | H001, W25 |
| 3 | Electricity-to-heat accounting supports separating generated, rejected and useful delivered heat; it does not establish full useful capture. | A01, W24, W25, H004 |
| 4 | Nordic district-heating examples are background, not evidence that a Snow installation is connected or commissioned. | A01, A08, H004 |
| 5 | Heat production and farm demand differ in timing and magnitude. Existing demand/rejection/storage constraints apply. | A01, A07, A08, H004 |
| 6 | Small farm pods share local infrastructure and useful heat. A general water reference does not add a water loop to the XS profile. | A01, A04, A10, W20, W24, H004 |

No new numerical safety threshold, alarm priority, actuator command or remote reset authority appears in these six steps. Existing code/test links are reconciliation anchors, not new independent test passes. Installed heat capacity and interface acceptance remain physical requirements.

## Reproduced defects and coordinated corrections

| Finding | Original evidence | Correction and bounded result |
|---|---|---|
| XS intake at 150 Pa raised P2 while leaving work and modeled servers running. | `initial-reproduced-findings.json` | Manual-sensor workload hold plus root model stop/latch now implement the D33 stop while retaining P2. Unknown pressure holds work without asserting a confirmed blockage; fresh clear evidence cannot remotely reset a confirmed latch. |
| Descending numeric shed-priority order contradicted the source’s priority 1-first setting. | `initial-reproduced-findings.json` | Root sorts ascending priority and uses an explicit deterministic server-ID tie-break. Valid priorities start at 1; invalid persisted priorities cannot become candidates and invalid snapshots are refused. |
| Missing fire sub-status could falsely de-escalate a previously known release/confirmation stage. | `initial-reproduced-findings.json`, `review-reproduced-findings.json` | Reporting preserves the previous severe stage with UNKNOWN confidence and emits evidence loss; an independent fresh escalation still registers. Explicit UNKNOWN clauses also imply uncertainty when the optional aggregate list is absent. JSON restart and complete fresh clearance are tested. |
| Leak=false was treated as clear while its PCP dependency was unavailable. | `pcp-dependency-witness.json` | A fresh known PCP is required to interpret negative leak evidence. Known positive leak stays protective with uncertainty if PCP is unavailable. No unpublished priority is assigned. |
| Restoring PCP resurrected pre-outage leak=false. | `review-reproduced-findings.json` | Persisted continuity/recovery timing now requires a negative leak capture at or after restored dependency coverage. Heartbeats, outages, unusable quality, age gaps, conflicting captures, JSON restart and old states without a timer are covered. |
| An old or unrelated feed episode could release a fan-only shed. | Root preserved reproduction and power tests | Recovery now applies only to cause-tagged feed sheds and consumes a completed feed episode. Unknown historical cause and fan-only recovery remain held pending an approved local procedure. |
| Grid outage counted toward the five-minute restored-feed interval. | `feed-grid-interruption-witness.json` | Root clears pending feed stability during loss, preserves the feed episode, and starts a fresh 300 seconds on energized return. The identical six-event witness now retains the 11.7 kW cap on the first restarted server. See `feed-grid-interruption-after.json`. |

The PCP continuity change uses the existing optional timer map, preserving the observation schema. Old states with no continuity proof are interpreted conservatively. This is normalized fixture evidence, not proof of actual cable coverage, sensor clock alignment or PCP hardware behavior.

## Current focused verification

The website-owned changes were independently inspected and rerun by the email/identity reviewer: alarm tests 58/58, reporting tests 24/24, sensor tests exit 0 and alarm integration exit 0. No unresolved material issue remained within the reviewed source clauses. The reviewer specifically reran the unchanged PCP and explicit-UNKNOWN reporting counterexamples.

This reviewer independently executed the following root/advisory checks, retaining commands, raw outputs and exit status in `independent-root-tests.json` and the referenced logs:

| Command | Actual result |
|---|---|
| `node --no-warnings tests/snow-v62-power.js` | Exit 0; exact pressure/current/recovery boundaries, cause history, BMS battery boundary and 2,800 bounded transitions. |
| `node --no-warnings tests/snow-v62-alarm-integration.js` | Exit 0; numeric/tagged intake stop, UNKNOWN work hold, no reset from clear observation, NOC projection rejection of impossible active blocked-intake state. |
| `node --no-warnings tests/snow-v63-contracts.js` | Exit 0; 2,738 bounded actual-transition cases and four rejected mutations of the real implementation. |
| `node --no-warnings tests/snow-v61-advisories.js` | Exit 0; separate VALS/VONA states, stale retention, no local mode changes and no inferred site coverage. |
| Preserved six-event grid-interruption witness | Exit 0; retains feedLostAt through darkness, sets bothAt=302 on return and retains 11.7 kW at restart second 422. |

The contract suite bounds three candidate servers, seven PDU mappings, six priority permutations plus equal priorities, two profiles, two fault kinds, cap availability, four qualities, selected current/age/intake boundaries, bounded prior/future feed episodes and nine grid histories. Four actual-code negative controls reverse priority, broaden unrelated recovery, remove the intake stop and remove energized recovery timing. They fail the expected independent assertions. This is useful executable bounded verification, not an unbounded refinement proof, device timing measurement or hardware acceptance.

Root owns complete clean-candidate regression/CI. Historical V6.2 accepted software, browser and isolated cluster results remain historical until current candidate evidence exists; this review does not relabel them.

## Full requirement reconciliation and remaining boundaries

`source-code-reconciliation.json` contains all 54 W/A/H public rows plus T04 and T08, each with its existing source requirement/profile, fresh source anchors, source classification, code hashes, positive/negative test references, actual-result policy and remaining gap. Detailed implementation review covers alarm observations, tagged sensors, reporting, thermal references, advisory separation and the root’s power/intake changes. Cross-review rows explicitly identify the parent/sibling coverage of identity, metering, workloads and preserved V5 scheduling; they do not pretend this reviewer independently reran every linked test.

Material source limits retained:

- Private alarm/device/register definitions, installed scaling, clock accuracy, freshness, calibration, priority and as-built topology remain required.
- Public ash text supplies neither numeric entry/clear thresholds nor dwell/hysteresis/recirculation limits.
- P40 room caps have no published numeric wattage; TCS values remain educational model references. Actual OEM protections are local.
- D33 alarm priority is P2 although its source consequence is a stop. Classification and local protection are separate.
- FACP independent-device confirmation, gas-release timing, HOLD/LOCK-OFF/door inhibition, EPO/earthing and spring-return dampers remain local physical protections.
- Farm pumps, backup heat, mixing, heat-rejection capacity and water hygiene are physical owner responsibilities. The mine article’s changehouse hot-water hygiene note does not authorize Nexus heater control.
- Editor layout, scales, sparklines, palettes, wiring and reset exercises remain Snow Power editor instructions. The Nexus viewer implements relevant reporting semantics without claiming complete editor parity.
- The existing louvre-heater rating inconsistency and historical XS energy/design differences remain explicit revision questions.
- Corporate recruitment, growth targets, clinical/mining model scenarios and map prices are background, not measured deployment scale, specialist validation or actuation permission.

`review-freeze.json` records the six owned file hashes, the independently reviewed root file hashes and private artifact hashes. Full copyrighted captures remain private research; public deliverables should use paraphrased requirements, short source locators, counts/hashes and actual verification evidence.
