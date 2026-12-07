# V6.2 isolated edge/NOC package

This package runs the new signed reporting path and the V5-backed CPU dispatcher
in separate edge and NOC processes. It adds packaging beside V6/V6.1; the older
fixtures remain available.

**Current evidence, 8 December 2026: verified in simulation and in an authorized
isolated Kubernetes cluster.** The fixture image was built and executed on one
kind node with Kubernetes 1.35.8, Calico 3.33.1 and Node 24.22.3. The
[independent review](../../evidence/snow-v62/accepted-20261208/independent-review/cluster-47942842366-evidence-review.md)
records the actual result and its limits. The run covers synthetic CPU work,
signed reporting, network isolation and persistent fixture state. Hardware,
multi-host availability and production acceptance remain open. Use the cluster
procedure only in a dedicated, authorized disposable environment.

## What actually runs

| Location | Runtime |
|---|---|
| NOC | `push-sync.startNoc`, pre-pinned source origin/report keys, `workload-bridge.openCoordinator`, durable exclusive reservations and a pinned TLS 1.3 protocol adapter. |
| XS edge | Durable `push-sync.openEdge` model/outbox, its cloned model passed directly to `createLocalEdge`, real `createWorker`/`createComputeExecutor` CPU execution, and an internal loopback client adapter. |
| Second P40 edge | The same process with its independent identity, volume and 21-server profile. It starts at zero replicas so the first phase contains one XS and one NOC. |

The two jobs are fictional: `J-KUBE-MOVE` is portable between the two EEA fixture
sites; `J-KUBE-PIN` stays at XS. Execution is a synthetic CPU matrix computation,
not GPU processing, transfer of a tenant dataset or a real checkpoint.

## Transport and authority

The original reporting and workload APIs keep their `127.0.0.1` restrictions.
Each edge's client adapter listens only on its own loopback interface. It sends
only to the fixed service
`snow-v62-noc.snow-v62-fixture.svc.cluster.local:8443`. A separate explicit
`LOOPBACK_TEST` configuration permits only `127.0.0.1` for the process test.

The NOC network listener accepts four existing signed protocol routes:
`POST /report`, `POST /bridge/observation`, `GET /api/dispatch`, and
`POST /api/result`. TLS 1.3, the fixture CA and exact leaf fingerprints identify
both sides. The adapter binds an edge certificate to its source pod or bridge
bearer. Original Ed25519 signatures, bodies and workload revisions reach the
existing APIs unchanged. Workload responses are carried over the authenticated
TLS channel back to the trusted loopback client.

There is **no cluster-reachable edge listener, status endpoint, safety-reset
route or general proxy**. The edge headless Services provide governing names for
the StatefulSets; their declared service port has no edge listener and no
NetworkPolicy permits edge ingress. Status is read using `kubectl exec` from a
local status file. Exercise events and desired job moves use local IPC in tests
or a single atomically published file in the pod. They are never exposed by the
network adapter. No command acts on physical hardware.

Source origins are provisioned before startup and pinned at the NOC. An invalid
UUID or a different origin on reopening the edge database is rejected. The
read-only `modelState()` accessor returns a clone, avoiding divergent reporting
and worker model copies. A SQLite exclusive owner lock rejects concurrent local
processes on the same state directory.

## Offline and replacement behavior

During a transport cut, the local plant model, safety decisions and bounded
reporting outbox continue. **NOC-leased CPU work stops conservatively on transport
or lease loss.** This package does not promise continuous offline CPU execution.
The NOC keeps possible ownership until the current authenticated source worker
stops and acknowledges its current workset revision.

A NOC replacement retains its reporting projection and workload reservations on
its volume. Both the local process test and executed cluster exercise check
those values while the edge remains
unreachable, so a fresh database cannot pass by reconstructing them from a
reachable source. The same still-running edge can subsequently reconnect and
renew its fenced workset.

A replaced edge retains its reporting origin/model/outbox but receives a **new
CPU-worker boot**. If the previous worker might own work, the coordinator denies
the new boot. Telemetry can reconnect while CPU execution remains blocked. There
is no automatic release, timeout-based ownership transfer or emergency reset.
Recovery of that old-owner fence requires an authorized previous-owner release
or a separately specified and verified fencing protocol; that capability remains
open. Deleting the coordinator database is not a recovery procedure.

