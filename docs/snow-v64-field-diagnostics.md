# Field diagnostics in the XS demonstration

The protected report includes an example from Snow Power’s *Fault-finding playbook* (article `field-faults`, first table). The example traces a lost A-side busway past a live outgoing breaker to a missing feeder-cable output. A stationary fan and a rising rack inlet illustrate how a second fault can contribute to the same incident. [Public field manual](https://power.snowpod.eu/) · [Public article module](https://power.snowpod.eu/pod/manual/field.js)

`inspectFieldFaults(frames, now)` accepts an ordered series of observations for one fictional XS pod, board configuration, server, tap-off and service circuit. Each frame includes `asset`, `configuration`, `profile: 'XS'`, integer time `at`, `quality: 'SIMULATED'`, and `points`. A point can carry its own `{value, at, quality}`. Omitted readings and observations older than the fixture's 60-second window have unknown values. Temperatures use °C. Boolean electrical inputs represent independently supplied local readbacks. The result records the observations and expected values behind each candidate. [Implementation](../runtime/snow-v6/field-diagnostics.js)

| Manual table row | Evidence evaluated |
| --- | --- |
| 2 | Main busbar and both downstream busways dark. Supply-chain candidates distinguish generation availability, substation feeder, RMU, fuse-switch and Q0 using upstream indications. |
| 3 | Dead A or B busway with live busbar. Independent breaker, cable output and end-feed observations distinguish each side. |
| 4 | One side of a dual-fed server absent. Tap-off, PDU input and server cord readbacks distinguish local faults from a lost upstream busway. |
| 5 | Two or more increments at the same tap-off within the observation window. A separate busway readback establishes feed loss. Cap enablement, switch status, BMS LAN and server reachability distinguish candidate explanations. A counter reset or missing acquisition starts a new window. |
| 6–7 | A powered stationary fan is compared with speed signal delivery and fan response. Two distinct inlet temperatures establish a rising trend. The diagnostic compares fans, damper supply and tracking, and the mixing sensors. |
| 8 | A circuit RCD status and independently observed residual-current indications distinguish tool and cable candidates. The same symptom with no localization evidence leaves the cause unresolved. |
| 9 | After a simulated local EPO observation and completed response capture, separate ST and RPO readbacks distinguish shunt-trip and UPS paths. An interrupt at just one endpoint remains visible. |
| 10 | A running BMS reporting zero visible sensors can be compared against a complete, uniquely identified sensor-wire inventory and shared bus status. Disagreement with locally visible sensors is surfaced. |
| 11 | A TT indication compared with the simulated transformer star-to-MET bond can support a missing bond or reveal conflicting observations. |

Multiple supported candidates remain visible. A supported candidate with unobserved alternatives is labeled separately. Empty, stale and contradictory inputs preserve uncertainty. The code has no field command channel. Site fault localization, wiring inspection, and physical protective tests require independent evidence.

Run `node tests/snow-v64-field-diagnostics.js` for individual location witnesses, both feed paths, split EPO response, incomplete inventory, competing hypotheses, stale samples, counter resets and cross-asset/configuration rejection. [Executable tests](../tests/snow-v64-field-diagnostics.js)
