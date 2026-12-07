# Release evidence index

Reviewer: `/root/email_sources`. Review date: 7 December 2026. **Historical review evidence, not the final clean-run acceptance result.** Source, runtime and documentation files were not edited during this audit.

## Packaging allowlist

The following **124 existing text files (547,677 bytes)** were inventoried and screened. Logs, review conclusions, manifests and synthetic demo reports contain no detected private-key material, credential values, private mail URLs or email addresses. The `privateKey` occurrences in `push-sync/HANDOFF.md` are variable references in a key-generation example, not keys. Synthetic IDs, configuration hashes, signatures and local paths are fixture evidence.

| Relative to `research/` | Audited files | Package as |
|---|---:|---|
| `baseline-full/` | 23 | Recovered V6.1 baseline commands/results at commit `f42695b05ad6845d91f983a27757e9fd4fd80488`; not final V6.2 results |
| `baseline/` | 29 | Independent counterexamples, corrected witnesses, local test outputs and reviewed hashes |
| `identity-telemetry/` | 30 | Identity/telemetry and alarm-fix failures, subsequent passes and independent review witnesses |
| `push-sync/` | 4 | Signed loopback persistence/process-restart checks and scope handoff |
| `reporting/` | 4 | Reporting/accounting checks, bounded oracle and scope handoff |
| `demo/` | 11 | Synthetic integration reports, initial assertion failure, later passes and versioned manifests |
| `matrix-review/` | 4 | Historical findings and reviewed snapshots; the two final notes are resolved below |
| `root-checks/` | 16 | Integration checks and explicit browser-environment failures |
| `baseline-review.md` | 1 | Independent review narrative, including withdrawn suspicion and remaining acceptance limits |
| `baseline-file-review-coverage.csv` | 1 | Tracked-file review inventory; hashes and scope, not source-file copies |
| `web/alarm-observations-test.log` only | 1 | Earlier 53-test alarm run; superseded by later 55-test alarm evidence |

This allowlist applies to the files present at this review, not future additions. Preserve filenames and original contents. A SHA-256 over the sorted per-file SHA-256/path inventory is `863e55b73d4540fd5d08c669b7a00bf4364100dc8090a540d095b482dac39b88`. The final clean-run manifest/logs must be packaged separately and take precedence over intermediate passes or source hashes.

## Exclusions

- **Exclude all `email/` files**, including derived ledgers, complete bodies/headers and thread JSON. The public source register supplies the non-private census and normalized requirements.
- **Exclude all other `web/` files**: full retrieved articles, response captures, manual excerpts and working source ledgers/inventories. Use the reviewed repository source register and source links instead.
- Exclude private keys, live credentials, SQLite/runtime state, downloaded archives and any newly created file not covered by this audit. No such material was found in the allowlisted files.

## Retained failures and their disposition

Paths below are relative to `research/`. A corrected local result is simulation/software evidence; it does not close hardware or cluster acceptance.

