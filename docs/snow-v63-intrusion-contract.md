# IDS-01 independent reporting contract

IDS-01 is the break-in alarm panel. BMS-01 is the pod’s local controller. This test checks whether each destination gets its own alarm copy when one link fails. The [run steps](snow-v63-runbook.md) show how to try it.

## Source, requirement and ownership

W35 is derived from the English Snow Power manual, article `part-ids`, whose retained rendered-text SHA-256 is `88533b963d21ed2bd53cd8c8e8fac6cf63565dbc8c9388f9cb3b6309fea638dc`. The normalized requirement is: **the intrusion panel reports its alarms over its own path to the control room and separately to BMS-01**. The public source identifies a reporting relationship; it does not supply an installed transport protocol, vendor map, route survey or production identity design.

The task's current user instruction independently prohibits physical writes, real alerts and remote safety resets. The manual's statement that Snow may remotely set or unset its panel does not authorize those operations in this exercise; the fixture therefore has no such endpoint.

The earlier implementation derived the intrusion P1 alarm from local armed/triggered observations, but exposed no separate IDS-to-NOC delivery path. W34 continues to cover physical fittings and their local authority. W35 separately tracks the previously omitted reporting behavior. The [complete mapping](snow-v62-requirements.json) gives positive/negative tests and the remaining acceptance gate.

The new fixture uses `runtime/snow-v6/intrusion-reporting.js` and `intrusion-demo.js`. It reads explicitly synthetic panel observations and delivers them to two isolated local recipients. It has no panel set, unset, clear, reset, lock, sounder, fire or power operation. A reported clear condition is an observation; it is never a command to clear a protective latch.

## State and explicit assumptions

For one pod, let a capture be an immutable record with source identity, pod, profile, stream origin, sequence, sample identity, capture time, quality, armed state and triggered state. Let the two recipients be `NOC_DIRECT` and `BMS_LOCAL`. Each has its own pinned fixture key, receiver state and accepted sequence. An exact replay of a delivery envelope returns that delivery's original acknowledgment. A new signed retry/frontier has its own delivery acknowledgment, while the capture and its first receipt time remain unchanged. The source retains each recipient's acknowledged position independently.

The implementation uses actual loopback HTTP, Ed25519 signatures and SQLite checkpoints. The two listeners are separate logical routes on one host. Their existence does not prove carrier diversity, independent power, real IDS detection, a commissioned BMS interface or availability after host loss.

Assumptions are one trusted fixture source, one checked SQLite writer per state file, scoped pinned fixture keys, atomic state transitions, a shared millisecond epoch and explicitly bounded storage. Signing a sample proves its fixture origin; it cannot establish physical truth. Freshness limits and retention are fixture policy, not manufacturer settings. A valid delayed sample retains its original capture time.

## Executable invariants

| ID | Contract | Required counterexample or negative control |
|---|---|---|
| IDS-I1 | Accepting a receipt for recipient A changes only A's delivery position. B can remain queued, unavailable or stale independently. | Lose either listener; deliver to the other. Neither a shared cursor nor a shared acknowledgment may discard the unavailable recipient's capture. |
| IDS-I2 | A receiver accepts only the configured source key, pod, profile, origin, destination and ordered sequence. The source accepts only the pinned recipient's matching acknowledgment. | Forge a signature or substitute a destination, source, pod, stream, sequence or receipt. Reject without promoting accepted observation state. |
| IDS-I3 | Capture identity/time and the first receipt time stay immutable. Exact replay returns its original delivery acknowledgment; a new signed retry/frontier may receive a new delivery acknowledgment without refreshing the capture. Usable current evidence is required for a clear observation. | Delay first delivery; lose an acknowledgment; retry a previously accepted capture; inject missing/invalid evidence or a backlog. Old information cannot acquire fresh status from arrival time. |
| IDS-I4 | A clock going backward cannot restore freshness or authorize a new state-changing capture/delivery. Clock uncertainty survives restart. | Evaluate freshness, roll the receiver clock back, reopen its state, and attempt delivery or read. No all-clear is manufactured. |
| IDS-I5 | Restart preserves source identity, immutable pending observations and independent accepted positions. Exact retries are idempotent; conflicting reuse is rejected. | Restart after delivery but before source acknowledgment. The receiver must not count the capture twice or replace its first receipt time; a new delivery attempt has a separately bound acknowledgment. |
| IDS-I6 | Bounded retention is explicit. Unacknowledged observations cannot be silently overwritten to make a congested path appear current. | Fill the fixture queue while one or both recipients are unavailable; capacity refusal leaves retained state intact. |
| IDS-I7 | The fixture can report observations only. It never forwards an operational command or treats a remote acknowledgment as a local reset. | Attempt control methods/endpoints; use a non-loopback target; inspect scope flags and emitted requests. |

The focused suite executes 64 actual-code histories and 256 accepted deliveries: two captures and two recipients, all 16 delivery/no-delivery schedules, with and without restart, in both XS and P40 profiles. Three deliberately modified runtime expressions (shared acknowledgment cursor, receipt-time freshness and removed destination binding) fail their behavioral assertions. Separate tests fill the 128-unacknowledged-per-route bound and the 256-capture episode bound; 32 recent delivery acknowledgments are retained. The independent reviewer also executed 108 assertions, including 28 rejected report cases and nine rejected acknowledgment variants. These are fixture bounds, not a production retention or availability claim.

The focused suite exercises the actual implementation with successful and rejected cases. Its output states the explored finite histories and deliberate behavioral mutations. This is bounded executable verification, not an unbounded proof of JavaScript, SQLite, operating systems or hardware.

## Reproduce and inspect

```sh
node --no-warnings tests/snow-v63-intrusion.js
node runtime/snow-v6/intrusion-demo.js
node runtime/snow-v6/review-demo.js
```

The main review demo includes the IDS result alongside the existing nine Tim checks. The source-to-test matrix resolves W35 only from the actual focused and integrated command results. The complete verifier includes this suite in addition to the preserved V5/V6/V6.1 and browser checks. New code requires fresh complete acceptance; the earlier 46-command candidate did not include this path.

## Exact remaining field gate

Snow's security and controls owners must supply the approved installed IDS-01 model/interface, independent NOC route and BMS link, device power/network dependencies, keystore/identity requirements, alarm membership/polarity/freshness and delivery/escalation policy. Witnessed isolated equipment tests must demonstrate loss of the BMS path while direct NOC reporting still arrives, loss of the NOC path while local BMS still receives, both paths lost, restart/retry, exact recipient receipts and stale/missing behavior. Physical diversity requires a route and common-dependency survey. No fixture result closes that obligation or authorizes physical remote set/unset.
