# SNOW NEXUS — master engineering plan
**Status:** independent proposal and simulation-first reference design, 2026-11-29. Not Snow's official protocol. No connection to live assets; no production safety certification.  
**Goal:** a multi-site, heat-aware, hazard-resilient compute orchestration and farm operations platform. The product must continue to protect people, equipment and crops when the central control plane is unavailable. Deliver an inspectable, reproducible demo first, then validated adapters and a staged field pilot. Never claim a real actuator, source, guarantee or test has been verified unless evidence exists.

## Engineering acceptance and handoff, 9 December 2026

Use the [V6.4 walkthrough and requirements](docs/snow-v64-acceptance.md) for the engineering brief. The [new software obligations](docs/snow-v64-evidence-map.json) extend the existing 172 requirements. The [Power block ledger](docs/snow-v64-manual-clauses.json) distinguishes individual design claims, named test bindings, reference and field decisions. The protected walkthrough demonstrates one XS and one NOC before adding the liquid-cooled pod. The independently runnable network and cluster jobs exercise their respective deployment boundaries.

## Prior V6.3 prototype acceptance, 9 December 2026

The [V6.3 evidence](evidence/snow-v63/accepted-47967393207/README.md) covers the nine engineering checks and all twelve original request clauses. The [resolved matrix](evidence/snow-v63/accepted-47967393207/source-to-test-matrix.md) preserves the public-source and implementation trace for 172 rows. Use its verification level and remaining gap to judge each claim. The [runbook](docs/snow-v63-runbook.md) reproduces the demonstration. The [field gates](docs/snow-v62-field-gates.md) name the missing artifacts and accepting owner for each commissioning task.

## Implementation baseline and scope contract

The original seven-file baseline at `8c87c80` provided a browser model and 17 deterministic checks. The distributed demonstrator in this revision runs one central service, five independent pod processes at three fictional farms, two different cooling profiles, local farm thermostat and cabinet emulators, and an optionally mutually authenticated TLS transport. Start with `node runtime/demo.js`. Use `node runtime/demo.js --mtls` for the certificate-authenticated version. The two modes share the scheduler and field inventory with the standalone dashboard where applicable.

| User-requested outcome | Concrete entry point and observable evidence | Precondition for a field claim |
|---|---|---|
| Follow Snow's entire published farm-system design | [Source register](docs/source-register.md) inventories the two product designs, all twelve sections of the distributed architecture, the ten Harvest articles, company, compute, power and official hazard material. Each entry records its role, assumptions or conflict. | Revisioned engineering drawings, site survey, approved utility limits and disclosed vendor interfaces. |
| Central oversight of every pod, sensor and thermal regulator | `runtime/demo.js` starts a real process per fictional pod. The API returns registry, actual process receipts, modeled values, freshness, incidents and last workset readback. The register has 134 point bindings in these five profiles. | Commission the exact site inventory and signed per-point authority. The public literature supplies no complete as-built tag list. |
| Two-way distributed protocol | [Wire contract](docs/wire.md), [transport configuration](docs/transport.md), [telemetry schema](schemas/telemetry-1.0.json). Executable path is telemetry → durable receipt → scheduler → bounded, expiring job offer → local acceptance or hold → durable readback. | Field broker, production-issued identities, revocation, role separation, availability and audit controls. |
| Sensors, farm interface, local thermal regulators and warnings | [Device contract](docs/devices.md) and [Modbus bench](docs/connector-bench.md). At each sample, a local thermal emulator records desired and observed regulator state; each gateway has its own outbox and alarm latch. FC04 reads cross a real loopback TCP socket. Other industrial families have typed read fixtures. | Actual meters, OEM/BMS drivers, consent, alarm delivery and independent heat measurements. |
| Volcanic awareness and warning response | [Advisory and exposure design](docs/hazards.md). A reader preserves VALS and VONA separately. Exercise polygons intersect sites, power, fibre and road assets and produce different restrictions for compute and technician access. | Official valid geographies, surveyed assets, civil/utility operating authority and ongoing live delivery monitoring. One real retrieval of both products is recorded. |
| Automatic load balancing, farm heat and outages | [Network admission](docs/network.md), `engine.js`, `model/scheduling.js`, `model/exposure.js`, `runtime/dispatch.js`. Operators can see why a job waits, where it moved, and whether its former gateway actually released it. | Actual job runners and checkpoint mechanisms, negotiated tenancy and real grid/network/thermal capacities. |
| Formal coverage and autonomous handoff | [R01–R20 traceability ledger](docs/coverage.json), [verification boundaries](docs/assurance.md), [verification run](evidence/verification.md), [decisions and G0–G8 acceptance](docs/decisions.md), [work queue](docs/progress.md). | Each field obligation needs the evidence named in its own ledger row and acceptance by its named owner. |

**System boundary.** Snow's public thermal example stores sensible heat in water. The interview term *thermochemical sink* remains an open interface question. A genuine chemical storage unit would need its own material, physical process, charge/discharge envelope, protection and measurement evidence. The software treats that capability as uncommissioned. Heating, cooling and electricity figures below retain their original publication and units.

### What “covered” means for this release

The [acceptance ledger](docs/coverage.json) preserves twelve excerpts from the original request as U01–U12. For each excerpt it states an observable demonstration, the linked R01–R20 requirements and the boundary on its claim. Each requirement in turn names the source, owner, files, checks and open field obligation. Run `node tests/traceability.js` to detect a broken or missing mapping. Positive and negative behavior is exercised by the referenced test suites. Document coverage, tested prototype behavior, bounded proofs and production acceptance are distinct results.

