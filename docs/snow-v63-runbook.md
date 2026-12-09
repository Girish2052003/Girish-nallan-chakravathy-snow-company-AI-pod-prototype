# Reproduce the V6.3 review

Use these steps to repeat the V6.3 checks. Start with one XS pod and its control room, cut the test link, then check what happens after it returns. Use the [main guide](../README.md) for the latest full test.

Use the existing repository. The V5 launchers and preserved V6/V6.1 entrypoints remain available. This runbook uses the V6.3 test setup and full check command. [The review](snow-v63-review.md) explains the new contracts and open gates.

## One XS and one NOC, then a second P40 site

Use Node.js24 with built-in SQLite; the preserved TLS regressions need OpenSSL. Run from the repository root:

```sh
node runtime/snow-v6/review-demo.js
node tests/snow-v62-demo.js
```

The first command starts actual loopback services and CPU workers, begins with one XS and one logical NOC, then adds a P40 site. It creates private temporary state and removes it. Plant/WAN/measurement/time behavior remains simulated. The structured report covers all nine checks and additional sensor, alarm and accounting requirements.

To save a reviewable report, choose an existing private output directory outside the checkout:

```sh
node runtime/snow-v6/review-demo.js > /absolute/private/demo.json 2> /absolute/private/demo.log
node runtime/snow-v6/report-viewer.js /absolute/private/demo.json /absolute/private/demo.html
```

The HTML is a self-contained, read-only historical report. It has no remote control or external resource request. Keep credentials, databases and backup state private; only the reviewed report/logs belong in a public release.

## Execute the new bounded contracts

```sh
node --no-warnings tests/snow-v63-contracts.js
node --no-warnings tests/snow-v63-freshness.js
node --no-warnings tests/snow-v63-intrusion.js
node --no-warnings tests/snow-v62-workloads.js
```

The first exercises 2,738 actual transition cases and four actual-code negative mutations. The second runs 48 signed HTTP/SQLite scenarios, malformed/conflicting/replay/clock cases and three mutated freshness checks. The IDS suite checks independently acknowledged direct-NOC and local-BMS observation paths under isolated delivery, authentication, clock and restart faults. The workload suite retains actual CPU ownership and observation-authorization regressions. Temporary fixture state is removed by each runner. Read the logged bounds; none of these commands is a physical test.

## Run every preserved and current check from a clean checkout

Check out the exact candidate commit in an isolated worktree. The example paths must be new:

```sh
git worktree add --detach /absolute/snow-review-clean <candidate-commit>
cd /absolute/snow-review-clean
git status --porcelain
node scripts/verify-snow-v62.js /absolute/private/new-snow-v63-evidence
node scripts/render-snow-v62-evidence.js /absolute/private/new-snow-v63-evidence/manifest.json /absolute/private/new-snow-v63-evidence
```

The verifier's historical filename is preserved. Its current census is **42 Node entrypoints plus two shell-syntax checks and three browser commands: 47 commands**. `tests/all.js` includes 18 original suites; those are not another 18 top-level commands. Exact commands, stdout/stderr, exit status, duration, source hashes and checkout cleanliness are recorded.

Exit0 means every requested command passed. Exit1 means a failed command or source drift. Exit2 means browser execution/dependencies were blocked without a behavioral failure. A blocked browser is not a pass. Browser runners require installed Chromium/Playwright dependencies; repository CI supplies the pinned environment.

The local verifier does not create a Kubernetes cluster. Its standalone manifest keeps cluster and hardware separate. The reporting helper's synthetic guard tests only validate evidence-joining rules.

## Disposable Kubernetes acceptance

The repository's `snow-v62.yml` workflow runs the complete software/browser job and a separate real kind/Calico/PVC/CPU job from the same commit. It uses a dedicated disposable runner. It does not connect to production or physical devices.

For an independently authorized disposable environment, follow [the existing deployment package](../deploy/snow-v62/README.md). Its commands include:

```sh
node runtime/snow-v6/deployment-config.js /absolute/private/new-snow-keys
bash deploy/snow-v62/check-cluster.sh kind-snow-v62-exercise /absolute/private/new-snow-keys/secrets.json /absolute/private/new-snow-cluster-evidence
```

The package requires an enforcing CNI, DNS, a compatible persistent StorageClass, the fixture image and the documented dedicated context/namespace. The check does not target an arbitrary current context. It records actual policy interruption, offline local state, NOC replacement with preserved PVC, reconnect, P40 addition, portable transfer after release and cold-edge ownership denial. A one-node pass does not prove multi-host recovery or real GPU execution.

## Resolve the full matrix from actual matched artifacts

After downloading the successful software and cluster artifacts from the same run, place their exact directories and GitHub job/artifact IDs in a JSON input file:

```json
{
  "softwareDirectory": "/absolute/download/software/verification",
  "clusterDirectory": "/absolute/download/cluster",
  "outputDirectory": "/absolute/private/new-combined-evidence",
  "softwareJobId": "ACTUAL_SOFTWARE_JOB_ID",
  "clusterJobId": "ACTUAL_CLUSTER_JOB_ID",
  "softwareArtifactId": "ACTUAL_SOFTWARE_ARTIFACT_ID",
  "clusterArtifactId": "ACTUAL_CLUSTER_ARTIFACT_ID"
}
```

```sh
node scripts/snow-v63-combine-acceptance.js /absolute/private/actual-artifacts.json
```

The output parent must exist and the output directory must be new. The helper requires all 47 completed command records, valid raw-log headers/hashes, clean identical software/cluster source inventories, the complete cluster readbacks and the unchanged 172-row mapping. It refuses failed/missing/blocked evidence, changed wording, mismatched trees and field-acceptance promotion. It cannot authenticate an arbitrary file download: acquire artifacts through the authorized GitHub service and record their run/IDs first.

The resolved Markdown/CSV/JSON matrix starts with all nine outcomes and preserves the exact remaining gaps. Only T09 receives the narrowly defined isolated-cluster result. All field acceptance flags stay false.
