# Follow the heat from a pod to a farm

The XS sends warm air to a greenhouse. The 40 ft pod sends heat through a farm water circuit. Both need a way to cool the servers when the farm needs no heat. Follow the liquid path in the **Farm heat and local plant observations** section of the [sample report](../evidence/snow-v64/showcase/report.html).

1. Compare **Farm circulation available** with **Farm pump stopped**. With the pump off, the farm receives zero heat from the water circuit.
2. Look at **Dry rejection path lost**. “Rejection” means getting rid of heat that the farm cannot use. Heat with no working way out is reported separately.
3. Run `node tests/snow-v64-plant.js` from the main project folder to check these results and the other cases below.

The [reader](../runtime/snow-v6/plant-observer.js) exposes `runPlantExercise()` and six read-only functions. It counts heat only when it has usable readings from the same time. A missing, old, invalid or future reading leaves that balance unknown. Each example supplies the dry cooler's capacity at the stated outdoor temperature. Real airflow, cooling and equipment movement need [site checks](snow-v62-field-gates.md).

| Requirement | What the check expects |
|---|---|
| W17 · dampers (movable air doors) | Save the first call for the intake to close and its measured position. MD-01 still open at 20 seconds is a failure. If its first closed reading arrives later, its closing time is unknown. A known fault starts the check even if a separate signal is missing. A gap in the demand evidence breaks the timing record. A separate check looks for the return damper to spring open on power loss. |
| W19 · cooling units | Either coolant distribution unit (CDU) can move liquid past the racks. CDU-01 sends heat to the farm when its pump is running. CDU-02 can shed the rest through available dry cooling. Losing both leaves all supplied liquid heat in the pod. Another test holds a busy rack after more than ten continuous seconds without flow. Missing time breaks the count. Actual temperature change, trip times and heat-exchanger performance need measurements. |
| W20 · farm heat | Greenhouse area, heat loss and the temperature difference set the demand. The report shows heat delivered to crops, pipe loss, farm backup and any unmet demand. A hot pipe with circulating water can still lose heat when demand is zero. With the pump off, the full liquid load goes to the pod's cooling side. The farmer controls the farm pump. |
| W21 · shared cooling loop | HM-01 needs power and one of its two pumps. Mixed supply stays at or above 20 °C and takes outdoor temperature into account. Heat from the in-row coolers joins the glycol loop before the final heat exchanger. Loss of both pumps gives zero credited heat transfer. Natural cooling with stopped fans and actual cooler capacity need site tests. |
| W23 · temperature and server limits | The 40 ft room check tests temperatures above 29, 32, 40 and 45 °C separately. In the coolant example, the manual gives 9 and 7 kW caps. The public model starts at 11.67 kW, reduces the cap by 15% per step and stops at 2 kW. At 60 °C the manual calls for shutdown. The public model trips a busy server above 60 °C. Both readings are shown at the boundary. |
| W24 · XS air delivery | The reference greenhouse has a centred, open 900 mm gap at the exhaust and a separately powered extractor. The estimate uses its 2,000 m³/h limit, available exhaust, demand, exhaust energy and temperature difference. An unsuitable layout leaves the estimate unavailable. |
| XS sensors | Check the unit, age and quality of each of the fourteen tagged values. All three rack inlets must report before the reader names the coolest rack. Aisle pressure helps assess fan demand. Outside temperature and humidity help identify storm conditions. TT-131 below 10 °C calls for power-room heat. The public fan example estimates flow. Real pressure control and thermostat feedback need their own measurements. |

## Which public files supplied these values?

Reviewed on 9 December 2026. Use the article IDs to find the original pages. SHA-256 is a fingerprint of a file. A different fingerprint means the bytes have changed.