The outbox retains at most 128 rows, each page at most eight rows, and evictions
are exposed as history gaps. TLS bodies are limited to 512 KiB; the existing
workload endpoint retains its smaller body limit. Network and request deadlines
are bounded. The default simulator advances one second per one-second cycle;
this timing is not physical plant timing. The packaged NOC's three-second
freshness limit is an exercise policy. Long outages can exhaust the retained
history and must not be reported as a complete reconnect history.

## Executed isolated cluster evidence

[GitHub run 47942842366](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/47942842366),
cluster job `147060528066`, passed on 8 December 2026 Helsinki time. Its paired
software job passed **43 commands, 0 failed, 0 blocked** on the same clean tested
PR merge commit `1881911b60a15efc381a5fbc44b9ec186b601cf5`, exact source tree
`f40ebfc23ffb17b81347b8a266f8a2f5351fd379`. The retained
[CI result](../../evidence/snow-v62/accepted-20261208/cluster/ci-result.json),
[acceptance log](../../evidence/snow-v62/accepted-20261208/cluster/acceptance/run.log),
[raw job log](../../evidence/snow-v62/accepted-20261208/independent-review/v62-cluster-147060528066.log)
and [combined matrix](../../evidence/snow-v62/accepted-20261208/source-to-test-matrix.md)
record the execution and its exact scope. Independent review recomputed all
41 recorded evidence-file hashes and all 730 source hashes against the tested
Git tree; the checkout was clean and unchanged.

| Check | Observed result |
|---|---|
| Image, CNI and storage | The pinned fixture image was built and loaded; Calico, CoreDNS and storage became ready. Three fixture pods ended Running/Ready with separate Bound PVCs on one kind node. |
| One XS and one NOC | Signed reporting and two actual synthetic CPU jobs ran before the second site started. Four initial adapter failures were retained; the pending observation and then current state were accepted before the first workset offer. |
| Actual NetworkPolicy cut | The worker timed out and stopped; the NOC marked its last observation stale. Local ash state and queued reports progressed while modeled transport still said `FIBRE`. |
| NOC replacement while disconnected | A new Pod/process with zero accepted adapter requests retained the exact source origin, cursor, history, snapshot, receipt timestamp and workload reservations before reconnect. |
| Second P40 and portable work | Source release at audit sequence 50 preceded the destination offer at sequence 52. P40 produced a 32,768-multiply-accumulate CPU result; pinned work remained at XS. |
| Cold XS replacement | Telemetry retained its origin and ash state; its acknowledged cursor advanced from 22 to 25. The new worker boot remained `OBSERVATION_REJECTED_409`, without an active CPU lease or completed job. |

The [independent review](../../evidence/snow-v62/accepted-20261208/independent-review/cluster-47942842366-evidence-review.md)
links these conclusions to the original snapshots. It retains one canceled
readiness probe on the deliberately deleted XS Pod; the replacement was Ready.
The [privacy review](../../evidence/snow-v62/accepted-20261208/independent-review/cluster-47942842366-privacy-review.json)
checks the 42-file cluster artifact. Credential files, Secret values, kubeconfig
and state databases are excluded.

The paired [Chromium report log](../../evidence/snow-v62/accepted-20261208/software/viewer-browser.log)
passed at 390 px and 1440 px with no document/body overflow, external requests or
browser errors; all three browser entrypoints passed. Those are rendering checks,
not operator or accessibility acceptance. See the [publication results](../../docs/snow-v62-publication-results.md).

**Historical boundary:** initial local process/syntax evidence and earlier CI
runs remain unchanged under their original paths. The current combined result
uses the successful pair from one tested commit/tree; an older cluster pass does
not replace a failed software result or a later source revision.

## Reproduce the local process acceptance

Requirements: Node 24 with built-in SQLite and OpenSSL. No package installation,
image build, download, external service or cluster is needed.

```bash
node --no-warnings tests/snow-v62-deployment.js
bash -n deploy/snow-v62/check-cluster.sh
```

