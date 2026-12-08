# V6.3 verification evidence

This follow-up starts from merged V6.2 main `45df256c1427130ce4446b53dde4bcd06ab8cf06`. The [review](../../docs/snow-v63-review.md), [runbook](../../docs/snow-v63-runbook.md), [fresh public-source inventory](../../docs/snow-v63-source-review.json) and [172-row normative mapping](../../docs/snow-v62-requirements.json) describe the current changes and remaining limits.

## Evidence classes

- `counterexamples/` retains actual pre-fix product traces and their original outcomes. They are failing witnesses, not passing acceptance.
- `development/` retains focused commands, output, independent checks and test-harness failures. These are not a substitute for a clean complete acceptance run.
- `review/` records independent source/code dispositions, hashes and source reconciliation. Mapping and review do not manufacture a runtime pass.
- The accepted candidate's complete raw software/browser and isolated-cluster artifacts will be retained together after they pass on the same clean commit/tree. The exact candidate and publication identities will be recorded here.

The current verifier requests 47 commands: 42 Node entrypoints, two shell-syntax checks and three browser commands. The separate cluster job must execute the real disposable fixture. All `fieldAccepted` flags remain false; no physical or production test is authorized by this evidence.

## Retained development failures

The first two new power-contract runner attempts failed because the new test generator incorrectly sent an XS-only PDU-observation event to P40. The implementation correctly rejected it. The generator now explicitly asserts that profile rejection. Both original logs are retained; they are test-harness failures, not evidence that P40 should support the XS cap policy.

The previous PR5 security lane's intermittent `INVENTORY_BUSY` failure is retained. The local service correctly allowed a queued synthetic job to start after its blocking contract was released, before the next contract was approved. The corrected test holds that old probe and creates a separate metered job only after approval. V5 runtime authorization and busy-inventory checks are preserved.

Private mail, full source bodies, live credentials, SQLite databases and temporary signed artifact-download URLs are excluded.

## Final IDS completion review

The final source reconciliation identified the omitted independent IDS-to-NOC and IDS-to-BMS reporting path. [W35's contract](../../docs/snow-v63-intrusion-contract.md) and [independent review](review/completion/ids-independent/REVIEW.md) identify exact source hashes, bounds and tests. The main demo and optional backward-compatible report section now show it. Raw authored failures and passing focused runs are retained under `review/completion/ids-author/`; the failure classifications are explicit.

The [pre-IDS candidate](pre-ids-47954322738/README.md) passed 46 commands and the one-node cluster on its own source tree. Its exact original artifacts remain downloadable here. The updated combiner rejects that historical run for the new 47-command, 172-row candidate. Current full acceptance will be linked after the changed code passes; no old green result is transferred to new code.

## Full-candidate failure and shutdown correction

[Run47964488331](failed-47964488331/README.md) is retained as **46 passed, one failed, zero blocked**. The original browser timed out while awaiting graceful local fleet closure. Its partial PASS messages remain insufficient; the separate real cluster component passed independently. A deterministic same-connection request witness reproduced a runtime admission-during-close defect. [The shutdown contract](../../docs/snow-v63-shutdown-contract.md) records the narrow V5 lifecycle correction and its preservation exception. Corrected source requires fresh complete acceptance.
