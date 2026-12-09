# Try a circuit you edited in Snow Power

A circuit file tells the simulator which parts are present and how the wires join them. You can try the six-part example first, then use an XS or 40 ft board from the public editor. Each run starts a new clock with the weather and switch settings saved in that file. [Example circuit](../evidence/snow-v64/native-example.json)

## 1. Run the example for ten seconds

Use Node, Playwright and Chromium. Start in the main project folder. Use a new output file for every run. On Linux and macOS, the example file is written to `/tmp`. On other systems, replace `/tmp/snow-replay.json` with a new file in a folder you can write to.

```sh
node scripts/snow-v64-editor-replay.js evidence/snow-v64/native-example.json /tmp/snow-replay.json --seconds 10
```

Open the output JSON, a text file of named values. Find the 2 kW socket. The L1 and neutral wires each carry about 8.453 A. Other fields show which switches are closed, which alarms are active and why a model breaker opened. A wire value of `null` means the public model supplied no reading for it.

## 2. Try timed changes

```sh
node scripts/snow-v64-editor-replay.js evidence/snow-v64/native-example.json /tmp/snow-sequence.json --seconds 3 --step-ms 250 --timeline evidence/snow-v64/native-example-actions.json
```

The example changes the model in quarter-second steps. Check the meter values after the actions. They should be 0, 2 and 2 kW. The final weather is ash. All changes happen inside the test browser.

## 3. Try your own board

Export a version 3 JSON file from the public editor. Replace `my-pod.json` below with its path. Open **Pod parts** in the local control room and load the output file there to inspect one part at a time.

```sh
node scripts/snow-v64-editor-replay.js my-pod.json /tmp/snow-observations.json --seconds 30 --frame-only
```

A frame-only file uses `snow.public-editor-observations/1` and contains the last set of part readings. For the input fingerprint, time-step size, public file fingerprints, alarms, wire readings, action history and reasons for missing fields, leave out `--frame-only`. The output preserves the editor's part IDs and connector types.

The tool needs the 19 exact public code files in the [approved file list](../scripts/snow-v64-editor-reference-pins.json). It downloads these files over HTTPS and checks their fingerprints before the browser can run them. The browser then works entirely in memory. Add `--module-dir DIRECTORY` to use matching files you already saved. If needed, set `CHROMIUM_PATH` to your installed Chromium program and `NODE_PATH` to the folder containing Playwright.

## What files can the tool read?

| Input | Accepted values |
| --- | --- |
| Circuit | Native `snow-silicon` version 3, profile `xs` or `40`, up to 2 MiB, 512 devices and 2,048 wires |
| Devices | The reviewed catalog’s 81 kinds and recognized terminals. Text and box annotations are drawing-only. The public editor sets the allowed numbers and choices |
| Clock | 1–1,200 whole simulated seconds, steps of 50, 100, 200, 250, 500 or 1,000 ms, at most 24,000 steps and 200,000 device-steps. The public solver can subdivide a step internally |
| Timeline | Up to 128 ordered actions within 32 KiB. Each time must be on a step boundary before the final clock and each device ID must exist in that board. Actions at the same time run in file order |
| Clicks | `{"atMs":1000,"action":"click","id":"B1"}`. For a part with multiple click regions supply its exact catalog region key in `region` |
| Weather | `{"atMs":2250,"action":"weather","preset":"ash"}`. The preset must exist in the pinned weather catalog |
| Output | New file only. Solver events are bounded at 4,096. An event gets the time at the end of its step. After each set of actions, look for meter kW and the number of active priority-one alarms |

Each ID must be unique. The reader checks port and wire types, positions, numbers, protected field names and how deeply objects are nested. Extra saved controller settings follow the public editor's save format. Users can inspect [the reference run](../evidence/snow-v64/native-replay.json) and run the offline regression with `node tests/snow-v64-native-replay.js`.

## Results to compare with yours

| Native circuit | Reading from the public model |
| --- | --- |
| Downloaded XS with Bambahús | 111 devices and 181 connectors replayed |
| Downloaded P40 with farm-water loop | 142 devices and 299 connectors replayed |
| Six-part branch, 2 kW socket load | L1 and neutral each approximately 8.453 A. Choosing L2 transferred the phase reading and preserved the neutral current |
| Change modeled cable geometry | Changing 10 m / 240 mm² to 180 m / 16 mm² increased the published drop from 0.0040% to 0.9212% |
| Downstream line-neutral short | Branch B1 opened and the socket lost power. The upstream F1 contact stayed closed. The public event reported 3.02 kA |
| Damaged-tool setting on an unearthed modeled circuit | The solver left the socket energized and raised a priority-one warning. This is specific to this input topology |
| Timed breaker clicks and weather change | Meter readings after simulated actions were 0, 2 and 2 kW. The following weather was ash |
| Refused editor inputs | Invalid cable length, invalid conductor option, unknown weather, incompatible terminal families and unknown click region each stopped the run |

To repeat the full comparison, use a new output file, the approved public files, and fresh exports of XS **with Bambahús** and P40. Replace all example paths below. The saved time is part of each export, so a fresh export has a different fingerprint. The receipt also records the browser version. Actual site wiring, trip times and farm performance still need field tests.

```sh
node tests/snow-v64-native-replay.js --capture /path/to/pinned-modules /tmp/new-native-evidence.json /path/to/native-xs-bambahus.json /path/to/native-40.json
```

[Public Snow Power editor](https://power.snowpod.eu/) · [Native reader](../model/snow-power.js) · [Replay implementation](../scripts/snow-v64-editor-replay.js) · [Fixed-layout comparison against Nexus](snow-v64-plant.md)
