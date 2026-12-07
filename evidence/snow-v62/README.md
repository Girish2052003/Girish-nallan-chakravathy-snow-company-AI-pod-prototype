# V6.2 accepted evidence and publication

## Current accepted result — 8 December 2026

[Run 47942842366](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/47942842366) passed **43 software commands, 0 failed and 0 blocked**, plus the separate isolated Kubernetes exercise. Both jobs tested clean commit `1881911b60a15efc381a5fbc44b9ec186b601cf5`, tree `f40ebfc23ffb17b81347b8a266f8a2f5351fd379`, with matching unchanged 730-path source-hash inventories. The published candidate was `2e3c2a85bfe2a2a521144cd13eb7e2af717cfd3a`. See [publication results](../../docs/snow-v62-publication-results.md) and the [nine-requirement verification report](../../docs/snow-v62-verification-report.md).

- [Combined 171-row matrix](accepted-20261208/source-to-test-matrix.md), also available as [JSON](accepted-20261208/source-to-test-matrix.json) and [CSV](accepted-20261208/source-to-test-matrix.csv), with [combination provenance](accepted-20261208/combination.json).
- [Software manifest](accepted-20261208/software/manifest.json), [command summary](accepted-20261208/software/verification-summary.md) and raw logs. All three browser entrypoints actually passed.
- [Report-browser measurements](accepted-20261208/software/viewer-browser.log): document/body widths equal 390 px and 1440 px at the corresponding viewports; zero external requests and browser errors. Three narrow-screen tables remain internally scrollable.
- [Cluster result](accepted-20261208/cluster/ci-result.json), [acceptance log](accepted-20261208/cluster/acceptance/run.log), [independent review](accepted-20261208/independent-review/cluster-47942842366-evidence-review.md) and original snapshots. This is one kind node with enforcing Calico policy, separate PVCs, signed reporting and actual synthetic CPU ownership tests.
- [Fresh demo report](accepted-20261208/demo/demo.html), [JSON](accepted-20261208/demo/demo.json) and [manifest](accepted-20261208/demo/manifest.json): 13 executed local checks and nine requirement entries from the same source tree. The standalone demo retains its simulation-only scope; the combined matrix carries the separate CI proof.
- [GitHub artifact receipt](accepted-20261208/github-artifact-receipt.json), [independent reviews](accepted-20261208/independent-review/) and [reporting reproduction helper](accepted-20261208/reproduce/author-readme.md). The helper's temporary synthetic guard fixtures are not product or cluster evidence.

FG13's one-node fixture portion and FG14's browser smoke portion are verified. Every `fieldAccepted` flag remains false. Hardware, real carrier behavior, production/multi-host resilience, authorized recovery of a previous workload owner, operator usability and accessibility remain open in the [field gates](../../docs/snow-v62-field-gates.md).

## Historical local acceptance and earlier CI

The earlier evidence is retained with its original timestamps, hashes and outcomes:

- Initial local commit `6b52a50057a09a58eb863e0ec64f23b5e1520450`; all 210 source paths are hashed in [its final manifest](final/manifest.json).
- That local clean run recorded **40 passed, zero failed and two browser commands blocked** because Chromium was unavailable. [Its matrix](final/source-to-test-matrix.md) and [demo](demo/demo.html) retain that historical scope.
- [The first clean run](first-clean-run/manifest.json) retains its invalid-fixture failure. [The correction evidence](final-fixture-correction/) shows the test correction without weakening a validator.
- [Earlier GitHub candidates](github-acceptance/) include actual cluster successes and browser/startup failures on their own tested sources. An older pass is not used in place of the accepted same-source pair.
- [Historical evidence](history/) and review indexes preserve earlier failures and independent findings. No raw email, full copied web capture, private key or runtime database is included.

## Publication boundary

The user explicitly authorized GitHub publication and merge to `main` on 8 December 2026. A later publication/documentation commit can have a different identifier from the tested PR merge commit; the recorded manifests and source hashes retain the precise evidence identity. Publication does not approve any physical device, real alert, production runtime, safety reset, site threshold, tenant workload or contact with Tim.
