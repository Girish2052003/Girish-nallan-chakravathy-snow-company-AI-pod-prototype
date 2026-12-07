# Integrated review demo — final handoff

## Code and result

Code frozen after the reporting and fourteen-tag additions:

- `runtime/snow-v6/review-demo.js`
- `runtime/snow-v6/review-demo-fixtures.js`
- `tests/snow-v62-demo.js`

Both final commands completed with exit 0 from `/workspace/scratch/e846d02d3ab4/snow-nexus`:

```sh
node runtime/snow-v6/review-demo.js > /workspace/scratch/e846d02d3ab4/research/demo/review-demo.json 2> /workspace/scratch/e846d02d3ab4/research/demo/review-demo.stderr.log
node tests/snow-v62-demo.js > /workspace/scratch/e846d02d3ab4/research/demo/review-demo-reporting-test.log 2>&1
```

The final JSON contains 13 executed integration checks and the nine individually mapped requirements. The integration test observed 79 actual loopback HTTP calls, in addition to the Modbus TCP and SNMP UDP sockets. CLI and test runs use separate fresh temporary directories and fresh ephemeral keys. Both removed temporary state. No private keys were exported. The exact frozen code and output hashes are in `final-demo-manifest.json`.

The run starts with one active XS edge and one logical NOC; its telemetry receiver and workset coordinator are two services in that NOC. A P40 edge is activated in phase 2. The P40 is a preauthorized immutable allowlist entry before activation, not a secretly active first-phase edge.

## Executed evidence

1. Three bounded CPU jobs produce actual multiplication/digest receipts.
2. Fibre → 4G → total loss → fibre follows the local fixture state; signed outbound loopback reports, stale last-known NOC view, durable offline state and lost-ack retries are executed.
3. Actual loopback Modbus/SNMP/Redfish reads each produce usable, stale, unavailable and invalid fixtures. PM-01 reaches the NOC journal; SNMP current enters the local PDU simulation.
4. Router, management switch and every BMC have distinct Ed25519 enrollment proofs; XS devices rotate and revoke with durable reload checks. P40 adds its 23 separate identities.
5. XS per-server cap, cap failure, priority/PDU-current shedding every ten seconds and recovery affect real CPU workload admission. P40 one-feed loss creates no per-server cap.
6. Grid loss terminates source CPU workers. Desired migration does not release ownership. The coordinator accepts a signed current stop readback before the P40 executes the portable job; pinned jobs remain at XS.
7. XS/P40 UPS scope, 480-second management shutdown, 120-second restoration and 30-second restart intervals run on a declared simulated timeline.
8. Five PM-01/HM-FARM energy readings preserve full historical configuration through late delivery, duplicates, conflicting duplicates, dropped acknowledgment and restart. Cross-configuration energy is not split by guesswork.
9. All 42 source alarm groups execute positive, negative, recovery and stale-unknown cases; the supplemental IRC rule is separately counted. Integrated observations, injected alarms, low-air timing and local holds are demonstrated.
10. Local ash, fleet shared-dependency notices and expired/missing external advisory data remain distinct.
11. All fourteen XS raw source tags traverse the same model/report path. Historical capture configuration is retained; simultaneous hot and cold racks both appear; stale frames hold and a severe latch does not reset itself.
12. Actual model snapshots drive priority shapes and raised/cleared alarm events. Reporter restoration deduplicates replay.
13. An actual PM-01 fixture receipt produces the time-weighted ten-second historical window (126 kW, 0.35 kWh). A longer window explicitly reports stale and configuration gaps. PUE remains null because an independently measured IT+network denominator is absent.

Items above describe related operations; the machine report groups them into thirteen checks with stable identifiers. Tim's T01–T09 map to those identifiers.

## Evidence limits

All nine requirements have executed simulation evidence, not field completion. No isolated Kubernetes cluster executed. No authorized physical device, real network failover, Redfish write/readback timing, real GPU checkpoint, calibrated meter, surveyed route, actual alarm delivery or local safety reset is claimed. Public alarm/status predicates cannot prove hardware detection. The modeled timeline is not hardware wall-clock measurement.

The CPU and signing evidence assumes honest fixture workers, one trusted local operator and a single SQLite writer. A valid key is not physical-truth attestation. Observation freshness (60 seconds), report freshness (30 seconds), CPU leases (5 host-time seconds), interpolation/hold policy and PUE minimum are explicitly prototype fixture policies.

The operator presentation functions produce data; a complete visual trend/dashboard and operator usability acceptance remain separate work. Every requirement retains a concrete open field/cluster gate in the JSON.

## Review results retained elsewhere

`research/identity-telemetry/website-independent-exact-witnesses.json` plus the independent identity/telemetry logs confirm the fixes for unsigned durable enrollment override, concurrent device-limit commit and stale value resurrection after a newer bad-quality envelope.

`research/identity-telemetry/website-independent-alarm-predicates.json` confirms ASD FIRE1/FIRE2 produces a P1 alarm without synthesizing fire confirmation or gas release, and the supplemental IRC condition is all three failed OR none running.

The meter-quantity suite independently passed all sixteen normalized fixture channels. A direct contradictory old-configuration capture after the NOC knows a later activation was rejected with `METER_CONFIGURATION_HISTORY`. Vendor register maps, voltage reference, PF convention, wire units/scaling and calibration remain open.

Earlier failures and earlier demo outputs were retained; the initial cap assertion was corrected to inspect powered servers rather than server 1, which the scenario had intentionally shed. It was an assertion error, not concealed core failure.
