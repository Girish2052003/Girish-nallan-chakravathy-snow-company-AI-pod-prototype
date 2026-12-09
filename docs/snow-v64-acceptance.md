# Test Snow's pods from start to finish

Start with one small, air-cooled pod (XS) and one control room. The pod reads its own equipment and signs each report. The control room checks who sent it and saves a receipt. A larger, water-cooled pod (P40) joins later. You can see which pod owns a job, which readings reach the control room, and what happens when the connection breaks.

## Make your own report

1. Open a terminal in the project folder. Use Node 24, npm and OpenSSL. Run the first command below once to install the package that reads network devices.
2. Run the second command. It starts the two pods in order, exercises the faults and writes an HTML report and a JSON data file. Use a new folder name each time so you keep each result.
3. Open `report.html` in the folder shown at the end. Use the nine checks below to read it. Open `report.json` beside it to see the saved measurements, messages and receipts.
4. To run the **whole project**, including the separate network, cluster, browser and public-model tests, follow the full test steps in the [main guide](../README.md). The two commands here run the pod and control-room exercise.

```sh
npm ci --ignore-scripts --no-audit --no-fund --prefix deploy/snow-v64-protocol
node runtime/snow-v6/showcase.js ../snow-review-output
```

You can also download the [saved HTML report](../evidence/snow-v64/showcase/report.html) and open it in a browser. Its [saved data](../evidence/snow-v64/showcase/report.json) lets you compare your run with that example.

## What to check in Tim's nine tasks

The control room is also called the NOC. Each pod has a local controller called the BMS. Each server has its own small management computer called a BMC. All equipment readings come from test devices. Network messages, signatures, disk records and CPU jobs run on your computer.

| Task | What to look for | Why it matters |
|---|---|---|
| T01. Lose a network link | Fibre goes down. The pod sends smaller groups of reports over 4G. Both links then go down. The pod still reacts to ash. The centre shows its last reading as old. Reconnect and check that all queued messages arrive once, even after a restart. | The operator can tell the difference between a safe pod and a pod that has stopped answering. |
| T02. Read the devices | See eleven electrical readings from the PM-01 meter over Modbus, a power-strip current over SNMPv3 and a server health reply over Redfish. The protected run checks the sender and encrypts the SNMP and Redfish replies. Find 12 signed control-room records. Each device has a good, missing, damaged and old reading. Each record keeps its unit, time and quality. Server health stays separate from energy totals. | A missing current reading must never count as zero. |
| T03. Give each device its own key | Check the router, switch and nine BMCs on XS, then the router, switch and 21 BMCs on P40. Every device proves it owns its key. Each old key fails after replacement. After the keys are withdrawn and the key store restarts, all 11 XS devices and all 23 P40 devices stay blocked. | One device must never be able to sign in as another. |
| T04. Report alarms in order | Follow all 42 published alarm groups and the extra all-coolers-down rule. Check the source row, priority and result when the input rises, clears or becomes old. Also check alarms that happen together, a fault that gets worse and the time it reaches the centre. | Operators need the most urgent faults first. An old reading cannot prove that a fault has cleared. |
| T05. Lose grid power and move work | Leave fibre connected and cut grid power. The centre receives an XS report at 479 seconds. At 480 seconds backup stops powering the network. The centre keeps the previous report. It marks that report old after its 30-second limit. Restart the centre and check that it still has the same report. After power returns, the saved cutoff report arrives as history. The centre sees zero servers at 119 steady seconds, one at 120, then another every 30 seconds up to nine. Check who owns each job before and after the first pod confirms it has stopped. The larger pod has different backup equipment. | A job must never run twice because the first pod stopped answering. |
| T06. Limit XS power | One lost feed requests 11.7 kW on each of nine servers. The test reads all nine back within a shared ten-second deadline. A failed fan requests 12.2 kW. Break the management link and watch work go on hold. Under overload the mapped power strip drops servers in priority order, one every ten seconds. After both feeds return for five minutes, keep the management link down. The larger job stays blocked. Restore that link and confirm that all nine limits clear before work resumes. P40 keeps its own one-feed rule. | A successful request alone cannot tell the pod whether the server obeyed. |
| T07. Save heat and electricity readings | Find the P40 heat meter HM-FARM on the test PCP-01 gateway. It sends power, total heat, flow, supply temperature and return temperature over a local Modbus connection. Two sets of five arrive with the settings used to take them. The three electricity totals travel with them. Deliver them out of order, repeat a sample, lose a receipt and restart. Exactly 13 readings remain. | A delayed value has to keep its original time, unit and settings. A gap or a settings change must stay visible on the energy report. |
| T08. Handle ash and wider warnings | Check the XS dust sensor (AT-101), the wait for fresh readings, the local hold and the staged return after local review. Fleet warnings show roads, fibre and power shared by different farms. Expired or missing outside advice stays visible. Reconnecting the network cannot release local protection. | A farm can lose a route or power even when its own sensor is clear. |
| T09. Keep pod and centre jobs separate | Open the separate three-node test. Pause the XS node. P40 and the centre keep working. XS jobs stay reserved. Bring XS back and find its stop receipt before P40 gains the job. See the [cluster steps and limits](../deploy/snow-v64/README.md). | The centre must know a former owner has stopped before giving its work away. |

In the grid test, the pod sends equipment reports while backup power lasts. The test deliberately waits to send the CPU stop receipt until power returns. Until that separate receipt arrives, the centre keeps the portable job reserved for XS. A report that says the server is off cannot by itself give another pod the job.

