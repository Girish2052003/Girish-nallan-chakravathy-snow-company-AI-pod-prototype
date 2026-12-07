# Accepted software and isolated-cluster evidence — 8 December 2026

This directory retains the actual passing evidence from [run 47942842366](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/47942842366): **43 passed, zero failed, zero blocked**, plus a passed one-node isolated Kubernetes fixture. Read the [publication report](../../../docs/snow-v62-publication-results.md) for all nine results, additional source coverage, retained failures and remaining gates.

## Evidence map

| Record | Purpose |
|---|---|
| [source-to-test-matrix.md](source-to-test-matrix.md), [CSV](source-to-test-matrix.csv), [JSON](source-to-test-matrix.json) | All 171 requirements, source/implementation/positive/negative mappings, actual result and remaining gap. Only T09 receives the narrow isolated-cluster level; all field flags remain false. |
| [combination.json](combination.json) | Same-commit/tree combination result, exact GitHub links and matrix hashes. |
| [github-artifact-receipt.json](github-artifact-receipt.json) | Actual run/job/artifact IDs, downloaded ZIP digests and companion workflow results. |
| [software/manifest.json](software/manifest.json) | Exact 43 commands, exit codes, raw log hashes and 730 tested source hashes; clean/unchanged checkout. `software/` contains their raw outputs and the original software-only resolved matrix. |
| [cluster/ci-result.json](cluster/ci-result.json) | Executed one-node image/CNI/PVC/CPU acceptance with 41 raw record hashes. `cluster/` contains all 42 artifact files. |
| [software-environment](software-environment/) | Remaining original regression artifact: dependency versions, installation and driver output. |
| [independent-review](independent-review/) | Independent cluster review, source/evidence integrity and privacy checks, raw completed job logs and startup-defect review. |
| [demo/demo.html](demo/demo.html), [demo/demo.json](demo/demo.json), [demo/manifest.json](demo/manifest.json) | Fresh local report from the accepted executable tree, 13 checks/nine requirements. Its own cluster flag remains false because it does not ingest the separate CI proof. |
| [reproduce/combine-acceptance.js](reproduce/combine-acceptance.js) | Reviewed reporting helper; verifies completed same-tree raw records before combining them. It runs no application or cluster tests. |

The actual CI merge commit was `1881911b60a15efc381a5fbc44b9ec186b601cf5`, tree `f40ebfc23ffb17b81347b8a266f8a2f5351fd379`. Published candidate `2e3c2a85bfe2a2a521144cd13eb7e2af717cfd3a` and local `68c4c3eb2560e1d474f3149386e1b1a714ab0d0a` have that same tree. Final documentation/evidence publication is subsequent to this immutable test record. Historical failures remain elsewhere under `evidence/snow-v62/`; this directory does not rewrite them.

## Run a fresh demo or verification

Use a clean checkout and write results outside it. The [full runbook](../../../docs/snow-v62.md) lists prerequisites, bounds and commands; the pinned workflow is [`.github/workflows/snow-v62.yml`](../../../.github/workflows/snow-v62.yml). From the repository root:

```bash
SNOW_DEMO_OUTPUT="$(mktemp -d /tmp/snow-v62-demo.XXXXXX)"
node runtime/snow-v6/review-demo.js > "$SNOW_DEMO_OUTPUT/demo.json" 2> "$SNOW_DEMO_OUTPUT/demo.log"
node runtime/snow-v6/report-viewer.js "$SNOW_DEMO_OUTPUT/demo.json" "$SNOW_DEMO_OUTPUT/demo.html"
```

For all software entrypoints, install the documented Node/Python/Playwright/Chromium prerequisites, then use a **new output path** outside the checkout:

```bash
node scripts/verify-snow-v62.js /absolute/new-snow-v62-evidence
node scripts/render-snow-v62-evidence.js /absolute/new-snow-v62-evidence/manifest.json /absolute/new-snow-v62-evidence
```

The verifier records failures and missing browser dependencies honestly. This command does not create a Kubernetes cluster. Use the [guarded disposable-cluster runbook](../../../deploy/snow-v62/README.md) and its explicit context/fixture guards for that separate test; never point it at production. The workflow retains raw outputs even on failure. A new run must be judged on its own source and evidence.

## Recheck this retained combination

This checks the archived proof without rerunning the software or contacting GitHub. From the repository root, create a temporary output parent outside the checkout, then derive absolute inputs for the archived records:

```bash
SNOW_RECHECK="$(mktemp -d /tmp/snow-v62-records.XXXXXX)"
python3 - "$PWD" "$SNOW_RECHECK" <<'PY'
from pathlib import Path
import json, sys
repo, out = (Path(arg).resolve() for arg in sys.argv[1:])
evidence = repo / 'evidence/snow-v62/accepted-20261208'
config = {
    'softwareDirectory': str(evidence / 'software'),
    'clusterDirectory': str(evidence / 'cluster'),
    'outputDirectory': str(out / 'combined'),
    'softwareJobId': 147060528541,
    'clusterJobId': 147060528066,
    'softwareArtifactId': 16116265278,
    'clusterArtifactId': 16114777549,
}
(out / 'input.json').write_text(json.dumps(config, indent=2) + '\n')
PY
node evidence/snow-v62/accepted-20261208/reproduce/combine-acceptance.js "$SNOW_RECHECK/input.json"
```

The helper requires all 43 expected commands to have passed, matching clean commits/trees/source inventories, original source-to-test mappings, raw log hashes and command headers, all cluster hashes, 35 required cluster records and the executed fixture/script hashes. Missing or edited evidence is rejected. Its output parent must exist, its new output directory must be outside both inputs, and symlink containment is checked. Only T09 is promoted, within the recorded scope. All `fieldAccepted` values remain false.

The helper's focused rejection tests are in `reproduce/test-combine-acceptance.js`; their synthetic inputs are temporary guard fixtures and are not product acceptance evidence. The copied `reproduce/author-readme.md` preserves the development-time helper notes; the commands above use its published location.

The combined matrix retains original source wording and mappings, including historical references within remaining-gap text. Its `actualResult` and combination links identify the current matched run. The untouched original software-only matrix and demo may therefore retain local-only status; use the combined matrix for the isolated-cluster result. Supplemental T09 retry/security checks also passed in [software/snow-v62-workloads.log](software/snow-v62-workloads.log) and the [independent publication-race witness](../publication-review/workload-startup-retry/independent-review/independent-publish-race.log); these support the retry clauses beyond T09's frozen test-entrypoint list.

## Scope that remains open

The cluster ran on one disposable kind node. Actual generated-data CPU work, CNI loss, Pod replacement and PVC retention were witnessed; real carriers, physical controls, GPUs, tenant checkpoint restoration, multi-host failure and previous-owner recovery were not. Actual Chromium rendering passed at 1440/390 px; operator and accessibility acceptance remain separate. See all [17 named gates](../../../docs/snow-v62-field-gates.md). No field or production approval is implied.
