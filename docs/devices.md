# Try the sensors and farm heat controls

The fleet demo starts five small programs on your computer. Each acts as the local controller (gateway) at a pod and talks to one central service. Two pods move heat with air. Three 40 ft pods use water. Together they report 134 points. This list uses example sensors, addresses, switch states and limits chosen for the demo. [Protected reads on the XS and P40](snow-v64-device-reads.md)

## Add a test sensor to a farm inventory

You can give a farm a new sensor ID and see its first reading. This offline exercise uses two local files. One lists the sensors the operator approves. The other contains readings from pretend devices. It opens no network connections. The live farm demo keeps its fixed 134-point message format.

1. From the project folder run the first two commands below in your terminal. Use new file names if those files already exist. Each command creates an editable JSON list outside the repo.
2. Run the third command. Under `discovered`, look for `greenhouse-probe-2` at XS-01 with 18.5 °C. Under `quarantine`, look for `visitor-probe` with `NO_APPROVAL`. Under `missing`, the approved meter at L-03 has sent nothing.
3. Open the **approved** file in a text editor. Copy its first object and change only its `deviceId` to `visitor-probe`. Keep commas between the objects. Save and run the third command again. Both probes now appear with their own readings. Remove the new approval and run again to put the visitor back in quarantine.
4. To try the missing meter, add the object below to the **seen** list and run the third command. The new meter now reports 49.9 Hz. If you put a known ID in the seen file twice, both copies stay in quarantine. A missing or unreadable frame also stays there.

```sh
node runtime/sensor-inventory.js --example approved > ../snow-approved.json
node runtime/sensor-inventory.js --example observed > ../snow-seen.json
node runtime/sensor-inventory.js ../snow-approved.json ../snow-seen.json
```

```json
{"podId":"L-03","deviceId":"extra-meter-1","point":"grid_frequency","adapter":"modbus","frame":{"words":[499]}}
```

Choose the point and adapter from that pod's [profile list](points.json). The seven local readers cover Modbus, OPC UA, BACnet, MQTT, SNMP, Redfish and DCGM. For `grid_frequency` the adapter name in the editable files is `modbus`. The point list names its separate socket bench. Each valid row in the report has the site, owner, unit and simulated value. A wrong pod, wrong point, changed binding or missing permission stays out of the accepted list. A bad approval file stops the run, so no partial set of permissions takes effect.

Run `node --test tests/points.test.js` to check all seven readers, changed permissions, absent readings, duplicate IDs and the complete file exercise. The [signed identity exercise](snow-v64-device-reads.md) covers the separate engineering devices. Connecting real sensors would need site-approved identities, addresses and calibration.

## Disconnect a pod and give it a leak

Run `node runtime/demo.js` from the main folder. Open the address it prints. To try a separate encrypted link for each pod, add `--mtls`. That option needs OpenSSL. Select the pod and expand **All sensor and device readings** under **Gateway readings**. Enter these commands one at a time in the terminal where you started the demo. The first step pauses outgoing messages. The pod can still check its sensors and stop its own jobs.

| Enter in the gateway console | Observe |
| --- | --- |
| `offline L-03` | Reports start to build up at the eastern gateway. The centre shows the last report it received and how old it is. |
| `signal L-03 leak_detected true` | The leak sensor reports true. The gateway holds work, lights the local demo alarm and clears its dummy jobs. |
| `status L-03` | Check the reason, running jobs, waiting reports and last receipt. You can read these while offline. |
| `online L-03` | The pod sends its saved reports and checks each receipt. The centre sees the fault and moves jobs that can run elsewhere. |
| `review L-03` | The leak is still active, so the gateway keeps the hold. |
| `signal L-03 leak_detected false` then `review L-03` | After the local leak clears, the local review can release the hold. The centre still needs its separate recovery review on the dashboard. |
| `temp L-03 15` and later `temp L-03 21` | Watch the farm thermostat change its heat request. Its feedback follows one sample later. The centre receives the indoor temperature. |

## Try a bad reading or stop the centre

- Enter `fault XS-04` to break the simulated XS fan reading. Enter `repair XS-04` to restore it. Use `fault POD POINT` and `repair POD POINT` for another point in that pod's profile. `signal POD POINT value` sets a switch, a farm availability flag, required water flow or fan speed.
- A bad critical reading or a valid danger signal puts the pod on hold. A bad noncritical bed temperature shows `null`. These exercises change the local simulator. Fleet scenarios change the central model.
- Enter `stop-central`. The service and its database writer close. All five gateways keep sampling. Try `fault L-03` and `status L-03` at the local console.
- Enter `start-central`. The centre reopens the same port, reads its saved history, gives each gateway a new secret and receives its waiting reports. The launcher stays open throughout.

## What each pod measures