The test launches independent NOC/XS/P40 OS processes, checks actual CPU receipts,
cap-link-induced local stopping, transport loss, offline ash observation,
NOC SIGKILL and disk retention while the edge is blocked, reconnect, portable
transfer after source readback, pinned-job denial and a cold-edge ownership
fence. It also checks malformed source origins, cloned model isolation, TLS
identity/pinning, absent reset routes and manifest isolation properties.
Manifest checks are source checks, not proof that a Kubernetes CNI, scheduler,
volume or probe works.

## Prepare a disposable cluster exercise

The guarded acceptance procedure below was executed by the
[dedicated workflow](../../.github/workflows/snow-v62.yml), using the
[disposable CI setup](../../scripts/snow-v62-ci-cluster.sh). These manual commands
reproduce the fixture in another authorized disposable environment. The context
must refer to a dedicated exercise cluster; the name prefix is an additional
guard, not proof of authorization.

The environment needs a NetworkPolicy-enforcing CNI, the documented kube-system
DNS labels, a default StorageClass with POSIX file locking and SQLite-compatible
storage, and the fixture image already loaded. The package requests one 1-GiB
volume per active StatefulSet. It has no Kubernetes API credentials, host mounts,
host networking, privileged capability, public ingress or load balancer.

Generate fresh private credentials **outside the checkout**:

```bash
node runtime/snow-v6/deployment-config.js /absolute/private/new-snow-v62-keys
```

This creates separate role configuration files and `secrets.json` with restrictive
local permissions. TLS certificates are ephemeral and expire after one day.
Never commit these outputs, put them in the image, reuse them for production or
replace credentials under an existing state volume without an approved migration.
Changing identity or origin causes the durable state checks to fail closed.

If an authorized local image-building environment already has the base image,
the following avoids downloading a base or accessing the network during build:

```bash
docker image inspect node:24.22.3-bookworm-slim
docker build --pull=false --network=none -f deploy/snow-v62/Dockerfile -t snow-v62:local .
```

Stop if the base image is unavailable. Loading the resulting image into the
authorized cluster is a separate operator step. The manifests use
`imagePullPolicy: Never`.

Then run the explicit guarded acceptance procedure:

```bash
bash deploy/snow-v62/check-cluster.sh kind-snow-v62-exercise /absolute/private/new-snow-v62-keys/secrets.json /absolute/private/new-snow-v62-cluster-evidence
```

The script requires a fresh namespace, starts only NOC/XS first, cuts the actual
NetworkPolicy path, checks CPU stop and stale NOC data, replaces the NOC while the
edge is still unreachable, reconnects, starts P40, moves only portable work and
checks a replacement edge stays fenced from old ownership. It retains the
namespace, volumes and status for review. It does not erase existing namespaces
or automatically clean up the exercise.

The third argument must be a new private directory under an existing parent.
It retains the stdout/error log, exact kubectl commands and exit codes, runtime
versions, applied non-secret manifest, all before/after status snapshots, final
resource inventory (including pod image IDs), the exact acceptance script and
its SHA-256, server version and `result.json`, including on a failed run. No Secret or
credential file is copied into that evidence directory. Keep both the evidence
and cluster state available until the result has been reviewed.

## Local inspection and explicit fixture actions

```bash
kubectl --context kind-snow-v62-exercise -n snow-v62-fixture exec snow-v62-noc-0 -- node runtime/snow-v6/deployment-process.js status /state
kubectl --context kind-snow-v62-exercise -n snow-v62-fixture exec snow-v62-xs-0 -- node runtime/snow-v6/deployment-process.js status /state
```

Status distinguishes model job readiness from actual worker execution and labels
the latter as synthetic CPU work. File commands have a result ID in `lastCommand`.
They are local exercise input, not a durable control-command queue: a process
failure during command consumption can leave the outcome unknown. Inspect state
before retrying. The reporting outbox and coordinator ownership remain durable
independently.

## Remaining acceptance gates

The retained run establishes image build, CNI traffic isolation, DNS, credential
projection, persistent fixture state and pod replacement on one kind node. It
does not establish multi-host storage/failover or geographic availability.
Cold-edge previous-owner recovery still needs the explicit, authorized fencing
protocol described above. Production identity management, router/switch/BMC
provisioning, actual WAN carriers, physical sensor/actuator behavior, GPU work,
tenant checkpoint transfer and all original physical field gates remain outside
this package's demonstrated scope. The separate same-source browser smoke runs
also passed, while operator and accessibility acceptance remain open.
