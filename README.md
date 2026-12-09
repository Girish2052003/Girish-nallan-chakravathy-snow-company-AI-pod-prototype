# Snow Nexus

**Start here, Tim.** This project lets you test how Snow’s farm pods could work together. Start with one small pod and one control room. Watch the pod read its meters, lose its link, keep working locally and send its saved readings when the link comes back. Then add the 40 ft pod and watch a job change hands. The steps below let you test that whole path yourself.

A **pod** is a container that holds servers. The **control room**, also called the **NOC**, receives reports from the pods. The small **XS** pod uses air to carry heat. The **P40** uses liquid. In this test, programs play the parts of the farm equipment. The programs really send messages, check keys, save data and run small CPU jobs. Heat, GPU power and danger at a farm are modelled.

## 1. Run the whole test from your browser

Use this route first. You can do it on Windows, Mac or Linux. GitHub supplies the test computers. You need a GitHub account to start a new run and download its results.

1. Open [the project on GitHub](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype). Sign in. If you have write access, stay on this page. Otherwise click **Fork → Create fork**. This gives you a copy you can test. If you already have a copy, use **Sync fork → Update branch**.
2. Open **Actions** in the copy you want to test. Enable workflows if GitHub asks. In the left menu, click **Test the whole Snow system**.
3. Click **Run workflow**, choose **main**, then click the green **Run workflow** button. Refresh and open the new run. Keep its page. The short commit ID on that page tells you exactly which version ran.
4. Wait for **Read the test result**. Open it. Green means all seven groups finished and passed. These groups cover the pod software and screens, one-node and three-node restarts, the network, the published pod model, the company tools, the eight specialist checks and both public volcano notice feeds. The result gives you the number of software commands that actually passed.
5. On the run page, scroll to **Artifacts**. Click the ZIP whose name starts with **snow-v62-regressions-**. Unzip it. Open **v64/report.html** in a browser. This is the report from **your run**. **v64/report.json** contains the readings behind it.
6. In the same ZIP, open **v64/coverage.json**. Search for a requirement such as **T04**. Each listed check points to its log. Compare the report with the nine rows below. Then open the network and cluster downloads to see what happened outside the two-pod report.

If the final result is red, click the group with the red mark and open its first failed step. For a changed public source, read which page or file differed. The [full test guide](docs/full-test.md) names every group, download and file. It also gives the commands to repeat the software and browser checks on your own Linux machine.

### Compare the current website as well

In **Actions**, also open **Check Snow’s live manual and prices**. Choose **Run workflow → main → Run workflow**. This separately tries to read Snow’s current pages, open all 121 manual articles and compare all 336 displayed price choices. It keeps its own result. If it reports **HTTP 403 · human check**, GitHub could not read Snow’s site from that machine. For a fresh comparison from a computer Snow allows, follow the [live website steps](docs/full-test.md). Open the [dated live comparison](evidence/snow-v64/publisher-review.json) for the readings behind this revision.

## 2. Know what to look for

The engineering run starts with nine servers in the XS, then adds a 21-server P40. Their design figures are about 136 kW and 257 kW. The separate five-pod farm example uses the farm articles’ planning figures. Choose the two-pod report when checking Tim’s engineering brief. [Source figures and differences](docs/source-register.md)

