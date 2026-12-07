# Independent review: actual V6.2 isolated cluster acceptance

**Result: verified in an isolated cluster within the fixture scope below.**
The cluster job passed; this result does not imply that the separate full
regression/browser job passed.

GitHub run 47937458882, job 147041801216 and artifact 16111584235 executed the
candidate published at `66ace2355ccba6e77eee98cbb4abebb9b561a574`. GitHub checked
out the PR merge commit `536f0d5619f8fd0b67b827fb247b42000fa4299c`, whose exact
tree is `4a8f74d34e7b38c07fcaa791b47caf8672af4263`.

## Integrity and scope

The reviewer independently recomputed the downloaded ZIP's SHA-256, all 41
hashes listed in `ci-result.json`, and all 504 source hashes from that exact Git
tree. The artifact has 42 files including its manifest. The source checkout was
clean and unchanged. Both the acceptance script and CI wrapper recorded exit 0.

The image was actually built and loaded into kind. Its Docker image configuration
digest is `sha256:5e90f60549c2ec2dca66c80b44385f02753af69d6febf64b97ca8844278f2e75`.
The Docker configuration digest and containerd's resolved manifest digest
identify different objects; the review does not conflate them. Build/load
commands, the image's source revision label, `imagePullPolicy: Never`, and final
pod image IDs are retained.

This run used one kind node, Kubernetes 1.35.8, Calico 3.33.1 and Node 24.22.3.
Calico, CoreDNS and the local-path provisioner reached readiness. The three
fixture pods ended Running/Ready; all three 1-GiB claims were Bound.

## Recomputed observations

| Check | Actual retained result |
|---|---|
| Initial XS/NOC path | Signed reports reached the NOC and the XS worker completed two synthetic CPU jobs. |
| Actual traffic cut | Removing the WAN policy label produced a request timeout, an empty CPU lease, queued reports and `STALE_OBSERVATION` at the NOC. The simulated transport still said `FIBRE`, so the exercise did not substitute a simulator WAN flag for the actual Kubernetes cut. |
| Offline local state | Local ash state became true and two reporting rows were queued while traffic was blocked. |
| NOC replacement | The process and Pod UID changed. Origin, cursor, head, saved history, snapshot, receipt timestamp and ownership reservations matched exactly while the source remained unreachable. |
| Reconnect | The same live edge reconnected, the NOC received ash state and both CPU jobs resumed under the retained ownership. |
| Second P40 site | Its reports showed the 21-server profile. Source release was accepted at audit sequence 48; the destination offer followed at sequence 50. The source history recorded no active CPU lease at acknowledgment. |
| Actual destination work | `J-KUBE-MOVE` produced 32,768 multiply-accumulates and a recorded digest at P40. Final reservations contain portable work only at P40 and pinned work only at XS. |
| Cold edge replacement | A new Pod/process boot retained its telemetry origin and ash state. A signed report was acknowledged and the cursor advanced 19→20. CPU work stayed blocked with `OBSERVATION_REJECTED_409`, no active lease and zero completed jobs. |

One readiness probe on the old XS Pod was canceled at 22:48:05 UTC, the same
second as its deliberate deletion. That warning remains in the raw Kubernetes
events and review JSON; the replacement Pod was independently Ready. This is a
review of that warning's timing, not its deletion from evidence.

## Limits that remain open

- One-node kind does not establish multi-host or geographic availability, node
  loss recovery, actual carrier switching or production readiness.
- The jobs are real synthetic CPU calculations. No GPU work, tenant dataset or
  real checkpoint transfer was performed.
- During isolation the local plant model and outbox continue; NOC-leased CPU
  work stops conservatively.
- The cold-edge ownership fence remains held. A verified previous-owner
  recovery protocol is still required; telemetry reconnect is not that protocol.
- Hardware, vendor mappings, actuator timing, physical protections, production
  identity provisioning and qualified field acceptance remain open.

The independent privacy review lists all 42 artifact files as safe fixture
evidence. No Secret objects/values, actual private keys, kubeconfig or persistent
state databases are included. Generated exercise IDs and public Calico source
remain visible.

## Review artifacts

- `cluster-47937458882-evidence-review.json`: structured results and limitations.
- `cluster-47937458882-evidence-review.log`: successful independent recomputation.
- `review-cluster-47937458882.js`: the artifact-review assertions; it never runs
  or emulates Kubernetes.
- `cluster-47937458882-privacy-review.json`: the separate privacy inventory.

Run URL:
https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/47937458882

Artifact ZIP SHA-256:
`8257aca9675850dc0e5977fb244208ff575be9e0200b7d83b00542b20bd5315d`.
