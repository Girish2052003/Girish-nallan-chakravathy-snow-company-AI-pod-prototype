# How each pod talks to the fleet

Five programs on your computer act as pod gateways. Each sends one complete set of sensor readings to a central service. The centre saves it, sends a receipt and can offer jobs to the pod. Use Node 22.13 or later for built-in SQLite. The main guide uses Node 24. [Start the demo](../README.md) · [Run with encrypted links](transport.md)

## Watch one report go round

1. Start the fleet with `node runtime/demo.js` from the main project folder. Open the address it prints.
2. Select a pod. Find **Gateway readings** and expand **All sensor and device readings**. Look for each pod's last report and the time it reached the centre. The gateway reports a bad or missing value explicitly. Zero is a valid reading.
3. Enter `offline L-03` in the same terminal. The gateway keeps reading and saving locally. As time passes, the last values at the centre become old.
4. Enter `online L-03`. Each saved report needs its own matching receipt. Watch the centre catch up before the pod asks for new work.
5. For a repeatable check, run `node --test tests/service.test.js`. It sends real local HTTP requests and checks credentials, old and repeated reports, pod restarts, sensor quality, both cooling designs, heat demand and a full service restart.

## Who may send each request?

The demo uses protocol version `1.0` and policy `sim-1`. Every time the fleet starts it makes a separate random 256-bit secret for each pod. The launcher passes it directly to the gateway process. The centre checks the pod and site on each report. The dashboard can run local exercises. It has no access to the gateway secrets. The service listens at an IPv4 loopback address, checks the requested host and port and requires local operator changes to come from the same web origin with a JSON body. Anyone with access to the same user account can operate this demo. The [master plan](../PLAN.md) describes the on-farm identity and access rules.

A pod ID names one gateway. Its site is `NORTH`, `EAST` or `SW`. The fleet expects one running gateway per identity. Reports record the times of the observation, send and receipt in UTC. The heat model uses a separate clock with 15-minute steps. A new temperature or fault can change the current estimate before that clock advances. [Device list](../runtime/devices.js)

## Addresses you will see in the logs

| Method and URL | Caller | Operation and response |
|---|---|---|
| GET /api/fleet | Local dashboard | Engine state plus current registered device inventory, gateway health, last 80 telemetry receipts, last 80 health transitions, dispatch readbacks and a separate public-advisory panel |
| POST /api/telemetry | Pod secret | Save a complete report. Return its receipt and the current model for that pod. |
| GET /api/dispatch | Pod secret and X-Nexus-Boot | Get the current list of jobs for the pod. This list replaces its previous one. |
| POST /api/result | Pod secret and X-Nexus-Boot | Tell the centre which jobs the worker actually accepted. |
| POST /api/scenario | Same-origin operator | `{"id":"cold"}`, another listed scenario, `tick`, `advance` or `reset`. Return full snapshot |
| POST /api/gateway | Same-origin operator with launcher | `{"pod_id":"XS-04","action":"fault"}`. Allowed IPC actions are fault, repair, disconnect and reconnect. Local hold release requires the gateway console |
| GET /api/warnings?before=&lt;positive ID&gt; | Local reader | Read older warning messages. |
| POST /api/warnings/ack | Local operator | Mark one warning as seen. Delivery to a cabinet and permission to restart have separate records. |
| POST /api/advisories/refresh | Same-origin operator | Empty JSON object. For the optional online mode, request a cooldown-limited refresh of the two fixed public endpoints. Return full snapshot |

The dashboard only reads from `GET /api/fleet`. A timer also checks whether readings have gone stale. The server serves an explicit list of public files. Private source files and the database stay on disk. A request body must be JSON and fit in 64 KiB. Error codes are 400 for bad JSON, 401 for a missing pod secret, 403 for wrong identity or web origin, 404 for an unknown address, 409 for conflicting or old protocol state, 413 for a body too large, 415 for the wrong content type and 422 for rejected data.

## Inside a sensor report

The report carries the fields below. The device register gives each reading its unit, type, cooling profile, owner and whether a failure can trigger a hold.

| Field | What the receiver checks |
|---|---|
| schema_version, message_type, policy_version | `1.0`, `TELEMETRY`, `sim-1` |
| pod_id, site_id | Must match the credential's pre-enrolled pod and site |
| boot_id | A persisted gateway stream identifier. A normal gateway restart reloads its stream and outbox |
| sequence | Positive safe integer. First frame of a new stream must have sequence 1 |
| message_id, trace_id | Bounded identifiers (ASCII letters, digits, period, colon, underscore, hyphen) |
| observed_at_utc, sent_at_utc | Valid UTC instants. Observation precedes or equals send, with up to 30 seconds of future send skew |
| payload.source, payload.local_hold | `digital-twin` and Boolean indicating a latched local hold |
| payload.readings | Each point registered for that pod appears once, with its quantity, unit, value and quality. |
| payload.cabinet_warning_receipts | Optional IDs of warnings already saved at the local cabinet. |