| Request | What to check in your run | Why it matters |
|---|---|---|
| T01 · Keep the pod connected | Cut fibre. Reports use the mobile link. Cut both. The centre shows old data and the pod saves reports. Restore a link and follow the receipts. | Silence from a farm must never look like a fresh, healthy reading. |
| T02 · Read equipment | Find the XS electricity meter, power strip and server health. Find the P40 heat meter. Open the 12 received device messages to see good, late, missing and bad readings over Modbus, SNMP and Redfish, three ways equipment shares data. | A missing reading needs its own label. Zero is a real measurement. |
| T03 · Give each device its own key | Find the router, switch and each server’s management computer. Check joining, changing keys, rejection of the old key, and loss of access after restart. There are 11 XS devices and 23 P40 devices. | One device must only be able to speak for itself. |
| T04 · Bring every alarm to the centre | Follow the 42 manual rows and the extra cooling alarm. Find the priority, pod and separate receipts when each alarm starts and clears. Look at alarms that arrive together too. | The operator needs the most urgent fault first and evidence that it cleared. |
| T05 · Lose power safely | Cut grid power while fibre still works. See the last signed reading before the eight-minute network cutoff. Watch it become old. After power returns, find the saved cutoff reading, zero servers at 119 seconds, the first at 120, and one more every 30 seconds. Follow the old job owner’s stop receipt. | A quiet pod might still own a job. Giving it away too soon can run it twice. |
| T06 · Limit server power | Lose one XS power feed. All nine servers must report back an 11.7 kW limit within the same ten modelled seconds. Inspect what happens if a server misses the deadline or the management link breaks. | Sending a request alone cannot tell you the server obeyed. |
| T07 · Keep the settings with each meter reading | Find PM-01 electricity and HM-FARM heat. Change settings, delay a reading, repeat a report and restart. Inspect the recorded time, unit and settings for each value. | The farm needs to know which settings produced the energy total. |
| T08 · Handle ash and wider danger | Compare the local XS dust sensor with the warning for the region. Try a shared road, fibre or power loss. Check the local hold and the review before return. | A nearby farm can lose a shared service while its own air is still clear. |
| T09 · Keep local and central jobs separate | Open the separate **snow-v64-node-loss-** ZIP. The XS node stops answering. P40 waits. Find the XS stop receipt before P40 gains the job. | The farm still needs its own protection while the control room is out of reach. |

For step-by-step readings, parts and exact terms, open the [two-pod engineering guide](docs/snow-v64-acceptance.md). For requests beyond the nine, open the [172-row requirement index](docs/snow-v64-requirement-index.md). A row can describe software, a model or a check that still needs a real site.

## 3. Make a new two-pod report on your computer

