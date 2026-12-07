# Independent baseline and V6.2 integration review

Review date: 2026-12-07. Reviewer: baseline/workload subagent. This is a private working review, not a claim of field acceptance.

## Baseline and scope

The original V5 GitHub commit was `7021425cc08297d6edfc8d6bbfbd1e42615bee49`. The parent recovered the existing V6/V6.1 combined handoff, applied it on the local review branch and compared all 166 tracked files with the handoff source archive. The immutable local restored baseline is `f42695b05ad6845d91f983a27757e9fd4fd80488` in `snow-baseline`. This review did not push, merge, deploy, contact external people, connect to production devices or issue physical controls.

`baseline-file-review-coverage.csv` records the baseline commit, SHA-256, byte count, line count, review depth, reviewer and qualification for all 166 baseline tracked files. The completed team content review comprises **150 full semantic text reads, 15 complete historical evidence text reads and one visually inspected historical JPEG**. The baseline reviewer read all runtime/model/test/schema/UI/workflow/deployment code and the historical evidence; root completed the 22 remaining README/PLAN/docs files listed by reviewer in the CSV. There are no inventory-only or partial-read entries remaining. A full content review is distinct from execution evidence, exhaustive formal verification or proof that every possible defect has been found. Historical logs and the screenshot are not fresh executions.

The working V6.2 model, recovery, validation, alarm-observation evaluator and its tests, power/provenance/alarm-integration tests, signed push-sync and its tests, and new workload bridge were read separately. `baseline/reviewed-working-sha256.json` identifies the bytes seen at this review checkpoint; parent integration may change them afterward. This is not a final release manifest.

## Baseline behavior and evidence

V5 keeps several substantial software properties which should remain intact: SQLite dispatch reservations, durable revision fencing, accepted workload readback, local protective holds, current-session requirements after restart, per-site and tenant entitlement, EEA placement policy, shared grid/network capacity checks, signed regional envelopes, temporary mutual-TLS identities, private backups, supervisor ownership and qualified recovery boundaries. These mechanisms should be reused rather than bypassed by a new Snow-specific path.

All 36 V5 field acceptance flags remain false. Public model inputs and local CPU computations do not establish physical GPU, thermal, meter, certificate provisioning, Kubernetes or field acceptance.

### Corrected reset suspicion

An initial reading suggested that `runtime/store.js` reset discarded existing farm availability. Reproduction disproved that suspicion: `engine.reset()` retains `previousTelemetry.farm`, and reset is deferred while peers are uncertain or held. A temporary four-case regression verified preservation, invalid/stale handling, SQLite replay and the independent protective latch. The initial result is retained in `baseline/reset-before.log`. The unnecessary temporary test was removed and neither `runtime/store.js` nor existing V5 behavior was changed. This must not be reported as a fixed defect.

### Baseline regression entry points

`node tests/all.js` covers the older 18-suite group; it is not the complete later V4/V5/investor/browser suite. The parent ran a separate clean-baseline 22-command regression and preserved exact commands, outputs, durations and exit codes under `baseline-full/results.json` and adjacent logs. All 22 commands returned exit code 0. I did not independently repeat that broad run during shared integration.

The commands were: `node tests/all.js`, `node tests/investor.js`, `node tests/architecture-v4.js`, `node tests/architecture-coverage-v4.js`, `node tests/device-bench-v5.js`, `node tests/regional-tls-v5.js`, `node tests/compute-provider-v5.js`, `node tests/catalog-v5.js`, `node tests/energy-fleet-backup-v5.js`, `node tests/commissioning-v5.js`, `node tests/governance-v5.js`, `node tests/fleet-load-v5.js`, `node tests/architecture-coverage-v5.js`, `node tests/fleet-ha-v5.js`, `node tests/workset-compute.js`, `node tests/investor-fleet.js`, `node tests/investor-launcher.js`, `node tests/snow-v6.js`, `node tests/snow-v6-placement.js`, `node tests/snow-v61-recovery.js`, `node tests/snow-v61-meters.js`, `node tests/snow-v61-advisories.js`. Consult the JSON for any command flags used by the actual runner.

