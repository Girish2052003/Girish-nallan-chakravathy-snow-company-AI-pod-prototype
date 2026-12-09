# Prove a job has only one owner during an outage

This test answers a question a dashboard alone cannot settle. If the XS stops answering, can another pod wrongly start the same job? The test takes one worker offline while the control room and the 40 ft pod keep running.

## Run and read the full cluster test

1. Follow the [main test instructions](../../README.md) to start the checks on GitHub. Open the [three-node workflow](../../.github/workflows/snow-v64-cluster.yml) to see how this test runs.
2. In its saved results, find the node and pod placement. XS, P40 and the network operations centre (NOC) each run on a different Kubernetes node. A node is a machine as seen by Kubernetes. Here all three are virtual nodes on one GitHub runner. Each service also has separate storage.
3. Watch the XS heartbeat go unknown when the test pauses its node. The other two stay ready. P40's position in the list of signed reports keeps moving. The centre must keep both XS jobs reserved, even after its permission to run them expires. Any early job grant or CPU run fails this check.
4. When XS comes back, find its stop receipt **before** the grant to P40. P40 must produce the matching CPU result. Replacing the XS process must restore its reporting identity from disk. Its newly started worker must be refused while the old worker still owns the job tied to XS.

The result includes the order of these events, matched result fingerprints, refusal on fresh startup, versions and source file fingerprints. The test reuses the same Node image, Kubernetes version, Calico network rules and signed TLS connections as the [single-node test](../snow-v62/README.md).

## Repeat the local part

Use Node 24, OpenSSL and a POSIX host such as Linux. Run this check from the project folder.

```sh
node --no-warnings tests/snow-v64-node-loss.js
```

This smaller test uses three actual processes, TLS, SQLite and real CPU work. Two deliberately bad results must fail the checks. One grants a job too early. The other omits a stop receipt. The cluster run above adds a real Kubernetes node pause. Both exercises share one physical host and clock. Separate hosts, geographic outages, shared storage recovery, GPU checkpoints, production keys and permission to release an unreachable owner still need separate tests.
