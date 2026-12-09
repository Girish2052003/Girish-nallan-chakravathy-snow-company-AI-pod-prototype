# Check which protection stays on during a fault

If the main supply fails, the pod controller, fire panel, security panel and exit light each have their own power story. In the [engineering report](../evidence/snow-v64/showcase/report.html), open **Standby power and local protection**. Look for each device separately. An unknown fire-panel reading must stay unknown even when the pod controller is still running.

Run both checks from the main project folder.

```sh
node tests/snow-v64-protection.js
node --no-warnings tests/snow-v64-intrusion-mode.js
```

The first test checks the simulated equipment below. The second runs the signed security-panel exercise. The report uses `protectionDemo()`. The same [reader functions](../runtime/snow-v6/protection-observer.js) can check other sets of observations. The tests use complete input frames at increasing whole-second times from 0 to 1 billion. An input holds its stated value until the next frame. A change at a boundary takes effect there. An absent value in the new frame is unknown.

| Check | What the reader measures | What you can conclude |
|---|---|---|
| Backup supplies (W12, W34) · `standbyTrace` | Each battery starts at a stated charge between 0 and 1, or unknown. The public model gives the controller 4 hours, fire panel 72 hours, security panel 12 hours and exit light 1 hour of nominal discharge time. A short return of mains restores only the charge gained during that time. | Gaps produce a possible range of charge and an on, off or unknown reading. Snow's editor supplies no charging rule for the security panel. Real battery life needs a test. |
| Network on backup (T05, W12) · `networkStandbyTrace` | Compare the manual's eight-minute limit with the editor's exact time, remaining battery, XS inlet temperature, two failed fans and available controller. A missing start time leaves duration unknown. | These are reported trigger conditions. The local gateway protects its own simulated work. |
| Liquid leaks (W15) · `leakTrace` | Check racks R2–R8, open flow paths, sensing cable and the PCP panel. Each flowing leak loses 3 L/min in the model. With no flow, the recovery rate is 10 L/min. More than 60 L lost marks a low reservoir. | A blind panel can miss an ongoing leak. An isolated branch has a separate indication. The approved field alarm priority and actual valve movement need site evidence. |
| Fire panel (W26, W34) · `fireTrace`, `panelRecoveryWitness` | Count separate detectors. Two high readings from the same air-sampling detector (ASD) count as one device. The brigade input has its own local reading. Check actions at 0, 25 and 30 seconds, pausing the clock during HOLD. Compare door, lock-off, panel supply, sounder, cooling, power and release readings. The XS and P40 have different cooling contacts. | Readings show MATCH, DISAGREEMENT or UNKNOWN. A known positive reading survives missing information. A later inhibit cannot undo an earlier release. A local reset reading cannot establish that Q0 or the backup supply came back on. P40 recovery needs its own cooler reading. |
| Emergency stop and earth (W27, W28) · `emergencyStopWitness`, `earthingWitness` | Check the Q0 switch, UPS backup, incoming cable, terminals, surge protector, Q6 and Q8 separately. Compare the three model earth layouts, and see whether the branch or upstream breaker opened. | Some incoming parts can still have power after a stop. A reading here cannot establish safe isolation, touch voltage, earth continuity or actual trip time. |
| Site checks (W30) · `commissioningWitness` | All ten categories of evidence must be present for a complete demo record. A failed item takes priority. A missing item remains unknown. | Qualified people must approve a real installation. The software marks field acceptance and permission to energize as false. [Review signed site documents](../runtime/commissioning.js) |

The [protection tests](../tests/snow-v64-protection.js) check 162 sets of detector readings against a separate calculation, 256 fire timelines across both pod types, 72 network boundaries and 81 combinations of leak, flow, cable and panel states. They also check out-of-order time, missing history, conflicting readings, duplicate racks, a supply cut and a missing item in each of the ten site-check categories.

## Try the security panel

The model security panel is called IDS. The operator can **set** (arm) or **unset** (disarm) it. In the [demo](../runtime/snow-v6/intrusion-demo.js), setting it and then observing a door or motion signal raises an alarm. A signed unset clears the panel indication. The local controller keeps its separate workload hold. Another signed set and door signal raises a new alarm. The panel sends observations along the control-room and local-controller paths independently.

Each request names its pod, model, panel, source generation, sequence, desired mode and time limit. Its maximum lifetime is 60 seconds. A new request needs power evidence no older than five seconds. The [local panel](../runtime/snow-v6/intrusion-mode.js) stores accepted changes and receipts in SQLite. Retrying the latest accepted request returns its **original** receipt and time, including after a restart. Moving the clock backwards cannot renew an expired request. A second process holding older state must not overwrite a newer panel state. The test also checks wrong roles, wrong pods, wrong generations, false receipts and lost power. The panel operates in the local test process. [Public panel description](https://power.snowpod.eu/pod/catalog.js)

## Sources checked on 9 December 2026

The public manual describes separate controller and fire-panel batteries. The public simulator adds example charge rates, leak rates and network-stop rules. A SHA-256 fingerprint identifies the exact file used. Installed limits and alarm classes still require Snow's approval. [Field manual](https://power.snowpod.eu/) · [Component list](https://power.snowpod.eu/pod/catalog.js) · [Editor calculation code](https://power.snowpod.eu/pod/solver.js)

| Source content | SHA-256 of retrieved public bytes |
| --- | --- |
| pod/manual/path.js | `c4800e4e4b98bad46004f67ef58fbfe53f4ec9a1633d5a329adaeb8d73c027e2` |
| pod/manual/field.js | `783d79d748ed8da64a6c9036259a94fb6f5ca52f58fb28958af756143fcf7e73` |
| pod/manual/parts.js | `338f989733913722fc7157f146f89df9232ce5b446aa44729763928c742c353b` |
| pod/manual/pod40.js | `13c01cc14ad25e8bff7138fdcfce09f0d4eb766f2668a4424048dc9c30b1dd7f` |
| pod/manual/physics.js | `bb3274033ca0dfea5e649d3542ab13b149cdb40b076610cbf15594ed633b668a` |
| pod/catalog.js | `b40948425cfacfaf456491d0e121b6ca97e81da1fe01844d298125932ba3f1f5` |
| pod/solver.js | `1cc71dcc36681c29e8b8d39584e488413fc07949d7ef0c76ab24035e8c3268ba` |
