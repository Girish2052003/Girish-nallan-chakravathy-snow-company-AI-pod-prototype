# Read a volcano notice and test a pod warning

The control room has two ways to look at volcanic activity. The notices panel shows what the Icelandic Meteorological Office (IMO) published and when the reader last reached it. The exercise applies a made-up danger area to demo farms, power lines, fibre and roads. Only the exercise changes these pods or their jobs. A real decision needs a current official impact area, known farm locations and an authorized site decision.

## Try the offline exercise

```sh
node runtime/hazards.js
node --test tests/hazards.test.js tests/exposure.js tests/warnings.test.js
```

The first command prints a made-up ground level 2 notice and a yellow aviation notice for a volcano called `DEMO`. Look for `exercise: true`. The time is fixed so the answer can be checked on every run. The second command checks the feed reader, the map and delivery to the local cabinet.

## Read the official feed

Run `node runtime/hazards.js --live` for one read. It uses Node’s HTTPS client and prints JSON. Exit code 1 means one or both feeds failed. To see the same notices in the control room, start the fleet with `--live-hazards`. Look under `advisories` in `GET /api/fleet`. The reader checks on startup and every five minutes even if the dashboard is closed. `POST /api/advisories/refresh` asks for one extra read after the wait interval. The farms in this mode still use the simulator.

## What the two feeds mean

