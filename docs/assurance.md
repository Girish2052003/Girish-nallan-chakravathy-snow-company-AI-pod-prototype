# How to check the farm heat and job calculations

These tests use five fictional sites, one decision at a time and the same inputs on each run. You can compare the numbers below with what the program actually produces. For Snow's published examples use the [source list](source-register.md). For the local meter test use the [connector guide](connector-bench.md).

## Run the four checks

From the repo root, use Node 24.

```sh
node tests/run.js
node tests/scheduling.js
node tests/integration-model.js
node tests/exposure.js
```

| Check | What it covers |
|---|---|
| Original model | 17 cases including cold weather, power and fibre loss, local protection, empty storage and reset. |
| Scheduling | 11 groups cover server ownership and size, country rules, saved jobs, shared limits and demand windows. One search uses four limits of 1, 2 or 3 kW. For each of the 81 combinations it tries 27 ordered sequences of three jobs. Its 6,561 decisions across 2,187 sequences match a separate sum. The search uses one writer, 1 kW jobs, fixed paths and no faults. |
| Scale | The scheduling test builds a four-level graph for 1, 10, 100, 1,000 and 10,000 model pods. It fits 1 kW per pod, then refuses the excess. This counts modeled sites. The integrated farm test runs five actual gateway processes. |
| Integrated model | 11 groups cover starting with no readings, thermal balance, cold weather, thermostat input, loss of a route, overnight work, a large job that cannot fit, shared grid and fibre limits, access roads and local temperature reports. |
| Geography | The test checks which fictional sites, roads and shared links touch an exercise area. See the [hazard guide](hazards.md). |

## What the readings mean

| Reading | Calculation | Why it matters |
|---|---|---|
| Pod electrical draw, kW | Idle power plus running GPU units times the test power for each unit. | Keep the last possible draw reserved on link loss. Credit no guaranteed farm heat from an unreachable pod. |
| Generated heat, kW | In this model, all electrical input becomes heat. The example recovery path can take 85%, up to its site limit. | The rest leaves the pod without reaching the farm. |
| Useful heat, kW | Limit direct delivery to what the farm requests and the working heat path can supply. Extra recovery can charge a fitted tank within its rate and size limits. | Report spilled heat and the part that was never captured. A blocked regulator or failed farm pump cannot deliver this heat. |
| Farm demand, kW | Multiply heat loss per degree by target minus outdoor temperature. A fresh indoor reading also adjusts for target minus indoor temperature, limited to ±10 °C of correction. The result cannot fall below zero. | The job scheduler repeats the calculation using the forecast. Missing indoor data drops the correction. A missing regulator request leaves demand uncertain. |
| Tank energy, kWh | Each 15-minute step adds (charge kW − discharge kW) × 0.25 hours. Water sites have tanks. The example assumes no storage loss. | Charging needs circulation. Discharge also needs demand and an open regulator. Heat cannot come from an empty tank. |
| Farm balance, kW | Demand = direct heat + tank discharge + farm backup + shortfall. | Backup belongs to the farm. At the water site it needs the farm pump. The XS backup is independent of the pod air fan. Show the remaining shortfall and any feed uncertainty. |
| Time | A step or scenario advances the model clock. A new sensor reading alone changes the immediate rates. | Receiving a message must never add another quarter-hour of stored energy. |

The local thermostat's request sets demand. Its reported position controls whether heat actually counts as delivered. The estimated building loss stays visible as `heat.estimatedLoss` even if demand is zero. Loss of the dry cooler trips the test pod because this case has no independently verified fallback heat sink. A failed farm pump or extractor removes only that farm heat route when the pod still has another cooling route.

## See a real input change a job decision

In the integration test, the five gateways start at 17 °C. The command `temp L-03 10` sends a fresh 10 °C indoor reading from the local water-pod process. Its predicted demand rises by 49 kW, and more portable jobs go there. The central clock and stored kWh stay the same.

In the cold-front comparison both policies accept all 30 portable jobs. The heat-aware policy delivers 394.24 kW directly to greenhouses and uses 522 kW of electricity. Picking by spare compute capacity delivers 333.04 kW and uses 510 kW. That is 61.20 kW more immediate heat for 12 kW more electrical input in this test interval. An annual saving would need a full year of inputs and measured results.

## What happens when capacity is tight

Each pod, feeder, substation and transmission link has a limit. Subtract the reserve and count other load once along each path. The whole job reservation must fit at every level before it takes effect. On link loss, keep the old server, customer, power and bandwidth reservations until the system learns what happened. When a later cut takes a shared limit below work already promised, show the excess and refuse more work there. A 10 Mbit/s shared uplink can carry only two 5 Mbit/s jobs at once.

Only the owning customer can use its dedicated equipment. Check opt-in, allowed country and EEA site, whole-server requests and job size. A restarted job needs a confirmed release at its old site. A job that depends on a checkpoint also needs a usable saved copy. Show the impact when there is no eligible destination.

A local protection hold wins. Fresh clearance, an open road, a reachable gateway and a deliberate local review are separate requirements. A road cut can block inspection while other healthy sites keep running.

## Compare separate and shared load changes

The test gives every site the same starting load and raises or lowers it by 40%. In one case each site gets its own random sign. In the other all sites move together. The table shows the typical percentage change of the whole fleet, calculated as root-mean-square (RMS). Each size uses 256 trials with seed 20261129.

| Test farms | Separate changes | Same change at every site |
|---:|---:|---:|
| 1 | 40.000% | 40.000% |
| 10 | 11.906% | 40.000% |
| 100 | 4.063% | 40.000% |
| 1,000 | 1.180% | 40.000% |
| 10,000 | 0.382% | 40.000% |

For independent loads the ideal figure is 40% divided by the square root of the farm count. Shared weather, electricity and network failures change that assumption.

## What a real site must measure

The example recovery factor, heat loss and temperature limits are demo inputs. Farm heat curves depend on wind, sunlight, crops, fan and pump curves, air and water flow, losses and the building. A four-bed greenhouse and a 1,000 m² greenhouse need separate measurements. The Bambahús catches part of the warm air. The water example stores heat by changing water temperature. A chemical store needs a different approved design.

Before releasing real power after lost contact, the responsible authority needs a meter reading or an agreed reservation protocol. Real safety controls, calibrated sensors, independent fibre routes, worker isolation and recovery after an outage require the [site checks](decisions.md). Details of the original model wording and calculations are in the [earlier design record](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/blob/f0f7d6a941ab7e3af141d25c5024c0accde78984/docs/assurance.md).