The available runtime reported Node `v24.22.3` and OpenSSL `3.5.9 29 Sep 2026`. Docker, kubectl, kind, k3s, k3d and podman were not on PATH. Absence of these local executables does not prove that no authorized cluster exists; it does mean that local manifest validation cannot be relabelled as a real isolated-cluster test. Browser verification is a separate parent scope.

## Reproduced V6.1 input and freshness gaps

The actual old-baseline witnesses are retained in `baseline/v61-negative-witnesses.log`.

1. NOC `acceptPage` accepted an impossible partial state containing `running:999` and `trip:true` without a full validated model snapshot.
2. NOC ingestion accepted a meter with an unregistered identifier, negative value, fabricated configuration hash and unit `bananas`.
3. Transport-connected catchup (`cursor < head`) could make a previous local ash snapshot appear freshly observed. A transport response alone is not freshness of the plant observation.

The parent implemented shared snapshot/meter validation and a quality projection which distinguishes catchup, history gaps, age, clock uncertainty, source replacement and unavailable transport. Parent provenance tests include local HTTP behavior where a reachable source that produces no new observations ages stale.

Additional old-baseline observations were explicitly not asserted as field defects without source interpretation: local ash changes the simulated intake status without necessarily changing jobs; an injected all-feed loss differs from the separate grid-loss event. These are modeling/authority questions, not evidence that any physical system is safe or unsafe.

## Workload bridge implemented in this scope

Owned files are `runtime/snow-v6/workload-bridge.js` and `tests/snow-v62-workloads.js`. No V5 dispatch, worker, executor, model or recovery source was changed by this reviewer.

The additive bridge uses the existing SQLite `createDispatch`, `createWorker` and `createComputeExecutor`. Signed model observations determine the locally permitted job IDs. Grid loss, unavailable cap control, cap-induced job throttling, trip and conservative observation holds stop the actual local CPU executor. A model flag such as `fixtureStopReceipt:true` is not accepted as a central ownership release. The NOC retains the original reservation until the existing V5 worker reports the current fenced offer after awaiting actual thread termination.

A desired move never releases source ownership. The original source must reconnect in the correct current boot/session, receive the current revision, terminate actual local CPU work and return authenticated readback. The second site's eligibility is checked with the existing placement policy, including immutable tenant, allowed sites/countries, canonical EEA membership, portable/checkpoint metadata and source identity. Pinned work cannot be relocated. The destination starts its actual CPU executor only after its workset readback has been accepted.

Requests use per-edge generated Ed25519 keys and bearer secrets. Signatures bind method, path, pod, boot and exact body. Keys are generated only for the isolated fixture and remain in memory; no production identity claim is made. The coordinator persists reservation state, immutable job metadata, site-policy binding, observation ordering and retired boot history. On coordinator restart, prior observations are not considered fresh until new current-session evidence arrives. Separate current revision and boot checks prevent forged, wrong-site, replayed or new-boot replacement receipts from releasing outstanding reservations.

The API is deliberately narrow: `fixtureIdentity(pod)`, `openCoordinator({filename,sites,identities,...})`, `createLocalEdge({site,identity,model})`, coordinator job registration and desired move, edge observation/synchronization and inspection snapshots. V5 dispatch/readback bodies remain unchanged. The network binds to `127.0.0.1`; no remote device endpoints are accepted. Inspectable events distinguish local thread-stop completion, signed workset acknowledgment and desired moves.

### Bounds and assumptions

- At most 8 provisioned fixture sites and 128 immutable fixture jobs; the test provisions four policy entries but executes only XS-01 and P40 L-02. Two extra entries are cross-tenant and US/EEA negative cases.
- At most 128 retired boots per site, current observations age out after 5 seconds, HTTP body size is bounded to 128 KiB, request timeout is 1.5 seconds and connection count is bounded.
- The durable reservation algorithm is the existing V5 dispatch protocol. A request signer is assumed to be the provisioned local fixture process, and responses are trusted within the loopback test. This is not device attestation, a compromised-edge defense or production PKI.
- The actual computation is a synthetic restartable CPU matrix task. It does not transfer a real checkpoint, preserve GPU memory, migrate a tenant dataset, reproduce real GPU draw or establish a real physical cap application time.
- No timer expiration alone releases a reservation. Unknown worker state can reduce availability, which is the intended conservative outcome.

