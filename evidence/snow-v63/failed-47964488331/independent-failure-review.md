# Failed acceptance run 47964488331 — independent preservation review

**Overall acceptance: FAILED.** The complete software run has **46 passed, 1 failed, 0 blocked** commands. The separate cluster component passed, but it does not convert this candidate into an accepted release. No combined acceptance or merge promotion is supported by this run.

## Exact failure

`tests/browser.js` hit the verifier's 180-second limit: recorded duration **180.009 s**, `timedOut: true`, termination signal **SIGKILL**, and no numeric exit code. Its raw log records four partial PASS messages, then stops after the distributed-dashboard case. It does **not** record the final service-loss assertion or suite completion.

In the exact tested source, the next operation after that last PASS is `await demo.close()`, followed by the service-loss assertions. This review does not infer the precise root cause; the implementation owner is investigating the browser/demo lifetime. The IDS suite and new report-viewer Chromium suite passed, but their success does not replace the failed original suite.

## Provenance and integrity

- Published PR head: `7c36b5f991ab2b36b3ca4cb78ff79399bcc14d5b`.
- Actual GitHub synthetic merge tested: `fe26531ecdc87804d07e567addbe34902c08899b`.
- Exact tree: `fe499db6eee9772b6922232aa56361bb2fc0238a`.
- Failed software artifact: **16125351698**, **243,233 bytes**.
- Archive SHA-256: `c42f3b5032f018c39ed77be17aefe68d05880ec20048b141563d3591104873e9`.
- All **60 ZIP members** passed CRC and match their extracted copies; all **47 raw command-log hashes** match the manifest.
- Its clean, unchanged source inventory exactly matches the cluster's **989 entries**, same tested commit and tree. The cluster review already matched those entries against the frozen Git blobs.

The separately successful cluster component is artifact **16125091497**, SHA-256 `c24bba499508e1fb59b630d7fe14639eb819712d8bca08f260ec605e31fae95a`. Preserve its one-node scope and remaining old-owner, hardware and multi-host limits.

## Disclosure result

**No disclosure blocker was found in the exact failed software archive.** All 60 members are UTF-8 text, with no nested/encrypted payloads. The checks found no retained private-mail/reference match, original private source corpus, private key, recognizable access credential, signed download token, kubeconfig credential or SQLite database material. Structured JSON contains no Kubernetes Secret objects or nonempty credential-data maps. The machine-readable report lists every member's size and SHA-256 and states the detection limits.

## Required handling

Retain the raw timed-out browser log and exact archive as failed evidence. A future success must be a new clean, complete software/browser run plus matching real cluster evidence for the repaired source. Do not edit this failure into a pass or combine a fresh software run with a different source tree's cluster result. This review performed no new runtime tests, code edits, push, merge or deployment.

Machine-readable report SHA-256: `3fd8b12dc48c9e72ffe4eb602c129938006fe9053d5f171aac72610a6b3e5761`.
