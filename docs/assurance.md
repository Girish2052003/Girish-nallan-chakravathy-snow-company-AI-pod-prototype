# What the scheduling and thermal evidence establishes

The reference model makes one serialized fleet decision at a time. Every site, network dependency, electrical demand and temperature in these experiments is synthetic. Read the relevant Snow publications in the [source register](source-register.md) before using a numerical example. The separate [connector bench](connector-bench.md) documents the local Modbus peripheral.

## Meter boundaries and model time

| Observable | Calculation and interpretation |
|---|---|
| Pod electrical draw | Idle draw plus active GPU units × the pod's synthetic per-unit kW. An unreachable pod contributes zero guaranteed useful heat. Its previous possible electrical draw stays reserved separately. |
| Generated heat | Every kW of modeled pod input becomes one kW of gross heat. The illustrative recovery path can access 85% of input, capped by the site's heat-path capacity. The rest is uncaptured. |
| Useful heat | Direct delivery is the lesser of requested demand and available recovery when the transfer path and regulator feedback are available. Surplus can enter an installed store within energy and rate limits. Remaining recovery spills. Total rejected = uncaptured + recovery spill. |
| Farm demand | The heat-loss coefficient (kW/K) multiplies target minus outdoor temperature. A fresh gateway indoor sample adds a proportional correction equal to target minus indoor temperature, bounded to ±10 K. Demand is floored at zero. The ranker uses the same model with forecast outdoor temperature. A missing sample removes the correction. |
| Buffer | Water stores use kWh. Each 15-minute interval changes energy by (charge kW − discharge kW) × 0.25 h. Only the water-site fixtures have stores. The model assumes lossless storage and bounds both powers and stored energy. Its tank is on the farm pump loop, upstream of the regulator. Charging requires circulation; discharging also requires heat demand and an open regulator. |
| Farm balance | Demand = direct pod heat + store discharge + independent farm backup + reported unmet demand. The water fixture conservatively assumes farm backup shares the downstream farm pump. The XS backup is independent of the pod extractor. Both require available backup and a regulator admitting heat. Backup and store discharge are separate from current pod generation. Any remaining deficit is visible. |
| Timing | The central demo clock moves on an operator step or scenario. A changed telemetry value triggers a new decision at zero elapsed hours. Instantaneous rates may change. Stored kWh and completed intervals do not advance on the receipt. |

For distributed frames, the local regulator request gates current farm demand and its actual feedback gates delivered heat. Estimated envelope heat loss remains in `heat.estimatedLoss` when demand is zero. An unavailable request leaves demand uncertain; the model reports potential unmet heat, withholds delivery credit and retains the underlying gateway quality. An unavailable dry cooler trips the simulated pod because no independent guaranteed heat-rejection sink has been commissioned. A failed farm pump or extractor removes its corresponding useful-heat path while allowing the pod to use its available independent rejection path.

The nominal recovery factor, site coefficient, synthetic correction gain and bounded temperature domain are explicit demo choices. An accepted telemetry temperature changes the forecast decision, but the model does not solve greenhouse air mass, evaporation, solar and wind loading, crop physiology, fan curves, water flow, stratification, exchanger efficiency or measured standby losses. Snow's supplied Bambahús layout admits a fraction of the exhaust. Its published storage example uses sensible heat in water. A chemical reaction, reagent inventory or sorption store would require a different physical specification. The four-bed greenhouse and 1,000 m² greenhouse examples cannot share a single validated heat-demand curve.

## Capacity, ownership and disconnection

A pod has exactly one path through feeder, substation and transmission. Removing any required parent invalidates the topology. Each node supplies an effective ceiling equal to its illustrative gross allocation minus reserve. Its local noncompute base is counted once at the node and every ancestor. A reservation is accepted on all four levels in one synchronous step or leaves every level unchanged. Multiple independent decision processes would require a shared transactional resource authority.

The distributed engine starts with unknown gateways, zero assigned jobs and zero held pod draw. On loss of contact after an assignment, it keeps each job's last server, tenant and slot reservation. It budgets the previous possible electrical load across all ancestors. That reservation carries no guaranteed useful heat. If a later curtailment takes an ancestor below its existing commitments, the negative headroom and inherited excess are exposed. Further allocations on that path are rejected. Actual remote power remains uncertain until reconciliation. The local worker's separate command/acknowledgement protocol matters when a central placement is offered.

Each admitted synthetic job reserves a bandwidth rate on one eligible path. All links along that path share the reservation. On contact loss its previous path retains the outstanding bandwidth. Existing reservations can exceed a new limit after curtailment. The demonstration reports that debt and queues further requests on the path. The uplink scenario reduces shared capacity to 10 Mbit/s. At 5 Mbit/s per job only two simultaneous jobs fit even when the grid still has headroom. Independent links require confirmed separate physical routes at commissioning.