The reader requests JSON and sends the API version `2026-06-04` in the `x-vi-api-version` header. The panel credits IMO, keeps the newest notice for each volcano in each feed and links to the original. Open the full notice and its maps for the published details. [IMO Volcanoes API](https://api.vedur.is/volcanoes/) · [API field list](https://api.vedur.is/volcanoes/openapi.json) · [CC BY 4.0 licence](https://creativecommons.org/licenses/by/4.0/)

| Stream | Input from the official listing | Operator interpretation |
| --- | --- | --- |
| `GET /volcanoes/vals` on `api.vedur.is` | `id`, `volcano_code`, `published_at`, `alert_level_info.level` | Levels 0–3 describe volcano activity relevant to potential hazards on the ground. Levels can jump. Level 0 can coexist with local hazards. |
| `GET /volcanoes/vona` on `api.vedur.is` | `id`, `volcano_code`, `published_at`, `notice_number`, `aviation_color.code` | Notices for aviation. An aviation color and ground level can differ for the same system. |

The reader checks the fields in the table and the issue time and accepts extra fields. Use the original `/vals/{id}` or `/vona/{id}` link for full text, instructions, translations and hazard maps. The reader only brings the summary fields into this panel. [IMO guide to the two scales](https://en.vedur.is/earthquakes-and-volcanism/volcanoes/volcano-alert-level-system/)

## Read the clock and status together

| Field or condition | Meaning |
| --- | --- |
| `publishedAt` | IMO issuance time, or fictional issuance time in replay. A long-standing advisory can legitimately have an old issue date. |
| Per-stream `checkedAt`, `lastSuccessAt` | When retrieval last completed and when usable evidence last arrived. The fleet-level timestamps show the most recent value across streams. |
| `ok` | A recent retrieval produced usable records. A successful fetch does not certify a site's condition. |
| `partial` | One feed has fresh records. Inspect the other feed’s status beside it. |
| `stale` | Cached evidence is visible after a failed refresh, after 30 minutes without successful checking, or after a clock reversal. The 30 minutes is an illustrative monitoring interval, independent of the issuer's notice validity. |
| `unavailable` | The reader has no usable current evidence. Empty lists and malformed data never silently become a green level or a synthetic fallback. |
| `replay` | Both feeds use made-up notices and the exercise clock. |

Each refresh sends at most two requests, one to each fixed address. The reader refuses redirects, caps each response at 8 MiB and waits up to five seconds. Simultaneous refreshes share requests. By default it waits 30 seconds between attempts. Equal notices are counted once. Invalid levels, unknown colours, conflicting updates with the same time, a time too far ahead, or missing previously known history flag a problem. When one feed fails the reader keeps its last good copy in memory. Restarting starts live status as unknown. A failed real read never switches to demo data.

## Follow a warning from the centre to a pod

The centre saves warning history in SQLite. On the first good read per feed it groups ground level 0 or aviation GREEN into one background summary. Other notices appear separately. All volcanoes still appear in the feed view. Later changes, including a return to background, get their own line. The centre remembers each notice across restarts using its feed, volcano, notice ID, issue time and value. Reading the same notice again adds no new line. A failed feed, old data and renewed service each have a separate status event. Public notices alone never send a farm message or change where a job runs.

A volcanic, watch, ash, feed-outage or road exercise saves the operator event and a local cabinet message for each newly affected pod together. Repeating the same active condition sends it once. Each message identifies where it came from and who should see it.

| Operation | Observable result |
|---|---|
| `GET /api/fleet`, field `warnings` | Up to 250 newest journal items with creation, gateway delivery (if applicable) and operator acknowledgement timestamps. |
| `GET /api/warnings?before=<positive ID>` | Next page of older items, in descending ID order. |
| Same-origin `POST /api/warnings/ack` with JSON `{"id":1}` | Records the first local operator acknowledgement durably. Repeated submissions preserve the original timestamp. Acknowledging leaves the exercise, hazard status, workload protection and local latch alone. |
| Authenticated pod telemetry | The receipt supplies up to 32 pending `cabinet_warnings` belonging to this pod. The gateway stores the notice locally. A subsequent frame includes `payload.cabinet_warning_receipts` with its stored notice IDs. The server sets `delivered_at_utc` only after receiving this per-pod readback. |
| Gateway terminal `status XS-04` | Shows the simulated local cabinet inbox. Human receipt or any external emergency message delivery would require separate verification. |

1. Start the fleet demo. Disconnect XS-04, then activate the severe volcanic exercise.
2. Watch its cabinet warning stay queued. The connected southwest water-cooled pod can report that it received its own copy.
3. Reconnect XS-04. Look for its first delivery time after the gateway sends back the stored notice ID.
4. Mark the warning as seen. Both pods still need separate recovery reviews. The standalone browser exercise runs without a saved warning journal or separate cabinet processes.

## What it takes to use a real map

1. Record the issuing authority, notice and revision, event type, UTC issue/observation/receipt times, effective period, geography and any uncertainty. For a source correction or cancellation, retain its reference to the prior notice. A successful poll and an absence of warnings cannot release a protective hold.
2. For a future field pilot, use authorized farm coordinates and the current assessed impact polygon or applicable authority instruction, including its validity and hazard type. A volcano location or fissure outline is a different geometry. Ash, gas and lava can affect different areas. Include shared fibre routes, grid components and road access in the exposure assessment. If exposure remains unknown, show it to the operator for review. [IMO hazard map and methodology](https://en.vedur.is/volcanoes/fagradalsfjall-eruption/hazard-map/)
3. In the demonstration, the operator injects the severe regional scenario. The simulator latches the affected sites, withholds new assignments, and moves or queues eligible compute. Pinned work can be interrupted. Acknowledgement records operator awareness. Any modeled recovery uses the separate recovery scenario and its preconditions.
4. In field design, an operator would consult the applicable official communications and the site's agreed plan. Local protection and qualified onsite personnel govern equipment. Civil protection operations and public notifications have their own authorities. [Iceland Civil Protection emergency response](https://www.almannavarnir.is/english/general-information/emergency-response/)

### Where the demo map reaches

The demo draws five pod points and shared southwest equipment on a flat map in made-up metres. A point inside or on the line counts as exposed. A route counts when any segment crosses the area, even if both ends are outside. The code checks simple shapes, including shapes with an inward bend, and rejects broken outlines.

| Exercise | Direct intersection | Consequence in the exercise |
| --- | --- | --- |
| Severe volcanic event | XS-04, feeder S1, the shared road and fibre route A | XS-04 is directly inside. L-05 is outside, yet shares the exposed power feeder. The exercise holds both sites. Both also share the access restriction and have a second fibre path outside the footprint. The northern and eastern pods have no mapped exposure. |
| Road closure only | The shared southwest access road | Modelled technician access to both sites is blocked. An otherwise eligible running job can continue. Restoring road access is one condition needed before inspecting a previously tripped site. |

The field `advisories.exerciseExposure` previews the severe exercise on both replay and live-feed screens. For each pod it lists the affected equipment and whether power, fibre or access depends on it. Run the operator exercise to apply this map. A real map needs agreed coordinates, checked connections, support for areas with holes or several parts, the current revision, its dates and local approval.

## What the saved runs show

The warning tests check first notices, revisions, repeated checks, outages, a local operator marking a notice seen, saved history, offline delivery and rejection of a wrong-pod receipt. Feed tests check made-up data, separate feeds, bad or conflicting notices, old saved records, request limits and simultaneous refreshes. Map tests check direct hits, shared equipment, roads and separation from the public feed.

On 29 November 2026 both live requests timed out during one run. The reader reported `unavailable` and showed zero replacement notices. A separate run that day succeeded. Another saved read on 9 December found entries for 33 systems in each feed. These counts describe the returned records. They do not measure eruptions or prove warning delivery. Each receipt records check times and a fingerprint of the normalised records. [29 November receipt](../evidence/imo-retrieval.json) · [9 December receipt](../evidence/snow-v64/imo-retrieval.json)

A pilot still needs measured source availability and timing, a policy for source changes, licensed site geography, a tested link to the current official impact map, site tests, clearance roles and agreed responsibility for public messages. The master plan tracks these under R08, R09, R10, R12 and R13.