For example, the request for volcanic warnings maps to R08 (source and expiry), R10 (which sites share exposure), R12 (who received a warning) and R13 (who can authorize recovery), together with local protection and cooling constraints. A simulated farm cabinet receiving a message, an operator acknowledging the event and the simulated local and central recovery reviews have separate evidence. Physical warning delivery, venue-specific action thresholds and approved recovery procedures require commissioning. The full signal and connector disposition is in [the point inventory](docs/points.json).

## 0. Source register and unresolved engineering inputs
For the audit date, evidence locators and recorded ambiguities see `docs/source-register.md`. These are public sources, not an authorization to access Snow assets.
- S1 https://snowpod.eu/about/ — company mission, two container families, early pilot status.
- S2 https://snowpod.eu/blog/lessons-from-life-on-earth/ (2026-11-12) — principal distributed design: thermal constraints, scheduling, hierarchical grid, redundant fibre, storage, geographical risk, ash protection.
- S3 https://snowpod.eu/blog/agriculture-intelligence/ — 40 ft liquid heat recovery; published approximately 53 °C supply and 28 °C return, 180 kW typical / 212 kW peak recovered heat in notes, independent farm backup and heat rejection.
- S4 https://snowpod.eu/blog/agriculture-intelligence-xs/ — 20 ft host/farm proposition and early energy/cost assumptions.
- S5 https://snowpod.eu/blog/the-bambahus/ — XS air recovery, adjacent greenhouse, airflow and local alert cabinet. Published example average input 89 kW, about 780 MWh annual heat, smallest greenhouse at 18 °C; actual crop/season/site varies.
- S6 https://compute.snowpod.eu/ — dedicated entire servers, customer-owned or provider-managed equipment, EEA data residency, first deployment target 2027.
- S7 https://power.snowpod.eu/ — interactive electrical design editor. Import verified circuit exports when supplied, not inferred from the UI.
- S8 https://snowpod.eu/specifications/ — requested twice; HTTP 401 from browsing environment. Obtain authorized copies of SNW-P001, SNW-P002, SNW-P002-GRH-001, latest electrical single-line, P&ID, BOM, drawings, OEM limits and revision histories from Snow. Do not bypass access controls.
- S9 https://snowpod.eu/harvest/ and https://snowpod.eu/blog/ — sustainability and wider use cases; fisheries/robotics are future tenant workloads, not part of farm safety controls.
- H1 https://api.vedur.is/volcanoes/ and its published OpenAPI — official IMO VALS, VONA, weekly reports. Verify actual schema, base URL and permitted polling before integration.
- H2 https://en.vedur.is/earthquakes-and-volcanism/volcanoes/volcano-alert-level-system/ — VALS levels 0–3, rapid escalation possible; different purpose from aviation color code.
- H3 https://en.vedur.is/volcanoes/fagradalsfjall-eruption/hazard-map/ — spatial hazard information with validity.
- H4 https://www.almannavarnir.is/english/general-information/emergency-response/ — official civil protection phases and evacuation instructions; Snow software is not an emergency authority.
- H5 https://en.vedur.is/ — weather, earthquakes and hazards; verify official machine-readable interfaces separately.

The full reviewed register, article census, quotations used as locators and outstanding input owners are in [docs/source-register.md](docs/source-register.md).

### Contradictions and gates
S4 reports 9,900 kWh/month for XS, whereas S2/S5 give 89 kW average (~64,080 kWh for 30 days at that average). Different revisions or configurations may explain this; never silently reconcile. S2 cites 220 kW for 40 ft and 89 kW XS as draws, not certified maximum ratings. Maintain source-tagged configuration profiles, set all hardware thresholds to UNVERIFIED until qualified sign-off. No assumption that an XS has a water buffer: air heat only unless an engineered heat exchanger/storage option is confirmed. S2 describes water storage concept (10 m³, ~290 kWh across 25 K) and redundant fibre; host-specific availability remains to be confirmed. Site coordinates, utility capacity, tenancy, thermal diagrams, actuator safe positions, sensor addresses/calibration, alarm responsibilities and backup availability are all commissioning inputs. Never invent an OEM interface.

## 1. Mission and non-negotiable hierarchy
Priority 0 life safety, civil protection, electrical/fire protection and local hardwired interlocks. Priority 1 cooling integrity and asset protection. Priority 2 farm heating continuity within available independently verified resources, then contractual dedicated compute rights and data locality; when these conflict, declare degraded service, do not violate safety or tenancy. Priority 3 portable workload deadlines and availability. Priority 4 energy efficiency, useful heat, cost, fair utilization and carbon accounting. Optimize only within the feasible safety envelope. Neither optimization nor AI may override a protective trip. Never create artificial GPU waste solely for heat without approved economics, explicit consent and safety review. Respect farm-owned pump and heating autonomy; advisory interfaces by default. Do not imply that heat from one site physically moves to another; only eligible computation moves.

