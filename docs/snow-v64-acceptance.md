# Snow engineering demonstration and acceptance

Tim's requested presentation starts with one air-cooled XS reporting to one network operations centre (NOC). The liquid-cooled 40 ft pod joins later. Start here for that exercise. The fleet control room separately demonstrates multi-farm scheduling.

## Show the system

Open the [recorded HTML report](../evidence/snow-v64/showcase/report.html) or its [underlying JSON](../evidence/snow-v64/showcase/report.json) for a complete example. On GitHub, download the HTML file and open it locally. The report is self-contained.

Use Node 24 with OpenSSL. Install the locked SNMPv3 reader once, then execute the exercise locally. The output directory must be new.

```sh
npm ci --ignore-scripts --no-audit --no-fund --prefix deploy/snow-v64-protocol
node runtime/snow-v6/showcase.js ../snow-review-output
```

Open the HTML file identified by the launcher. The JSON beside it preserves the inputs, actual receipts, sequence numbers, source configurations, outcomes and evidence boundaries. The report starts with a single XS and expands to two pod profiles. It uses real sockets, signed messages, SQLite and CPU execution. The plant and its clocks are simulated. The XS has nine B200 servers and the 40 ft model has 21. Their approximately 136 and 257 kW design examples come from the engineering brief. Earlier Harvest averages and agricultural energy estimates have separate measurement boundaries. They remain attached to their sources.

For an interactive presentation, run the five-gateway control room in another terminal.

```sh
node runtime/demo.js --mtls
```

| Open on the address printed by the launcher | What to show |
|---|---|
| `/` | Five gateway processes, suggested placement, last readbacks, farm heat, cold front and regional volcanic exercise. Disconnect a site and compare local protection with what the centre can know. |
| **Engineering report** | Opens the completed protected XS and 40 ft walkthrough directly in the served browser. |
| `/operator.html` | Select either engineering profile, inspect electrical and thermal channels at the same instant, then compare an alarm transition with the corresponding history. An incomplete metering interval has a visible gap. This page plays back a fixture. |
| `/reference.html` | Search every captured public-editor component for XS, XS with greenhouse or 40 ft. Inspect source tags, observations, missing fields and where the public editor disagrees with the manual. Imported observation frames stay in the browser. |

The fleet uses its historical farm-planning profiles. The engineering report and operator replay use the separate electrical-design profiles. A building block in Snow's editor indicates a design option. Establishing whether it is installed at a farm requires the site's inventory.

## From source to observed behavior

The [public-source review](snow-v64-source-and-editor.md) records the outcome of the line-by-line triage. The [source census](snow-v64-source-audit.json) records the checksums and locations for 121 English Power manual articles, 43 primary English views, 28 additional English views, 69 views requested in Icelandic, and eight guided tours with 50 stages. The [manual block index](snow-v64-manual-clauses.json) identifies the 1,999 rendered blocks individually and explains how to interpret each evidence classification. The [source register](source-register.md) covers the Harvest, farm, compute, company and external hazard sources. The engineering, profile, demonstration order and earlier farm/heat objectives from the correspondence are normalized in the [172-row requirement register](snow-v62-requirements.json). Meeting logistics remain background. The public repository contains no private email transcript.

| Requirement | Observable outcome in the demonstration and checks |
|---|---|
| T01. WAN and NOC | Fibre, reduced cellular reporting and total WAN loss produce distinct states. Confirmed deliveries survive process restart. Backlog replay cannot make old plant data current. A separate Linux routing exercise checks the encrypted path and the independence of the management VLAN. |
| T02. Instrument collection | A loopback Modbus meter supplies eleven electrical channels. A locked SNMPv3 authPriv reader and mutually authenticated Redfish client read independent instrument endpoints. Absent, invalid and stale observations retain their own quality. |
| T03. Credentials | Router, switch and individual BMC identities have enrollment, scope, rotation and revocation. The Redfish read checks the enrolled peer before and after receiving its response. |
| T04. Alarms | Each of the 42 CTL-601 table groups retains its source priority and row order. The in-row cooler condition has its own source. Test the local protective response, simultaneous alarms, an escalation, a clearance and a stale observation. |
| T05. Grid, UPS and work | The simulation drops compute, observes management on backup, reaches the 480-second shutdown, and stages return after 120 stable seconds at 30-second intervals. A real CPU job saves state and resumes the remaining work on another worker. An uncertain original owner blocks transfer. |
| T06. XS cap and fallback | A single lost feed starts a common ten-second deadline for all nine 11.7 kW readbacks via the simulated management switch. Missing, stale or mismatched receipts withhold work. The public fallback uses mapped PDU current and ordered shedding. A 40 ft single-feed loss has its separate behavior. |
| T07. Energy and configuration | A PM-01 capture and the P40 HM-FARM path via PCP-01 preserve device, quantity, unit, timestamp and configuration version/hash. Missing or incompatible denominator measurements suppress PUE. Late samples and counter rollover/reset boundaries have separate tests. |
| T08. Ash and shared hazards | Continuous fresh local PM10 evidence can stop XS compute. Unplugging and reconnecting the WAN cannot release it. Local review and staged restart follow clearance. The fleet layer separately handles shared road, fibre and power exposure, advisory expiry and data loss. |
| T09. Distributed operation | The scheduler, local workers and reporting persistence can run in separate processes and Kubernetes workloads. The isolated cluster test suspends the XS logical node, observes the other sites and checks ownership before and after recovery. |

