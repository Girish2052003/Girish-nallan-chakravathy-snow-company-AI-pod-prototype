# Architecture decisions and pilot acceptance

| Decision | Reason | Observable consequence |
|---|---|---|
| Use one local central service and five separate gateway processes | A grower needs a local alarm even when the central link drops. A browser-only simulation cannot exercise that path. | Each child has its own local state, identity and queue. An operator can disconnect a single child and continue inspecting its local console. |
| Give the scheduler authority over synthetic compute assignments | Electrical protection, farm heat and emergency response each have different owners. | The only executable fleet workset contains synthetic job identifiers. A trip immediately clears the local workset. Farm thermostat request and readback originate in the local emulator. |
| Separate proposed allocation, applied work and last-known acknowledgement | A new plan has no power to stop a disconnected machine. | A previous edge keeps its central reservation through uncertain delivery. A destination waits for a matching release readback. The worker also expires its local authorisation. |
| Use sequential SQLite transactions and a single active central writer | The interview demo must work offline and reproduce failure ordering. | Restart replays the central journal. A second database writer cannot claim leadership. Replicated quorum and inter-region failover need their own tests. |
| Give each hazard product a specific role | A volcano's status, an ash advisory and a civil protection order have different meanings and geography. | Public advisory ingestion is read-only. A separate, labelled exercise joins a polygon to fictional farms, lines and access roads. An aviation colour cannot trip a farm or clear a hold. |
| Treat the XS plume and the water loop as different farm interfaces | The XS greenhouse intercepts part of a hot-air plume. The larger pod transfers heat into a farm-owned loop. | Distinct inventories, transfer caps, optional water store, farm backup, heat spill and unmet demand are visible. Field heat calibration remains open. |
| Scope transport and compute eligibility to identities | A farm does not acquire rights to customers' data by heating with their servers. | Pod credentials, job ownership, server dedication, allowed execution countries and whole-server fitting are separate constraints. Job IDs alone cross the simulated gateway. |

## Before a real farm can be connected

Each row has a named accepting party and a document or measurement that can actually close it. Snow can supply a redacted reference or a private evidence location. Keep the public repository free of customer data, contact lists and site secrets.

| Gate | Accepting party | Evidence needed and acceptance exercise |
|---|---|---|
| G0. Configuration | Snow design owner + grower | Revisioned SNW-P001/P002 and GRH-001, bill of materials, site and sink survey, choice of XS energy profile, signed signal inventory. Each production signal has an equipment owner, units, address, calibration, validity interval and commissioning record. |
| G1. Electricity and fibre | Utility + electrical engineer + carriers | Single-line and transformer data, farm base-load trace, ancestor limits and reserves, diversity of fibre routes, common ducts and backup bandwidth. Compare admission decisions with actual limits under one correlated cut. |
| G2. Software | Integration + independent verification engineer | Reproduce the offline checks and the browser walk-through. Retain failures and versioned build provenance. This repository can provide software evidence at this gate. |
| G3. Metering and heat transfer | Thermal engineer + grower | Calibrated independent flow, temperatures and heat meter or suitable air-side measurements; assess wind, solar gain, capture, dry cooler and backup. Compare measured heat delivered to predicted heat through a cold start, a no-demand interval and a pod outage. |
| G4. Read-only bench and HIL | Controls owner + safety engineer | Verify actual PLC/BMS protocols, scan cadence, watchdogs, offline operation, alarm polarity, readback, recovery and latched interlocks on an isolated rig. Establish numeric limits through approved designs. |
| G5. Hazards and access | Icelandic operations lead + site owner | Official geographic coverage with validity, surveyed asset routes, authorization and local contact responsibilities. Rehearse loss of roads, hot water, fibre and grid together. Record actual farmer and operator alarm delivery and acknowledgement. |
| G6. Commercial and security boundaries | Tenant + security owner + Snow | Signed scheduling rights, compute/data/checkpoint locations, response times, checkpoint recovery and stop authority; PKI/RBAC, audit retention, encrypted restore, independent isolation and identity-revocation tests. |
| G7. Operational readiness | Reliability + site engineering | Independent failover/restore, long outage soak, degraded operator and grower drills, staffing and spares. Measure safe operating limits and response times on approved equipment. |
| G8. Release | Snow + qualified site and engineering owners | Record accepted hazards, remaining risks, deployment scope, rollback trigger and named authority for restoration. Keep software release approval separate from permission to energise equipment. |