## 2. System architecture
- **Fleet control plane:** site/device registry, policy and configuration store, workload inventory, scheduler, hierarchical grid capacity reservations, hazard fusion, incident manager, command service, energy/heat accounting, telemetry and audit, RBAC and operator/farmer/tenant portals. Deploy redundant control services in EEA fault domains; replicated durable DB with quorum/fencing; one active command authority per site epoch. Read-only during lost quorum. Separate health/read from command/write.
- **Regional connectivity:** primary and genuinely route-diverse fibre when available; optional independent approved cellular management fallback. Track trench, provider, exchange, power and hazard shared-risk groups. Never assume bandwidth of failover is enough for checkpoint movement. Separate OT, management, tenant, public and backup networks using firewalls and least privilege.
- **Pod edge gateway:** authenticated outbound connection, device registry/cache, local monotonic timers, bounded durable telemetry outbox, local command validation, store-and-forward, scheduler agent, health reporting, gateway watchdog. Runs local safe policy even if WAN is lost. No incoming internet access to OT.
- **Local industrial control:** qualified PLC/BMS/safety relays, independent emergency stop, smoke/fire and power protection, freeze/pressure/flow protections, minimum cooling and OEM control loops. This prototype does NOT replace them. Gateway requests bounded operating envelopes; PLC determines actual actuator response. Operator acknowledgement never resets a protective trip.
- **Farm interface:** local display and alarms, approved read-only initial connectors; independent farmer-controlled backup heat; consent-based integration for greenhouse heat demand, pump state, storage, occupancy and safe settings. Preserve manual operation.
- **Tenant plane:** dedicated B200 or customer-owned servers. Isolated scheduler adapters only for opted-in fungible capacity; job data remains inside authorized regions/tenants. No access to prompts, training data, filesystem or secrets from OT/fleet UI.

```mermaid
flowchart TD
  H[Official hazard sources] --> C[HA fleet orchestrator]
  U[Utility and forecast adapters] --> C
  O[Operator and tenant portals] --> C
  C <-->|Authenticated telemetry and bounded intent| E1[XS edge gateway]
  C <-->|Authenticated telemetry and bounded intent| E2[40 ft edge gateway]
  E1 --> L1[Local PLC and hardwired protection]
  E2 --> L2[Local PLC and hardwired protection]
  L1 --> A[Air cooling and greenhouse interface]
  L2 --> W[Liquid cooling and water heat interface]
  L1 --> G1[Dedicated or opted-in GPU host]
  L2 --> G2[Dedicated or opted-in GPU host]
  A --> F1[Farm local backup and cabinet]
  W --> F2[Farm local backup and cabinet]
```

## 3. Hardware profiles and sensor/actuator inventory
Every device descriptor: site_id, pod_id, device_id, owner, manufacturer/model, firmware, protocol/address, read/write capability, quantity/unit, range, calibration due, sample rate, timestamp, quality, criticality, fail-safe state, alarm policy, approval, provenance. Unknown values remain null; failed/absent sensors never read as zero.
- Shared electrical: site feed/transformer, per-phase voltage/current, frequency, kW/kWh/kVA, PF, breaker/relay state, approved UPS/generator/ATS status if installed, rack PDU, earth/leakage protection status where available. Read electrical equipment only until protection study and approved wiring. Never remotely reclose a tripped breaker, switch grid/island mode, alter protection or energize hardware.
- Compute: host/BMC health, GPU utilization/temperature/power/memory/ECC, inlet/outlet, NIC, storage, scheduler capacity, job/checkpoint/lease status. Approved Redfish, DCGM/NVML or platform adapter; no tenant payload.
- 40 ft thermal: approved primary/secondary loops, supply/return temperatures, flow, pressure/differential pressure, fluid level/leak, pump feedback, valve position, heat exchanger, dry cooler/fan availability, optional tank stratification and buffer state; farm pump separate. PLC owns pump/valve/cooler operation; no assumed access to customer farm controls.
- XS air: inlet and exhaust temperature, fan RPM/status, filter differential pressure, particle/ash sensors if engineered, humidity, vent position feedback and greenhouse extraction fan. For unsafe air path, derate/drain, then locally approved closure/shutdown sequence preserving cooling; never close vents on running equipment without validated alternative cooling. Air-to-water storage NOT assumed.
- Greenhouse: multi-zone temperature/RH, outdoor temperature, soil/bed temperature and moisture, CO2, light/PAR, backup heating status, flow where water-equipped, door/vent/occupancy and greenhouse fan where fitted. Irrigation/lighting/CO2 control optional future farm-owned scope; no unsolicited control.
- Weather/hazards: official weather warning, wind speed/gust/direction, humidity, snow/ice/flood context, ash/PM, SO2 where qualified, vibration/seismic equipment monitoring; local sensor readings do not predict eruption or issue evacuation orders.
- Connectivity/security: dual-link health, loss, latency, bandwidth, route risk, identity/cert status, signed firmware/boot attestation where supported, cabinet intrusion, clock quality. Fire/smoke, water ingress, extreme temperature and E-stop statuses forwarded, never cloud-dependent.
- Connector contract: discover -> read -> normalize -> validate -> publish; optional approved intent -> local bounds -> equipment response -> readback -> outcome. Start with simulator, then read-only Modbus TCP/RTU, OPC UA, BACnet, Redfish, SNMPv3, DCGM and MQTT bridges as inventory warrants. Maintain driver conformance fixtures, timeouts, rate limits, backoff, unit conversion, reconnection, access scope, no blind write retries. Actual protocols, register maps and actuators TBD. No control of HV equipment through generic bus.

## 4. Wire protocol and production transport target

