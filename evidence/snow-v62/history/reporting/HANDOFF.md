# W25 reporting handoff

Owner: `/root/email_sources`; review branch `review/snow-v62-requirements` at recovered V6.1 base `f42695b05ad6845d91f983a27757e9fd4fd80488`. The parent owns integration and documentation. No commit, push or external operation was made by this agent.

## Source and implemented scope

The live public Snow Power Manual's `start-console` and `start-trend` articles were captured by the website agent in `research/web/manual-reporting-detail.md`. Exact captures remain private. The implementation uses the source's red square/1, amber triangle/2 and grey circle/3 priority descriptions; a header derived from the same alarm list; raised/escalated/cleared alarm events; time-weighted window means and power integration; and a facility-total versus IT+network PUE boundary. The source supplies no numerical minimum IT-load denominator or sampling/interpolation rule.

`runtime/snow-v6/reporting.js` contains pure read-only functions; there is no UI, socket, device write, alert delivery, actuator or reset API. Its outputs always identify the simulation scope. The integrated review demo consumes the functions, while rendered web-HMI and field usability acceptance remain separate.

## API

- `alarmHeader(modelSnapshot, {quality:'FRESH'})` supplies status, counts, priority text/symbols, uncertainty and local-hold visibility. Missing/stale evidence cannot yield Normal; a known P1/P2 keeps its severity with disclosed uncertainty.
- `createAlarmReporter().observe(modelSnapshot, {sequence:model.seq})` returns the header and lifecycle events. UPS initial/prolonged rows share one lifecycle family; reported confirmed/released fire stages can escalate within P1. Loss of evidence never creates a cleared event. A retained local hold remains distinct from an alarm indication clearing.
- `reporter.snapshot()` serializes the small state. `createAlarmReporter({state})` restores it with strict shape, identity, clock/sequence, alarm-family and stage validation. Persistence and integrity protection of this JSON remain the caller's responsibility. The module itself does not claim a durable disk store.
- `fromMeterReceipt(receipt)` converts an existing model `meter` receipt with quantity `power`, preserving capture/receipt time, sample identity and configuration version/hash.
- `powerWindow({boundary, samples, configurations, from, to, asOf, maxHoldS})` calculates the half-open interval `[from,to)`. `boundary` explicitly names pod, device, unit and `FACILITY_TOTAL`, `IT_NETWORK`, `COOLING` or `HEAT_RECOVERY`. Root model `configHistory` is accepted directly. The caller supplies complete configuration history through `asOf`.
- Results distinguish `energyKWh` and `meanKW` for a complete window from `partialEnergyKWh` and `meanCoveredKW` for covered intervals. Gaps, coverage duration, original captures and configuration segments remain explicit. `windowEndKW/windowEndQuality` are evaluated at `evaluatedAt:to`, even when `asOf` is later; they are not labeled current.
- `pue({facility, itNetwork, minimumItKW})` needs distinct complete PM-01 and IT+network power windows with matching pod, time interval and configuration history. A missing IT/network boundary yields a null value, never a nominal-server estimate. The caller's minimum is explicitly a fixture policy. Thermal energy is not an electrical denominator.

## Verification

Command: `node tests/snow-v62-reporting.js`.

Actual result: 21 tests passed; zero failed. Raw first and final outputs are retained as `first-run.log` and `final-run.log`. The manifest records current hashes. Root independently read the module and requested strict restored-state validation plus the explicit window-end naming; both changes and targeted negatives were added before the final pass. The website agent independently integrated the functions into its actual model/PM-01 demo and reported that demo checks passed.

Tests cover source shapes/text, P1/P2 header invariants, unknown/unclassified input, local holds, actual model UPS lifecycle, same-priority reported fire escalation, uncertain alarms across JSON restore, idempotent retry, conflicting/reordered/cross-pod snapshots, malformed restored state, irregular sampling, valid zero, stale gaps, missing/invalid/nonfinite values, late arrivals, duplicates/conflicts, configuration boundaries, original model meter receipts, thermal units, absent/overlapping/low-load/incomplete PUE boundaries and finite arithmetic.

An independent per-second oracle enumerates 81 combinations of zero/positive/missing readings at four instants across one configuration transition. Bounds: an eight-second window, two configurations, maximum hold two seconds. It checks covered duration, partial energy and complete-window availability. This is a bounded arithmetic check, not a proof of physical metering or all possible implementations.

Module bounds: 64 alarm rows/unknown rows, 64 retained lifecycle families, 4,096 samples, 256 configuration revisions, 31-day maximum reporting window, explicit maximum sample hold between one second and one day. Time uses nonnegative integer simulation seconds bounded at 1e9. Integration uses a declared left-held value until the next capture, configuration change or expiry; no interpolation crosses a gap or configuration transition.

## Remaining evidence

Approved meter mappings and units, calibrated synchronized facility/IT/network measurements, complete authoritative configuration history, commissioned sample rates/freshness/interpolation policy and a defensible IT-load minimum are needed for actual energy/PUE acceptance. Reported alarm transitions do not establish physical detection, certified clear semantics, protective reset or safe re-entry. UI wiring, rendered accessibility and operator acceptance require their own checks. No authorized hardware or Kubernetes cluster result is claimed.