Each point has a site, pod, signal name, unit, data type, owner, reader and importance. A complete report contains each of its pod’s points once. A repeated report keeps the time at which the gateway took the reading. A working switch can report true or false. A measured zero stays zero. A missing or invalid value is `null`. The centre also checks how old the reading is. All devices here use example values. [Device register](../runtime/devices.js)

| Boundary | Fixture signals |
| --- | --- |
| Pod power and equipment | Meter kW, feed voltage, frequency, protective trip, emergency stop, smoke alarm, GPU temperature and utilization, server health |
| Farm and network, common | Greenhouse and outdoor temperature, greenhouse humidity, bed temperature, backup availability, thermostat request and feedback, cabinet alarm, two route statuses |
| XS air | Intake/exhaust temperatures, fan speed, filter differential pressure, vent status and farm extractor |
| 40 ft water | Supply and return temperatures, flow, pressure, pod pump, leak indication, dry cooler, separate farm pump and modeled tank energy |

Each gateway gets its frequency reading by sending a real Modbus/TCP request to a simulated meter on a local port. The other readers convert made-up device messages into a common format. They handle a signed 16-bit Modbus value, OPC UA status/value, BACnet present value, MQTT JSON, an SNMP variable, Redfish health and a DCGM gauge. The last centre reply supplies estimates for meter power, route status, tank energy, outside temperature, backup and GPU use. Other normal values come from the register until a test changes them. The gateway records which values it actually sends. Check a real device’s protocol, address and settings against its own manual. [Connector bench](connector-bench.md)

## How the farm requests heat

The demo thermostat targets 18 °C at an air-cooled XS and 20 °C at a water-cooled pod. It asks for 100% heat when the room falls 0.5 °C below target, and 0% when it rises 0.5 °C above. Between these points it keeps its last request. This gap keeps the switch from changing with every small fluctuation. A bad room reading blocks the heat request. Feedback follows one local cycle later.

The farm water pump and the pod pump have separate readings. The air-cooled XS has no water tank. Active smoke, emergency stop, electrical trip or leak puts the simulated pod on hold. So can a closed XS vent, stopped pod pump, unavailable dry cooler, or a required flow or fan speed at or below zero. The test only changes the model. The real farm owner and installer must agree each alarm, safe position and switching limit before use on site.

## Turn off one heat path

1. Enter `signal L-03 farm_pump_running false`. Direct farm heat, tank transfer and backup delivery all fall to zero. The pod's dry cooler can still release heat outside.
2. Enter `signal L-03 dry_cooler_available false`. With its independent cooling path lost, the gateway and fleet hold the pod’s compute work until repair and review.
3. On an air-cooled pod try `signal XS-01 extractor_running false`. Recovered air heat stops reaching the farm. Separate backup can still supply heat when its own path is available and the regulator asks for heat.

Read the heat request and valve feedback separately. When the farm asks for heat with a closed regulator, the model counts zero delivered heat. Once warm enough, the thermostat requests zero. You can still see the estimated heat the room is losing. With an old reading the model treats the farm, backup and regulator as unknown and gives no heat credit. A site test needs the farm’s actual pipe or air layout.

## Save the test and try again

Run `node runtime/demo.js --state-dir /path/to/snow-demo-state` to reuse a folder. Enter `quit` to stop. By default the launcher uses a new temporary folder. Each gateway saves its readings, holds, thermostat state, fault settings, stream ID and waiting reports to its own file. It replaces that file in one step. The service passes new pod secrets to the child processes at startup. A restarted gateway keeps its saved stream until the queue drains and starts its worker empty. A missing or incorrect receipt leaves the report ready to retry. The gateway checks the status, sequence, message ID and report fingerprint before removing it. [Outbox guide](outbox.md)

Each gateway in this five-pod demo stores up to 24 waiting reports. When full, it keeps the oldest and newest, tries to drop an intermediate repeat first and records a loss count. A long outage can also cost intermediate changes. The centre shows missing sequence numbers. The local disk keeps the latest state and total alarm count. A real alarm history needs its own storage budget, trusted identities, agreed rules for loss and measured retention. Disk power loss and redundant message servers still need separate tests.

## Check the results automatically

Run `node --test tests/edge.test.js tests/edge-process.test.js`. Look for checks on sensor tools, thermostat switching, local hold and review, missing values, retries, message order, storage limits and all five gateways. The process tests cover plain local and encrypted links. Each checks local frequency readings, an offline leak, reconnect and the separate local and central reviews.

## Match the list to a real farm

The register has 19 shared point types, six for air-cooled XS and nine for water-cooled pods. Two XS and three water pods give 134 points. The matrix lists each point’s unit, owner, connector, missing site records and the test for the real equipment. A demo voltage point is one signal. Real phase currents, power factor and meter reads need a confirmed meter map and reference readings. Run `node --test tests/points.test.js` to compare the matrix with the readers and both profiles. [Point list](points.json)
