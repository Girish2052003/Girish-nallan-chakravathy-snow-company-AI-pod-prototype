# Pod gateways, sensors and farm controls

The distributed demo starts five independent Node gateway processes beside a single central service. Two gateways use the XS air profile, three use the 40 ft water profile. Across the fleet the service registers 134 pod-specific point bindings. The inventory is a proposed synthetic commissioning example. Snow has not supplied these sensor choices, addresses, state polarities or thresholds.

Run `node runtime/demo.js` and open the URL printed at startup. Use `--mtls` to pass the five gateways through the optional mutual-TLS relay with distinct client identities. This option requires OpenSSL in PATH. Watch **Gateway** and **Sensors** while entering the following lines, one at a time, in the same terminal. The first command asks the synthetic gateway to pause its outgoing connection. Its own sampling, cabinet, thermostat and workload-protection loop continue.

| Enter in the gateway console | Observe |
| --- | --- |
| `offline L-03` | Frames accumulate at the eastern gateway. Central knowledge remains at its last acknowledged observation and ages. |
| `signal L-03 leak_detected true` | The leak sensor has a valid boolean reading. The local gateway latches a hold, lights its simulated cabinet alarm and drops its dummy work IDs immediately. |
| `status L-03` | Inspect the local reason, worker, pending frame count and last receipt. These are available while transport is paused. |
| `online L-03` | The gateway replays its queue over HTTP and validates its acknowledgements. Central shows the fault and redistributes eligible work under the model constraints. |
| `review L-03` | The active leak indication prevents local release. |
| `signal L-03 leak_detected false` then `review L-03` | The restored local input allows explicit local release. Central keeps its own hold until the simulated recovery review on the dashboard. |
| `temp L-03 15` and later `temp L-03 21` | The farm thermostat changes its request and reports feedback after the following sample. Central receives the greenhouse temperature. |

Try `fault XS-04` to make the XS fan reading malformed. `repair XS-04` restores the fixture. `fault POD POINT` and `repair POD POINT` select any point in that profile, while `signal POD POINT value` changes an interlock, a farm availability boolean or the required coolant flow/fan speed fixture. A bad critical reading and a valid but adverse safety status both latch local protection. A failed noncritical bed temperature remains visible with value null. All local loops and effects are simulated. The dashboard's gateway fault/repair and transport controls go through the launcher to a specific child. Local release is available at the console. The separate fleet scenarios exercise the central twin. For a full service interruption, enter `stop-central`. The central HTTP listener and database owner close while all five gateways keep sampling. `fault L-03` and `status L-03` still work from the local console. Enter `start-central` to reopen the same port, replay central state, rotate gateway credentials and deliver the queued observations. The launcher represents the demo supervisor and stays running throughout this exercise.

## Connector inventory

`runtime/devices.js` is the machine-readable inventory. A binding key consists of site, pod and quantity. Each descriptor declares its unit, fixture type, owner, fixture driver, profile and criticality. Every accepted telemetry frame contains each bound point exactly once. Readings have a quality field and retain observation time on retransmission. A good simulated boolean uses true/false, a measured zero stays zero, and invalid/unavailable readings carry null. The central service also evaluates observation freshness. Calibration remains unset for every synthetic device.

| Boundary | Fixture signals |
| --- | --- |
| Pod power and equipment | Meter kW, feed voltage, frequency, protective trip, emergency stop, smoke alarm, GPU temperature and utilization, server health |
| Farm and network, common | Greenhouse and outdoor temperature, greenhouse humidity, bed temperature, backup availability, thermostat request and feedback, cabinet alarm, two route statuses |
| XS air | Intake/exhaust temperatures, fan speed, filter differential pressure, vent status and farm extractor |
| 40 ft water | Supply and return temperatures, flow, pressure, pod pump, leak indication, dry cooler, separate farm pump and modeled tank energy |

The running gateways obtain the frequency point from a real Modbus/TCP read of a synthetic meter bound to an ephemeral loopback port. The remaining drivers translate typed fixture frames for a signed 16-bit Modbus engineering value, OPC UA status/value, BACnet present value, MQTT JSON, SNMP variable, Redfish health and a DCGM gauge. Their compact shapes exercise the normalization contract. Their mappings do not establish full standards conformance, device compatibility or usable industrial addresses. Each gateway is the data source of record for its transmitted values. The shared model supplies prior-receipt estimates of meter power, route status, tank energy, outside temperature, backup and GPU utilization. Other nominal values come from the inventory until a named fault is injected. [Connector bench](connector-bench.md)