| Public source | Identifiers | SHA-256 |
| --- | --- | --- |
| [P40 and XS heating manual](https://power.snowpod.eu/pod/manual/pod40.js) | p40-01-liquid, p40-02-cdus, p40-03-hveragerdi, p40-04-glycol, p40-05-air, heat-bambahus | `13c01cc14ad25e8bff7138fdcfce09f0d4eb766f2668a4424048dc9c30b1dd7f` |
| [XS manual](https://power.snowpod.eu/pod/manual/path.js) | path-09-air, path-10-bms | `c4800e4e4b98bad46004f67ef58fbfe53f4ec9a1633d5a329adaeb8d73c027e2` |
| [Equipment catalogue](https://power.snowpod.eu/pod/catalog.js) | MD01, MD02, MD04, CDU_FARM, CDU_GLY, HM01, IRC, DC01, FARM_PIPE, GH_WATER, BAMBAHUS | `b40948425cfacfaf456491d0e121b6ca97e81da1fe01844d298125932ba3f1f5` |
| [Public educational solver](https://power.snowpod.eu/pod/solver.js) | XS airflow/mixing, storm and power-room heater, Bambahús capture, hydronic L.capKW | `1cc71dcc36681c29e8b8d39584e488413fc07949d7ef0c76ab24035e8c3268ba` |

## Check where every kilowatt went

These three sums must balance for every valid sample.

- Liquid heat in = heat for crops + buried-pipe loss + heat sent to dry cooling + liquid heat left in the pod.
- Air heat in = heat removed from air + air heat left in the pod.
- Farm demand = heat for crops + backup heat + unmet demand.

Every term must be zero or positive. The test works the sums out separately for 3,840 sets of inputs. It also checks 135 damper cases and 144 extractor cases, plus missing readings, clock order, cap timing and sensor channels. This reader can record a comparison. The pod keeps control of local protection and resets.

## Repeat the comparison with Snow’s public simulator

[The recorded comparison](../evidence/snow-v64/editor-reference.json) ran the actual published layouts and solver in isolated Chromium 158.0.8127.0. The independent catalogue records 81 public component kinds and their ports. The XS layout has 110 devices and 180 connections. The XS with Bambahús has 111 and 181. The P40 has 142 and 299. The report lists each functional device, graphical annotation and connector pairing. Modelled quantities are educational simulator outputs.

The test starts each board with a training job running. It compares normal server count, both feeds, fibre loss and return, and one-feed behavior against the running Nexus state transition code. The XS applied a modelled 11.7 kW cap per server and P40 retained its documented one-feed exception. Twelve sets of fourteen XS readings from the public model went into Nexus, each with its settings attached. Both models gave the same ash status just before and after the required time had passed. The public fixture also exercised loss of the lead CDU, loss of both CDUs, a stopped extractor and a 60-second synthetic P40 leak that accumulated 3 litres. Closing the simulated rack branch stopped further loss. The leak still showed as isolated. These additional exercises report editor behavior. The NOC does not command these devices. These scenarios exercise selected observables. They do not prove equivalence of the two entire simulators.

Run the optional reference check with Node, Playwright and Chromium. Put output in a fresh directory outside the checkout. The command retrieves the [listed public JS assets](../scripts/snow-v64-editor-reference-pins.json) and checks each digest before creating the ephemeral browser. Specify an existing directory of matching assets immediately after the output filename for a fully offline run. Chromium receives only these in-memory modules, with no external browser network requests.

```sh
node scripts/snow-v64-editor-reference.js /tmp/snow-comparison.json --frames-dir /tmp/snow-reference-frames
```

[XS](../evidence/snow-v64/editor-frames/xs.json), [XS with Bambahús](../evidence/snow-v64/editor-frames/xs-bambahus.json) and [P40](../evidence/snow-v64/editor-frames/p40.json) are actual baseline capture examples. Each includes the ten-second model time, reference layout device IDs, and every finite/boolean/null/bounded-text scalar available from that device’s runtime state, including dotted paths for individual pin voltages and live flags. The three capture files contain 967, 975 and 1,818 fields respectively. The comparison lists the path and reason for every omitted member. Each layout had an empty BMS cap-reason array. P40 also had one unavailable pin voltage. A missing field has no measurement. The baseline uses the editor's native ID allocation. Separate native file exports for XS with Bambahús and P40 contained all 111 and 142 captured device IDs respectively.

### Disagreements within the published sources

The XS air-room narrative gives three 2.3 kW louvre-heater elements, while the component summary and the executable solver give about 3.3 kW in total. The latter uses staged heater fractions. This exercise infers a weather predicate only, without turning either number into installed electrical capacity. The public editor lets one available rack inlet qualify its simplified mixing calculation and supplies model fallback values for some missing sensors. The read-only observer requires all three usable captures to report a minimum across three racks. These differences remain visible for commissioning.
