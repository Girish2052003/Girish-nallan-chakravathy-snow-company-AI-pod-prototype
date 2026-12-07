# Disposable CI source compatibility review

Review date: 2026-12-07. This is a read-only source and package review, not a cluster execution result.

## Selected official pins

The machine-readable companion records the exact URLs, checksums and observations. kind v0.33.0 publishes the Kubernetes v1.35.8 node image with a digest; Calico v3.33 supports Kubernetes 1.35 among its tested versions. Calico's official kind guide describes disabling the default CNI and using a 192.168.0.0/16 pod subnet. The pinned v3.33.1 manifest has 38 resources; the largest compact JSON resource is 70,197 bytes, below Kubernetes' 262,144-byte annotation limit. Its actual readiness targets are kube-system/calico-node (DaemonSet) and kube-system/calico-kube-controllers (Deployment).

A read-only authenticated public-registry manifest request confirmed the existing Node 24.22.3-bookworm-slim image tag and an amd64 image. No image was built or run by this review. Official kind and kubectl checksum files and the Calico manifest were read; no downloaded binary was executed.

## Setup ordering and meaningful acceptance

Create the dedicated snow-v62-ci cluster with kind's default zero readiness wait, install Calico, and then require node/CNI/CoreDNS/default-storage readiness. kind's v0.33.0 source confirms that its optional create-time wait examines control-plane NodeReady and merely warns on timeout. A pre-CNI wait is therefore both wasteful and insufficient as a success gate.

Build snow-v62:local, record the base/final image metadata, load it into the named kind cluster, generate fresh private fixture identities outside the artifact root, and invoke the existing guarded acceptance script. The fixture starts one XS and one NOC, cuts actual traffic by removing the policy-selecting label, restarts the NOC while the source remains unreachable, verifies persistence, reconnects durable reports, adds P40, transfers actual synthetic CPU ownership, and confirms that a new edge process cannot inherit old ownership. The script must finish successfully and retain raw commands/results before the result is described as verified in an isolated cluster.

A one-node kind exercise does not demonstrate multi-host or high-availability behavior. A delayed restart can exhaust the 128-row source history; a resulting gap must remain a failure. Hardware writes, real alerts, remote safety resets and production connections remain outside this fixture.

## Artifact boundary

Upload only reviewed evidence roots. Generated Secrets, private fixture JSON, private keys, SQLite state and kubeconfig remain outside those roots. Do not export Secrets, the process environment or arbitrary container files as diagnostics. Retain the manifest and exact script, versions, image metadata, commands, status snapshots, final resource summaries and original failure code.

## Remaining execution gate

GitHub runner setup, Docker build, CNI enforcement, persistent volume behavior and all acceptance assertions still require the real disposable CI run. The workflow and helper will receive a separate static review after they are written.

## Workflow review result

The workflow/helper were subsequently read in full. Independent syntax, YAML structure, four official action tag-to-commit checks, and actual local non-CI rejection passed. Two evidence defects were identified and fixed before review signoff: setup.log was initially hashed while still being written, and a final evidence rejection could initially retain an exitCode0. The final helper seals and waits for tee before hashing and distinguishes the original command code from the final evidence result. See website-ci-independent-static.json for exact file hashes and results.

No actual Docker, kind or Kubernetes workload was run during this review. A passing pair of preserved UI browser entrypoints does not independently establish layout or operator acceptance for the new standalone report viewer.