The executable 1.0 wire profile uses loopback HTTP with a unique ephemeral bearer per gateway, or a TLS 1.3 mutual-certificate relay. Its full-inventory TELEMETRY body differs from the single-point design example below. The parser and profile inventory enforce units, types and membership in addition to the [structural schema](schemas/telemetry-1.0.json). For executable message shapes and reply codes consult [the wire contract](docs/wire.md). The following MQTT topics, general intent types and per-device envelope examples are the **proposed field profile**.
Use standard protocols, do not invent cryptography. Production proposal MQTT 5 over mTLS for device/fleet messaging, HTTPS/mTLS for APIs, TLS 1.3 where supported, local authenticated IPC/OPC UA for approved controller integration. JSON Schema 2020-12 and versioned messages; future CBOR only when compatibility/performance warrants. Topics `nexus/v1/sites/{site}/pods/{pod}/telemetry|status|events|intent|ack`; per-identity broker ACLs prevent publishing as other devices; do not retain executable intents. QoS 1 for important messages, duplicates expected; QoS 0 for optional high-rate metrics, durable spool for critical events. Last Will connectivity is advisory, not a safety signal.
All envelopes contain schema_version, message_type, message_id, site_id, pod_id, device_id (when relevant), boot_id, monotonic sequence, observed_at_utc, sent_at_utc, trace_id, policy_version, payload and authenticated origin. Validate type/size/rate/time/unit and finite values; sequence scoped per identity and boot session; detect replay/rollback and gaps; time uncertainty explicitly handled. Telemetry quality GOOD, SUSPECT, STALE, INVALID, UNAVAILABLE, SIMULATED; source, measurement and received timestamps, provenance, range/calibration, freshness per signal. Keep raw and normalized evidence separate. Never treat a simulated measurement as live. Distinguish observed, desired and applied state.
Message types: REGISTER/INVENTORY, HEARTBEAT, TELEMETRY, EVENT, HAZARD, CAPACITY_OFFER, JOB_LEASE, INTENT, ACK, RESULT, CONFIG_PROPOSAL, CONFIG_ACK, AUDIT, SNAPSHOT. Version negotiation deny unsupported major versions, ignore compatible optional fields, reject unknown command actions. Examples:
```json
{"schema_version":"1.0","message_type":"TELEMETRY","message_id":"demo-1","site_id":"farm-demo-a","pod_id":"xs-a","device_id":"inlet-1","boot_id":"boot-demo","sequence":12,"observed_at_utc":"2026-11-29T00:00:00Z","sent_at_utc":"2026-11-29T00:00:01Z","trace_id":"trace-1","policy_version":"sim-1","payload":{"quantity":"inlet_temperature","value":8.2,"unit":"Cel","quality":"SIMULATED","source":"digital-twin"}}
```
```json
{"schema_version":"1.0","message_type":"INTENT","message_id":"cmd-demo-7","site_id":"farm-demo-a","pod_id":"xs-a","boot_id":"controller-demo","sequence":7,"observed_at_utc":"2026-11-29T00:00:02Z","sent_at_utc":"2026-11-29T00:00:02Z","trace_id":"trace-2","policy_version":"sim-1","payload":{"action":"DRAIN_PORTABLE_JOBS","intent_id":"cmd-demo-7","epoch":4,"expected_state_version":9,"expires_at_utc":"2026-11-29T00:00:32Z","reason_code":"SIM_HAZARD","scope":"SIMULATION_ONLY"}}
```
Intent lifecycle PROPOSED -> authorized -> delivered -> accepted/rejected -> executing -> verified/failed/expired. ACK has intent_id, epoch, state version, decision and reason; RESULT has timestamp, applied state and readback evidence. Do not equate accepted with completed. Deduplicate with durable intent ledger; reject stale expiry, wrong site/identity, out-of-order epoch, wrong state version, out-of-bounds values and loss of required local telemetry; resync snapshots after reboot. Fencing token + bounded lease prevents stale controller from reissuing work. Never automatically retry a physical write with unknown outcome; reconcile observed state. Emergency local protective action independent of protocol.
Command allowlist for initial software: request capacity cap, drain eligible work, mark unavailable, request approved checkpoint, notify, request read-only inspection. Intent requests for thermal setpoints or backup cooperation are future qualified integration only. Prohibit direct breaker/vent/pump commands, trip resets, arbitrary shell, remote firmware, tenant data export in demo. Maintenance/recovery require explicit authorized operator and local qualified confirmation when applicable. Hazard clearance never implies automatic physical restart.

## 5. State machines, local control and failover
Separate axes: connectivity ONLINE/DEGRADED/OFFLINE; safety NORMAL/WATCH/RESTRICTED/TRIPPED/RECOVERY_HOLD; workload ACCEPTING/CAPPED/DRAINING/UNAVAILABLE; heat AVAILABLE/BUFFERING/BACKUP_REQUESTED/UNVERIFIED; data GOOD/STALE/UNKNOWN. Overall status derived, not a single green flag. Local hard trips dominate all states. Remote restrictive intent cannot clear local protection. On heartbeat expiry, central stops new assignments and marks observed state stale; local gateway continues only its preapproved envelope and existing authorized jobs as allowed by local PLC and lease. If WAN and safety sensor both fail, local safe policy applies, not remote last value. On reconnect, full state, sequence and intent reconciliation before scheduling. Record alarm transitions and avoid notification storms. Use hysteresis, dwell, ramp rates, timeouts and watchdogs validated by qualified thermal/electrical engineers.
Recovery sequence: official restrictions cleared + hazard data fresh + site access authorized + local inspection of ash/filters/cooling/electrical and farm heat + protective system reset by qualified owner + independent evidence + authenticated approval + controlled restart staged load + monitoring. Never auto-restart after severe incident. No staff dispatched into closed zones.

