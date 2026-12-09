# V6.3 prototype acceptance

All 47 software commands passed on GitHub, including the three Chromium entry points. The separate one-node Kubernetes exercise passed against the identical source tree. The new connection-shutdown check reached the final dashboard assertion after the fleet service stopped. The previous timeout is retained in the [failed run](../failed-47964488331/README.md).

| Reviewed item | Result |
| --- | --- |
| Source identity | PR head `37ed9f490644a16978660c4198fdf2e5f2e3bd7f` and GitHub's tested merge commit `d0b9cd16d04fd2954291683fa24872358657a055` share tree `7201f9fe62df32764a63b57af64423a2175694a0`. All 1,023 source file hashes match the clean PR checkout. |
| Fleet browser exercise | Five gateways acknowledged. Ground and aviation notices appeared, the farm cabinet received the exercise warning, the operator acknowledged it, and local protection stayed engaged. The sensor fault, two-stage recovery and dashboard service-loss checks passed. |
| Cluster exercise | A second P40 worker executed the portable CPU job after its original owner released it. The pinned job stayed at XS. Local ash protection continued during the network cut. A replacement central service recovered its saved records from persistent storage. |
| Requirements | 123 rows verified in simulation, one in the isolated cluster, 28 documented and traced, 15 open, and five classified as inapplicable. All nine requested engineering outcomes have prototype evidence. All 172 field acceptance flags are false. |

Read the [resolved matrix](source-to-test-matrix.md), [software manifest](software/manifest.json), [fleet browser log](software/browser.log), [cluster log](cluster/acceptance/run.log), [field gates](../../../docs/snow-v62-field-gates.md) and [GitHub run](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/47967393207). The [artifact receipt](github-receipt.json) identifies the two original archives by job, ID and SHA-256. The [software ZIP](software-artifact.zip) and [cluster ZIP](cluster-artifact.zip) preserve the raw inputs for the [combiner](../../../docs/snow-v63-runbook.md). Its [result](combination.json) binds the three exported matrix files to their hashes.

Field acceptance requires Snow's approved equipment maps, calibrated readings and site trials. Physical alarm delivery, actual GPU transfer, multi-host failover and operator acceptance remain open.

An independent disclosure review checked all 102 ZIP members against their extracted copies, all 47 command log hashes, all 41 cluster evidence hashes and all 1,023 source files. The archive scan found no private keys, provider tokens, credential-bearing URLs, Kubernetes Secret payloads or runtime databases. The cluster records name disposable secret volumes.