Use the [clickable 172-row index](snow-v64-requirement-index.md) to go from a requirement straight to its tests. Read the [software evidence map](snow-v64-evidence-map.json) alongside the requirement register. A test can establish a subclaim, such as refusal of an expired cap receipt. It cannot verify every sentence in its parent article. Each full CI run resolves every requirement's named checks to hashed command output in `v64/coverage.json`; `v64/manifest.json` names the exact source tree. The artifacts from the independent network and cluster workflows record their own environmental evidence.

The [integrated 74-command receipt](../evidence/snow-v64/integrated-run/README.md), [independent network readbacks](../evidence/snow-v64/network/README.md), [logical-node ownership trace](../evidence/snow-v64/cluster/README.md) and [early acceptance receipt](../evidence/snow-v64/reference-run/README.md) include their tested tree. The [9 December live hazard receipt](../evidence/snow-v64/imo-retrieval.json) records successful read-only calls to both IMO products. It contains 33 normalized system entries per product. Hazard scenarios injected through the exercise controls use synthetic sites and events. The separate live advisory reader retains provider attribution and timestamps.

### Reading the 1,999 Power blocks

The final census classifies 363 blocks by a tested behavioral subclaim, 246 as education or editor interactions, 502 as equipment or explanatory references, 54 as physical or human procedures, 830 as headings or navigation, and four as explicit source-conflict blocks. Twenty-one of the human-procedure blocks additionally have a tested read-only representation of the public first-response guidance. Every block has a disposition. Actual equipment parameters in a reference block still need site evidence. The [public-source review](snow-v64-source-and-editor.md) also records disagreements between the editor and the prose, including transformer alarm and thermal-cap thresholds.

For a design variation, run the [native-board replay](snow-v64-native-replay.md). It accepts a bounded v3 circuit file and optional timed events. Users can inspect per-wire and per-component readings without an installation. The [field symptom guide](snow-v64-field-diagnostics.md) explains how the report distinguishes possible causes from observations. The company platform includes a dated, read-only price calculator whose published on-demand, rental and colocation configurations can be compared with [the recorded examples](../evidence/snow-v64/public-compute-offers.json).

## Plant and operational boundaries

| Domain | Executable software evidence | Remaining acceptance input |
|---|---|---|
| XS ventilation, ash and extraction | Fourteen source tags, alarm timing, damper and extraction observations, greenhouse air path and a hold across loss of communications. Three reference frames expose actual public software readings. | Installed air path, PM10 calibration, field thresholds/clearance, verified movement and site airflow. |
| P40 cooling and heat | CDU roles, leading/fallback circulation, independent farm pump, backup heat, exchanger and cooler limits, glycol temperatures, room/rack thermal protection and conservation. | Actual fluid, piping, pump/valve curves, calibrated heat meter, approved OEM/TCS settings. |
| Leaks, batteries, fire and electrical protection | Per-rack leak observations, missing sensors and alarm reporting, independent battery states, detector voting, HOLD/inhibition, timed panel outputs, EPO readbacks and recorded commissioning evidence. | Physical selectivity, earth measurements, certified fire-system inspection, actual emergency equipment and qualified personnel. |
| Optional equipment | Simulated farm board, interlocked source transfer, battery charge, diesel startup and finite energy. A separate thermochemical study compares parameterized storage and an equivalent no-storage case. | Installed equipment, fuel, battery capacities and a specified storage chemistry, material limits and calibrated performance. |
| Network and tenant ownership | Scoped signatures, transport encryption, durable replay, logical Kubernetes placement, a real resumable CPU computation and denial when an old owner could still execute. | Carrier/route survey, site keys, host time policy, independent physical hosts, tenant GPU checkpoint format and permission to move data. |
| Human and operational acceptance | Alarm display, dual paths, read-only operating history, served operator console, keyboard interaction and browser regression. | Snow's chosen alarm recipients, operational IAM, escalation rules, delivery receipts, operator trials, and approval of the site procedure. |

The [plant contracts](snow-v64-plant.md), [protection contracts](snow-v64-protection.md), [instrument definitions](snow-v64-device-reads.md), [network fixture](../deploy/snow-v64-network/README.md) and [Kubernetes exercise](../deploy/snow-v64/README.md) give reproducible detail. Where the public manual and editor diverge, the implementation preserves both references. Examples include the PM-01 trace colour, rack intake band and thermal-cap behavior. A public simulator can establish what that software does. Selecting a field setting requires Snow's approved revision.

## Reproduce the acceptance evidence

Start from a clean checkout and install the pinned SNMP packages and the browser dependencies listed in the acceptance workflow. Use new absolute output paths outside the checkout.

```sh
node scripts/verify-snow-v62.js /tmp/snow-baseline-check
node scripts/verify-snow-v64.js /tmp/snow-current-check /tmp/snow-baseline-check/manifest.json
```

To reproduce the public software models separately, install Playwright/Chromium as described in the [public-model workflow](../.github/workflows/snow-v64-public-model.yml). Run `node scripts/verify-snow-v64-public-model.js` to fetch the reviewed public modules, or pass `--module-dir /path/to/verified-cache` to compare offline. The verifier checks source digests before execution and compares independently regenerated observations.

A source hash mismatch stops the replay before the browser opens. Online acquisition retries the same official path with the expected digest in the query. If either response differs from the approved bytes, only a matching response can be used. When neither matches, the standalone workflow prints a read-only comparison of all 19 public representations so the changed revision can be reviewed. A normalized or approximate source hash never authorizes execution.

The second command checks the first run's source tree and log digests, executes every V6.4 suite and the protected demonstration, then resolves the full requirement register against the results. Bounded enumeration, integration measurements and source matching establish different claims. Host failures on independent physical machines and unrestricted behavior of arbitrary tenant programs remain outside these exercises. The [commissioning register](snow-v62-field-gates.md) records the external evidence and accepting roles. Preserve an unresolved conflict when no approved source settles it.