### Executed workload checks

Exact command: `node --no-warnings tests/snow-v62-workloads.js` from the active repository. All three sequential recorded runs passed. Earlier runs are retained in `baseline/workload-bridge-first.log` and `baseline/workload-bridge-reviewed.log`; the shared-validation/EEA update is retained in `baseline/workload-bridge-shared-validation.log`.

The actual loopback/SQLite/worker-thread exercise verifies cap-induced stop, unavailable cap-control stop, grid-loss stop, retained source reservations during disconnect, forged token/signature rejection, wrong-site readback rejection, reboot replacement rejection, coordinator restart, old revision rejection, pinned and cross-tenant denial, US/EEA denial, destination execution only after accepted source release, and actual destination output digest/32,768 multiply-accumulates. Signed snapshots with any of `powerHold`, `observationHold` or `observationHoldLatched` together with local jobs are rejected. These are actual local software/process checks in a simulation context, not hardware or cluster acceptance.

The parent is the independent reviewer of these two files. This reviewer does not self-approve its implementation.

## Independent review findings on parent V6.2 work

All substantive findings below were addressed in the current working tree and the focused regressions were rerun independently. The final clean-checkout run and release manifest remain root integration responsibilities.

| Finding | Evidence and consequence | Parent response / state |
|---|---|---|
| Latched observation hold inconsistent with LOCAL jobs | Common snapshot validator checked `powerHold` and `observationHold` but did not check `observationHoldLatched` or require latched implies held. My bridge independently rejects all three. | Resolved: shared validator requires latched implies held and rejects LOCAL work under any hold. |
| Fan-only shedding has no recovery authorization | From a fresh XS with `bothAt:null`, fan cap/control failure plus a fresh overloaded PDU sheds a server. Restored cap link and fan health do not restore the server, because clearing requires a prior feed-restoration epoch. | Resolved conservatively: source lacks a fan recovery timer/authorization. Snapshot exposes `shedRecoveryRequired`/`LOCAL_RECOVERY_POLICY_REQUIRED`; test retains shedding after fan restoration. Approved local recovery policy remains a field input; no automatic reenergization invented. |
| Same-version configuration fork accepted | After v1/samplePeriod5, a later valid full definition v1/samplePeriod10 with its correctly recomputed hash is accepted by `acceptPage`. Model itself cannot emit this history. | Resolved: durable immutable version/hash/activation registry rejects forks and out-of-order activation histories; bounded to 256 configurations. |
| Meter outside known configuration interval accepted | After v2 is known active at 10, a v1 reading captured at 15 with a self-claimed null supersession is accepted. Row-local hash validity does not establish historical activation. | Resolved: cross-check against all known later activations; newly learned transitions also reject retroactive contradictions in accepted samples. Explicit-version ambiguity at an equal simulated timestamp remains declared. |
| Local trip and leak restoration policy too weak | Current observation logic latches fire/touch/earth/intrusion only. Reported incomer/server trip can clear when a boolean returns false, and P40 explicit leak is unclassified and does not hold compute. Existing V5 latches local protective trip and critical leak/cooling indications. | Resolved: confirmed severe local trip/thermal/cooling/fire/electrical/intrusion observations latch; unclassified explicit leak holds/latches without an invented CTL priority. P40 IRC unavailability pauses the staged restart clock. Missing critical observations hold conservatively without fabricating a confirmed fault. |
| Unknown P40 leak observation did not hold | MISSING leak observation left a job LOCAL despite unusable critical observation. | Resolved: MISSING/STALE/INVALID leak produces a visible unclassified UNKNOWN, a non-latching observation hold and THROTTLED job; subsequent fresh normal capture permits recovery. |
| Duplicate meter receipt failed to advance logical clock | Exact duplicate sample at stream time 20 was omitted from saved history, allowing a later state receipt at 10. | Resolved: durable `lastReceiptAt` advances on every accepted event including deduplicated samples; clock rollback rejects after checkpoint reopen and duplicate receipt time participates in freshness. |
| Later configuration transition invalidated a previously accepted tagged capture | A v1 sensor frame captured at 15 was accepted; a later v2 snapshot claiming activation at 10 was then accepted because retroactive checking covered only meters. | Resolved: durable configuration entries preserve `maxTaggedObservedAt`; a newly learned later-version activation before an older accepted sensor capture rejects with `SENSOR_CONFIGURATION_HISTORY`. Exact independent before/after probe logs retained. |
| Internally recomputed thermal reference contradicted admission | A signed-shaped snapshot could report usable TCS 56 and a correctly recomputed thermal reference while retaining LOCAL work, no coolant-hot alarm and no hold. | Resolved: nonempty thermal inputs require monitored mode; monitored unknown temperatures require a hold; usable TCS above 55 / room above 32 require the corresponding observed P1 plus a severe latch and hold. Exact negative cases added to the final thermal suite. |
| Stale work-log task description | Work log initially claimed the disproved store reset fix. | Parent was asked to replace it with actual independent review and bridge scope; this report explicitly records the retraction above. |

