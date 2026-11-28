# Fleet protocol used by the working prototype

Five independent gateway processes send complete, synthetic sensor frames to one fleet process over loopback HTTP, or through the [optional mutual TLS relay](transport.md). The joint contract is version 1.0 with policy `sim-1`. Use Node.js 22.13 or later for built-in SQLite. [Run the demonstration](../README.md).

## Trust, addressing and time

The launcher generates a separate 256-bit random bearer credential for each pod on every fleet start and transfers it over child-process IPC. The server binds to IPv4 loopback and checks the HTTP Host against its local port. Opening the dashboard gives a local user access to the fictional fleet and scenario controls. The UI never receives gateway credentials. Operator mutations require a matching Origin and JSON. Anyone with same-user access to the host can operate or inspect the simulation. This arrangement is single-user and single-host. The proposed on-farm network uses per-device identity, site ACLs and encrypted transport as specified in [the master plan](../PLAN.md).

A pod ID identifies one gateway. `site_id` is the synthetic NORTH, EAST or SW grouping in [the registry](../runtime/devices.js). The prototype assumes one trusted running gateway per pod. Observation, send and receipt use UTC wall-clock timestamps. The deterministic thermal simulation clock advances separately in 15-minute steps. Receiving a changed greenhouse temperature or fault changes the model's current estimate and eligibility without advancing modeled time.

## Endpoints

| Method and URL | Caller | Operation and response |
|---|---|---|
| GET /api/fleet | Local dashboard | Engine state plus current registered device inventory, gateway health, last 80 telemetry receipts, last 80 health transitions, dispatch readbacks and a separate public-advisory panel |
| POST /api/telemetry | Pod bearer | One complete frame. Return acceptance, sequence, first server receipt time, skipped sequence count and current synthetic pod model |
| GET /api/dispatch | Pod bearer + X-Nexus-Boot | Latest revisioned, complete replacement workset for this pod |
| POST /api/result | Pod bearer + X-Nexus-Boot | Report local outcome and exact applied job IDs for that offer |
| POST /api/scenario | Same-origin operator | `{"id":"cold"}`, another listed scenario, `tick`, `advance` or `reset`. Return full snapshot |
| POST /api/gateway | Same-origin operator with launcher | `{"pod_id":"XS-04","action":"fault"}`. Allowed IPC actions are fault, repair, disconnect and reconnect. Local hold release requires the gateway console |
| POST /api/warnings/ack | Same-origin local operator | Record acknowledgement of a specific warning ID and return the fleet snapshot. Cabinet delivery and protective clearance each have their own evidence. |
| POST /api/advisories/refresh | Same-origin operator | Empty JSON object. For the optional online mode, request a cooldown-limited refresh of the two fixed public endpoints. Return full snapshot |

GET /api/fleet is observational. Freshness also updates on a periodic server sweep. Requests for private source files or the state database are outside the static asset allowlist. Requests use application/json and a 64 KiB ceiling. Unknown API paths return 404. Other typed errors include malformed JSON (400), missing gateway credentials (401), identity or Origin mismatch (403), stale or conflicting protocol state (409), excessive size (413), wrong media type (415), and unsupported data (422).

## Telemetry

The wire envelope contains exactly these fields. Use the registry for every signal, including its unit, primitive type, profile, owner and critical flag.

| Field | Semantics |
|---|---|
| schema_version, message_type, policy_version | `1.0`, `TELEMETRY`, `sim-1` |
| pod_id, site_id | Must match the credential's pre-enrolled pod and site |
| boot_id | A persisted gateway stream identifier. A normal gateway restart reloads its stream and outbox |
| sequence | Positive safe integer. First frame of a new stream must have sequence 1 |
| message_id, trace_id | Bounded identifiers (ASCII letters, digits, period, colon, underscore, hyphen) |
| observed_at_utc, sent_at_utc | Valid UTC instants. Observation precedes or equals send, with up to 30 seconds of future send skew |
| payload.source, payload.local_hold | `digital-twin` and Boolean indicating a latched local hold |
| payload.readings | One row per registered point, each with quantity, unit, value and quality. Every quantity occurs exactly once |

Quality `SIMULATED` requires the registered numeric or Boolean type. `UNAVAILABLE` and `INVALID` carry JSON null. All numeric values must be finite. The indoor-temperature model accepts −50 to 75 °C as a synthetic input domain. The registry describes demo signals and has no calibrated OEM limits. The server checks configured adverse states directly, including asserted emergency-stop, smoke, leak and electrical-trip points, a stopped water pump, a closed XS vent and zero fan speed or coolant flow. A claimed healthy local status cannot cancel adverse evidence. With fresh good readings, the modeled greenhouse's indoor temperature influences heat demand and placement.