## 6. Heat-aware scheduling and workload mobility
Inputs: immutable tenancy and reservation rights, GPU family/memory/interconnect, job locality/latency, checkpoint ability and deadline, region constraints, current site caps, hierarchical grid and network capacities, forecast heat demand, thermal store, local heat rejection, hazard and common-risk domains, site state and freshness, marginal electricity/carbon cost and backup status. Job classes: (a) pinned/dedicated/customer-owned, cannot relocate without contract and technical consent; (b) portable checkpointable; (c) restartable/idempotent batch; (d) latency-sensitive inference with replicas/routing; (e) tightly coupled multi-GPU stays in suitable local fabric. The fleet uses synthetic job IDs with placement policy, dedicated capacity, independent batch arrivals, deadlines and a deliberately infeasible tight-training exercise. The dispatch ledger fences transfers between actual gateway processes. No cross-site live migration guarantee.
Feasibility before scoring:
1. Tenant rights, EEA/data scope, hardware compatibility, healthy site with fresh telemetry, allowed workload policy and interconnect.
2. Available slots and power/thermal headroom. Enforce every shared grid ancestor (transmission allocation -> substation -> feeder -> transformer -> pod) and network link, reserve capacity transactionally with fenced job leases. Account for non-pod load and base draw. No cross-region overload or double allocation; if demand cannot fit, queue/shed as contract permits; alert for pinned service disruption.
3. Hazard exclusions and correlated failure groups; do not redistribute into the same threatened domain merely because it has free slots. Respect real checkpoint size, egress, RPO/RTO and destination bandwidth, capacity and authorization. If unsafe to checkpoint, local safe stop wins.
4. Score only feasible options by weighted marginal useful heat (not raw heat generation), remaining deadline, cost/carbon, latency, diversity, migration cost and fairness. Use forecast horizon and measured feedback; optimize constrained model (deterministic greedy first, optional MILP/MPC comparison); rate-limit rebalancing, avoid oscillation. Follow-the-sun uses actual demand from tenants in other time zones, not relocation of sunlight. Retain explainable rejection reasons and score.
Power accounting: P_site = P_idle + P_compute + P_aux (kW); each shared ancestor sum + external load <= utility-approved limit with reserve. Reserve no power based on marketing averages. Grid requests are utility advisories/limits only, not a virtual power plant or islanding authority.
Thermal model: water heat kW = mass_flow_kg_s * cp_kJ_kgK * (T_supply - T_return); air heat analogous with air mass flow and measured temperature rise. Distinguish generated, recoverable, useful, rejected, loss, storage and backup. Bound recoverable heat by measured total input and validated recovery characteristics. Buffer energy E_kWh = mass_kg*cp*deltaT/3600; step E_next = clamp(E + charge_eff*Q_charge*dt - Q_discharge*dt/discharge_eff - losses*dt, 0, usable_capacity). No simultaneous charge/discharge or double counting; enforce charge/discharge rates and no energy from empty storage. Greenhouse heat demand from calibrated UA*deltaT, ventilation, wind, solar, crop setpoint and thermal mass. Backup independent and may be unavailable; explicit unmet heat and alarm. The simulator uses illustrative coefficients, not design ratings. Never force load if greenhouse cannot accept heat or cooling capacity is insufficient.

## 7. Iceland hazard intelligence and resilience
Official IMO VALS != aviation color code != civil-protection phase. Store source, observed/published/valid times, geographic geometry or authoritative scope, level, hazards, confidence, fetch status and raw hash. Geospatial intersection includes pod, power corridor, road and fibre route plus correlated dependencies. If geography is unclear, review and restrict affected scope conservatively; no simplistic universal radius. Levels alone do not map to site trip thresholds. Fresh official site-specific restrictions and qualified local sensor/interlock results determine policy. Alert source failures -> UNKNOWN/STALE, not all-clear. Deduplicate notice IDs, handle amendments and late events, expiry, contradictory data; preserve official attribution. Cache last-known hazard; alert on lost source. Pilot notification channels require consent and delivery/ack tests; notify farmer, operators and authorized tenants independently; escalation to on-call; 112 is official emergency channel, do not auto-call or impersonate authorities.
Scenarios: earthquake/vibration, lava/road closure, ash (wet conductive ash, clogged filters, airflow), gas, flood/jökulhlaup, snow/wind/icing, grid curtailment, transformer failure, fibre shared-trench cut, fire, water leak, pump/fan failure, stale sensor, compromised credential, fleet outage, multiple simultaneous faults. For a hazard threatening site: exclude new jobs, drain eligible work where time/cooling/tenancy permit, acknowledge loss of pinned jobs, notify backup heat, maintain local protection. XS unsafe intake needs approved derate/isolation sequence; 40 ft sealed liquid server loop still has outside heat rejection and electrical assets susceptible to ash; do not claim immunity. Respect evacuation, no dispatch until authorities permit. Store remains finite; report time-to-depletion estimate with uncertainty. Detect and display regional loss of capacity, backpressure and reserve headroom. Recovery as §5.
The executed advisory reader supports replay and optional read-only retrieval. Future field integration requires HTTPS allowlist, versioned OpenAPI client, bounded poll/retry, schema validation and recorded fixtures, geospatial parser with CRS validation, no scraping private SMS. The live option reads public advisories only; all exercise alarms and actions remain synthetic. Simulated warnings clearly labeled.

