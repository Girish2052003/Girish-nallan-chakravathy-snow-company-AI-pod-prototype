# Combine completed Snow V6.2 acceptance evidence

This is a reporting helper outside the application repository. It executes no product test, contacts no service and changes no existing artifact. It joins a completed software artifact to a completed cluster artifact **only when both jobs passed on the same clean commit, tree and complete source hash inventory**.

Run the focused guard checks:

```bash
node research/publication/test-combine-acceptance.js
```

Those checks use clearly labeled synthetic, temporary inputs and remove every generated input and output. They test rejection behavior, not Snow requirements or Kubernetes. Their positive guard fixture is not acceptance evidence.

After downloading and independently reviewing the actual GitHub artifacts, create a private input JSON with these fields:

```json
{
  "softwareDirectory": "/absolute/run/regressions/verification",
  "clusterDirectory": "/absolute/run/cluster",
  "outputDirectory": "/absolute/new-combined-report",
  "softwareJobId": "ACTUAL_SOFTWARE_JOB_ID",
  "clusterJobId": "ACTUAL_CLUSTER_JOB_ID",
  "softwareArtifactId": "ACTUAL_SOFTWARE_ARTIFACT_ID",
  "clusterArtifactId": "ACTUAL_CLUSTER_ARTIFACT_ID"
}
```

The IDs must be the real positive numeric GitHub IDs. The helper takes the run ID and attempt from the cluster manifest. The caller must verify the downloaded archives against GitHub artifact metadata and confirm that the supplied job/artifact IDs belong to that run. This helper validates the files and their internal provenance; it does not authenticate GitHub downloads or fabricate missing outcomes.

```bash
node research/publication/combine-acceptance.js /absolute/input.json
```

The output directory must be new, have an existing parent directory, and be outside both input directories. The helper resolves the parent's real filesystem path before checking containment, so a symlink cannot place the output inside an input artifact. Put the output outside the source checkout. The helper validates all inputs and the destination before creating it. Any missing, failed, blocked, changed or mismatched evidence causes a nonzero exit without producing a report.

Validation requires all 43 expected commands to have passed, including the three actual browser entrypoints. It checks every raw software log hash and command header, the named test versus bundled-suite mapping, all cluster manifest file hashes, the executed acceptance script and fixture against the tested source hashes, the completed cluster checkpoints and the one-node scope. The hashed cluster census must include the setup and acceptance command logs, image/CNI inputs, versions, before/after NOC and edge snapshots, cut/reconnect and ownership readbacks, and final resource records supporting the T09 scope. It reconstructs the original 171-row requirements source from the resolved software matrix and checks its recorded hash, preventing an edited requirement or gap from being silently substituted.

The output contains the complete current matrix in JSON, CSV and Markdown, the original software matrix and verified raw logs, the verified cluster evidence, and a combination manifest with hashes and exact GitHub links. The combined matrix's embedded software-manifest pointer resolves to `software/manifest.json`; the copied original software matrix remains byte-for-byte unchanged. Requirement wording, source, applicable profile, implementation and positive/negative checks remain unchanged. T09 alone gains the narrow isolated-cluster verification label. All `fieldAccepted` values remain false. Actual Chromium rendering remains browser/simulation evidence; operator acceptance, accessibility, physical protection, real carriers, GPUs, multi-host failure and previous-owner recovery remain outside the recorded proof.

Failed earlier runs remain separate historical evidence. A passing cluster from an older commit cannot be combined with a newer software result, even if some runtime files happen to match.
