# Run a pod and its control room as separate programs

This test puts a local controller (edge) at an XS pod and a control room (NOC) in separate processes. A second site starts later. It shows what happens to a report or job when the link, the control room or a worker stops. Start in the main project folder.

## 1. Run the test on your own computer

Install Node 24 with built-in SQLite and OpenSSL. Run both commands. This local test needs no package install, download, account, image build or cluster.

```bash
node --no-warnings tests/snow-v62-deployment.js
bash -n deploy/snow-v62/check-cluster.sh
```

The first command launches the NOC, XS and P40, runs small CPU jobs and checks their receipts. Watch for the local stop when a cap link fails, the lost connection, the ash reading while offline and the control room restart while the pod is still cut off. The test reconnects the pod, checks release before moving a portable job and tries to restart a worker whose old copy might still own work. It also checks device IDs, separate model copies, certificate matching and blocked remote reset routes. The second command checks the cluster script’s shell syntax. Run the separate cluster exercise below to check real Kubernetes networking, storage and restarts.

| Part | Its job |
|---|---|
| NOC | Checks the sender and report key with `push-sync.startNoc`. Saves job reservations with `workload-bridge.openCoordinator`. The network link uses TLS 1.3. |
| XS | Saves the local model and waiting reports with `push-sync.openEdge`. The worker gets a copy of that model via `createLocalEdge`. `createWorker` and `createComputeExecutor` do real CPU calculations using demo data. |
| P40 | Starts later with its own identity, disk and 21-server profile. Before it starts, there is one XS and one NOC. |

The portable test job `J-KUBE-MOVE` can move between the two demo EEA sites. `J-KUBE-PIN` belongs at XS. Both do matrix maths on a CPU. GPU work, customer data and a real saved customer job need their own tests.

## 2. Know what you should see when the link breaks

- The pod keeps sampling, checking local safety and saving reports. Jobs that depend on the NOC’s permission stop when the link or permission expires. The NOC holds the job reservation until the original worker confirms its current list and releases the job.
- Replace the NOC while the pod is still cut off. The replacement must show the saved reports and job reservations before it can receive anything from that pod. The original, still-running worker can then reconnect.
- Replace the pod process. Its disk keeps the reporting identity, model and outbox. Its worker gets a new boot ID. If the old worker might own a job, the centre blocks the new worker, even when it accepts sensor reports. Release needs a confirmed answer from the previous owner or a separately approved and tested recovery mechanism.
- This package keeps up to 128 waiting report records and sends at most eight in a page. When it drops old records it reports the gap. A TLS message can be up to 512 KiB. Work requests have a smaller limit. Network requests time out. The model advances one second per one-second cycle by default. This demo marks a report old after three seconds. These are test settings.

## 3. Run the isolated cluster test