The admission contract requires an affirmative tenant choice, eligible EEA site and matching country allowlist. A customer can restrict execution to Iceland. Only the owning tenant's pinned work can request customer-owned servers. A whole-server request reserves every slot on the host. Tight work must fit on one host in this model. Independent jobs may be submitted as separate units. Restarting elsewhere needs a released source. A checkpoint job also needs evidence that a checkpoint is ready. Existing dashboard workload examples exercise continuous restartable service, an atomic large training request and finite overnight batches. No GPU training or customer checkpoint files are transferred.

The thermostat fixture accepts a local console temperature. The gateway posts it through its authenticated loopback stream. The central engine uses it for scheduling. A local protective trip remains dominant. A fresh hazard clearance, an open road, a reachable gateway and a deliberate simulated review are independent checks. A road-only polygon restricts inspection access for affected farms while leaving computation available elsewhere and on otherwise healthy affected sites. No synthetic event supplies a real emergency response decision.

## Reproducible evidence

Run from the repository root with Node 24 for the process-based test. No external account, hardware or network service is required.

```sh
node tests/run.js
node tests/scheduling.js
node tests/integration-model.js
node tests/exposure.js
```

| Evidence | Scope |
|---|---|
| Original 17 model checks | Basic placement, power and heat conservation, cold front, protective holds, power/route outages, buffer depletion and reset. |
| Scheduling and grid module, 11 groups | Tenant and country gates, whole and colocated servers, checkpoint gates, scarce shared capacity, failed reservations, demand windows and topology validation. |
| Exhaustive grid search, within the 11 groups | All 81 combinations of four capacities (each 1, 2 or 3 kW). All 27 ordered three-request sequences over three pods per combination. All 6,561 transitions across 2,187 traces agree with an independent arithmetic oracle. The search has one serial writer, integer 1 kW requests, no failures and fixed paths. |
| Fleet scaling, within the 11 groups | For 1, 10, 100, 1,000 and 10,000 pods, the test constructs a real four-level in-memory graph, accepts one kW per pod and rejects the excess request. A separate seeded calculation tests aggregate variability. |
| Integrated model, 11 groups | Distributed cold start, physical accounting model across modes, paired scheduling comparison, gateway temperature input, partition reservations and curtailment debt, night demand and completion, tight training refusal, shared link capacity and retained bandwidth, shared-trench isolation, independent road and hazard release, actual CLI temperature across five local gateway processes. |
| Geometry fixtures | Check geometric intersection and shared route, power and access dependencies against synthetic coordinates. See [hazard interfaces](hazards.md). |

In the CLI test all gateways report 17 °C, the test sends `temp L-03 10`, and the central demand at that water site rises by 49 kW. More portable jobs are assigned there. The central clock and all stored energy values remain unchanged. This exercises a concrete input-to-placement path.

### Paired cold-front experiment

The same five site configurations, cold-front input, job arrivals and capacity constraints run with two ranking policies. The heat-aware policy scores incremental useful heat. The comparison policy ranks by spare compute capacity. Both admit all 30 portable jobs. Direct greenhouse heat is 394.24 kW under the heat-aware policy and 333.04 kW under the comparison policy. Electrical draw is **522 kW and 510 kW** respectively, since the two pod types have different per-unit draws. The 61.20 kW gain in immediate direct delivery occurs alongside 12 kW more electric input. This one modeled quarter-hour does not establish annual energy, cost, or carbon savings.

### Load aggregation experiment

Each site has the same nominal load. Each trial applies a ±40% shock per site. The independent case draws a sign separately per site. The common-shock case applies one sign to the entire fleet. This quantity is root-mean-square percentage departure from the nominal fleet total, measured over 256 trials per size with seed 20261129.

| Synthetic farms | Independent RMS | Common-shock RMS |
|---:|---:|---:|
| 1 | 40.000% | 40.000% |
| 10 | 11.906% | 40.000% |
| 100 | 4.063% | 40.000% |
| 1,000 | 1.180% | 40.000% |
| 10,000 | 0.382% | 40.000% |

The ideal independent RMS is 40% divided by the square root of the fleet size. A shared curtailment or correlated cold front breaks that independence assumption. These numbers measure this distribution only. They do not establish gateway throughput, latency, actual farm demand diversity, annual recovered energy or delivery SLAs for a 10,000-site installation.

## Remaining assurance obligations

The bounded enumerations cover their declared spaces. Model correctness outside these spaces, analog sensor accuracy, shared-fibre route independence, breaker coordination, heat safety, farm backup autonomy, actual GPU tenant isolation, cross-process consensus, physical restart and site-specific response require further evidence. The guard for stale gateway messages is a software assumption about lost authority. Production power release requires metered readback or an agreed electrical reservation protocol. A deployable claim also needs measured wind/weather and heat loads, network and power surveys, equipment revisions, qualified local control authority, and witnessed field acceptance at the relevant interface. The release sequence and responsibilities are recorded in [the master plan](../PLAN.md).
