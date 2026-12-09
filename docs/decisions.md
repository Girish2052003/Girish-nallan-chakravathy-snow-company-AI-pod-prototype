# Why the system works this way

| Decision | Why | How to see it |
|---|---|---|
| Run one fleet service and five separate gateways. | A farm needs its alarm if the link fails. | Disconnect a gateway and read its own console. It keeps its identity, state and queue. |
| Let the scheduler ask a pod to run test jobs. | The grower owns farm heat. Local equipment owns protection. | A local trip clears the jobs. The local thermostat reports both the heat it asked for and the reply. |
| Record requested work, applied work and the last reply separately. | After a link breaks the old machine may still be running. | Its reservation stays in place. The next machine waits for a release receipt. The old permission also has a time limit. |
| Give the central SQLite database one writer. | Two leaders could give away the same resource. | A second writer is refused. A restart reads the saved journal. See the [later recovery check](architecture-v5.md) for a stopped child on one machine. |
| Keep volcano status, aviation notices and civil orders separate. | They apply to different places and people. | Look up a public notice. In a separate drill, see which farms, power lines and roads a test area covers. An aviation colour alone cannot clear a hold or stop a farm. |
| Model air and water heat separately. | The small greenhouse catches part of the warm air. The larger pod feeds a farm water loop. | Compare heat delivered, spilled heat, the optional tank, backup and unmet demand for each pod. |
| Check identity and job rights at each step. | A farm can receive heat while a customer's data stays private. | Check who owns the server, where a job may run and whether it fits. The gateway gets test job IDs. |

## Before a real farm can be connected

A gate is a check someone must sign. Use a private reference for site documents and contact details. An engineer can repeat the software checks here. A grower and qualified site owners must check their actual farm.

| Gate | Who signs | What they need to check |
|---|---|---|
| G0. Site and parts | Snow design owner and grower | Dated SNW-P001/P002 and GRH-001 designs, a parts list, a site and heat survey, and the agreed XS power profile. Record the owner, unit, address, calibration date and useful life of each signal. |
| G1. Electricity and fibre | Utility, electrical engineer and carriers | Site wiring, transformer limits, usual farm load, spare power and each shared limit. Survey both fibre routes and shared ducts. Check what still fits after one fault hits shared equipment. |
| G2. Software | Integration engineer and independent tester | Repeat the offline and browser checks. Save the build, commands and results, including failures. |
| G3. Heat meters | Thermal engineer and grower | Check flow and temperatures or air-side measurements using calibrated instruments. Compare predicted and delivered heat at startup, when the farm needs no heat and during an outage. Include wind, sunlight, backup and unused heat. |
| G4. Device bench | Controls owner and safety engineer | On an approved isolated rig, check device messages, sample times, local timeouts, offline operation, alarm meaning, feedback and holds. Obtain limits from approved designs. |
| G5. Hazards and access | Iceland operations lead and site owner | Confirm official map dates, site and route locations, contacts and duties. Rehearse losing roads, hot water, fibre and grid together. Check that the grower and operator received and acknowledged the warning. |
| G6. Customers and access | Tenant, security owner and Snow | Check signed job rights, where data and saved jobs may go, response times and who may stop a job. Test identity removal, isolation and encrypted restore. Agree how long records are kept. |
| G7. Farm operations | Reliability team and site engineers | Rehearse failover, recovery and a long outage with the grower and operator. Check staffing, spare parts and response times on approved equipment. |
| G8. Release | Snow and the qualified site and engineering owners | Set the allowed scope, remaining risks, conditions for rollback and who may restore service. Record separate approval to energise equipment. |
