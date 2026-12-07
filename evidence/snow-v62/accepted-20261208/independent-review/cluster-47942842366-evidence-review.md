# Independent review — corrected V6.2 isolated cluster acceptance

**Result: verified in an isolated cluster, within the fixture scope below.** The corrected candidate passed the complete actual Kubernetes exercise. This review recomputed the evidence and source hashes and checked the retained snapshots and ownership audit independently. It does not imply that another workflow, browser suite, physical device or production deployment passed.

- Run: [47942842366](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/47942842366), cluster job [147060528066](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/47942842366/job/147060528066).
- Artifact: [16114777549](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/47942842366/artifacts/16114777549), ZIP SHA-256 `09ba8c45f8179047c7987114e4c3b33b5c4152145c1b2f66d84d875fc1cc3901`.
- Published candidate: `2e3c2a85bfe2a2a521144cd13eb7e2af717cfd3a`.
- Tested PR merge commit: `1881911b60a15efc381a5fbc44b9ec186b601cf5`; exact tree: `f40ebfc23ffb17b81347b8a266f8a2f5351fd379`.
- Exercise: 2026-12-07 23:18:29–23:19:09 UTC, corresponding to **8 December 2026 in Helsinki**.

## Integrity and actual environment

All **41 recorded artifact hashes** match the retained files; the archive contains those files plus its manifest, 42 files total. All **730 source hashes** were independently recomputed from the exact tested Git tree, without trusting the current working tree. Both the clean-checkout and unchanged-source gates passed. The executed acceptance script and fixture match that inventory.

The tested bridge has SHA-256 `06b02d686c3a16a578d684cdb320a12636ff0e1129165ea785e4b69f0c156f1c`, matching the independently reviewed retry correction. The actual environment contains one kind node, Kubernetes v1.35.8, ready Calico v3.33.1 components and Node v24.22.3. All three fixture pods are Running/Ready and all three separate persistent volume claims are Bound.

The fixture image was built, loaded and exercised. Its revision label equals the tested commit. Docker image configuration digest `sha256:f29986ab84f99efd517eee29c7bb56df9fcde05d4a5560b27ddd60f38b7bd7f2` and the containerd manifest digest recorded by the pods identify different objects; they are not falsely compared as the same digest. The preserved build/load commands and `imagePullPolicy: Never` bind the pods to the local fixture build. The pinned base and kind-node image digests also match their recorded image inspections.

## Startup correction exercised in the cluster

The initial XS status records **four failed adapter requests** before successful work. The NOC audit then records:

| Audit order | Observed event |
|---|---|
| 3 | Retained observation sequence 1, captured at local plant time 1, accepted |
| 4 | New observation sequence 2, captured at current plant time 3, accepted |
| 5 | First workset offered |
| 6 | Current authenticated work readback accepted |

The XS completed two actual synthetic CPU jobs. This directly exercises retry of the pending observation followed by publication of the current state before dispatch. The exact first transport error was not retained, and this cluster run did not deliberately inject an accepted-but-lost acknowledgment. That separate loss case, stale replay and the protection-state race are covered by the focused local regression and independent review evidence.

## Outage, durable recovery and exclusive ownership

The real NetworkPolicy cut stopped communication while the modeled transport remained `FIBRE`. The actual worker reported a timeout and had no active CPU lease. Local ash state still changed, two reporting rows queued and the NOC projection became `STALE_OBSERVATION`.

The NOC was replaced while the edge remained unreachable. The replacement had a new process UUID and **zero accepted adapter requests** when its retained state was captured. Source origin, cursor, chain head, saved records, projected snapshot, original snapshot receipt time and owner reservations match the previous process exactly. The comparison therefore cannot be explained by an empty database repopulating from a connected edge. Reconnection subsequently delivered the local ash state and resumed eligible work on the existing worker boot.

The P40 site reported 21 servers. Source release is recorded at audit sequence **50**, before the P40 workset offer at **52**. The destination performed the synthetic CPU calculation with 32,768 multiply-accumulates and the expected digest. The final reservations are exclusively `J-KUBE-MOVE` at P40 and pinned `J-KUBE-PIN` at XS. The source history confirms actual worker termination before the accepted release readback.

After the XS pod was replaced, telemetry retained its source origin and ash state, and its acknowledged cursor advanced from **22 to 25**. The new CPU boot remained rejected with `OBSERVATION_REJECTED_409`, no active lease and zero completed jobs. Telemetry recovery did not inherit or release the previous CPU owner.

## Retained warning and limits

One readiness probe was canceled on the old XS pod at 23:19:06 UTC, immediately after its deliberate deletion recorded at 23:19:05.930 UTC. Its warning remains in the evidence. The separately created replacement pod is Ready; no warning was removed to obtain a pass.

This verifies the **one-node, isolated Kubernetes fixture**, signed reporting, durable local state, NetworkPolicy outage/reconnect and actual synthetic CPU ownership behavior. It does not verify multi-host or geographic failure, real carrier failover, GPU workloads, tenant data/checkpoint restoration, production PKI/storage/operations, vendor telemetry/actuators or physical protection. NOC-leased CPU work stops during transport loss; local modeled plant state and the reporting outbox continue. Authorized previous-owner recovery after a cold edge restart remains open. Every field-acceptance flag remains false.

The separate privacy review checks whether the artifact is safe to publish. The independent JSON review and reproducible review script retain exact hashes, snapshot assertions, image metadata and warning details.