## 8. Security, privacy and assurance
Threat model trust boundaries between tenant, OT, gateways, broker, control plane, operator, farmer, utility and public data. Cover telemetry spoof/replay, stale commands, compromised edge/cert, cross-tenant access, malicious firmware/driver, dependency compromise, forged hazards, DoS, ransomware, insider and conflicting controllers. Unique device certificates, enrollment approval/rotation/revocation, secure boot/TPM where supported, no shared creds, hardware-backed private keys if possible, short-lived human auth/MFA and RBAC, least privilege, separate identities for reading, proposing, approving, applying. Default-deny network segmentation and egress, no broker bridge from tenant to PLC, secret vault, rate limits/quotas, authenticated command envelope, replay and fencing protections, immutable/append-only externally anchored audit, encrypted backups, recovery drills, signed releases/SBOM/pinned dependencies, security reviews. Minimize location, farm, customer and personal data; EEA hosting including logs/backups, role-limited farm visibility, consent and retention rules; never commit real secrets/site coordinates/customer data into this public repository. GDPR, NIS2 applicability, CRA, electrical/fire, machinery/functional safety, occupational and grid rules to be reviewed by qualified parties, not claims of compliance. Use IEC 62443 and NIST SP 800-82 as design references; qualified safety assessment/HARA/HAZOP/FMEA for local protection. Advisory AI only, deterministic policy gates; no generated code or LLM output is trusted to actuate. Add TLA+/PlusCal or equivalent model for leases/fencing/recovery, property-based tests and failure traces; independent reviewer must verify safety assertions. No formal proof or certification until artifacts and assumptions reviewed.

## 9. Proposed stack and repository layout
The implemented Node.js demonstrator consists of the following deployable pieces.

| Component | Repository path | Authority and persistence |
|---|---|---|
| Central service | `runtime/server.js`, `store.js`, `protocol.js`, `dispatch.js` under `runtime/` | Single active writer, SQLite journal/receipts, admission decisions and exclusive workset reservation. |
| Pod gateway | `runtime/edge.js`, `worker.js`, `devices.js`, `connectors.js`, `modbus.js` under `runtime/` | Local fault latch, independent thermostat, local queue, actual job-ID readback and loopback Modbus peripheral. |
| Transport and launch | `runtime/demo.js`, `runtime/mtls.js` | One process per pod; credentials supplied locally; optional session-only certificate hierarchy. |
| Fleet and exposure model | `engine.js`, `model/scheduling.js`, `model/network.js`, `model/exposure.js` | Time-stepped synthetic heat, topology, reachability, job and risk state. |
| Hazard data | `runtime/hazards.js` | Attributed fixture by default; opt-in fixed HTTPS sources; no actuation from public feeds. |
| Control room | `index.html`, `dashboard.js`, `dashboard.css` | Shows model decisions and separately timestamped gateway evidence. Operator actions are simulation exercises. |
| Assurance | `tests/`, `schemas/`, `verification/`, `evidence/`, `docs/coverage.json` | Contract checks, finite state exploration, scenario runs, integration and browser evidence, plus explicitly open field obligations. |

Production candidates include a highly available EEA database, authenticated broker, audited role-specific interfaces, stream telemetry and approved tenant schedulers. Their choice depends on pilot contracts, measured throughput and the supported OEM interfaces.

API proposal: GET /v1/sites, /pods, /telemetry, /hazards, /incidents, /jobs, /heat, /grid, /audit; POST /v1/jobs (authorized tenant), /intents (allowlisted and authorized), /incidents/{id}/ack, /recovery-requests, /policy-proposals; simulation-only POST /sim/scenarios; event stream with bounded subscriptions. All require auth in backend except restricted health endpoint; pagination, request IDs, schema, RBAC, rate limits, idempotency, no public write.
Dashboard: fleet geography and simulated locations, site/feeder/network dependency topology, current status and freshness, GPU allocation and pinned vs movable, heat demand/recovery/backup/buffer, power hierarchy and reserve, official vs simulated hazard provenance, incident timeline and decisions, sensor quality, connector health, audit and role views. Use accessible contrast, no reliance on color, explicit SIMULATION banner. Farmer view limited to own site/heat and actions; tenant view only own jobs/resources; operator fleet view. Accounting: farm heat measured at boundary, electricity and useful heat separate, documented estimations and contract/rent reporting; billing integrations after signed agreements.

## 10. Acceptance criteria and traceability
Status: D = designed only; S = to demonstrate in simulation; H = future HIL/field validation. No check may be marked passed without a recorded run. Each requirement must map to code path, test ID, evidence, known limitations and owner.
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

Mandatory negative tests: stale/suspect/NaN/missing readings; duplicated and reordered messages; expired/future/replayed intent; wrong site/tenant/epoch; simultaneous scheduler reservation; all destinations unavailable; oversubscribed shared feeder; pinned jobs cannot migrate; low heat rejection; buffer empty/full; unknown/contradictory hazards; ash with no alternative cooling; sudden red event; fire/overheat while WAN down; telemetry loss; both links down; recovery without clearance/inspection; backup unavailable; conflicting operators; clock skew/reboot; resource exhaustion; rollback, audit failure and backup restore. Test unsafe scenario rejection, not merely successful paths. Demo test results must say exactly which subset runs.

