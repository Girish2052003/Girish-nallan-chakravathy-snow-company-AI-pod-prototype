# Snow Nexus design plan

A pod runs computer jobs. The heat can warm a nearby greenhouse. This independent prototype shows how several farms can share work, who may move a job, what to do when a pod loses its link, and how the grower can see a heat shortfall. Start the demo with [Tim's guide](README.md).

| What to inspect | What actually runs | Where to check |
|---|---|---|
| Tim's engineering brief | Start one XS pod with nine B200 devices and one central control room (NOC). Then add the 40 ft pod with 21 B200 devices. The program models the electrical equipment. | [Engineering walkthrough](docs/snow-v64-acceptance.md) and [172 requirements](docs/snow-v64-requirement-index.md) |
| The farm fleet | One central process and five gateway processes at three test farms. Each gateway reports its own readings, receives jobs and returns a receipt. The five inventories have 134 named points in total. | Run `node runtime/demo.js --mtls`. Use the [sensor guide](docs/devices.md) and the [fleet requirements](docs/coverage.json). |
| Customer jobs and contracts | The investor launcher adds seven local CPU workers. It trains models on generated examples, checks results, tracks who may release a model and saves its history. | [Investor walkthrough](docs/investor-release.md) and [company requirements](docs/company-coverage.md) |
| Results and limits | An earlier V6.4 clean run passed 74 commands. That receipt records its own tested tree. The software checks, browser, network and cluster each have their own results and scope. | [Earlier V6.4 receipt](evidence/snow-v64/integrated-run/README.md), [earlier V6.3 results](evidence/snow-v63/accepted-47967393207/README.md) and [site sign-off list](docs/decisions.md) |

## 0. What Snow published

Start with the [public design sources](docs/source-register.md) and [electrical manual and editor review](docs/snow-v64-source-and-editor.md). Each source entry names the page, the design detail and the question it raises. The [manual index](docs/snow-v64-manual-clauses.json) maps individual passages. The [engineering evidence map](docs/snow-v64-evidence-map.json) links claims to software tests and lists what still needs to be measured.

| Sources | What they tell us |
|---|---|
| S1 and S6 | Snow's mission, two pod sizes, host farms, dedicated servers, customer-owned hardware and European Economic Area (EEA) data rules. The first-operation target in the reviewed pages was 2027. |
| S2 | Twelve topics including farm heat, shared power limits, separate fibre routes, time zones, water storage, ash and shared hazards. |
| S3 | The farm owns its water pump. The published 40 ft example uses about 53 °C supply and 28 °C return, with about 180 kW typical recovered heat and 212 kW peak in the notes. |
| S4 and S5 | The 20 ft XS gives off warm air. Its greenhouse captures part of that air. One XS article says 9,900 kWh per month. A later one says 89 kW average, or 64,080 kWh in 30 days. Keep both source values. |
| S7 and S8 | The public Power manual and editor describe circuits and example files. Dated, installed drawings, part lists and device addresses still need the site owner. |
| S9 | Harvest describes farm and customer uses. Its examples guide software cases and host reports. |
| H1–H5 | Icelandic sources for volcano status, aviation notices, hazard areas, civil protection and weather. Each has a different purpose and time period. |

The older farm examples use 89 kW for XS and 220 kW for the 40 ft pod. The engineering reference profiles use 136 kW and 257 kW. Keep the profile name, source, quantity and unit with every result. An average in a blog cannot set an electrical protection limit. Snow's 10 m³ water example holds about 290 kWh across a 25 °C change. A different store using chemicals needs its own materials, limits and measurements. The XS example has no water tank.

## 1. What takes priority

1. Protect people. Respect civil orders and the site's electrical, fire and local safety devices.
2. Keep the pod within its cooling limits. A local trip stays in charge if the central service fails.
3. Keep the grower informed about heat, backup and any shortfall. Respect each customer's server, data location and contract. Report service loss where these limits prevent a job.
4. Meet job deadlines where capacity and rights allow.
5. Among eligible sites, favour useful heat, fair use of capacity and lower cost. Only computing work can move between farms. Any extra work run solely for heat would need its own agreed terms.

## 2. Who controls what

| Part | Job and limits |
|---|---|
| Central fleet service | Collect gateway readings, check shared power and fibre limits, select jobs, issue time-limited offers and keep receipts. Only one owner can issue jobs for a given site and time period. |
| Site gateway | Keep a local clock, identity, device list and send queue. Check each request and report what actually happened. Keep local protection running when the central link drops. |
| Site controls | The local controller (PLC), building system (BMS), hardwired protection and emergency stop belong to the site. Trained owners set real limits and approve a real restart. |
| Farm and grower | The farm controls its thermostat, pump and backup heat. The local cabinet can keep an alarm while the central service is down. Keep manual operation available. |
| Network owners | Record fibre routes, shared ducts, other power dependencies and spare bandwidth. A second cable in the same duct can fail at the same time. A field design also needs separate farm, tenant, management and backup networks. |
| Customer | Sets job ownership, allowed sites and data use. The fleet receives job IDs. Prompts, training data and credentials stay in the customer's own system. |

For a field service the plan calls for redundant EEA hosting, replicated records, a single command owner, and read-only operation when ownership is uncertain. The [local recovery guide](docs/architecture-v5.md) shows the one-machine case a reviewer can run.

## 3. What each gateway reads

The [point list](docs/points.json) names each demo signal. The [device guide](docs/devices.md) covers ownership, units, timing and quality. The [engineering device checks](docs/snow-v64-device-reads.md) cover the separate electrical profiles.

| Group | Examples | Why the reading matters |
|---|---|---|
| Electricity | Meter kW and kWh, phase voltage and current, frequency, breaker and power supply status | Check power use and limits. Read status from the equipment that owns protection. |
| Compute | Server health, GPU temperature and memory, power, network, job and saved progress | Check whether a job fits and whether its old owner has released it. |
| XS air | Inlet and exhaust temperature, fan speed, filter pressure, ash, vent position and greenhouse fan | Check the air path before counting usable capacity or farm heat. |
| 40 ft water | Supply and return temperature, flow, pressure, fluid level, leaks, pump, valve, heat exchanger, dry cooler and optional tank | Check whether the pod can cool itself and whether the farm can use the heat. |
| Farm | Indoor and outdoor temperatures, humidity, bed conditions, light, vents, thermostat feedback, backup and any farm pump | Show what the farm needs, what arrived and what is missing. The owner chooses which real signals to share. |
| Hazards and links | Wind, snow, ice, ash, local gas or vibration where fitted, fire, smoke, water, door, emergency stop, fibre health and clock quality | Match messages to the right source and site. A bad or absent reading stays unknown. |

Each device record needs an ID, site, owner, model, firmware, protocol and address, unit, range, sample time, calibration, quality, approval and safe local response. Connectors identify the device, read it, check units and values, then publish. Demo connectors use named fixtures. Test timeouts, retries, reconnects and duplicates. Field choices such as Modbus, OPC UA, BACnet, Redfish, DCGM, SNMPv3 and MQTT depend on the approved device. Keep vendor addresses and safe settings unknown until supplied.

## 4. How a message reaches the other end

The farm gateway sends a batch of readings. The central service checks its identity and sequence and saves a receipt. The scheduler offers an eligible job until a stated time. The gateway accepts or holds the job, then reports what it actually applied. A lost reply leaves the old reservation in place. See the [actual wire messages](docs/wire.md), [telemetry schema](schemas/telemetry-1.0.json) and [transport guide](docs/transport.md).

The field proposal uses MQTT 5 with mutual TLS. Each end proves its identity. The topic is `nexus/v1/sites/{site}/pods/{pod}/telemetry|status|events|intent|ack`. Use one access rule per identity. Important messages use QoS 1, so a receiver must handle repeat deliveries. Optional fast measurements may use QoS 0. Keep critical events in a durable send queue. Leave executable commands off retained topics. A disconnect notice records lost contact.

A message records its version, type, ID, site, pod, device where needed, boot ID, sequence, observation and send times, trace, policy version, payload and verified sender. Check size, time, type, units, ranges, identity and replay. Keep the original value alongside the converted value. Use GOOD, SUSPECT, STALE, INVALID, UNAVAILABLE or SIMULATED where the profile calls for it. Keep proposed intent types and time limits narrow. An acknowledgement cannot reset protection.

The following single-point examples belong to the proposed field format. Wire 1.0 in the running five-gateway demo sends a full inventory over local HTTP or mutual TLS.

```json
{"schema_version":"1.0","message_type":"TELEMETRY","message_id":"demo-1","site_id":"farm-demo-a","pod_id":"xs-a","device_id":"inlet-1","boot_id":"boot-demo","sequence":12,"observed_at_utc":"2026-11-29T00:00:00Z","sent_at_utc":"2026-11-29T00:00:01Z","trace_id":"trace-1","policy_version":"sim-1","payload":{"quantity":"inlet_temperature","value":8.2,"unit":"Cel","quality":"SIMULATED","source":"digital-twin"}}
```

```json
{"schema_version":"1.0","message_type":"INTENT","message_id":"cmd-demo-7","site_id":"farm-demo-a","pod_id":"xs-a","boot_id":"controller-demo","sequence":7,"observed_at_utc":"2026-11-29T00:00:02Z","sent_at_utc":"2026-11-29T00:00:02Z","trace_id":"trace-2","policy_version":"sim-1","payload":{"action":"DRAIN_PORTABLE_JOBS","intent_id":"cmd-demo-7","epoch":4,"expected_state_version":9,"expires_at_utc":"2026-11-29T00:00:32Z","reason_code":"SIM_HAZARD","scope":"SIMULATION_ONLY"}}
```

## 5. What happens when something fails

Track five things separately. Is the link up? Is there a safety hold? Can the pod take jobs? Can it supply heat? Are the readings usable? A single green light could hide a blocked road or an old reading.

When a heartbeat expires, stop offering work and show the last report's age. A disconnected gateway keeps its local limits and existing job expiry. On reconnect, compare the full state, sequence and receipts before giving out more work. Keep one incident history when alarms repeat. Wait for fresh clearance, site access, a local inspection and separate authorised review before a staged recovery. Closing a warning alone leaves the hold in place.

## 6. How the scheduler picks a farm

1. Check the tenant, permitted country and site, server size, memory, link and job type. A customer-owned job stays pinned. A large training job may need to fit on one server. Moving a job that uses a checkpoint needs a usable saved copy.
2. Reserve power and bandwidth at every shared level. Include other farm load and held jobs. Apply hazard restrictions to shared routes as well as pods. When a job cannot fit, queue it and show the reason.
3. Compare the eligible sites. Use expected local heat demand, current useful heat, store level, deadline, bandwidth, transfer cost and the chance that sites will fail together. Tenant work arriving from different time zones can change the best choice.
4. Keep a job with its old worker until the release is confirmed. Show where portable work went, which pinned work stopped and where the farm still needs heat.

Power uses kW. Site draw is idle draw plus compute and other equipment draw. A grid limit also includes other users and spare capacity. Heat delivered in water uses mass flow × specific heat × supply-to-return temperature difference. Air has a separate flow and temperature calculation. Track generated, recovered, delivered, stored, spilled and backup heat separately. Over an interval, add heat charged to a store and subtract discharge and losses, within its capacity and rate limits. The demo uses a lossless water store. Real estimates also need local wind, sunlight, crops, temperatures and measured losses. See the [calculations and paired tests](docs/assurance.md).

## 7. Volcano warnings and shared failures

Record the official source, notice ID, issue and expiry times, valid area, update and retrieval status. VALS describes volcanic activity. VONA serves aviation. Civil Protection issues public emergency instructions. The demo can read public advisories and run a separately labelled drill on fictional sites. Late, conflicting or missing data needs review. A failed fetch never clears an alarm.

Check the affected pod, power line, fibre route and road. A closed road can block inspection while a healthy pod keeps running. Ash can block the XS air path. The larger pod still depends on power and outside heat rejection. Keep the grower and operator informed separately, protect equipment locally and record the receipt. Staff access, real warnings and local shutdown thresholds need the site owner. See the [hazard guide](docs/hazards.md).

Test shared and separate outages, ash, vibration, flooding, ice, grid cuts, fire, leaks, fan or pump failure, stale readings, loss of a credential, central failure and combined faults. Show any queue, held capacity, time left in the water store and unmet farm heat.

## 8. Who can see or change data

Give the grower, customer, operator and approver separate rights. Check the sender, expiry, site and job on every command. Guard against duplicate messages, stolen keys, false readings, untrusted public inputs, conflicting controllers and service outages. Keep farm and tenant data apart. Protect backups, restrict outgoing connections, track release versions and practise restoring access after a key is removed.

Production review also needs approved device enrollment, key rotation, independent audit copies, tested restore, identity and access rules, signed releases and a reviewed software parts list. IEC 62443 and NIST SP 800-82 are design references. Qualified owners assess privacy, GDPR, NIS2, CRA and site electrical, fire, machinery, occupational and grid obligations. See the [site checks](docs/decisions.md).

## 9. Where the parts live

| Component | Repository path | Authority and persistence |
|---|---|---|
| Central service | `runtime/server.js`, `store.js`, `protocol.js`, `dispatch.js` under `runtime/` | Single active writer, SQLite journal/receipts, admission decisions and exclusive workset reservation. |
| Pod gateway | `runtime/edge.js`, `worker.js`, `devices.js`, `connectors.js`, `modbus.js` under `runtime/` | Local fault latch, independent thermostat, local queue, actual job-ID readback and loopback Modbus peripheral. |
| Transport and launch | `runtime/demo.js`, `runtime/mtls.js` | One process per pod; credentials supplied locally; optional session-only certificate hierarchy. |
| Fleet and exposure model | `engine.js`, `model/scheduling.js`, `model/network.js`, `model/exposure.js` | Time-stepped synthetic heat, topology, reachability, job and risk state. |
| Hazard data | `runtime/hazards.js` | Attributed fixture by default; opt-in fixed HTTPS sources; no actuation from public feeds. |
| Control room | `index.html`, `dashboard.js`, `dashboard.css` | Shows model decisions and separately timestamped gateway evidence. Operator actions are simulation exercises. |
| Assurance | `tests/`, `schemas/`, `verification/`, `evidence/`, `docs/coverage.json` | Contract checks, finite state exploration, scenario runs, integration and browser evidence, plus explicitly open field obligations. |

The engineering entry point is `runtime/snow-v6/showcase.js`. Device and network checks have their own instructions in [the engineering guide](docs/snow-v64-acceptance.md). The [company plan](docs/company-platform.md) names the separate customer service and its read-only view of the fleet. Proposed field APIs, roles and message details from the [first design](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/blob/f0f7d6a941ab7e3af141d25c5024c0accde78984/PLAN.md) remain available for site review.

## 10. How to match a request to a test

The [fleet ledger](docs/coverage.json) links U01–U12 from the original request to R01–R20 below. D means a design, S a software example and H a future rig or site check. The letters name the target. For a result, follow the row to the test and its saved output. Tim's T01–T09 engineering brief has its own [requirement index](docs/snow-v64-requirement-index.md).

| ID | Requirement | Verification target |
|---|---|---|
| R01 | XS air + 40 ft water model, explicit configuration provenance | S profile/thermal tests; H OEM/P&ID |
| R02 | Telemetry quality/time/identity, sensor/connectors | S missing/invalid/replay; H driver conformance |
| R03 | Local protection independent of WAN/central | S network outage/fault; H PLC interlocks |
| R04 | Heat-aware forecast and follow-the-sun placement | S compare forecast-aware vs baseline under same input |
| R05 | Hierarchical shared power/network reservations | S no oversubscription even concurrent; H utility caps |
| R06 | Dedicated tenant rights, portability and EEA | S pinning, cross-tenant denial and no feasible destination |
| R07 | Thermal buffer, backup and unmet heat | S conservation/depletion/no double-count; H calibration |
| R08 | Official hazard ingestion/provenance and expiry | D adapter fixtures; S event/stale hazard; H source and geography |
| R09 | XS ash/40 ft liquid risk distinctions | S no unsafe restart; H cooling/interlocks |
| R10 | Route and geographical failure correlation | S shared-risk path/domain outage; H network/site surveys |
| R11 | Authenticated, versioned, replay-safe protocol and audit | D/S schema, ACL, duplicate, expired, stale epoch, restart |
| R12 | Operator/farmer alerts and local cabinet | S incident evidence; H notification delivery/readback |
| R13 | No automatic severe-event recovery | S latch and approval; H physical inspection/reset SOP |
| R14 | Control-plane HA and offline reconciliation | S network partition + fencing model; H failover drill |
| R15 | Energy/heat accounting and transparency | S units and balances; H metering |
| R16 | Security isolation, backup/restore, supply chain | D/S threat model and negative tests; H pen test |
| R17 | Farm-first autonomy and safe backup | S unavailable backup => unmet heat; H farm consent |
| R18 | Reproducible scaling and reliability | S seeded 1/10/100/1000/10000 pod synthetic benchmarks |
| R19 | Usable dashboard and demo | S scenario playback and reason trace; H operator feedback |
| R20 | Explicit field gates, approvals, no unverified thresholds | D checklist; H signed release gates |

Check the refusal and the recovery as well as the normal case. Use missing or old readings, duplicates, reordered messages, wrong tenants, expired jobs, overloaded shared equipment, full or empty stores, a failed heat path, an unknown hazard, a broken link, a clock change, loss of the central service and a repeated request. Confirm that a refused request changes nothing it is forbidden to change. Run `node tests/traceability.js` to check the links between requirements and tests.

## 11. How agents share the work

| Owner | Scope |
|---|---|
| A0 / A1 | A0 joins changes and checks versions. A1 maps sources, missing inputs and conflicting values. |
| A2 / A3 | A2 owns messages, identity, receipts and send queues. A3 owns the two heat models, units, stores and backup. |
| A4 / A5 | A4 owns gateways, sensors and offline behaviour. A5 owns job rights, shared power, fibre limits and why a job moves. |
| A6 / A7 | A6 owns hazard sources, affected sites and incident history. A7 owns storage, access checks, replay and APIs. |
| A8 / A9 | A8 owns readable screens. A9 independently reviews safety and security. A change to protection needs a reviewer other than its author. |
| A10 / A11 | A10 checks failures, timing and repeatability. A11 prepares the demo, recovery guide and release record. |

Work moves from sources (W0), agreed messages and model inputs (W1), component changes (W2), whole-system checks (W3) and independent review (W4) to an approved read-only rig or site pilot (W5). W6 would require separate approval for a tightly limited real command. Each [ticket](docs/progress.md) names its owner, prerequisite output and reviewer. Reviewers can reuse completed interfaces while other work continues.

## 12. Show the complete path

Start with the [README](README.md) for all nine engineering checks and the full test. For the farm walkthrough, start `node runtime/demo.js --mtls` and wait for five receipts. Compare one XS reading with one water-pod reading. Change the weather. Check which job moved and why. Run the volcanic and link-loss drills. Compare the hold at the gateway with the central receipt. Try a recovery before review, then after the local requirements are met. Inspect the buffer, backup and any shortfall.

## 13. Before a field release

The [G0–G8 table](docs/decisions.md) names the person and evidence for each decision. Software tests can run today. Real installation, protection settings, measured heat, tenant rights, warnings and restart each need the right owner's sign-off. Any field pilot also needs an agreed scope and rollback plan.

## 14. The twenty parts in the original proposal

Use this list to find an exercise. The site measurements and approvals for each row are in [R01–R20](docs/coverage.json).

| Subsystem promised | IDs | What a reviewer can exercise now |
|---|---|---|
| Fleet orchestration | R04, R05, R11, R14 | Central instance ingests five gateway streams, issues a desired job set and journals readbacks. |
| Edge controllers | R02, R03, R13 | Turn off the central process. An isolated pod detects a fault, retains its alarm and spools telemetry. |
| Sensor registry | R01, R02 | Compare the 25 XS and 28 water-pod points. In the [offline inventory exercise](docs/devices.md#add-a-test-sensor-to-a-farm-inventory), supply a new sensor and a local read, check its unit and owner, and see an unapproved or conflicting sensor held for review. Actual addresses, identities and calibration need site approval. |
| Industrial connectors | R02, R11 | Run local Modbus and Redfish reads in the farm bench. See the engineering device checks for the separate electrical protocols. Real equipment needs its own approved mapping. |
| Thermal management | R01, R07, R17 | Change a greenhouse reading locally. Inspect the thermostat response, resulting demand and heat-constrained placement. |
| GPU scheduling | R04, R06 | Inject overnight work and a tight training job. Inspect eligibility, server reservations, queues and deadlines. |
| Load balancing | R04, R05, R06, R14 | Compare forecast-aware and capacity-only decisions. Interrupt a site during transfer and inspect source release before destination grant. |
| Grid management | R05 | Apply feeder, substation or transmission curtailment; observe headroom and inherited uncertain exposure. |
| Greenhouse monitoring | R02, R12, R17 | Read the farm-owned synthetic point and compare it with the independent central receipt and cabinet state. |
| Thermal storage | R07, R15 | Drain a finite water store with backup unavailable and inspect the remaining heat deficit. |
| Volcanic intelligence | R08 | Replay independent VALS and VONA products, inspect their provenance, stale cache and unavailable outcomes. |
| Disaster resilience | R08–R10 | Intersect the exercise polygon with fictional assets; compare direct exposure, shared feeder loss and road-only closure. |
| Network resilience | R05, R10, R14 | Fail one fibre, both fibres, a common trench or a shared uplink and inspect held capacity and queued assignments. |
| Cybersecurity | R11, R16 | Run identity/replay tests and optional TLS 1.3 gateway relay. Multi-user production IAM and revocation remain field work. |
| Tenant isolation | R06, R16 | Check dedicated/colocated host ownership, opt-in, execution country and job fit. Real customer execution, checkpoints and storage isolation need validation. |
| Emergency management | R03, R08, R12 | Inspect a local trip, a queued cabinet message, the reconnect receipt and the operator acknowledgement. Read-only public advisories are attributed separately. Real paging requires consent and delivery tests. |
| Recovery management | R12–R14 | Clear inputs while holding a site, reopen the road, and request separate local and central reviews. |
| Digital twin | R01, R05, R07, R15 | Run repeatable model scenarios and check conservation, capacity, expiry and deterministic reset. |
| Central dashboard | R12, R19 | Run the browser in standalone and distributed modes; observe readings, last readback, placement decisions and incident history. |
| Verification | R01–R20 | Reproduce offline suites and the separate Chromium run. Inspect the bounded model, mutation witness, residual obligations and commissioning gates. |

## 15. Company services

The [company design](docs/company-platform.md) and [C01–C16](docs/company-coverage.md) cover farm intake, customers, partners, data rights, training, model delivery and circuit review. Sector cases come from the public Harvest articles. The catalogue has 39 entries. The investor guide explains how to exercise every enabled entry.

## 16. Investor walkthrough

[Start the investor demo](docs/investor-release.md) to watch five local gateways and seven CPU workers, check rights, train and evaluate a model, release it and inspect a signed result. The examples use generated data and local CPU time.

## 17. Schedules, receipts and saved state

The [V4 guide](docs/architecture-v4.md) explains how to check calendar times, duplicate requests, signed messages, model data and private backups. The [V4 ledger](docs/architecture-status-v4.json) preserves the 36 original infrastructure and company requirements.

## 18. More device and recovery tests

The [V5 guide](docs/architecture-v5.md) shows local read-only device connections, regional TLS, job capacity, backup, access removal, circuit review and measured local request times. The [V5 ledger](docs/architecture-status-v5.json) lists evidence for each row.

## 19. Engineering brief and release history

V6 introduced the nine electrical and network requests. V6.1 added separate processes and restart records. V6.2 linked source requirements to software checks and an isolated cluster. V6.3 added clock, recovery, alarm and ownership checks. V6.4 added a manual passage index, electrical reference files, protocol checks and more end-to-end exercises. See the [work and release history](docs/progress.md), [current requirement index](docs/snow-v64-requirement-index.md), [current engineering walkthrough](docs/snow-v64-acceptance.md) and [field gates](docs/snow-v62-field-gates.md).