The simplest way to review a completed cluster run is the [saved 8 December result](#what-the-8-december-run-showed). For a new run, the [dedicated GitHub workflow](../../.github/workflows/snow-v62.yml) uses the [disposable setup script](../../scripts/snow-v62-ci-cluster.sh). To repeat it manually, use a dedicated disposable cluster where you have permission to change network rules and replace pods. The context name alone cannot establish that permission.

The cluster needs networking that enforces Kubernetes NetworkPolicy, the documented DNS labels in `kube-system`, and a default storage class with file locking that works with SQLite. Each active StatefulSet requests one 1-GiB disk. The package uses private internal links. The pods run without host mounts, host networking, elevated privileges or Kubernetes API credentials.

1. Make a new private folder of credentials outside this checkout.

```bash
node runtime/snow-v6/deployment-config.js /absolute/private/new-snow-v62-keys
```

The command creates private role settings and `secrets.json`. Its test certificates last one day. Keep these files outside Git and the image. Existing disks expect their original keys and source IDs. Changing them requires an agreed migration.

2. Check for the base image and build the fixture. The build below uses an already installed base and stays offline.

```bash
docker image inspect node:24.22.3-bookworm-slim
docker build --pull=false --network=none -f deploy/snow-v62/Dockerfile -t snow-v62:local .
```

The base must be present for this build. Load the resulting image into the disposable cluster before continuing. The manifests set `imagePullPolicy: Never`.

3. Give the check the cluster context, credentials file and a new private evidence folder under an existing parent.

```bash
bash deploy/snow-v62/check-cluster.sh kind-snow-v62-exercise /absolute/private/new-snow-v62-keys/secrets.json /absolute/private/new-snow-v62-cluster-evidence
```

The check requires a fresh namespace. It starts the NOC and XS, cuts the actual network path, checks CPU stop and stale readings, and replaces the NOC while the site is cut off. Then it reconnects the site, starts the P40, moves eligible work, and tests the replacement worker. It keeps the namespace, disks and output so you can inspect the result.

The new evidence folder holds the log, exact kubectl commands and exit codes, software versions, applied public manifest, before/after status, final resources and image IDs, script and SHA-256, server version and `result.json`. Failed runs also keep evidence. Credential files and Kubernetes Secret values stay outside that folder.

4. Inspect the two local status files.

```bash
kubectl --context kind-snow-v62-exercise -n snow-v62-fixture exec snow-v62-noc-0 -- node runtime/snow-v6/deployment-process.js status /state
kubectl --context kind-snow-v62-exercise -n snow-v62-fixture exec snow-v62-xs-0 -- node runtime/snow-v6/deployment-process.js status /state
```

Compare jobs the model says are eligible with jobs the CPU worker actually ran. For a local exercise command, `lastCommand` gives its result ID. If the process crashes while handling that file, check the state before trying again. Saved reports and job ownership have their own durable records.

## How identity and network access work

The reporting and work APIs listen only on `127.0.0.1`. The pod’s local adapter calls the fixed NOC service at `snow-v62-noc.snow-v62-fixture.svc.cluster.local:8443`. The separate `LOOPBACK_TEST` setting uses only `127.0.0.1` for the process test.

The NOC network listener accepts `POST /report`, `POST /bridge/observation`, `GET /api/dispatch` and `POST /api/result`. Each end checks the trusted certificate issuer and exact certificate fingerprint. The adapter links each certificate to the right pod or bridge credential. It forwards the signed Ed25519 report, body and work revision. Replies come back over the same protected TLS 1.3 link.

The edge Services give stable names to the StatefulSets. Edge pods do not listen on the declared Service port. The network policy blocks incoming connections to them. To inspect status, use the local file through the `kubectl exec` commands above. Exercises and job moves use local process messages or a file published in one step inside the pod. No hardware action or safety reset is available over the network.

Before startup the NOC registers the permitted IDs of the senders. A bad UUID or changed source identity on a saved pod disk is rejected. The read-only `modelState()` gives a copy. SQLite permits only one process to own that state folder at a time.

## What the 8 December run showed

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
Git tree. The checkout was clean and unchanged.

| Check in the 8 December run | Saved result for that exact version |
|---|---|
| Image, CNI and storage | The pinned fixture image was built and loaded. Calico, CoreDNS and storage became ready. Three fixture pods ended Running/Ready with separate Bound PVCs on one kind node. |
| One XS and one NOC | Signed reporting and two actual synthetic CPU jobs ran before the second site started. The logs kept four initial connection failures. The NOC accepted the waiting report and then the current state before it offered any jobs. |
| Actual NetworkPolicy cut | The worker timed out and stopped. The NOC marked its last observation stale. Local ash state and queued reports progressed while modeled transport still said `FIBRE`. |
| NOC replacement while disconnected | A new Pod/process with zero accepted adapter requests retained the exact source origin, cursor, history, snapshot, receipt timestamp and workload reservations before reconnect. |
| Second P40 and portable work | Source release at audit sequence 50 preceded the destination offer at sequence 52. P40 produced a 32,768-multiply-accumulate CPU result. Pinned work remained at XS. |
| Cold XS replacement | Telemetry retained its origin and ash state. Its last confirmed record advanced from 22 to 25. The new worker boot remained `OBSERVATION_REJECTED_409`, without an active CPU lease or completed job. |

The [independent review](../../evidence/snow-v62/accepted-20261208/independent-review/cluster-47942842366-evidence-review.md)
links these conclusions to the original snapshots. It retains one canceled
readiness probe on the deliberately deleted XS pod. The replacement was Ready.
The [privacy review](../../evidence/snow-v62/accepted-20261208/independent-review/cluster-47942842366-privacy-review.json)
checks the 42-file cluster artifact. Credential files, Secret values, kubeconfig
and state databases are excluded.

The paired [Chromium report log](../../evidence/snow-v62/accepted-20261208/software/viewer-browser.log)
passed at 390 px and 1440 px with no document/body overflow, external requests or
browser errors. All three browser entrypoints passed. This checks whether the pages display. Operator and accessibility reviews have their own acceptance steps. See the [publication results](../../docs/snow-v62-publication-results.md).

This result belongs to that one commit. Use today’s process and cluster checks to review a later version.

## What still needs a site or a larger test

The 8 December exercise ran on one kind node with Kubernetes 1.35.8, Calico 3.33.1 and Node 24.22.3. It checked the image, network policy, DNS, access to credentials, saved local state and pod replacement. Running across several physical machines needs separate storage and failover tests. The older-worker release needs its own authorized recovery protocol. Production identity, routers, switches, server management hardware, carriers, physical sensors and controls, GPU work and customer checkpoint moves each need independent evidence. [Current acceptance guide](../../docs/snow-v64-acceptance.md)
