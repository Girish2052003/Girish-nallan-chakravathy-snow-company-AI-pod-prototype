# Volcanic advisories and the fleet exercise

Two independent paths answer different questions in the control room. The advisory panel shows what the source has published and when it was last reachable. The volcanic exercise demonstrates what the scheduler does when **fictional sites and their shared risk group** are declared affected. A farm's coordinates, the source's impact area and an authorized site decision would be needed to connect these paths in a pilot.

## Reproduce the demonstration

```sh
node runtime/hazards.js
node --test tests/hazards.test.js tests/exposure.js tests/warnings.test.js
```

The default replay has one synthetic VALS level 2 and one synthetic yellow VONA for the invented system `DEMO`. Their fixed clock and `exercise: true` flag make the demonstration reproducible. The data come from this repository. An operational warning cannot be inferred from these fixtures.

For a read-only online check, run `node runtime/hazards.js --live`. This uses Node's built-in HTTPS client and prints JSON. A partial or unavailable live response produces exit code 1. The local fleet runtime accepts `--live-hazards` to enable the same reader. It exposes `advisories` in `GET /api/fleet`. Live mode polls at startup and every five minutes, even with the dashboard closed. The loopback `POST /api/advisories/refresh` endpoint requests an additional refresh subject to the shared minimum interval. Enabling a live source leaves all farm assets and workload scenarios simulated.

## Official source contract

The reader uses the two official list endpoints, requests JSON, and pins the `x-vi-api-version` header to `2026-06-04`. The source permits attribution under CC BY 4.0. Live output attributes the Icelandic Meteorological Office and links to the provider's original notice. The panel summarizes the listed fields and retains one latest-issued notice per volcanic system per stream. Consult the full notice and its maps for interpretation. [IMO Volcanoes API](https://api.vedur.is/volcanoes/) · [Machine-readable specification](https://api.vedur.is/volcanoes/openapi.json) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

| Stream | Input from the official listing | Operator interpretation |
| --- | --- | --- |
| `GET /volcanoes/vals` on `api.vedur.is` | `id`, `volcano_code`, `published_at`, `alert_level_info.level` | Levels 0–3 describe volcano activity relevant to potential hazards on the ground. Levels can jump. Level 0 can coexist with local hazards. |
| `GET /volcanoes/vona` on `api.vedur.is` | `id`, `volcano_code`, `published_at`, `notice_number`, `aviation_color.code` | Notices for aviation. An aviation color and ground level can differ for the same system. |