You can also run the working example yourself. The first download needs internet. Use a terminal, the window where you type commands. Install Git, Node.js **24** with npm, and OpenSSL. On macOS this report also needs Python 3. The browser route above has these tools ready for you. [Node.js download](https://nodejs.org/en/download) · [Git download](https://git-scm.com/downloads)

1. Download the project. Run these lines in order. The second line puts your terminal inside the project folder.

   ```sh
   git clone https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype.git snow-nexus
   cd snow-nexus
   ```

2. Check the tools, install the locked package for reading network devices, then start the test. Keep this terminal in the project folder for the steps below.

   ```sh
   node --version
   npm --version
   openssl version
   npm ci --ignore-scripts --no-audit --no-fund --prefix deploy/snow-v64-protocol
   node runtime/snow-v6/showcase.js ../snow-review-01
   ```

3. Open the **snow-review-01** folder next to **snow-nexus**. Double-click **report.html**. Compare T01–T09 above with this report and the cluster results from section 1. This local command makes the two-pod report. The GitHub run in section 1 includes the clusters. For a second local run, use a new name such as **../snow-review-02**, so you keep the first result.

If you only want to see the layout before you run anything, download and open the [saved example report](evidence/snow-v64/showcase/report.html). Its [data file](evidence/snow-v64/showcase/report.json) records the run that produced it.

## 4. Take the controls yourself

From the same project folder, start the five-pod farm. It gives each pod its own program. The centre can only show a reading after the pod sends it.

```sh
node runtime/demo.js --mtls --port 0
```

Open the local address the terminal prints. Wait for five `Gateway … started; telemetry acknowledged.` lines. Keep the terminal open. Type the commands below **at the running program’s prompt**, one line at a time. Allow a few seconds for the next reading. The program makes local test certificates so each end can check who is calling.

| Do this in order | What you should see |
|---|---|
| Click **Cold front** in the browser. | Check the eastern water pod, L-03. It needs more heat. The message shows its job count before and after. That count can stay the same if jobs already have a place there. |
| Click **Severe volcanic event**. Scroll to **Warning inbox**. Click **Acknowledge** in a **Fleet operator** row. | XS-04 and L-05 go on hold. Look for **Gateway received** on a farm cabinet row. That means the pod got the warning. The click records when the local operator marked it as seen. |
| Click **Restore simulated inputs**, then **Simulated recovery review**. | Restoring the inputs clears the danger. The two pods stay on hold until the review. |
| Type `offline L-03`, then `fault L-03`, then `status L-03`. | The pod reports its cooling fault locally, holds work and keeps reports in its outbox. The centre still has its last reply. |
| Type `online L-03`, then `status L-03`. Next type `repair L-03` and `review L-03`. Once the dashboard shows a healthy gateway for L-03, click **Simulated recovery review** again. | `pending` falls to zero as the centre confirms the saved reports. Repair leaves `localHold` true. The terminal review clears the pod’s hold. The final click clears the centre’s hold. |
| Type `temp XS-01 24`. Wait a few seconds. Type `status XS-01` until `regulatorFeedback` is 0. Then type `temp XS-01 15`. Check `status XS-01` again a few seconds later. | At 24 °C the pod stops asking for heat. At 15 °C `regulatorRequest` changes to 100. On the next reading `regulatorFeedback` also reaches 100. |
| Type `stop-central`. Wait at least four seconds and type `status XS-01`. Type `start-central`, then `status XS-01` again. | During the outage `pending` grows as the XS saves readings. After the centre restarts, `pending` falls to zero. |
| Open **Operator replay**. Use **Snow Nexus / Fleet operations** to return. Open **Pod parts** and search for `AT-101`. Finally type `quit` in the terminal. | The replay shows a recorded hour of alarms and readings. The parts page shows the selected part’s saved readings. Quit stops the local run. |

The **Engineering report** link in the dashboard opens the saved example. Use the HTML from your own run in section 1 or 3 to see your results. [Outbox commands, limits and failure cases](docs/outbox.md) · [How the links work](docs/network.md) · [Warnings and official notices](docs/hazards.md)

### Try adding a sensor to the test inventory

In a fresh copy, make two lists in the folder next to the project. Choose new names if you already have files with these names. The first says which devices the farm expects. The second says which devices sent a test reading. Then compare them.

```sh
node runtime/sensor-inventory.js --example approved > ../snow-approved.json
node runtime/sensor-inventory.js --example observed > ../snow-observed.json
node runtime/sensor-inventory.js ../snow-approved.json ../snow-observed.json
```

Look for one greenhouse probe reading **18.5 °C**, one unexpected probe set aside, and one expected meter missing. You can edit the files and run the last line again. This lets you try a changed device list without connecting to a farm. [Device guide](docs/devices.md#add-a-test-sensor-to-a-farm-inventory)

## 5. Try the company and customer side

Start this after you quit the farm run. It opens the farm and company views together. Use a new folder name if you want a fresh set of results.

```sh
node runtime/investor.js --showcase-all --mtls --ha --state-dir ../snow-company-review-01
```

1. Open the **Investor control room** address printed in the terminal. Open the file named after **Private demo access tokens**. Under `"viewer"`, copy the value of `"token"` without the quote marks. Paste it into **Private demo access token** and click **Sign in**. This role can read the results. Keep that file and the state folder private.
2. Wait for **Showcase finished** in the terminal. It gives the number of models delivered (36 with the current examples). On the investor screen, find **Train, check and deliver a model**. Each row shows the customer, site, result and a short code that identifies the model. **Meter receipts** shows the measured CPU time for the test booking. **Audit evidence** shows who took each step. The demo plays the customer, reviewer and approver using separate sign-in codes.
3. Click **Fleet control room** on the investor screen, then **Company platform** on the fleet screen. Scroll to **Industry application catalog** to see all 39 profiles. Under **Reservations and usage**, click **Request on-demand capacity**, **Approve synthetic contract**, then **Meter 20 seconds**. Try **Try over-budget usage**, **Screen example farm** and **Review neutral circuit** to see each result. [Company guide](docs/company-platform.md)
4. In the terminal, type `ha-status` and check `available` is true. Type `crash-central`. Wait for **Supervised central process restored**, then type `ha-status` again. The service is available again, with a higher `generation` and `restarts` count. Type `quit` when done. The [investor guide](docs/investor-release.md) and [restart and backup guide](docs/architecture-v5.md) give the full steps and explain which jobs use real CPU time.

### Where to see the rest of the original project promises

| What we set out to show | How Tim can test it |
|---|---|
| One centre can watch many farms, read their sensors and move work automatically | In step 4, compare each pod before and after the cold front. Check both the centre’s plan and the pod’s reply saying which jobs it actually runs. [Farm goals and checks](docs/coverage.json) |
| The farm gets useful heat while power and customer rules still apply | Look at heat demand and job locations after the cold front, then try the regional power loss. Compare the air-heated greenhouse with the heat meter on the liquid-cooled pod. [Heat and power tests](docs/snow-v64-plant.md) |
| Each pod can protect itself while disconnected and report what happened | Cut both links. Inject a cooling or ash fault. Compare the local state with the centre’s last reading. Reconnect and check the matching receipt before clearing the hold. [Saved reports and warnings](docs/outbox.md) |
| Each installed part and its settings can be traced | Search a tag in **Pod parts**, then compare its readings, sign-in or meter settings in your new report. Find the code and saved log from the same commit in the coverage file. [Device tests](docs/snow-v64-device-reads.md) |
| Eight engineering roles can work from one plan, with tests other people can repeat | Open the **Eight specialist test groups** job and read each result. The task list gives each role a starting point and a way to check its work. [Plan for the team](docs/agent-team.md) |

## 6. Follow the evidence or extend the project

| If you want to check… | Open this |
|---|---|
| Every requirement, where it came from and what ran | [172 requirements](docs/snow-v64-requirement-index.md) · [source and test map](docs/snow-v64-evidence-map.json) · [original farm goals](docs/coverage.json) |
| The public site, all 121 reviewed English manual articles, 1,999 visible blocks, design conflicts and offers | [Website and editor guide](docs/snow-v64-source-and-editor.md) · [source register](docs/source-register.md) · [public price examples](evidence/snow-v64/public-compute-offers.json) |
| Sensors, heat, pumps, filters, alarms, switches, meters and backup power | [Device reads](docs/snow-v64-device-reads.md) · [plant tests](docs/snow-v64-plant.md) · [protection](docs/snow-v64-protection.md) · [electrical tests](docs/snow-v64-electrical-study.md) · [device list](docs/devices.md) |
| Local warning, saved messages and jobs through a broken link | [Outbox](docs/outbox.md) · [message format](docs/wire.md) · [secure links](docs/transport.md) · [isolated network test](deploy/snow-v64-network/README.md) · [three-node job test](deploy/snow-v64/README.md) |
| How to repeat a model, investigate a fault or try a farm meter | [Circuit replay](docs/snow-v64-native-replay.md) · [field symptoms](docs/snow-v64-field-diagnostics.md) · [meter bench](docs/connector-bench.md) |
| What the company side covers and how to repeat earlier tests | [Company coverage](docs/company-coverage.md) · [V3 results](evidence/investor-v3.md) · [V4 audit](docs/architecture-v4.md) · [V5 audit](docs/architecture-v5.md) · [V6 run](docs/snow-v6.md) · [V6.2 results](docs/snow-v62-publication-results.md) · [V6.3 results](docs/snow-v63-review.md) |
| How to contribute or give a task to another engineer or coding agent | [Master plan](PLAN.md) · [working rules](AGENTS.md) · [task list](docs/progress.md) · [eight specialist roles](docs/agent-team.md). Run `node agents/launch.js --prompt` to print the starting task. |
| Which claims still need Snow, a farm or an outside service | [Checks still needed at a site](docs/snow-v62-field-gates.md) · [open choices](docs/decisions.md) · [what the tests prove](docs/assurance.md) |

A green run shows that the listed software passed that run’s checks. The cluster uses several test nodes on one physical machine. An installed farm still needs its own meter and device maps, calibrated sensors, real GPU and power tests, surveyed links, site settings and trained staff to approve the response. The public warning feeds are read-only. The warning buttons act on the test farms. Snow’s restricted specifications and each site’s signed settings are needed to check the installed design.

![The fleet screen showing five test pods, farm heat and power](evidence/control-room.jpg)
