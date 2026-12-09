# Replaying an edited Snow Power circuit

Export a version 3 JSON board from the public Snow Power editor, or use [the six-device example](../evidence/snow-v64/native-example.json). Replay loads its electrical components, connectors and saved switch settings into Snow’s published solver. The output includes the simulated meter, breaker contacts and trip reasons, event times, active alarms, every equipment ID and each wire’s available scalar readings. The simulator starts a new clock with the export’s weather and saved settings. A saved board does not contain a running editor session’s full integration history.

The command needs Node, Playwright with Chromium and access to the 19 exact modules named in [the integrity manifest](../scripts/snow-v64-editor-reference-pins.json). Set `CHROMIUM_PATH` to use an installed Chromium executable. Set `NODE_PATH` if Playwright lives outside the default Node module path. The optional `--module-dir` points at a read-only local cache with the paths listed in the manifest. Without it the runner fetches the fixed public HTTPS module URLs and checks each digest. Every simulated device and connector stays inside the isolated browser. The page can only load verified modules from memory and cannot initiate external data connections.

```sh
node scripts/snow-v64-editor-replay.js evidence/snow-v64/native-example.json /tmp/snow-replay.json --seconds 10
node scripts/snow-v64-editor-replay.js evidence/snow-v64/native-example.json /tmp/snow-sequence.json --seconds 3 --step-ms 250 --timeline evidence/snow-v64/native-example-actions.json
node scripts/snow-v64-editor-replay.js my-pod.json /tmp/snow-observations.json --seconds 30 --frame-only
```

Use a new output filename each time. The full receipt preserves the input byte digest, timestep, module hashes, omitted scalar paths and reasons, native IDs, source terminal families and observed connector readings. Liveness, watts and phase-neutral current depend on what is actually wired. `null` on a wire marks a channel with no published observation. The final equipment frame uses `snow.public-editor-observations/1`. Import a frame-only file in the local reference viewer for per-part readback. The full JSON retains wire, alarm, action and omission detail that the frame-only export leaves out.

## Inputs and limits

| Input | Accepted values |
| --- | --- |
| Circuit | Native `snow-silicon` version 3, profile `xs` or `40`, up to 2 MiB, 512 devices and 2,048 wires |
| Devices | The reviewed catalog’s 81 kinds and recognized terminals. Text and box annotations are drawing-only. Numeric inspector ranges and enumerated choices come from the published component model |
| Clock | 1–1,200 whole simulated seconds, steps of 50, 100, 200, 250, 500 or 1,000 ms, at most 24,000 steps and 200,000 device-steps. The public solver can subdivide a step internally |
| Timeline | Up to 128 ordered actions within 32 KiB. Each time must be on a step boundary before the final clock and each device ID must exist in that board. Same-time actions execute in file order |
| Clicks | `{"atMs":1000,"action":"click","id":"B1"}`. For a part with multiple click regions supply its exact catalog region key in `region` |
| Weather | `{"atMs":2250,"action":"weather","preset":"ash"}`. The preset must exist in the pinned weather catalog |
| Output | New file only. Solver events are bounded at 4,096. Events carry end-of-step timestamps. A compact sample after each group of timed actions gives meter kW and active priority-one alarm count |

The input validator checks unique IDs, ports, wire families, positions, scalar number validity, reserved object keys and supported JSON depth. Saved per-part controller settings that the editor does not expose as inspector fields follow the upstream persistence model. Users can inspect [the reference run](../evidence/snow-v64/native-replay.json) and run the offline regression with `node tests/snow-v64-native-replay.js`.

## Executed cases

| Native circuit | Direct public solver observation |
| --- | --- |
| Downloaded XS with Bambahús | 111 devices and 181 connectors replayed |
| Downloaded P40 with farm-water loop | 142 devices and 299 connectors replayed |
| Six-part branch, 2 kW socket load | L1 and neutral each approximately 8.453 A. Choosing L2 transferred the phase reading and preserved the neutral current |
| Change modeled cable geometry | Changing 10 m / 240 mm² to 180 m / 16 mm² increased the published drop from 0.0040% to 0.9212% |
| Downstream line-neutral short | Branch B1 opened and the socket lost power. The upstream F1 contact stayed closed. The public event reported 3.02 kA |
| Damaged-tool setting on an unearthed modeled circuit | The solver left the socket energized and raised a priority-one warning. This is specific to this input topology |
| Timed breaker clicks and weather change | Meter readings after simulated actions were 0, 2 and 2 kW. The following weather was ash |
| Refused editor inputs | Invalid cable length, invalid conductor option, unknown weather, incompatible terminal families and unknown click region each stopped the run |

To regenerate the evidence, use a new destination, the exact modules and fresh exports of XS **with Bambahús** and P40. Source input hashes include the exported timestamp. Changes to native inputs or browser version can change the receipt. The comparison records what the published educational solver did for the selected cases. Engineering approval, field wiring, physical trip times and farm performance require independent commissioning.

```sh
node tests/snow-v64-native-replay.js --capture /path/to/pinned-modules /tmp/new-native-evidence.json /path/to/native-xs-bambahus.json /path/to/native-40.json
```

[Public Snow Power editor](https://power.snowpod.eu/) · [Native reader](../model/snow-power.js) · [Replay implementation](../scripts/snow-v64-editor-replay.js) · [Fixed-layout comparison against Nexus](snow-v64-plant.md)