The parser reads the required fields used in the summary, accepts additional fields, checks issue times and preserves each original notice URL. Detail endpoints `/vals/{id}` and `/vona/{id}` remain available through those links. The software does not download hazard-zone polygons, instructions, translations or the full message text. [IMO explanation of VALS and aviation color codes](https://en.vedur.is/earthquakes-and-volcanism/volcanoes/volcano-alert-level-system/)

## Reading the evidence

| Field or condition | Meaning |
| --- | --- |
| `publishedAt` | IMO issuance time, or fictional issuance time in replay. A long-standing advisory can legitimately have an old issue date. |
| Per-stream `checkedAt`, `lastSuccessAt` | When retrieval last completed and when usable evidence last arrived. The fleet-level timestamps show the most recent value across streams. |
| `ok` | A recent retrieval produced usable records. A successful fetch does not certify a site's condition. |
| `partial` | One stream has fresh usable evidence. Inspect the second stream's status before interpreting the panel. |
| `stale` | Cached evidence is visible after a failed refresh, after 30 minutes without successful checking, or after a clock reversal. The 30 minutes is an illustrative monitoring interval, independent of the issuer's notice validity. |
| `unavailable` | The reader has no usable current evidence. Empty lists and malformed data never silently become a green level or a synthetic fallback. |
| `replay` | Both channels are synthetic; fixture timestamps reflect the replay clock. |

The reader makes at most two concurrent fixed-destination requests in a refresh, refuses redirects, caps each response at 8 MiB, and times out after five seconds. Concurrent refreshes share a request pair. It spaces attempts by 30 seconds by default. Equal records are deduplicated. Malformed levels, unknown aviation codes, conflicting equal-time updates, excessive future timestamps, or a snapshot that loses previously known history require review. A failed stream retains its last usable snapshot in memory. A service restart begins with unknown live status. The public connector never substitutes replay data after a failed live check.

## Warning delivery and operator acknowledgement

The central SQLite journal survives normal service restarts. On the first successful retrieval for each product, the journal groups ground level 0 or aviation GREEN records into one baseline summary; other indicators appear individually. All system records remain available in the advisory snapshot. Later new or revised notices, including a return to background, get their own operator item. The journal retains each system’s last-seen notice identity across restarts. The key includes product, volcanic system, provider notice ID, issue time and reported value. Repeated polls of an unchanged product generate no further items. Source outages, stale evidence and recovery generate distinct monitor-status events. Reading public data never sends a warning to a farm or alters a workload decision.

Activating a volcanic, watch, ash, source-outage or road exercise records an operator item and queues a synthetic cabinet notice for each newly affected pod in the same transaction as the activation. Repeating the same active condition creates no second delivery. Every notice carries its origin and audience.

| Operation | Observable result |
|---|---|
| `GET /api/fleet`, field `warnings` | Up to 250 newest journal items with creation, gateway delivery (if applicable) and operator acknowledgement timestamps. |
| `GET /api/warnings?before=<positive ID>` | Next page of older items, in descending ID order. |
| Same-origin `POST /api/warnings/ack` with JSON `{"id":1}` | Records the first local operator acknowledgement durably. Repeated submissions preserve the original timestamp. Acknowledging leaves the exercise, hazard status, workload protection and local latch alone. |
| Authenticated pod telemetry | The receipt supplies up to 32 pending `cabinet_warnings` belonging to this pod. The gateway stores the notice locally. A subsequent frame includes `payload.cabinet_warning_receipts` with its stored notice IDs. The server sets `delivered_at_utc` only after receiving this per-pod readback. |
| Gateway terminal `status XS-04` | Shows the simulated local cabinet inbox. Human receipt or any external emergency message delivery would require separate verification. |

For a demonstration, disconnect XS-04 and activate the severe exercise. Its warning remains queued while the connected southwest liquid pod can report delivery. Reconnect XS-04 and observe its delivery timestamp. Acknowledging the notice leaves both pods in their modeled recovery holds. The standalone browser model has no durable warning journal or communicating gateway cabinets.

## From regional information to a site decision

1. Record the issuing authority, notice and revision, event type, UTC issue/observation/receipt times, effective period, geography and any uncertainty. For a source correction or cancellation, retain its reference to the prior notice. A successful poll and an absence of warnings cannot release a protective hold.
2. For a future field pilot, use authorized farm coordinates and the current assessed impact polygon or applicable authority instruction, including its validity and hazard type. A volcano location or fissure outline is a different geometry. Ash, gas and lava can affect different areas. Include shared fibre routes, grid components and road access in the exposure assessment. If exposure remains unknown, show it to the operator for review. [IMO hazard map and methodology](https://en.vedur.is/volcanoes/fagradalsfjall-eruption/hazard-map/)
3. In the demonstration, the operator injects the severe regional scenario. The simulator latches the affected sites, withholds new assignments, and moves or queues eligible compute. Pinned work can be interrupted. Acknowledgement records operator awareness. Any modeled recovery uses the separate recovery scenario and its preconditions.
4. In field design, an operator would consult the applicable official communications and the site's agreed plan. Local protection and qualified onsite personnel govern equipment. Civil protection operations and public notifications have their own authorities. [Iceland Civil Protection emergency response](https://www.almannavarnir.is/english/general-information/emergency-response/)

### What the fictional footprint actually intersects

The geometry model uses a local Cartesian grid in fictional metres. It includes five pod points and illustrative shared infrastructure for the two southwest pods. A point inside or on the boundary counts as exposed. A route intersecting the polygon anywhere along any segment counts, even if both ends are outside. The model checks simple polygons, including concave boundaries, and rejects invalid rings.

| Exercise | Direct intersection | Consequence in the exercise |
| --- | --- | --- |
| Severe volcanic event | XS-04, feeder S1, the shared road and fibre route A | XS-04 is directly inside. L-05 is outside, yet shares the exposed power feeder. The exercise holds both sites. Both also share the access restriction and have a second fibre path outside the footprint. The northern and eastern pods have no mapped exposure. |
| Road closure only | The shared southwest access road | Modelled technician access to both sites is blocked. An otherwise eligible running job can continue. Restoring road access is one condition needed before inspecting a previously tripped site. |

`advisories.exerciseExposure` shows the severe-event **preview**, whether the reader is replaying notices or reading IMO. Each affected pod lists the intersected asset and whether the dependency concerns power, fibre or access. Previewing a polygon does not activate it. The operator's explicit exercise scenario applies the synthetic policy to simulated pods. Using a real emergency footprint would require an agreed coordinate reference system, validated topology, handling holes and multipart geometries, validity and revision checks, plus local operational approval.

## Evidence and remaining boundaries

Four warning tests cover initial background-summary suppression and elevated notices, plus periodic monitoring, revision deduplication, per-product outages, idempotent acknowledgement, persistent history, queued cabinet delivery and cross-pod rejection. Six advisory tests cover offline provenance, validation and source independence, ingestion errors and conflicting notices, source-cache expiry, resource limits and concurrent refreshes. Six exposure tests cover geometry, direct and indirect effects, road-only access and separation from live advisories. The live read attempted on 29 November 2026 (Helsinki time) timed out for both endpoints in the development environment. The adapter returned `unavailable`, no notices and no fictional replacement. A later independent live run on the same Helsinki date succeeded on both endpoints. It normalized 33 volcanic systems in VALS and 33 in VONA. The [attributed retrieval summary](../evidence/imo-retrieval.json) records UTC times, per-stream results and a hash of the normalized notices. This is one successful retrieval. Ongoing availability, notification timing, field exposure, official map integration, clearance and public message delivery remain open. A pilot also requires a reviewed source-change policy, licensed site information, local commissioning and signed incident responsibilities. These acceptance items belong to R08, R09, R10, R12 and R13 in the master plan.
