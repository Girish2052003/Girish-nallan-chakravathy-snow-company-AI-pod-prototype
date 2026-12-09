# Local fleet shutdown correction

Complete run47964488331 remains a recorded46-pass/one-failure candidate. Its original browser timed out while awaiting `demo.close()`. The authored real-socket witness and deterministic GET/POST regression reproduce a sufficient shutdown defect consistent with that wait location; the original CI socket trace was not available.

`authored/` preserves original failing witnesses, the exact patch, passing local regressions, dependency/syntax checks and frozen hashes. The new closing guard is an explicit, seven-line V5 server lifecycle correction; normal routes, authentication, ownership, latches and state format remain preserved. The original18 suites passed locally. Local Chromium is unavailable and is not counted as passed.

The independent review is retained alongside the authored material. Actual complete browser and matched-cluster acceptance must pass on the corrected source before merge. See [the state contract](../../../../docs/snow-v63-shutdown-contract.md) and R13’s updated source-to-test mapping.
