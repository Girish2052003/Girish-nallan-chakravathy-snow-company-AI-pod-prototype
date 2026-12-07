# V6.2 deployment packaging handoff

Status: implementation frozen, 7 December 2026. Scope is an isolated fixture.
No image build, Kubernetes execution, production connection, physical write,
alert transmission, remote safety reset, push or external deployment occurred.

## Exact source changes

New files:

- `runtime/snow-v6/deployment-config.js`: offline ephemeral CA/key generation,
  fixed fixture profiles and jobs, independent private role configurations and
  Kubernetes Secrets output. Generation directly inside the checkout is refused.
- `runtime/snow-v6/fixture-network.js`: pinned TLS 1.3 adapter restricted to the
  fixed fixture NOC service, or explicit local test mode. The edge adapter listens
  only on loopback; the NOC admits exactly the four signed protocol paths.
- `runtime/snow-v6/deployment-process.js`: NOC/edge process entrypoints, single
  SQLite owner lock, actual CPU worker integration, public status snapshots,
  atomic local fixture command publication, and actual process-boot UUIDs.
- `deploy/snow-v62/Dockerfile` and `fixture.json`: separate NOC/XS/P40 StatefulSets,
  durable PVCs, non-root restricted security, separate Secrets, no API token,
  no edge ingress and default-deny policies. Only NOC/XS start initially.
- `deploy/snow-v62/check-cluster.sh`: explicitly guarded manual disposable-cluster
  procedure, retaining status/commands/results/versions/script hashes/resources
  in a caller-specified private evidence directory. No secret file is copied.
- `deploy/snow-v62/README.md`: actual behavior, exact commands, source boundaries,
  offline/ownership semantics and unexecuted cluster gates.
- `tests/snow-v62-deployment.js`: local OS process/TLS/SQLite/CPU and manifest-source
  acceptance. It does not execute the manifests or build an image.

Existing `runtime/snow-v6/push-sync.js` received only two additive API changes:
optional caller-provisioned origin UUID with durable mismatch rejection, and
`modelState()` returning a structured clone. Default random-origin behavior and
all existing loopback restrictions remain. The worker consumes that durable
reporter model directly, avoiding a second model checkpoint that could diverge.

`source-sha256.json` identifies the exact frozen bytes. Root owns final commit,
clean-checkout regression, source matrix and final release manifest.

## Executed evidence

All commands ran locally from the active repository. No container or cluster
result is inferred from them.

| Raw log | Actual result |
|---|---|
| `deployment-first.log` | Initial incomplete test file failed JavaScript parsing because a closing brace was missing. Retained unchanged; no test ran. |
| `deployment-second.log` | Corrected process suite passed, exit 0, 2.343 seconds. |
| `deployment-reviewed.log` | Parent/reviewer changes plus actual stale-age, atomic local command and exclusive-owner checks passed, exit 0, 5.459 seconds. |
| `deployment-final.log` | Final `node --no-warnings tests/snow-v62-deployment.js` passed, exit 0, 5.863 seconds. |
| `cluster-script-syntax.log` | Earlier `bash -n` exit 0; syntax only. |
| `cluster-script-retained-evidence-syntax.log` | Final retained-evidence script `bash -n` exit 0; syntax only. |
| `website-independent-deployment.log`, `website-independent-deployment-reviewed.log` | Independent source reviewer ran the focused process suite; consult exact logs. No cluster claim. |

The final process suite exercises one NOC and one XS before adding P40; actual
signed reporting, actual V5 CPU receipts and stop/readback; cap-link-induced
local stop and recovery; wrong TLS source/bearer and NOC pin rejection; absent
reset route; non-fixture target rejection; NOC observation aging; local ash
while unreachable; NOC SIGKILL and exact retained projection/reservations while
the source remains blocked; reconnect; second-site portable transfer only after
source release; pinned move denial; and new-edge boot ownership fencing.

## Review changes

The independent reviewer found that direct publication of `command.json` could
race its reader. It now writes a complete exclusive temporary file, publishes it
with an atomic no-overwrite hard link, then removes the temporary name. Tests
check complete publication, pending-command refusal and actual file consumption.

The reviewer also noted that PID is not a process boot identity in containers.
Status now uses a fresh UUID for `processBoot` and a separate `processId` field.

Root required durable future cluster evidence and a fail-closed namespace check.
The script now retains its exact inputs/results rather than deleting snapshots;
its initial namespace-read failure exits before any apply. It records server
version and final resource JSON, including image IDs, as well as script/hash.

## Evidence limits and remaining gates

During a transport cut, local simulated plant/safety state and the reporting
outbox continue; actual NOC-leased CPU work stops. This is not continuous offline
CPU execution. The original owner reservation persists until authenticated,
current-revision source readback releases it.

After cold edge replacement, telemetry reconnects with its durable origin and
outbox, but a new CPU boot cannot inherit or release old outstanding work. That
ownership fence is deliberate and tested. An authenticated previous-owner release
or a separately specified and verified recovery/fencing protocol is still needed
to regain such work; no forced-release route exists.

The image is unbuilt and manifests are unexecuted. Authorized isolated-cluster
acceptance must still establish image execution, CNI enforcement, DNS, secret
projection, volume persistence/locking and pod replacement. Real PKI, devices,
WAN carriers, GPU work, tenant checkpoint transfer, physical protections and all
original field gates remain separate obligations.

Fixture TLS credentials are generated outside the repository, expire after one
day and were removed from test temporary directories. The evidence here contains
no private keys, credential JSON, Secrets payload or customer data.