## 11. Autonomous agent execution roadmap
Agents work independently only inside the synthetic repository and defined interfaces. All stages have explicit gates. Each task includes ADR, tests, evidence, open issues and reproducible commands; no agent declares a feature closed based on code presence alone.
- A0 Integration/orchestrator: read PLAN/AGENTS, inventory repo, maintain issue/task ledger, lock interface contracts, review dependencies/merge, ensure traceability. Do not overwrite other agents' work; use feature branches/PRs.
- A1 Source/requirements: acquire authorized spec files with human help, record versions and contradiction register, translate into requirement IDs, profile schemas. Block production unknowns.
- A2 Protocol/identity: JSON schemas/envelope validators, broker ACL and mTLS test setup, idempotency/expiry/fencing and outbox. Tests R02/R11/R14.
- A3 Digital twin/thermal: deterministic clock, two distinct physics models, units and energy conservation, buffer/backup, fault injection. Tests R01/R07/R15/R17.
- A4 Edge/connectors: simulator first; registry, read-only mocks, sensor quality, local policy and offline, adapter conformance. Tests R02/R03/R09/R13.
- A5 Grid/network/workload: graph of shared limits and paths, transactional reservations, tenant pinning, safe deterministic scheduler, explainable decisions, checkpoint mock. Tests R04–R06/R10/R18.
- A6 Hazard: official adapter contract and recorded fixtures, geography, source freshness, hazard policy, notices and incident lifecycle. No live action. Tests R08/R09/R12/R13.
- A7 Backend: registry, event ingestion, DB migrations, state reconciliation, API, audit, auth, versioning. Tests R11/R14/R16.
- A8 UI: accessible dashboards and roles, event timeline, sensor provenance, job and heat/power indicators, simulator controls with clear labels. Tests R12/R19.
- A9 Independent security/safety reviewer: attack tree, STRIDE, misuse and FMEA, bounded safety properties, adversarial and fault tests, detect invalid claims. Cannot self-approve authored safety changes.
- A10 Reliability/QA: seeded scenario runner, chaos, performance, repeatability, backups and acceptance matrix. Keep evidence and failures.
- A11 Deployment/documentation: offline one-command demo, local compose, runbooks, demo narrative, SBOM and no secrets; later HIL plans.
Dependency waves: W0 A0/A1 -> W1 A2/A3 contracts + A9 threat model -> W2 A4/A5/A6/A7 in parallel against frozen schemas -> W3 A8/A10 integration -> W4 independent review, demo release and evidence -> W5 qualified read-only field pilot -> W6 approved bounded command pilot -> only then production assessment. Agents may continue on unrelated tasks while hardware questions are open; no guessed hardware writes or crossing gates. Keep `docs/progress.md` and machine-readable requirements/test status. Update after every PR. CI requires lint, type checks, unit, contract, deterministic scenario and security secret scan. No automatic deployment or repository secrets. All production/safety approvals are human-only.

## 12. Live demonstration (synthetic, five minutes)
1. Run `node runtime/demo.js --mtls` (requires OpenSSL) and open the printed loopback URL. Wait for five acknowledged gateways. Inspect one XS and one liquid pod; note the timestamp on the actual readings.
2. Simulate cold front: portable work shifts toward useful heat when capacity/tenancy allows. Show allocation and constraints.
3. Simulate volcano/ash in a shared risk area: new workload blocked, portable work goes only to eligible safe sites, pinned service interrupted if necessary, XS vents not remotely actuated, water buffer/backup displayed.
4. Simulate fibre loss, shared grid curtailment, faulty sensor, and finite heat store. Show no dangerous remote commands and unmet demand if resources exhausted.
5. Show recovery hold; human acknowledgement does not authorize real restart; audit decision reasons and self-test output.
6. Disconnect an actual child gateway in the console, inject a critical fault, inspect local status, reconnect and compare receipts and last applied jobs. Show the site-specific blockers in the coverage ledger before discussing a field pilot.
Deliverables: working software, source register, clear architecture/protocol, reproducible tests, demo scenarios, known gaps, safety case outline, phased pilot. Acceptance is not perfection; scope is complete when each requirement is either tested for stated environment or explicitly blocked with owner/action.

## 13. Production release gates (not reached)
The [acceptance table](docs/decisions.md) assigns G0 configuration, G1 electricity/fibre, G2 software evidence, G3 thermal measurements, G4 bench/HIL, G5 hazards/site response, G6 tenant and security approval, G7 operational readiness and G8 signed release. A field command pilot additionally needs the applicable G0–G7 evidence, an agreed canary scope, rollback and independent approval. No real control before these gates. For Snow discussion: obtain latest drawings/specs, compute ownership/SLA and checkpoint policy, network route information, utility capacities, site hazard policy, sensor vendors, PLC/BMS and farm boundaries, emergency responsibilities, and desired demo priorities.

## 14. Disposition of the twenty subsystems in the original proposal

“Process” means communication between actual local OS processes using synthetic devices. “Model” means a deterministic scenario or calculation. “Field” refers to an open obligation. Trace an ID into `docs/coverage.json` for owners, code, tests and missing field evidence.

| Subsystem promised | IDs | What a reviewer can exercise now |
|---|---|---|
| Fleet orchestration | R04, R05, R11, R14 | Central instance ingests five gateway streams, issues a desired job set and journals readbacks. |
| Edge controllers | R02, R03, R13 | Turn off the central process. An isolated pod detects a fault, retains its alarm and spools telemetry. |
| Sensor registry | R01, R02 | Compare the 25-point XS and 28-point liquid inventories; inspect units, quality, ownership and data age. Dynamic discovery is a field task. |
| Industrial connectors | R02, R11 | Run the Modbus/TCP input-register bench. Other adapter families normalize sample fixtures; their actual equipment transports require commissioning. |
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


## 15. Company-wide extension (additive to all prior requirements)

