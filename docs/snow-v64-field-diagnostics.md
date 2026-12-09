# Trace an XS fault from the readings

In the protected demo, the A-side power rail loses power even though the switch feeding it still reports on. The cable output is missing. A fan has also stopped, and the air entering the rack is getting warmer. The reader lists the evidence for each possible cause. When the evidence fits two causes it keeps both on screen. The source is Snow Power's *Fault-finding playbook*, article `field-faults`, first table. [Public field manual](https://power.snowpod.eu/) · [Article file](https://power.snowpod.eu/pod/manual/field.js)

1. Run `node tests/snow-v64-field-diagnostics.js` from the main project folder.
2. Open **Branch circuit observations** in the [engineering report](../evidence/snow-v64/showcase/report.html).
3. Find the row for a lost A or B feed. Compare what the switch, cable and end of the rail each report. A dead rail alone cannot identify which one failed.

| Manual row | Question the test asks |
|---|---|
| 2 | The main power bar and both rails are dark. Which upstream readings support a loss of generation, a substation feeder issue, or a problem at the ring main unit (RMU), fuse-switch or main switch Q0? |
| 3 | The main bar has power but one rail is dark. What do the breaker, cable output and end of that rail report? Compare A and B separately. |
| 4 | One server feed is missing. Does the fault appear at the rail, the tap-off, the power distribution unit (PDU) or the server cord? |
| 5 | The same branch trip count increased at least twice. Is a feed actually down? Can the controller still reach the switch and server? Is the power cap enabled? A missing reading or reset count starts a new counting window. |
| 6–7 | Is the powered fan receiving its speed request? Is it turning? Do two inlet readings show a rise? Check damper power, position and mixing sensors too. |
| 8 | The leakage protection device (RCD) tripped. Do separate observations point to a tool or cable? If the location is unknown, the cause stays open. |
| 9 | After a simulated local emergency power-off (EPO), did both the switch trip input (ST) and backup supply stop input (RPO) respond? One response cannot establish the other. |
| 10 | The running controller reports no sensors. Do the individually identified wires and shared sensor bus agree? A partial list cannot establish loss of every sensor. |
| 11 | A TT earthing indication appears. Does the reading for the transformer star-to-main-earth-terminal (MET) bond support that result or contradict it? |

**How readings enter the check.** `inspectFieldFaults(frames, now)` takes readings in time order for one model XS pod, board setup, server, tap-off and service circuit. A frame includes `asset`, `configuration`, `profile: 'XS'`, whole-second time `at`, `quality: 'SIMULATED'` and `points`. A point can carry its own `{value, at, quality}`. Temperatures use °C. Each electrical status comes from a separate model reading. Omitted values and readings older than 60 seconds are unknown. Tests also cover contradictory inputs, counter resets and readings from the wrong asset or setup. Finding a physical fault still requires qualified inspection. [Implementation](../runtime/snow-v6/field-diagnostics.js) · [Executable tests](../tests/snow-v64-field-diagnostics.js)
