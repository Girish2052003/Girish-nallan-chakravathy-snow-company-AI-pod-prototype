# Snow Nexus V6.1 | recovery and acceptance

Read this version to see what happened when a pod lost its link or restarted. A saved message has a number, so the control room can ask for the next one it needs. For the current end-to-end test, use the [main guide](../README.md).

**Simulation only.** Follows V6 at 8097a48. V5 production-style policies and old demo commands are unchanged. This work does not connect to Snow equipment, modify plant settings, operate a carrier link, or claim production acceptance.

## Closed at the local verification level
- **T01/T09 edge-to-NOC recovery:** separate OS processes with durable SQLite checkpoints. The edge owns its scenario progress and outgoing history. The NOC stores the origin stream ID, cursor and last view atomically. During a modeled WAN loss, the endpoint declines sync; the NOC keeps a visibly stale result while the edge continues. After hard-killing both processes, the persisted queue and cursor recover. Sync resumes by cursor, with no duplicate imported sequence. Queue overflow is reported as an explicit history gap. A replacement origin or rollback is not accepted as a continuation. A stale writer cannot overwrite a newer checkpoint.
- **T07 telemetry provenance:** a Modbus loopback power reading and a representative heat sample share the durable scenario state. Samples can arrive after a new config becomes active without being retagged. An identical sample retry is not counted twice and a conflicting retry is rejected. Tested through a local close/reopen of the checkpoint. The Snow-mapped physical HM-FARM/PCP-01 connection remains unverified.
- **T08 advisory separation:** reuse V5 public-source decoder in the V6 NOC projection, with separate ground (VALS) and aviation (VONA) notices and retained stale status. NOC endpoint uses synthetic replay only. The optional CLI uses a one-shot public fetch when explicitly run with the live switch; no scheduled fetch, site assignment or local actuation. Automated tests inject source replies, including an outage, rather than calling a live provider. Unverified site coordinates/dependencies are never inferred from an advisory.
- **T09 packaging and reproducible acceptance:** new fixture namespace, two StatefulSets, persistent claims, restricted containers and default-deny policies. The manifests validate offline against official Kubernetes v1.34.0 OpenAPI. The opt-in cluster script checks CNI partition, recovery and a replacement edge retaining its disk identity. This environment has no Docker/kubectl/available cluster; actual deployment and CNI execution are not claimed.

## Reproduce the local results
    node tests/snow-v61-recovery.js
    node tests/snow-v61-meters.js
    node tests/snow-v61-advisories.js
    node tests/snow-v6.js
    node tests/snow-v6-placement.js
    node tests/all.js

For a separately authorized disposable cluster with a functioning Kubernetes NetworkPolicy CNI, DNS, a default StorageClass and the fixture image already loaded into the nodes, the artifacts are in deploy/snow-v61. The check script requires an explicit dedicated kind-snow-v61-* context and a fresh namespace. It changes only the test pod label and replaces the fixture edge pod; it does not operate a site or delete the namespace. Use a clean source archive as Docker build context.

## Where evidence stops
- SQLite checkpoints are a bounded simulator store (eight MiB), with per-origin ordering and detectably bounded history. Checksums detect corruption, not an operator deliberately rewriting both bytes and checksum. This is not a distributed replicated database or anti-rollback guarantee when both databases are restored from backups. Cross-site failover and authenticated plant communication are outside this fixture.
- The V6 reference alarm table still has 42 categorized rows, with ten automatically derived, not 42 device-validated detectors. Grouped alarms cannot be promoted just by exercising their labels.
- V6 workload release is a positive modeled stop receipt, not proof of actual GPU shutdown or safe rescheduling on a real site. V6 redfish bench is read-only and the cap is simulated, not a measured ten-second cap application and readback. No hardware writes or remote trip reset were added.
- Production authorization, restricted documents, exact point maps, retention policy, authenticated device integration, remote equipment and independent safety review remain open; see [field gate checklist](snow-v61-field-gates.md).

OpenAPI source: https://raw.githubusercontent.com/kubernetes/kubernetes/v1.34.0/api/openapi-spec/swagger.json