A `SIMULATED` value must match the registered type and every number must be finite. For `UNAVAILABLE` or `INVALID` the value must be `null`. The demo accepts indoor temperatures from −50 to 75 °C. These are software input limits. The centre also checks stop, smoke, leak, electrical trip, stopped pump, closed XS vent and zero fan speed or flow. An adverse reading still counts if the sender claims all is well. A fresh indoor temperature affects heat demand and job placement.

## When can the pod remove a report?

Both `ACCEPTED` and `DUPLICATE` replies carry `status`, `sequence`, `message_id`, `frame_sha256` and `received_at_utc`. The last field is the centre's first receipt time. The fingerprint is SHA-256 of the full report in a fixed JSON form. For example, if the last accepted sequence was 4 and the next one is 7, the acceptance records `gap: 2`. The reply also includes the current pod model.

The gateway checks the status, sequence, message ID and fingerprint against the report at the front of its queue. A wrong or missing match, or a malformed cabinet warning in the reply, leaves the saved report in place and stops the gateway from asking for work in that round. Run matching versions of the gateway and centre. A receipt from an older centre that gives only the sequence cannot clear an upgraded gateway. Resending an exact report gives the first receipt again. Reusing an ID or sequence for different content fails. The centre rejects out-of-order reports and records skipped numbers. Receiving an exact duplicate from an old stream cannot make that stream current or issue work. [Outbox tests and limits](outbox.md)

The centre can record an old report as history. At more than 30 seconds since observation its readings are `STALE`. Before the first report or after the stream expires or disconnects, scheduling status is `UNKNOWN`. A critical fault stays `FAULT` until a later valid local report. Clearing a latched trip still takes a separate review. A healthy replacement stream starts at sequence 1 with a time at least as recent as the previous stream’s. If the old worker might own a job, the centre keeps it reserved until that worker confirms release. An unresolved owner needs investigation.

## How the pod accepts work

The format lists the fields for a job offer and the worker’s reply. The code also checks the time, current owner, pod identity, boot ID and policy. Each sensor report must include the complete device list for the sending pod. [Work list format](../schemas/workset-1.0.json) · [Sensor report format](../schemas/telemetry-1.0.json)

1. Send a fresh sensor report with the pod secret. GET /api/dispatch and POST /api/result must include the header `X-Nexus-Boot` with the accepted stream ID and the same pod credential.
2. GET returns `{version:1,scope:"SIMULATION_ONLY",pod_id,generation,revision,expires_at,action:"REPLACE_SYNTHETIC_WORKSET",work:[...]}` in JSON. An empty list tells the pod to run no jobs.
3. The worker checks the offer and its local hold before it applies the list of toy jobs. It may report `LOCAL_HOLD` with an empty list. The dashboard shows the jobs the centre wanted and the jobs the gateway confirmed.
4. POST the matching `{version:1,pod_id,generation,revision,outcome:"APPLIED",applied:[...]}`. The centre checks who owns the job, the current permission and revision, and the exact list. The old owner must confirm release before another pod may run the job. Sending the same result twice records it once.
5. After restart the gateway needs a new secret and must send an accepted report. An old boot ID cannot collect work. The centre keeps unconfirmed jobs reserved until the old worker confirms release. See [worker and dispatch logic](../runtime/dispatch.js).

## What survives a restart?

Use `--state-dir` to choose a folder to reuse. The default launcher makes a temporary folder. One SQLite writer saves the report, its fingerprint, gateway status and related model changes together. It also keeps job reservations and the model’s ordered history. The centre rebuilds its view from those saved changes. It saves a new indoor temperature when its usable value changes. The dashboard keeps the original source and time even after readings grow old.

The five-gateway demo runs on one host. The state file grows as the centre accepts reports and scenario changes. The master plan covers production MQTT 5/mTLS links, EEA hosting, replicated storage, retention policies, customer identities and real hardware commands.

## Who owns a job if its gateway goes quiet?

The centre saves every possible owner, including a pod that got an offer and never answered. It may send a replacement list. Another pod can receive the job only after every possible old owner confirms a list that omits it. The centre rejects a wrong generation, revision or policy. It dates each accepted result. Each offer gives five seconds to accept and run it. After checking expiry, the worker measures time with its local steady clock. On lost acknowledgement, expiry or a local hold it clears its dummy jobs. A local timeout alone cannot release the centre’s reservation. Look at the time on a dashboard receipt to see when the worker last confirmed its list.

Each pod checks, applies and reports one offer at a time. The [ownership check](../verification/ownership.js) tries all represented orderings of grant, apply, trip, review and result for one job, two honest gateways and one durable centre. It assumes one worker per identity, stable storage and checked revisions. A lost message can delay progress indefinitely. The result covers that model. The HTTP tests at the top exercise the shipped service separately.
