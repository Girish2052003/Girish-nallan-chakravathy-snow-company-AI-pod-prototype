# V6.2 verification evidence and publication

The user explicitly authorized publishing the completed work to GitHub `main` on 8 December 2026. This directory preserves the earlier, independently reviewed local evidence; its timestamps, source hashes and outcomes are not rewritten by publication.

## Recorded local acceptance

- Tested local commit: `6b52a50057a09a58eb863e0ec64f23b5e1520450`; all 210 source paths are hashed in [the final manifest](final/manifest.json).
- Final clean run: **40 command executions passed, zero failed, two browser commands blocked** because Chromium was unavailable locally.
- [The resolved 171-row matrix](final/source-to-test-matrix.md) links individual requirements to raw current-run evidence.
- [The demonstration](demo/demo.html) contains 13 executed checks and nine requirement entries.
- [The first clean run](first-clean-run/manifest.json) retains its one invalid-fixture failure. [The independent correction evidence](final-fixture-correction/) shows the one-line test correction without weakening a validator.
- [Historical evidence](history/) and both review indexes preserve earlier failures, reviews and their scope. No raw email, full copied web capture, private key or runtime database is included.

## Published source and later CI

The GitHub publication commit may have a different identifier from the local tested commit because publication uses the authenticated GitHub connection. The implementation and tests retain their recorded content; publication adds evidence, CI and dated documentation. Compare the source hashes for content provenance.

The repository workflow `snow-v62.yml` runs complete local-software/browser acceptance and the separately isolated cluster exercise. A configured job is not a pass: inspect its actual outcome and uploaded evidence for the exact tested GitHub commit. The historical matrix above stays tied to its original run.

Publication does not approve any physical device, real alert, production runtime, safety reset, site threshold, tenant workload or contact with Tim. The [field gates](../../docs/snow-v62-field-gates.md) remain authoritative.
