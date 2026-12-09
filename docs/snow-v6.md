# Snow Power V6 reference demo

This was the first test with one XS pod and one control room. The first command runs the demo. The second runs the meter test. To run the full project today, start with the [main guide](../README.md).

**Simulation only.** Baseline V5 commit 7021425cc08297d6edfc8d6bbfbd1e42615bee49. V6 is additive; it does not replace V5 dispatch, protective policy, tenant admission or investor interfaces.

## Run from the repository root with Node 24
    node runtime/snow-v6/demo.js
    node runtime/snow-v6/bench.js
    node tests/snow-v6.js
    node tests/snow-v6-placement.js
    node tests/all.js

The demo starts with one XS and one simulated NOC before adding a second profile. Compare the pod transport and NOC timestamp during WAN loss; a fresh local ash decision is not a fresh NOC reading. The restart example uses 120 s for the first server and 30 s spacing thereafter. The electrical and heat observations identify their capture versions. The bench uses three loopback protocols, not device hardware.

## Traceability and acceptance
| ID | Verified in local fixtures | Still open |
|---|---|---|
| T01 Fibre/4G | Ordered failover, complete WAN loss, last-known NOC view, bounded outbox and ordered recovery. | Real link/session handoff, carrier/bandwidth, outbound VPN and VLAN separation; provisioning and long-loss retention. |
| T02 Telemetry | Modbus TCP FC04, SNMPv2c UDP single GET, Redfish HTTP health fixture; missing transport and SNMP invalid correlation cases. | Actual PM-01 maps, authenticated Redfish/SNMPv3 and all approved site devices. |
| T03 Identity | New simulated pod, distinct keys for router, switch and BMC, single-use scoped enrollment, signed challenge, rotation/revocation and replay denial. | Device keystores, secure transport/attestation, durable enrollment, operational key procedures and cluster enforcement. |
| T04 Alarms | All 42 manual rows have priority and stable IDs (21/18/3); ten derived automatically, 32 external typed alert observations with raise/clear tests. | Full device-level derivation incl. grouped subalarms and all sensors, alarm acknowledgments/routing and actual plant validation. |
| T05 Grid loss | Stop work immediately; UPS warning escalates at 120 s; management unavailable at 480 s; network first and staged restart. 40 ft non-backed compute fabric differs. Positive modeled stop receipt required to release portable checkpointed work; pinned work stays local. | Actual UPS/load tests, authenticated stop receipts, durable site lease handshake and actual rescheduler/GPU workload run. RELEASED_TO_NOC allows placement consideration, not a second run. |
| T06 Power cap | XS 11.7 kW per server, 12.2 kW fan case, failed application models shedding, five-minute feed recovery, workload holds; 40 ft one-feed negative case. | An immediate simulated cap is not a measured ten-second Redfish readback. Need actual device mapping, authorized cap/readback and hardware/timing tests. |
| T07 Reading provenance | Electrical and farm heat samples carry observed time, capture-version and exact fixture config SHA-256. A late observation keeps its prior configuration. Local journal replays a queued meter sample and rejects mixed/torn journals. | Actual PM-01 and HM-FARM/PCP-01 identity, calibration, signed configuration source, ingress de-duplication, durable fleet processing. |
| T08 Local ash / fleet | Local ash changes only through a simulated BMS observation. Other sites distinguish shared dependencies and active/expired advisory from last-known local state. | Connect V5 official ingestion to V6, approved topology, field confirmation of AT-101/damper states and operating review. No forecast or actuator. |
| T09 Kubernetes | Isolated edge and NOC manifests; same local read-only snapshot handlers tested, including missing edge, stale observation and return. Abstract WAN/outbox behavior checked separately. | Image build and cluster deployment not exercised; validate policy under intended CNI, real isolated outage, versioned/durable reconnect across deployments, operational identity/workload policy. |

The full accessible manual inventory is in [the source ledger](snow-v6-source-ledger.md). Local mechanical protections, field installation and electrical exposition are not remote control features. The restricted specifications returned HTTP 401 during the previous audit. Earlier company requirements remain in [the V5 source register](source-register.md), [platform coverage](company-coverage.md) and [V5 ledger](architecture-status-v5.json).

## Model and proof boundary
- P-002 Rev D XS: nine, approx. 136 kW named reference; P-001 Rev B 40 ft: 21, approx. 257 kW named reference. Separate fixture per-job maxima (14.5 and 11.0 kW) are assumptions, not hardware ratings or site budgets. This is not a power-flow or hydraulic solver. V5 still governs its shared capacity and tenant constraints.
- Local elapsed time is integer seconds. Equal-second events apply in call order. Meters must carry both capture version and its hash; versions overlap at the exact transition second because time quantization cannot establish ordering there.
- WAN and grid loss are different. Local state keeps evolving; a bounded queue records dropped events. The last NOC timestamp never advances when disconnected. Jobs with uncertain ownership require a modeled stop receipt; the fixture flag is not an authenticated lease certificate.
- Local trip dominates WAN and power restoration; no trip reset endpoint. The fixture has no physical write clients. The versions/hashes are not signatures or calibration evidence. Optional private local journal detects malformed/truncated records; it does not prevent adversarial rewrite or truncation at a record boundary and is not production failover.
- Kubernetes YAML deploys a separate, read-only snapshot fixture, not the integrated V5 scheduler or journal. Edge boot/restart state is ephemeral. Loopback test uses the same HTTP handlers inside one Node process. For a future disposable cluster, build the image from the root using deploy/snow-v6/Dockerfile, load it into the cluster, and validate manifests against a server and suitable NetworkPolicy-capable CNI before applying.
- Before a field claim, obtain authorized revisioned schematics, CTL-601/alarm exports, actual device maps, approved credential and connectivity policy, calibrated meter provenance, hardware test access and Snow's review. Never copy private Snow inputs into this public repo.

## Verification levels
1. **Scenario tests:** exact timers, caps/exceptions, offline queue and reconnect, configuration provenance and journal recovery, priorities and scope, signed device challenges, protocol fixtures and local no-write/stale-view checks.
2. **Bounded exhaustive checking of executable model:** all sequences through four steps at 160-second increments for both profiles under the defined fault action set. Invariants: no compute with grid loss/trip/zero feeds, latched trip, valid WAN selection, local ash reporting, cap behavior by profile, NOC staleness during outage, queue bound and alarm order. A separate bounded test keeps portable/pinned workloads and checks per-server allocation, no duplicate local owner, no release without a receipt, no release of pinned work. Counts mean transitions, not unique states. Specific timing boundaries are separately tested. This is not an unbounded proof or field certification.
3. **Integration and field:** V5 regression separate from V6. Real router, equipment, browser and Kubernetes are not exercised by these checks. Independent review and sign-off are open.