An accepted frame receives, for example, `{"status":"ACCEPTED","sequence":7,"received_at_utc":"2026-11-29T09:00:00.010Z","gap":2,"model":{...}}`. Here the previous accepted sequence was 4. The model object is a complete pod snapshot. A retry of an accepted frame returns `DUPLICATE` and its original receipt with the current synthetic model. Receipt lookup binds both per-pod message ID and per-stream sequence to a SHA-256 digest over canonical JSON. Conflicts and out-of-order sequences are rejected; gaps remain visible. A historical exact duplicate never refreshes the gateway, changes the boot or issues work.

The gateway queues samples while disconnected. An old sample may be ingested in increasing order and acknowledged as history. Once its observation has aged beyond 30 seconds its values are displayed with STALE quality. Missing initial telemetry or a disconnected, expired stream yields UNKNOWN scheduling status. The server preserves the identity of prior unconfirmed work. Critical failures persist as FAULT until a valid subsequent local report. The model's trip latch separately requires an explicit simulated review. No receipt authorizes hardware recovery. A fault-free replacement boot must start at sequence 1 with a nonregressing timestamp. If the original boot has an applied or possibly applied job, the new boot is refused until the original gateway confirms release. A lost gateway with unresolved ownership needs operator investigation and stays unavailable in this prototype.

## Dispatch and readback

The [workset schema](../schemas/workset-1.0.json) specifies the request and response shapes for a gateway's assigned jobs and its execution readback. The implementation also checks time, current ownership, authenticated pod, boot session and policy. The [telemetry schema](../schemas/telemetry-1.0.json) gives the upstream envelope; `runtime/protocol.js` and `runtime/devices.js` bind that envelope to the complete inventory of the authenticated device.

1. Send a current authenticated telemetry frame. GET /api/dispatch and POST /api/result must include the header `X-Nexus-Boot` with the accepted stream ID and the same pod credential.
2. GET returns `{version:1,scope:"SIMULATION_ONLY",pod_id,generation,revision,expires_at,action:"REPLACE_SYNTHETIC_WORKSET",work:[...]}` in JSON. An empty work list is a valid restrictive decision.
3. The synthetic worker checks the envelope and its local hold. It stores a set of toy job IDs. It may report `LOCAL_HOLD` with an empty list. The dashboard separates the planner's target from the gateway-confirmed set.
4. POST the matching `{version:1,pod_id,generation,revision,outcome:"APPLIED",applied:[...]}`. The dispatch ledger checks ownership, revision, applicable current authority and list equality. Until the previous edge confirms a replacement that releases a job, other edges cannot acquire it. Repeated identical results are idempotent.
5. On restart, new gateway credentials and a new authenticated frame are required. No retired boot can authorize dispatch. Unconfirmed work stays reserved until reconciliation. See [worker and dispatch logic](../runtime/dispatch.js).

## Persistence and limits

Use `--state-dir` with the launcher to retain the local model journal, latest frame for each gateway, per-frame acceptance digest, dispatch ledger and local edge state across restarts. The default launcher makes a temporary demonstration directory. SQLite commits receipt, source frame, current gateway status and associated model transitions transactionally. The fleet reconstructs model state by replaying the journal in order. SQLite exclusive locking prevents two local fleet processes from writing the same state at once. A changed indoor temperature is journaled only when the usable value changes. The UI retains original source and accepted time when it marks readings stale.

The planned production MQTT 5/mTLS topics, customer identities, EEA service deployment, replicated storage, backup retention and real hardware command lifecycle are listed in the master plan. The runnable transport has one central writer and localhost roles. The state file grows with accepted observations and scenario history. Size-aware retention, independent alert delivery and field commissioning remain separate implementation and verification work.

Run `node --test tests/service.test.js` to exercise actual HTTP requests, credential boundaries, sensor validity, replay, boot fencing, stale observations, physical-profile distinctions, thermal inputs and a cold service restart.

## Dispatch ownership and time

The dispatcher reserves each possible owner in SQLite, including work that was offered but never acknowledged. It can supersede an outstanding offer. A new destination can receive a job only after every previous possible owner acknowledges a replacement that omits that job. A readback with the wrong generation, revision or current policy is rejected. Server acceptance commits a timestamped receipt. A poll response carries a five-second acceptance and execution lease; the worker checks the expiry and then uses a local monotonic deadline. Loss of acknowledgement or local protection clears its dummy workset. A local timeout alone does not authorize another site to reuse the job. The last dashboard acknowledgement records a past observation.

A gateway runs one serialized poll/apply/report loop. Its per-pod boot session is authenticated at the service. The reference model in `verification/ownership.js` exhaustively explores an abstraction containing one job, two honest gateways and one durable authority, with arbitrary order of grant, application, local trip, review and readback. Loss can delay a transition indefinitely. The model assumes fenced revision delivery, intact stable storage and one worker per identity. It establishes neither liveness nor a formal refinement of all JavaScript, SQLite, transport and timer behavior. Runtime tests exercise several of those assumptions separately.