The expanded mission is specified in [company platform extension v2](docs/company-platform.md), with an additional [public-source and C01–C16 requirement ledger](docs/company-coverage.md). The original R01–R20, U01–U12, A0–A11, wire 1.0 and commissioning gates remain authoritative for infrastructure. The company service is separated from the safety/dispatch plane; its prototype can only read the current fleet snapshot. Global coordination must never broaden a tenant's approved region/site or bypass existing reservation/fencing and local authority.

This extension covers customer/partner lifecycle, tenant data rights, local/EEA federation, recurrent model training and governed delivery, fisheries, human care, veterinary and mining workflows, community edge AI, farm intake and electrical design-review integration. Company fixtures and the 39-profile catalog are not trained models, native vendor imports, real contracts or real regional capacity. See [extension verification](evidence/company-extension.md) for actual executed checks and residual obligations; full integrated regression and qualified field reviews remain mandatory.


## 16. Operational investor extension (V3 candidate)

The [investor release architecture and runbook](docs/investor-release.md) is additive. V3 implements a separate loopback HTTP company service, durable SQLite job/contract/schedule and audit records, actual site-scoped CPU worker subprocesses with verified Ed25519 receipts, generated-data learning and evaluation, approved delivery and inference, rollback, recurrence, local role credentials, CPU metering/budget, screening and neutral electrical review. The 39-profile V2 catalog and all original R/C ledgers, safety, tenancy and wire contracts remain intact. No company operation writes to the original fleet service. Iceland CPU admission consumes fresh read-only fleet context, not a real GPU allocation. The seven region/site labels are fictional local processes.

Read [V3 verification evidence](evidence/investor-v3.md) before making any readiness claim. The real local HTTP/worker path and showcase were executed using a controlled fleet fixture; complete fleet integration, browser acceptance, independent review, approved field interfaces and real sector data/GPU training remain explicit gates. No safety or production certification is claimed.


The V3.1 extension executes existing acknowledged synthetic pod worksets using actual bounded CPU worker threads and read-only IPC receipts. Default fleet behavior and wire 1.0 remain compatible. The [GitHub acceptance run](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/46207685081) passed the existing and new integration and browser checks at `7f1dd97`. The combined launcher also preserves the local recovery console; see the dedicated launcher test and V3 evidence. Field and commercial gates remain open.


## 17. V4 architecture audit and operational hardening

See [V4 architecture audit](docs/architecture-v4.md) and [36-requirement machine-readable ledger](docs/architecture-status-v4.json). V4 adds signed site-local data provenance, calendar scheduling and deadline handling, durable creation idempotency, site entitlement across model operations, bidirectional signed/fenced regional IPC, worker recovery, exclusive state ownership, offline company-state backup/restore, audit startup integrity and historical modeled fleet observations. All original R/C definitions, wire 1.0 and safety authority remain. These local capabilities do not establish actual field, GPU, native electrical or sector-model completion. The ledger expressly lists remaining software and external work with owners.


## 18. V5 implementation of remaining prototype gaps

See [V5 audit and runbook](docs/architecture-v5.md) and [all 36 requirements](docs/architecture-status-v5.json). V5 adds actual regional TLS and expanded read-only device transports, host-aware capacity and optional authorized CUDA, 35 enabled sector learning workflows plus compute benchmark, distinct synthetic provenance and local purge, modeled energy journal, offline full fleet backup, supervised local central crash recovery, partner and credential controls, signed evidence exports, typed design and signed commissioning dossier review, and actual local load test. Original interfaces and local protective authority remain. Physical and production gates remain open; the grey document gate is executable but cannot supply Snow's restricted materials.

## 19. V6.2 source-complete local review and integration

The original V6.2 instruction was to continue the existing repository and recovered V6.1 handoff, implement safe available requirements and verify them, initially without external publication or physical operation. On 8 December 2026 the user explicitly authorized publication and merge into GitHub main, including the repository CI verification; physical/production operations remain outside that authorization. This supersedes any older request to start from scratch. [V6.2 runbook](docs/snow-v62.md), [source census](docs/snow-v62-source-register.json), [requirement mapping](docs/snow-v62-requirements.json), [work log](docs/snow-v62-work-log.md) and [field gates](docs/snow-v62-field-gates.md) are additive to this plan. The source corpus and access limits are explicit; unseen private specifications remain blockers.

The new review demo starts one XS/one NOC before adding P40. It combines source-derived observation alarms, separate signed device identities, all three protocol fixtures, cap/fallback and grid/restart simulation, actual lease-bound local CPU termination/reassignment, outbound signed durable reporting, full meter/tag capture configuration and read-only reporting/accounting. Executable bounded checks and an independent reviewer accompany changes to safety, ownership and ingestion. The clean-checkout verifier and evidence renderer produce raw command results and the resolved matrix. None of the 36 original field flags is closed, and no new result establishes production, hardware or Kubernetes acceptance. Keep private emails, source captures, keys and runtime state out of the public repository.

## V6.3 spec-to-code follow-up

Continue from merged V6.2 main45df256; do not reconstruct V5 or reapply the recovered patches. The [current review](docs/snow-v63-review.md), [runbook](docs/snow-v63-runbook.md), [source inventory](docs/snow-v63-source-review.json) and [evidence index](evidence/snow-v63/README.md) document causal recovery, source freshness/clock fencing, alarm uncertainty and restored provenance corrections. The user authorized direct publication/merge without another confirmation; production, physical writes, real alerts, remote safety resets and contact with Tim remain excluded. All field acceptance flags remain false.
