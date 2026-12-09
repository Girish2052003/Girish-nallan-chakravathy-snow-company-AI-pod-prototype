# Test the farm and customer demo together

Five gateways send readings from test farms. Seven CPU workers run customer jobs. All of them run on your computer. You can play the grower, viewer, customer and reviewer. For Tim's electrical brief and the full project check, use the [README](../README.md).

## 1. Start the demo

From the repo root, use Node 24 and OpenSSL. This launcher uses Node's built-in SQLite database.

```sh
node runtime/investor.js --showcase-all --mtls --ha --state-dir ../snow-investor-demo
```

- `--showcase-all` runs every enabled customer profile and the compute benchmark. For the shorter eight-job run use `--showcase` instead.
- `--mtls` lets the local services check each other's certificates. `--ha` lets you practise recovery after the central child stops.
- Keep the state folder private. It contains credentials, keys, generated data and job history. Use a new folder for a clean run. Keep the same folder to test restart.
- Open **both addresses printed by the launcher**. If the usual ports 8000 and 8001 are busy, add `--fleet-port 0 --port 0` to let it pick free ports. Keep the demo on your own computer.
- Open the printed path to `demo-access.json` privately. Copy the `viewer` token into the investor screen. It gives read-only access. On POSIX systems the file has mode 0600, which lets only its owner read or write it.

## 2. Follow a reading and a job

| Step | What to do | What to look for and why |
|---|---|---|
| Farm screen | Wait for five reporting gateways. Select one XS and one water pod. Run the cold-front, link-loss and volcanic drills. | The central view shows timestamps and replies from separate gateways. Check the local alarm, job hold and change in useful farm heat. Official advisories and drills have separate labels. |
| Investor screen | With the viewer token, open the regional workers and fleet summary. | Look for seven worker process IDs and their signing-key fingerprints. The Iceland entry needs a fresh, eligible farm fleet reading. The company service reads the fleet summary. |
| Trained model | Open a finished showcase job. Inspect its result, model digest, delivery receipt and audit history. | Each worker trains on 512 generated rows, checks 192 separate rows and records its result. The demo uses a small logistic regression model trained for 200 passes. A digest lets the service spot a changed file. |
| Roles | Sign in as a sample tenant owner and request a job. Use that tenant's separate reviewer and approver to check and release it. Run a prediction. Try a disallowed site or a withdrawn offer. | The right roles can deliver a checked model. An unauthorised placement stays refused. The showcase's automatic role switches can also be inspected in its audit log. |
| Schedule and contract | Request recurring work. Inspect its next time. Request one logical site slot. Use the separate contract role to review it. | A saved schedule survives restart. A contract records the site's reserved slot, elapsed CPU time and sample budget. Workers record seconds. The demo charges no money. |
| Design | Use the engineering role to review a farm application and circuit file. | The review checks the structure and saves its digest. For a public Snow Power v3 board, follow the [native file guide](snow-v64-source-and-editor.md). A design review grants no equipment switching rights. |
| Restart | Enter `quit` at the launcher. Run the same command with the same private state directory. | Look up an earlier job and receipt. Saved models, role access and history survive. Use the [backup guide](architecture-v5.md) to test recovery into a different folder. |

The catalogue has 39 entries. Five fisheries, six care, fifteen mining, five veterinary and four community examples can run. Two fisheries ideas need future data. Two mining controls stay disabled. A separate benchmark works the CPU. These small numerical examples test the software journey. Actual performance for a vessel, clinic, language or mine needs that owner's data and review.

## 3. Try a fault in the launcher terminal

| Command | What it does |
|---|---|
| `status L-03` | Shows the local state of the sample water pod. Compare its clock and jobs with the fleet screen. |
| `offline L-03`, then `fault L-03` | Cuts this test link and raises a local fault. Inspect the local state even while the centre cannot see it. |
| `online L-03`, then `status L-03` | Reconnects it. Check the saved receipt and hold. |
| `repair L-03`, then `review L-03` | Exercises local repair and review. Use the fleet recovery review where needed. Seeing a warning alone leaves the hold in place. |
| `temp XS-01 15` | Submits a local indoor reading of 15 °C. Watch the farm demand change. |
| `signal POD point value` | Changes a named simulated signal. Replace the three words with a pod ID, a supported point and its value from the [device guide](devices.md). |
| `stop-central`, `start-central` | Stops and starts the central service while gateways keep their own state. |
| `ha-status`, `crash-central` | With `--ha`, inspect the supervisor, then stop its known central child to test local recovery. |
| `quit` | Stops the launcher and its children. Ctrl-C also ends the session. |

A gateway runs its own optional CPU calculation on 32 by 32 integers after the central service accepts its job receipt. It stops on hold, refused acknowledgement or expiry. The gateway waits for the old thread to end before replacing it. The investor screen shows elapsed time, operations and a digest. The separate seven customer workers use site, tenant, job, signature and expiry checks for model jobs.

To run the older showcase against an already-running service, use `node runtime/investor-showcase.js --url http://127.0.0.1:8001 --access-file ../snow-investor-demo/company/demo-access.json`. Replace the port and path with the ones the launcher printed. Its optional `--live-hazards` switch at launcher startup reads public advisories.

## 4. Repeat the checks

```sh
node tests/investor.js
node tests/workset-compute.js
node tests/investor-fleet.js
node tests/investor-launcher.js
node tests/all.js
```

In that order these check local customer requests and signed results, gateway CPU work and expiry, the whole fleet and customer service, the launcher and local recovery, and the original combined suites. For the screens use `node tests/browser.js` and `python tests/investor-browser.py` with Playwright and Chromium as described in the README. With an authorised installed browser, `CHROMIUM_PATH` selects its path. `NEXUS_SCREENSHOT` selects an optional output file.

The [V4 guide](architecture-v4.md) covers time zones, model data and private restore. The [V5 guide](architecture-v5.md) covers all 35 enabled profiles, device reads, local TLS and supervised recovery. An [earlier whole-system run](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/46207685081) and the [V3 results](../evidence/investor-v3.md) show exactly what those versions passed. Real GPU rights, independent regions, domain data and physical heat need the [site checks](decisions.md).
