# Where reports wait when a link is down

An outbox is a list of reports waiting to be sent. A pod saves each report on disk. A receipt is the control room's reply that it saved the report. If the reply gets lost, the pod can send the same report again. Both sides must agree on which report arrived before the pod removes it from the list.

## Try it with one pod

You need Node.js 22.13 or later and OpenSSL. Run this from the project folder. It starts five pod programs and a control room on your computer. Each pod uses a test certificate to connect.

```sh
node --no-warnings runtime/demo.js --mtls --port 0 --interval-ms 1000
```

Wait for the five “Gateway … started” lines. The program prints a web address for the dashboard. Keep the terminal open. Type each command below into that same terminal and press Enter.

| What to type | What to look for | Why it matters |
|---|---|---|
| `offline L-03` | `connected` becomes `false`. | This cuts the test link for just one pod. |
| `fault L-03` | `localHold` is `true`. The reason is `coolant_flow`. | The pod sees a cooling fault and stops its test jobs while offline. |
| `status L-03` | `pending` is above zero. `lastReceipt` still points to an earlier report. | New readings are waiting on the pod. |
| `online L-03` then `status L-03` | When caught up, `pending` is zero, the receipt number has moved forward and `localHold` is still `true`. | The control room got the backlog. Restoring the link did not clear the fault. |
| `repair L-03` then `status L-03` | The `faulted` list is empty. The hold stays on. | The operator can inspect the repaired test pod before allowing work again. |
| `review L-03` then `status L-03` | `localHold` becomes `false`. | The local review releases the hold after the fault is fixed. |
| `quit` | The program exits. | This ends the exercise and removes its temporary data. |

The pod takes a reading every second in this exercise. Numbers can change as you type. If you see a report in flight, run `status L-03` again. To keep the run across a restart, add `--state-dir` followed by the path to an empty folder you own. Use that same folder when you start the program again.

## How much can wait?

| Sender and receiver | What gets kept | What happens when full |
|---|---|---|
| Pod gateway → fleet dashboard | Each gateway holds up to **24** waiting reports. Only one sender per pod can send at a time. | The pod keeps the first waiting report and the newest reading. It drops a middle reading, preferring one that repeats the same hold state as its neighbors. `dropped` counts these removals. The control room records gaps in report numbers. |
| Signed pod reports → network control room (NOC) | Each pod holds up to **128** waiting rows. A signed page already prepared for sending is saved separately. New pages hold up to eight rows on fibre. The default on the mobile link is two. | The oldest rows leave the waiting list first. `outboxEvictions` counts removed rows. If report numbers are missing at the receiver, `gaps` shows how many. The test with six missing reports shows `HISTORY_GAP`. |
| Intrusion panel → control room and local building system | Both destinations share a saved list, with a separate receipt for each destination. | If either destination has **128** unconfirmed readings, the test panel refuses the next reading with `BACKPRESSURE`. A full test run has a limit of **256** saved readings. Each receiver keeps the latest **32** replies for retries. |
| Control room → warning panel at the farm | The control room saves warnings on disk and offers the oldest **32** still awaiting delivery to that pod. More can wait at the control room. | The pod sends back the warning numbers it received in its next report. The control room can then send the next group. Confirming delivery, an operator marking a warning as seen, and releasing a local hold are three different actions. |

## Check lost replies, restarts and both links

Run each command from the project folder. A passing run ends with `PASS`, a verification summary, or a test count with zero failures. Any nonzero exit code means that check failed.

| Command | What it checks |
|---|---|
| `node --no-warnings --test tests/edge.test.js tests/service.test.js tests/warnings.test.js` | Fills the 24-report outbox, checks warning delivery and saves reports through the real local web service. A test gives a pod another pod's genuine reply with the same report number, changes the message ID or content check, sends a bad warning list, and drops a reply after the save. After both sides restart, the correct reply clears the saved report. The control room has just one copy. |
| `node --no-warnings --test tests/edge-process.test.js` | Starts all five pod programs. It cuts and restores the connection, first over local HTTP and then with test certificates. |
| `node --no-warnings tests/snow-v62-sync.js` | Starts separate pod and control-room programs, kills them, reopens their saved data and retries the same signed page. It also checks a two-site run and the six missing reports. |
| `node --no-warnings tests/snow-v64-cellular.js` | Switches between fibre and mobile links, retries the saved page, and tests mobile pages from one to eight rows. A page already sent keeps the same contents when the link changes. |
| `node --no-warnings tests/snow-v63-freshness.js` | Checks what the control room displays when an old page comes back, the source clock moves back, or newer rows are still on the pod. `CATCHING_UP` means more reports are waiting. |
| `node --no-warnings tests/snow-v63-intrusion.js` | Cuts each panel route in turn, restarts the sender and receivers, loses replies, and fills the queue. A reply for one receiver cannot confirm delivery to the other. |

The fleet gateway checks the report number, message ID and a fingerprint of the report contents called `frame_sha256`. Use the same software version on both ends. An older control room that replies with only a number leaves the report waiting on an updated pod. A signed pod page has its own check for the specific page and the reply from the trusted control room.

These runs use local network connections and files on your computer. They cover saved data across program restarts. An installed farm still needs its own checks of disk failure, backup power, real fibre and mobile service, panel wiring, alarm delivery and the amount of storage needed for its longest outage.

See the [fleet gateway](../runtime/edge.js), [fleet receipt store](../runtime/store.js), [signed pod reports](../runtime/snow-v6/push-sync.js), [intrusion panel](../runtime/snow-v6/intrusion-reporting.js), [warning store](../runtime/warnings.js) and [message rules](wire.md).
