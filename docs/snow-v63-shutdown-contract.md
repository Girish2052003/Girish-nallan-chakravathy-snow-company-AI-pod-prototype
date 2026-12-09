# Local fleet shutdown contract and regression

This is about closing the demo programs on your computer. An early test waited for three minutes because a program kept a connection open. Read the failure and the repeat test below to see how the team checked the fix.

## Source and observed defect

This correction traces to preserved R13 (controlled recovery), its gateway/browser checks and the repository’s requirement to retain actual failures. Complete run 47964488331 failed the original browser command after 180 seconds while it awaited `demo.close()`. The final service-loss assertion was never reached. That run remains failed although its other 46 commands and separate cluster component passed.

A deterministic loopback witness reproduced the defect: shutdown began during an admitted HTTP request, but the same connection could continue submitting new requests that received200 responses. Graceful close waited for that connection. The browser continued polling every two seconds; cleanup also awaited demo closure before releasing Chromium.

This narrowly corrects `runtime/server.js` and the existing test lifecycle. It is an explicit exception to the earlier byte-for-byte V5-runtime preservation claim. Normal routes, authentication, workload ownership, local protection, state format and public launch interfaces remain unchanged.

## State, authority and invariants

The service is OPEN, CLOSING or CLOSED. Explicit local closure changes OPEN to CLOSING. CLOSED requires actual HTTP completion, SQLite closure and state-lock release; initiating shutdown is not completion.

| Contract | Implementation and observable check |
|---|---|
| SHUT-I1: no normal request admission after CLOSING | Return503 and `Connection: close` before normal route/identity/state handling. Check both a read and a command on the retained socket. |
| SHUT-I2: already-admitted work retains ordinary handling | Original authorization and validation still apply. Complete the admitted valid request and observe its normal200 response. No forced exit or synthetic response substitutes for completion. |
| SHUT-I3: completion is observed | Await actual socket/service closure, assert listener refusal, check lock removal and reopen persisted state to establish that the rejected command caused no mutation. |
| SHUT-I4: browser cleanup cannot hide a shutdown failure | Retain the original `demo.close()` promise. Release owned browser sockets during cleanup, then await actual service termination; preserve service-loss, last-snapshot and disabled-control assertions and propagate failures. |

The guard adds no endpoint or control authority. Its shutdown refusal contains no customer state. Normal OPEN-state authorization remains unchanged.

## Bounds and assumptions

Two deterministic histories use one loopback service, one HTTP keep-alive client, a100-continue handshake proving request admission, and one later GET or POST on the same connection. Deadlines are fixture test bounds, not a production shutdown SLA. The test can release its own socket during failed-test cleanup without turning failure into success.

This prevents admission of new work during graceful shutdown. It does not prove a global shutdown-time bound for arbitrary already-running external callbacks or a client that never finishes an already-admitted body. Existing request limits and production reliability acceptance remain separate.

## Verification and reproduction

The original failed complete artifact is retained under `evidence/snow-v63/failed-47964488331/`. Pre-fix and corrected real-socket runs, independent review and source hashes are retained under `evidence/snow-v63/review/shutdown/`. Fresh complete software/browser and matched-cluster acceptance is required before merge.

```sh
node --test tests/edge-process.test.js
node tests/browser.js
node scripts/verify-snow-v62.js /absolute/new-private-evidence
```

The regression stays inside the original bundled suite; the verifier still has47 top-level commands. Actual Chromium needs the documented dependencies. No mocked failure, timeout increase, artificial browser-offline setting or forced success exit closes this gate.
