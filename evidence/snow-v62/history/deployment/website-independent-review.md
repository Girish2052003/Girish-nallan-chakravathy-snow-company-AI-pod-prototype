# Independent V6.2 deployment review

## Scope and conclusion

Read `deployment-config.js`, `fixture-network.js`, `deployment-process.js`, the additive `push-sync.js` origin/model accessor changes, `tests/snow-v62-deployment.js`, and all four files under `deploy/snow-v62`.

No remaining material defect was identified in this bounded independent review after the fixes below. This is local-process evidence and source inspection. No image was built, no Kubernetes command was executed, and no physical or production connection was used.

## Executed independent checks

From the repository, `node --no-warnings tests/snow-v62-deployment.js` passed independently before and after the reviewed runtime fixes. Raw logs are `website-independent-deployment.log` and `website-independent-deployment-reviewed.log`; the final frozen test rerun is recorded separately as `website-independent-deployment-final.log`.

The test uses actual NOC/XS/P40 child processes, TLS 1.3, Ed25519 signatures, SQLite and CPU worker execution. It covers:

- Durable provisioned source identity and a cloned model accessor that cannot mutate the reporting state.
- Pinned server/client certificates, certificate-to-pod/bearer binding and rejection of an absent reset route, cross-site credentials and a wrong NOC certificate pin.
- Cap-link failure causing actual local CPU termination, conservative transport-loss stopping, continuing local ash state and stale NOC projection.
- NOC SIGKILL and exact durable projection/ownership retention while the edge remains disconnected; reconnect therefore cannot hide an empty NOC database.
- P40 activation after XS/NOC, actual portable CPU transfer after authenticated source stop readback and pinned-job denial.
- Edge SIGKILL preserving telemetry identity/model while a new worker boot remains blocked from the previous possible owner's reservation. No unsafe timeout release is introduced.

`bash -n deploy/snow-v62/check-cluster.sh` returned exit 0. This is syntax validation only. The final script was also read in full after its namespace-read and evidence-retention changes.

## Review findings resolved

1. The original file-command writer wrote directly to the watched `command.json`, permitting a reader to consume a partial write. It now writes a complete same-directory exclusive temporary file, publishes it by no-overwrite hard link and removes the temporary name. Tests cover a complete published command, refusal to replace a pending command and actual file-command use during a transport cut. The command queue remains intentionally non-durable across failure during consumption; the runbook says so.
2. The original `processBoot` contained a PID. It is now a new UUID, with `processId` carrying the PID separately. Persisted telemetry origins and CPU-worker ownership identities remain distinct.
3. Root review corrected namespace existence checking to a standalone `set -e` assignment. A failed namespace read now aborts rather than becoming an empty string that could pass the freshness guard.

## Packaging and acceptance boundaries

- The manifest contains three separate StatefulSets and volumes; NOC/XS begin with one replica and P40 with zero.
- Credentials are separately generated outside the image and mounted as role-specific Secrets. The committed manifest contains no private credentials.
- Containers run without root, privilege escalation, service-account tokens, host mounts or a writable image filesystem. Local state is on the dedicated volume.
- Default-deny policies permit edge-to-NOC TCP8443 and labeled cluster DNS only. No edge ingress rule exists. The unused edge governing-Service port is not a listening edge API.
- The network adapter exposes exactly four signed protocol routes. Local inspection and fixture actions stay in IPC/filesystem/exec paths. No remote reset, physical write or general-purpose proxy route is added.
- A recursive relative-require check found 22 runtime modules in the entrypoint dependency closure, all included by the Dockerfile's runtime/model/engine COPYs. This does not prove that the declared base image is available or builds successfully.
- The new cluster script keeps the source blocked while checking NOC disk persistence, retains before/after state and possible ownership, restores transport, activates the second site and checks the cold-edge fence. It preserves commands/exits, versions, non-secret manifest, exact script/hash, resource JSON and result state. It has not been run against Kubernetes.
- README correctly separates image/CNI/DNS/storage/Secret projection and actual cluster acceptance from the passed local process test. It explicitly states that leased CPU work stops offline and that old-owner recovery needs a separately specified and verified release/fencing protocol.

No additional optional tests or implementation features are proposed. Remaining cluster and field gates require their stated authorized environments and evidence.
