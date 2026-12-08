# Independent V5 shutdown lifecycle review

**Result: PASS within the stated local fixture scope. No material code or contract finding remains.**

Reviewed the frozen three-file patch against base `7c36b5f991ab2b36b3ca4cb78ff79399bcc14d5b`. The actual HTTP server lifecycle changes; the final candidate must not claim that every V5 runtime byte remains unchanged. The prior inventory at f45cf51 remains a record of that earlier commit.

## Defect and correction

The old server could accept normal GET/POST requests on an already-active keep-alive connection after graceful close began. Such continued requests kept the connection and database owner alive. The authored pre-fix real-socket regression was independently reviewed: both methods fail on `200 != 503`. This is a concrete sufficient shutdown defect consistent with the browser timeout location; no original CI socket trace establishes its exact race timing.

`runtime/server.js` adds a seven-line guard. A request arriving after the closing flag receives HTTP 503 and `Connection: close` before normal route, identity, body or state handling. Already-admitted requests retain normal authorization and handling. No ownership, local protection, state-format or physical-control authority changes.

The browser test retains its first `demo.close()` completion promise. A repeated close call returns early and is insufficient evidence. Success still requires the real service-loss display, preserved last snapshot and disabled controls. Cleanup releases the owned browser, then awaits original service completion, and propagates assertion or cleanup errors. There is no mocked offline state, forced success or timeout increase.

## Independent execution

| Command | Actual result |
|---|---|
| `node --no-warnings --test tests/service.test.js` | PASS: 11 tests, exit 0, 0.822s |
| `node --no-warnings --test tests/edge-process.test.js` | PASS: 5 reported tests, including the GET/POST shutdown histories, exit 0, 1.501s |
| `node --check tests/browser.js` | PASS: syntax only, exit 0, 0.102s |

The service suite exercises normal Host/origin/credential checks, rejected malformed observations, replay/boot fences, durable restart, possible prior-owner retention and local protective holds. The edge suite also exercises five actual child gateways over local HTTP and mutual TLS.

The new lifecycle histories use a real 100 Continue handshake to establish admission order. They prove the admitted request completes with 200 while a later GET/POST on the same socket receives 503 with a close header. They await socket and service completion, verify listener refusal and lock removal, reopen the persisted store, and verify the rejected POST did not advance model state. The test destroys its own client during failure cleanup while retaining the original failure.

## Contract and traceability

SHUT-I1–I4 match the actual code and observations. The normative matrix retains all 172 IDs and exact requirement wording. Only R13 mapping/test fields changed; the verifier still has 47 top-level commands. Review hashes for the contract and matrix are recorded in `review-result.json`.

Only `runtime/server.js` changes under runtime/model/engine paths against the review base. Normal dispatch, worker, ownership, authorization and protective-latch implementation remain untouched. This is an explicit V5 lifecycle correction.

## Bounds and remaining evidence

The focused fixture used Node v24.22.3, one local HTTP service, one keep-alive client and two deterministic histories. Its 8-second test timeout is a verification bound. The patch does not establish a shutdown SLA for arbitrary already-running external callbacks or a client that never completes an already-admitted body.

Actual Chromium was not executed by this reviewer because the local executable is unavailable. Browser syntax is not browser acceptance. Fresh complete 47-command software/browser and matched isolated-cluster acceptance remain necessary. Run47964488331 remains failed even though its other 46 software commands and separate cluster component passed.

No hardware, physical write, production deployment, real alert or remote reset occurred.

## Frozen hashes

| File | SHA256 |
|---|---|
| `runtime/server.js` | `cf92481c0754bddd32bd88cfaef44780ae38cc08fbde1b334461c45aa5a80be9` |
| `tests/browser.js` | `7808d13fa8d4c469cf8e3c75235b2c5e8ba478921792721545084fd45c9cfd17` |
| `tests/edge-process.test.js` | `fcff980c2aa8338ea04f25c5e8c0058629058576e95eba795286921ec2bb979a` |

All three hashes were checked before and after independent execution and remained unchanged. Raw logs and command metadata are beside this review.