In the farm-owned thermostat fixture, the example room target is 18 °C for the XS profile and 20 °C for the liquid profile. Demand changes to 100% when temperature falls 0.5 °C below the target and to 0% when it rises 0.5 °C above it. Inside that band it retains its prior request. These deliberately chosen demonstration constants describe a two-position thermostat. A bad room sensor suppresses the modeled request. Feedback follows the preceding local cycle. In the liquid profile the farm pump and pod pump have separate identities. The XS has no tank binding. An active smoke/E-stop/protection/leak status, closed XS vent, stopped pod pump, unavailable dry cooler or nonpositive required coolant flow/fan speed causes a conservative synthetic hold. Every real alarm policy, safe position and regulator deadband needs a commissioned owner-approved profile. No device writes or external alarm transmissions are exposed.

## Heat-path loss at a working gateway

Enter `signal L-03 farm_pump_running false` and inspect the liquid pod. The farm circulation loop is unavailable, so the model credits zero direct delivery, tank transfer and backup delivery. The modeled dry cooler can still reject the pod's heat. Enter `signal L-03 dry_cooler_available false` to lose that independent protection path. The gateway and fleet now hold the compute workload until the required restoration and review. For the XS design, `signal XS-01 extractor_running false` cuts the recovered air delivery, while the farm's separate backup can still serve demand if its own status and regulator support delivery.

The model uses each fresh farm-side request and position feedback separately. With a pending request and a closed regulator, the gateway reports the request while the model withholds delivery credit. A satisfied thermostat requests zero; the snapshot retains estimated heat loss separately. A stale report leaves farm transfer, backup and regulator availability unknown. No heat credit follows from an unknown path. These fixture assumptions need confirmation against the actual hydraulic or air schematic.

## Persistence and recovery

By default each launch uses a new temporary state directory. Use `node runtime/demo.js --state-dir /path/to/snow-demo-state` to resume after stopping with `quit`. Per-pod credentials are generated by the service and passed to children through local IPC. Each child writes its capture, local latch, thermostat, fault settings, gateway delivery identity and ordered outbox to its own file with temporary-file replacement. An unanswered transmission retains its exact frame for retry. A duplicate receipt with the matching sequence consumes that frame. On a process restart, a persisted delivery epoch continues until the spool drains; the new process starts with an empty worker.

The spool holds 24 unsent frames per pod. On overflow the gateway keeps the head and latest sample, drops a repeated intermediate state preferentially and increments a local loss counter. The central receipt records sequence gaps on reconnect. If every retained frame is a state transition, intermediate transitions can be lost under prolonged backpressure. Latest local state and cumulative alarm count remain on disk. This policy is suitable for a bounded interview demo. A field alarm historian would need separate durable priority capacity, authenticated identities, commissioned loss policy and measured storage retention. Disk power-loss endurance, broker redundancy and real hardware have no evidence from this run.

## Replayable verification

`node --test tests/edge.test.js tests/edge-process.test.js` checks registry and decoder behavior, local trip/repair/review, thermostat hysteresis, missing vs zero, durable retry, ordered delivery under concurrency, bounded queues, and the real five-process path through the central HTTP service. The process tests exercise the default and mutual-TLS modes. Each checks a loopback frequency read from each pod, a locally observed leak during a disconnect, central receipt after reconnection, and independent local/central recovery review.

## Signal coverage and commissioning

The fleet registers 19 shared point types, six XS-specific types and nine water-specific types. Expanding these profiles over two XS and three water pods gives 134 bindings. The [point-by-point matrix](points.json) gives the unit, owner and connector for each logical point. It also lists the planned signals and controls that need an as-built inventory, the party supplying that evidence and the bench test that can close the gap. For example, a working synthetic feed-voltage point covers one indication. Three-phase currents, power-factor measurements and meter integration still require a signed meter map and reference readings. Run `node --test tests/points.test.js` to check the matrix against the registered profiles and the fixture decoders.
