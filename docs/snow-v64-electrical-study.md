# Test what happens when the pod's power supply changes

Start in the project folder. The first command prints results from Snow's public circuit model. The second checks those results against separate calculations and expected readings.

```sh
node runtime/snow-v6/electrical-study.js
node tests/snow-v64-electrical.js
```

**One result worth finding is the transformer at 82.97% load.** The manual calls for a P2 warning above 80%. The public simulator first warns above 90%. The report shows a manual P2 and no simulator warning at 82.97%. At 94.74% the simulator raises P2. Both raise P1 above 100%. The installed warning setting is a decision for Snow.

## What the tests compare

The study uses ten supply and load cases for the XS and 40 ft pods, fifteen XS fault or earth-connection cases and two overload runs. One extra short run checks a hot tap-off, the point where a branch takes power from a larger supply line.

| Manual articles | What to look for |
|---|---|
| `path-01-station`, `path-03-kiosk`, `part-tx` | Both model stations carry load. One can carry it alone. When both stop, the PM-01 meter loses power. The XS voltage drops from about 420 V with no load to 414 V during training. |
| `path-04-cable-earth`, `phys-three-phase`, `phys-volt-drop`, `part-cable_lv`, `part-cable_al`, `part-busbar` | A separate sum agrees with voltage at the ends of short and longer copper cables and two parallel aluminium sets. In four cases, calculated mean phase current is within 0.5% of the simulator. The simulator gives neutral current at the base frequency. A separate sum includes a stated third harmonic, a current at three times that frequency. Missing harmonic readings leave total RMS current unknown. |
| `path-05-msb`, `phys-derating`, `part-cable_fdr` | The PM-01 energy count increases under load. Opening the main incoming switch in the model stops the meter while the local controller, fire panel and network remain available. A hot cable and hot tap-off have separate checks for their reduced load limits. |
| `field-earthing`, `phys-earthing`, `phys-fault-current`, `part-earth`, `part-fault` | Three return paths give different fault currents, voltages on exposed parts and results when protection operates. Lower transformer impedance and a longer cable change fault current in opposite directions. A calculation for the transformer alone gives a separate result from the whole model. |
| `phys-selectivity`, `part-mccb`, `phys-rcd` | Check which device opens on the tap-off, outlet and main busbar. The study also tests a branch device with too little breaking capacity, two overloads and two settings for detecting current leakage. The socket and both heater branches identify the device that opened. |
| `part-spd`, `part-met` | The surge protector's reported state changes with its earth connection. The public model reports the site earth bond. A separate test checks nine connections, including both steel corners. A missing reading stays unknown. |

## Repeat the public model run

Install Playwright and Chromium as described in the [full test guide](../README.md). The following example writes a new file under `/tmp`. Choose a new output path on your machine. To run offline, add the folder containing the 19 approved public modules as the second argument. The browser runs each file only after its fingerprint matches the reviewed copy.

```sh
node scripts/snow-v64-electrical-reference.js /tmp/electrical-comparison.json
```

The educational model speeds up heating and measures some events at fixed time steps. Installed cable limits, earth continuity, actual trip times, fire protection and safe conditions for people need independent site checks.