Hashes validate the exact serialized public-model definition; they are not signatures or physical configuration attestations. No new numeric hardware limits, approved device maps, qualified alarm clear policy or remote recovery authority should be inferred from these local checks.

## Remaining review and acceptance obligations

### Latest independent focused execution

`baseline/independent-focused-results.json` records the earlier independent power, provenance, alarm integration and workload runs, all exit 0. After the final leak-quality and duplicate-clock fixes, `baseline/independent-review-fixes-results.json` records:

| Actual command | Result | Duration | Raw log |
|---|---|---:|---|
| `node --no-warnings tests/snow-v62-alarm-integration.js` | exit 0 | 12.689 s | `baseline/independent-review-fixes-snow-v62-alarm-integration.log` |
| `node --no-warnings tests/snow-v62-provenance.js` | exit 0 | 0.181 s | `baseline/independent-review-fixes-snow-v62-provenance.log` |
| `node --no-warnings tests/snow-v62-sync.js` | exit 0 | 1.357 s | `baseline/independent-review-fixes-snow-v62-sync.log` |

The first two specifically include missing/stale/invalid P40 leak evidence and duplicate meter stream-clock persistence across actual SQLite reopen. Earlier counterexamples and earlier pass logs remain unchanged. Timing here measures local test duration, not physical Redfish or PLC response.

### Independent signed outbound-sync review

The complete `runtime/snow-v6/push-sync.js` and `tests/snow-v62-sync.js` were read. The new path carries signed pages from an edge with no HTTP listener to a pinned loopback NOC. It binds pod/profile/source UUID to a provisioned Ed25519 key, signs the exact JSON payload, validates request and stream cursors, persists source identity/pending outbound packet/NOC receipts and accepts only matching signed NOC acknowledgments. Durable exact-request deduplication returns the saved receipt without refreshing observation age. A wrong signing key, pod, origin, receipt cursor, schema or payload cannot mutate accepted state in the exercised negative cases. A replaced source UUID is rejected. Pages, bodies, outboxes, receipt cache and checkpoint size are bounded.

Actual child-process tests kill both edge and NOC, restart them with stable source identity and a new process boot identifier, and recover the queued local ash observation and lost acknowledgment. A boot change is acceptable here because this is telemetry ingestion, not a workload ownership release. This distinction must remain explicit when combining the two paths.

No additional blocking protocol defect was found within the declared trusted pinned-key fixture assumptions. This is signed **loopback HTTP**, not a production VPN/TLS/privacy result. Fibre/4G are explicit transport states and traffic-class labels, not real link bandwidth/firewall/failover tests. The NOC clock establishes reception freshness of a simulator snapshot, not attested physical capture time. Shared input validation and duplicate-clock fixes apply to this path too.