| Initial finding or failure | Retained evidence | Disposition and follow-up evidence |
|---|---|---|
| V6.1 accepted impossible snapshots/unregistered meter data and could display catch-up data as fresh | `baseline/v61-negative-witnesses.log` | Corrected by strict input/history validation and explicit freshness; `baseline/independent-final-snow-v62-provenance.log` and later review-fix runs pass. Source-dependent ash and supply observations in the same log are design/field questions, not all reproduced bugs. |
| Same-version configuration forks, retrospective activation contradictions and duplicate-receipt clock rollback | `baseline/parent-review-pre-fix-witnesses.log`, `baseline/tagged-sensor-review-probes-before.log` | Rejected after meter/sensor history and receipt-clock fixes; `baseline/tagged-sensor-review-probes-final.log` and `baseline/independent-review-fixes-snow-v62-provenance.log` retain the corrected results. |
| Local protective/unknown leak holds and high thermal references could disagree with admitted work | `baseline-review.md` | Conservative holds/latches and cross-field validation implemented; `baseline/independent-review-fixes-snow-v62-alarm-integration.log`, `baseline/thermal-reference-final.log` and `root-checks/thermal-consistency-fix.log` pass. |
| Durable unsigned-enrollment override and prepared enrollment challenges bypassing the 1,024-device commit bound | `identity-telemetry/identity-independent-review-failure.log`, `identity-telemetry/identity-capacity-review-failure.log` | Durable signed mode enforced and capacity checked at commit; `identity-telemetry/identity-independent-review-fixed.log` plus independent website-review witnesses pass. |
| Older good telemetry accepted after newer unavailable data; legacy corrupt-bench shorthand changed expected quality | `identity-telemetry/telemetry-independent-review-failure.log`, `identity-telemetry/regression-snow-v6.log` | Valid quality envelopes now advance the per-device watermark; legacy API behavior retained. `telemetry-independent-review-fixed.log` and `regression-snow-v6-independent-review.log` in the same folder pass. |
| Missing all-IRCs-failed OR branch and ASD FIRE1/FIRE2 single-device P1 branch | `identity-telemetry/alarm-fire-review-counterexample.log`, `identity-telemetry/alarm-fire-review-failure.log`, `identity-telemetry/alarm-review-fix.log` | Both predicates repaired; no fire confirmation/gas release synthesized. `alarm-fire-review-fixed.log`, `alarm-review-fix-final.log` and independent predicate witnesses pass. The first IRC test also used an obsolete job-state assertion; that assertion was corrected. |
| Initial alarm integration compared cloned objects by reference; demo expected a cap on an intentionally shed server | `root-checks/alarm-integration-first.log`, `demo/01-initial-assertion-failure.log` | Test assertions corrected; `root-checks/alarm-integration-second.log` and `demo/review-demo-reporting-test.log` pass. Do not describe these two assertion mistakes as repaired runtime defects. |
| Fan-only shedding has no source-defined automatic recovery authorization/timer | `baseline/parent-review-pre-fix-witnesses.log`, `baseline-review.md` | Conservative retained shedding with visible `LOCAL_RECOVERY_POLICY_REQUIRED`; approved local recovery policy remains open. No automatic reenergization was invented. |
| Suspected V5 reset loss of farm observations | `baseline/reset-before.log`, `baseline-review.md` | **Disproved, not fixed.** Four checks passed before any change; temporary tests removed and V5 reset behavior retained. |
| Browser executable absent; official browser download denied | `root-checks/browser-attempt.log`, `root-checks/investor-browser-attempt.log`, `root-checks/browser-install.log` | **Still blocked.** These logs do not establish browser acceptance. A working authorized Chromium/Playwright environment is required. |

Push-sync and reporting first/final runs passed; their filenames must not be interpreted as evidence that an earlier failure occurred. Intermediate demo reports before the sensor/reporting additions remain historical, not the final delivered feature set.

## Matrix review notes resolved

Both outstanding notes in `matrix-review/FINAL-REVIEW.md` are resolved in the current `docs/snow-v62-requirements.json`:

- **W21:** implementation now includes `engine.js`, `runtime/edge.js` and `runtime/devices.js` for the retained thermal component.
- **T09:** the remaining gap now explicitly requires complete signed-push/workload packaging before a full-stack claim, identifies the current Kubernetes package as the older polling fixture, and retains actual cluster plus subsequent full-stack acceptance.

Verified matrix SHA-256: `6715dc16e56ea4d50a8f02a4136582053097eb719c8ac0e4598aeaf30f562e6c`. Keep the older review document unchanged as history; this index records closure of its notes.

## Remaining acceptance limits

The actual isolated Kubernetes/CNI/storage run is still open, as are full-stack cluster packaging, working browser acceptance, approved private specifications and installed maps, calibrated/device/UPS/Redfish/GPU measurements, production encrypted transport/PKI and operator acceptance. Complete field gates are in `docs/snow-v62-field-gates.md`. No historical local log, mapping check or source review changes those gates. Root's final clean-checkout manifest determines the release's current command outcomes.
