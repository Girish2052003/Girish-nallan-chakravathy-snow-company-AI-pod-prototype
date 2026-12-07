# T02 / T03 implementation handoff

Owner: email_sources subagent (second bounded assignment from A0).
Base: f42695b05ad6845d91f983a27757e9fd4fd80488.
Working branch: review/snow-v62-requirements.
No commit, push, merge, external deployment or mail performed.
All field acceptance flags remain open.

## Changed files

- runtime/snow-v6/identity.js
- runtime/snow-v6/bench.js
- runtime/snow-v6/telemetry.js (new)
- tests/snow-v62-identity.js (new)
- tests/snow-v62-telemetry.js (new)

All other code/document ownership stayed with the parent/other agents.

## Source → requirement → implementation → evidence → remaining gap

| Source | Exact requirement topic | Applicable profile | Implementation | Positive and negative check | Actual result | Remaining gap |
|---|---|---|---|---|---|---|
| Tim email 1a2321dc6a7de382, item 2; current user T02 extensions | Collect BMS-01 telemetry through Modbus, SNMP and Redfish, preserving stale/missing/invalid distinctions | XS / P40; synthetic device points only | bench.js real TCP FC04 Float32 read, UDP SNMPv2c integer GET, HTTP Redfish health; telemetry.js common quality | snow-v62-telemetry.js runs all three protocols under fresh/stale/missing/wrong-correlation/malformed/invalid-value fixtures; normalizer ordering, NaN, infinity, unit, identity, future-time, range and zero cases; attempted writes denied | VERIFIED IN SIMULATION with actual loopback sockets. Passed | Actual approved PM-01/PDU/BMC/heat-meter maps, calibration, field timestamps, SNMPv3 and Redfish TLS/authentication, authorized hardware interoperability |
| Tim email item 3; current user T03 extensions | Secure pod joining; separate router, management switch and BMC key issuance/rotation/revocation | XS with 9 BMCs, P40 with 21 BMCs, distinct router/switch for each | identity.js durable public-key/permit/challenge registry and standard Ed25519 proofs | snow-v62-identity.js approved scope, possession, wrong key/pod/role/scope, nonce replay, exact expiry, signed rotation, old/new key proof, revocation, key reuse, pending/consumed proof across restart, SQLite lock, real fresh process restart, full 9/21 inventories | VERIFIED IN SIMULATION. Actual cryptographic signatures and local SQLite persistence passed | Approved production identity policy, protected permit delivery, secure device enrollment transport, commissioned PKI/device keystores/attestation, operational administrators and hardware exercise |

The additional stale/replay/NaN/restart requirements are user-directed engineering obligations; they are not quoted as Tim's exact email wording.

## Identity API

- Legacy controller(clock) remains in-memory and permits trusted local administrative enroll/rotate, as the original V6 tests/demo require.
- controller({clock, stateFile: absolutePath}) opens a durable SQLite authority. Signed enrollment/rotation is required by default in durable mode.
- approvePod(pod, 'XS'|'P40') is a trusted LOCAL inventory approval. It is not a network enrollment endpoint.
- issue(pod,id,role, optionalScopes) returns a single-use 256-bit enrollment permit. Persisted state stores its SHA-256 digest, not raw token.
- beginEnrollment(token,pod,id,role,publicKey) returns a challenge binding schema/pod/device/role/scopes/key/permit/nonce/time.
- completeEnrollment(pod,id,payload, deviceSignature) admits only the approved key proving possession.
- challenge(pod,id,scope) and authenticate(pod,id,payload,signature,scope) enforce approved scopes; no write/control scope is issued.
- rotationChallenge(pod,id,newPublicKey) and rotateSigned(pod,id,payload,currentSignature,nextSignature) require both old-key continuity and new-key possession.
- revocationChallenge + revokeSigned support authenticated self-revocation; revoke remains a trusted local administrator's emergency operation, including expired keys.
- inspect returns public metadata only; close releases exclusive SQLite ownership.

Private keys stay with test peer/device and are never stored. No PKI certificate authority, trusted hardware clock, secure boot, HSM, or field transport is claimed. Integrity of local operating-system/storage ownership is an explicit assumption. SQLite uses exclusive single-writer ownership and FULL synchronous commits. The saved wall-clock high-water mark denies backwards time, including after restart; it does not certify external time.

Prototype bounds: at most 64 approved pods, 1,024 devices, 1,024 live permits; 64 key versions per device; permits at most 60 s; challenges at most 30 s and no later than key expiry. All are software-policy bounds, not Snow protection thresholds. Authentication/revocation/rotation challenges have distinct purposes; replay cannot substitute one for another.

## Telemetry contract

Legacy fresh readings retain quality=SIMULATED. Additional freshness explicitly distinguishes FRESH/STALE/MISSING/INVALID. quality is respectively SIMULATED/STALE/UNAVAILABLE/INVALID. usable is true only for fresh valid fixtures. Stale values are null in value and retained separately as lastObservedValue for historical display.

Observation and reception times remain separate. Timestamp origin says COLLECTOR_RECEIPT for ordinary socket fixtures and SIMULATED_CAPTURE_TIMESTAMP for injected stale capture. No claim that Modbus or SNMP supplies trusted capture/config timestamps is made.

The normalizer scopes history by optional validated podId/deviceId/protocol/quantity. Both identity fields are required if either is configured. Any supplied raw or metadata identity must match. Independent devices may each start at sequence 1. Duplicate/nonincreasing sequence or observation/receipt regression fails; invalid samples cannot advance accepted history.

Numeric bounds are declared by each synthetic point definition, separate from vendor limits. Current fixtures use import power [0,1000] kW and SNMP integer current [0,127] A (encoding domain), never negative current. These are not commissioned electrical thresholds.

The new createTelemetryBench({mode:'corrupt'}) corrupts each protocol's actual reply correlation. Legacy bench('corrupt') preserves the original expectation: Modbus/Redfish unavailable and SNMP invalid, in the original result insertion order. Explicit modes can exercise all three. No actual device addresses or external host are accepted; all sockets bind/connect to 127.0.0.1. Modbus write functions/address changes, SNMP SET, and Redfish PATCH/reset are denied or ignored with unchanged readback.

## Exact verification commands (repository root; Node v24.22.3)

    node tests/snow-v62-identity.js
    node tests/snow-v62-telemetry.js
    node tests/snow-v6.js
    node tests/snow-v61-meters.js
    node --check runtime/snow-v6/identity.js
    node --check runtime/snow-v6/bench.js
    node --check runtime/snow-v6/telemetry.js
    git diff --check -- runtime/snow-v6/identity.js runtime/snow-v6/bench.js

All final executions exited 0. Existing V6 suite retains 32,208 bounded plant transitions and 1,865 bounded ownership transitions; those are legacy model evidence, not a proof of new cryptography or a physical plant.

Raw logs in this directory:
- identity-final.log
- telemetry-final.log
- regression-snow-v6-final.log
- regression-v61-meters-final.log

Earlier logs retained:
- baseline-snow-v6.log (original pass)
- regression-snow-v6.log (first failure)
- identity-first.log, telemetry-first.log, bench-first.json
- regression-v61-meters.log

The first V6 regression failed because all-three corruption changed the legacy bench('corrupt') output order/status expectation. The compatible shorthand above fixed it; the original failure remains visible. No failed test was hidden or changed to weaken an invariant.

Parent review requested per-device history and numeric-range validation. Both changes and their negative/noninterference tests are included and pass. Parent still owns integrated demo/runbook/matrix and broader clean-checkout acceptance.
