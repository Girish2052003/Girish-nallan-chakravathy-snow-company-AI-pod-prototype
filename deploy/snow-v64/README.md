# Three-node workload ownership exercise

The fixture runs the repository's NOC, XS and P40 StatefulSets with separate local-path volumes. It pins the three services to three different kind nodes on one disposable GitHub runner. It uses the same pinned Node image, Kubernetes version, Calico policy, TLS peers, signed reporting and CPU worker as the original one-node exercise.

Start with one reporting XS and one NOC. The check scales up P40, records its acknowledged source and both workers' placement, then pauses the verified XS kind node. Kubernetes must report its heartbeat as unknown while the other two nodes stay ready. P40 must keep sending fresh observations while a placement request waits beyond the fixture's CPU lease. The NOC must keep both XS reservations. Any destination grant or CPU execution during that interval fails the check.

After the node resumes, the original XS process must report its stop before P40 receives the portable job and reproduces the source's CPU result. The subsequent XS pod replacement must recover its telemetry identity from its volume. Its new CPU boot must receive a denial while the old pinned reservation remains recorded.

The [workflow](../../.github/workflows/snow-v64-cluster.yml) runs the OS-process regression and the isolated cluster exercise. Its artifact contains node and pod placement, heartbeat status during the suspension, cursor movement, exact ordered transfer events, matching workload digest, cold-boot denial, fixture versions and source hashes. A local process replay is available with Node 24, OpenSSL and a POSIX host:

```sh
node --no-warnings tests/snow-v64-node-loss.js
```

The local regression uses three real processes, TLS, SQLite and real CPU work. Two negative evidence controls require the acceptance checks to reject an invented early grant and a missing source readback. The cluster exercise requires three real logical Kubernetes nodes. Both fixtures share a single underlying host and clock. Physical host-loss recovery, geographic failure domains, shared-storage failover, GPU checkpoints, production key custody and any policy for releasing an unreachable previous owner remain separate acceptance items.