### Deployment and historical evidence review

All five baseline deployment files were read in full. V6 uses a restricted namespace, non-root security contexts, read-only root filesystem, absent service-account token and a default-deny network policy. V6.1 adds per-role StatefulSets/PVCs, persists stream/cursor history and provides a shell runner restricted to a `kind-snow-v61-*` context and an initially absent namespace. These are source properties, not cluster execution results.

The old finite default scenario stops generating observations after its 13 events. With the new real observation-age check, a slow rollout or pod replacement may leave the last snapshot older than 30 seconds; the legacy runner's expectation of `FIXTURE` can then time out. Root was notified to document or revise bounded probes instead of asserting an unexecuted cluster pass.

All historical evidence text was read, including the preserved investor browser failure (`ERR_BLOCKED_BY_ADMINISTRATOR`) and the subsequent historical CI records. The JPEG shows the historical five-pod fleet simulation and its scenario controls, not physical hardware. Historical live hazard counts, model accuracies, load percentiles and CI success claims are treated as dated records; this review did not independently verify their external GitHub URLs or renew any live hazard query.

### Tagged XS sensor addition

Additional owned files are `runtime/snow-v6/manual-sensors.js` and `tests/snow-v62-sensors.js`. The source review identified all 14 published XS sensor tags, including three separate rack inlets. The module preserves tag/value/unit/quality/capture time and original configuration version/hash per reading. Canonical `Cel`, `%`, `ug/m3` and `Pa` units are explicitly normalized fixture conventions, not invented vendor registers or scales. Each incoming frame is a complete inventory snapshot: absent tags become MISSING with null values. Unusable envelope quality dominates per-row quality, so a GOOD row cannot rehabilitate an unavailable entire frame.

The four supported numeric predicates retain all rack evidence: inlet hot above 32, inlet cold below 10, inlet warning above 30, and intake drop at least 150 Pa. Simultaneous hot and cold racks both appear. P2 warnings alone mark the view DEGRADED and do not hold new work. The declared conservative fixture policy requires all 14 tags; unknown observations or active hot/cold conditions hold work. No numeric ash/storm entry threshold, physical command or recovery authority is invented. Severe protective latching belongs to root's model integration.

Late captures never overwrite newer evidence; exact duplicates do not renew capture freshness; a conflicting value at an identical capture instant remains INVALID until a later capture. Bound version/hash pairs cannot fork. Late frame history retains its supplied configuration instead of relabelling current points. The caller must validate the configuration's actual active interval. Unbound captures remain explicitly null-bound, not asserted to match a real configuration.

The sensor test ran twice, preserving `baseline/manual-sensors-first.log` and the independently requested envelope-quality correction in `baseline/manual-sensors-reviewed.log`. Latest command `node --no-warnings tests/snow-v62-sensors.js` returned exit 0 in 0.196 seconds. It checks all 14 omissions independently, every poor quality, malformed/nonfinite/range/unit inputs, exact thresholds, simultaneous hot/cold, stale retries, old/conflicting captures, immutable binding, actual SQLite close/reopen, malformed frames/state and bounded 64-frame/256-configuration retention. These are normalized observation and local persistence checks, not sensor calibration or field protection evidence.

Root integrated `sensor-frame` events, sensor aging, severe latching, alarm-list merging, complete per-tag capture configuration and NOC validation. The validator rebuilds all 14 readings and recomputes predicates/unknowns/holds, then compares them to the submitted view. The independent integrated run returned exit 0 in 13.062 seconds (`baseline/independent-tagged-sensor-integration.log`). Additional independent witnesses reject missing/duplicated tags, wrong units, wrong hashes, hidden hot-rack values, forged freshness and future captures. `baseline/tagged-sensor-review-probes.js` retains the executable history counterexample; `tagged-sensor-review-probes-before.log` records its actual acceptance before the fix, while `tagged-sensor-review-probes-after.log` records `SENSOR_CONFIGURATION_HISTORY` after the fix.

### P40 educational thermal reference