The default fleet view uses five farm sites and the earlier farm-planning power figures. The two-pod design example uses nine and 21 B200 servers, with about 136 kW and 257 kW in the engineering brief. The agricultural articles describe other estimates and averages. See the [sources and differences](source-register.md).

## Try the control room by hand

Start it in a second terminal and open the local address it prints.

```sh
node runtime/demo.js --mtls
```

| Page | What to do |
|---|---|
| `/` | Look at the five pod links and their last replies. Try a cold front, then a regional volcano warning. Compare farm heat and job placement. Disconnect one pod and compare local state with the centre's last known state. |
| Engineering report | Open the saved two-pod test. Pick one task above and compare its expected result with the values and receipts. |
| `/operator.html` | Select XS or P40. Watch an alarm start and clear in the history. Compare heat and electricity at the same time. Find a gap in the meter history. |
| `/reference.html` | Search for a part in the XS, XS-with-greenhouse or P40 public design. Check its source, readings and missing values. If you load a saved set of readings, the file stays in your browser. |

## Check the rest of the design

The [172-row index](snow-v64-requirement-index.md) links individual requirements to code and tests. It includes the nine tasks above, other public requirements, alarm rules, earlier farm goals, email scope and user requests. The [full list](snow-v62-requirements.json) gives the wording used by the project. The [test map](snow-v64-evidence-map.json) lists what a particular test can establish. Private email text stays out of the public project.

| Part of the design | Where to test it | What a site still needs to check |
|---|---|---|
| XS air, greenhouse and ash | Check fourteen source tags, the filter, air path, damper response, greenhouse fan and local hold. [Plant tests](snow-v64-plant.md) | Installed air paths, sensor calibration, real airflow, travel times and the approved ash clearance rule. |
| P40 water and farm heat | Stop either cooling unit. Change the farm's heat demand. Follow the farm-owned pump, backup heat, fluid temperatures, heat limits and rack protection. [Plant tests](snow-v64-plant.md) | Actual pipes, fluid, pump and valve data, meter accuracy and the maker's settings. |
| Leak, fire, battery and electrical protection | Check individual rack leaks, an absent sensor, independent batteries, two fire detectors, panel hold and timed outputs. Inspect the reported emergency-stop state. [Protection tests](snow-v64-protection.md) | Certified inspection, earth and trip measurements, physical equipment, qualified people and a local reset. |
| Optional equipment and storage | Try a farm board, transfer switch, battery, engine start and finite energy. Compare a modelled heat store with the same case without storage. [Plant tests](snow-v64-plant.md) | The actual equipment list, fuel, battery capacity, storage material and measured performance. |
| Network, jobs and keys | Follow the [encrypted network exercise](../deploy/snow-v64-network/README.md), [cluster job test](../deploy/snow-v64/README.md) and [instrument tests](snow-v64-device-reads.md). | Surveyed physical routes, site keys, independent hosts, approved time settings and permission and file formats for moving a customer's GPU work. |
| Human response | Check alarm text, priority symbols, first-response guidance, separate intrusion alarm paths and receipt history. [Field symptoms](snow-v64-field-diagnostics.md) | Contact names, on-call rules, delivery to those people, site access and decisions by trained staff. |
| Edit a design and compare offers | Run a saved circuit and timed events. Inspect readings on its wires and parts. Compare the public calculator with the saved on-demand, rental and colocation examples. [Circuit replay](snow-v64-native-replay.md) · [Offer examples](../evidence/snow-v64/public-compute-offers.json) | Confirmation of the exact circuit built at the site and current commercial terms. |

The [website review](snow-v64-source-and-editor.md) covers 121 English manual articles, 43 main English views, 28 more English views, 69 requests for Icelandic views and eight tours with 50 stops. The [source list](snow-v64-source-audit.json) stores their locations and fingerprints. The [manual index](snow-v64-manual-clauses.json) accounts for 1,999 visible blocks. Of those, 363 link to a tested claim, 246 describe learning or using the editor, 502 describe equipment or explain it, 54 cover work by people or on site, 830 are navigation or headings, and four record conflicting sources. Twenty-one of the human-procedure blocks also have a read-only test of the public guidance. A listed switch, meter or threshold still needs the operator's approved site record.

## Repeat the checks and keep the results

Use the [main guide](../README.md) for a full run. To run its two main software checks by hand, install the browser and device packages listed there. Start with a clean copy of the project and choose two new output folders outside it.

```sh
node scripts/verify-snow-v62.js /tmp/snow-baseline-check
node scripts/verify-snow-v64.js /tmp/snow-current-check /tmp/snow-baseline-check/manifest.json
```

Open `manifest.json` in each output folder to find what ran and which source files it used. Open `coverage.json` in the second folder to follow each named requirement to a saved test log. A file fingerprint checks that the file you read matches the file that ran. A successful test of one claim covers that claim.

To repeat the website model tests, follow the [browser workflow](../.github/workflows/snow-v64-public-model.yml). Run `node scripts/verify-snow-v64-public-model.js` to fetch the reviewed public files, or add `--module-dir /path/to/verified-cache` to use your saved copy. If the website changes, the check stops before running changed code. Its comparison lists which of the 19 public files changed.

Past results include the [74-command software run](../evidence/snow-v64/integrated-run/README.md), [network results](../evidence/snow-v64/network/README.md), [cluster results](../evidence/snow-v64/cluster/README.md) and [earlier run](../evidence/snow-v64/reference-run/README.md). Each record names the version it tested. A [9 December live weather-office read](../evidence/snow-v64/imo-retrieval.json) saved 33 entries from each of the two volcanic alert products. The fault buttons on the local demo use made-up sites and warnings. For a real alarm, meter, site setting or procedure, see [what still needs a site check](snow-v62-field-gates.md).