Final additional owned files are `runtime/snow-v6/thermal-reference.js` and `tests/snow-v62-thermal.js`. The pure, read-only module accepts existing typed P40 TCS and server-room observations. It distinguishes missing, stale, invalid and usable captures, and calculates only the public educational reference: TCS above 50 degrees C maps to 9,000 W per server; above 53 maps to 7,000 W. OEM throttle/shutdown temperature ranges are separate reference fields, not assertions that a device physically acted. The room's above-29 cap requirement and above-32 faster cap step remain explicitly numerically unspecified. A TCS number cannot fill that missing room parameter.

The module never issues a command, resets protection or invents a P40 one-feed cap. Missing either required temperature makes the combined envelope UNKNOWN; any independently known severe range stays visible. Observation time controls freshness, so a recent duplicate receipt cannot refresh an old capture. The default 60-second age limit is a declared fixture policy. The first actual test command `node --no-warnings tests/snow-v62-thermal.js` returned exit 0 in 0.108 seconds (`baseline/thermal-reference-first.log`), covering exact numeric boundaries, unknown and malformed input cases, freshness and feed-status independence. Root owns final snapshot/demo integration and validation. The website source reviewer freshly confirmed the exact comparison wording: TCS passes 50, above 53, above 55 and shutdown at 60 degrees C; every room row says above 29/32/40/45. The implementation therefore uses TCS shutdown at or above 60 and room shutdown strictly above 45, only as read-only reference ranges.

Root integrated the read-only thermal reference into P40 snapshots with the two original typed captures retained separately. Shared validation recomputes the reference and checks consistency with observation monitoring, severe P1 alarms and local admission holds. The final independent `node --no-warnings tests/snow-v62-thermal.js` run returned exit 0 in 0.558 seconds (`baseline/thermal-reference-final.log`); it includes actual model/snapshot/NOC ingestion, forged reference/authority/input/room cap rejection, stale inputs, XS exclusion and exact high/unknown-reference hold-downgrade witnesses. The final independent tagged history probe again rejected all malformed views and the retrospective configuration contradiction (`baseline/tagged-sensor-review-probes-final.log`).

All six subagent-owned files are frozen. Parent review of the bridge and sensor module is complete; thermal integration and consistency gates were read and exercised. No reproduced blocking software finding remains open in this focused review. Root must run the final clean-checkout regression, reconcile the source matrix and produce the final release manifest. Code review must distinguish the model's fixture ownership state from the bridge's actual CPU-process reservation/readback state.

### Final verification-script review — code only

After runtime freeze, root requested a bounded read-only review of `scripts/verify-snow-v62.js`, `scripts/render-snow-v62-evidence.js` and `tests/snow-v62-traceability.js`. All three files were read in full, and the renderer's bundled list was compared with the actual 18 entries in `tests/all.js`: they match. The four requirement rows without executable checks are explicitly background, editor or correspondence entries; none claims simulation verification. Direct test outcomes and bundled suite outcomes remain identified separately, with source and raw-log hashes. No field or cluster flag is promoted.

The review identified and root fixed three provenance/reporting gaps before final acceptance: the source-register bytes were not pinned to the tested manifest; end-of-run source drift was not checked; browser administrator policy denial was classified as a test failure instead of an environment block. The current code checks source-register and matrix hashes, records final Git status and changed source hashes, fails on source drift, rejects inconsistent PASSED records in rendering and retains separate browser dependency/policy block reasons. Raw log contents are hashed before mapping. The documented renderer command writes beside its manifest/logs, keeping relative evidence links valid.

No remaining material blocker was found for that documented clean-checkout workflow. This was code-only review, not a new suite execution or a claim that the upcoming final acceptance run had already passed. Runtime files remained frozen.

Real hardware application/readback timing, actual meter identities/register maps/calibration, PLC/BMS alarm detection and certified protective behavior, per-device provisioning/secure storage, real checkpoint semantics, approved site topology/freshness policies, authorized isolated-cluster execution and every V5 field gate remain separate evidence requirements. They cannot be supplied by a schema pass, generated key, synthetic input, successful CPU matrix or a proposed runbook.
