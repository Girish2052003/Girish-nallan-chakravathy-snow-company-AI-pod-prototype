# Snow Nexus V6.2 — current verification summary

## Tim’s nine results

| Check | Verification level | Actual local result | Remaining gap |
|---|---|---|---|
| T01 | verified in simulation | LOCAL_CHECKS_PASSED | Authorized router/VPN/carrier setup, management/customer VLAN policy, surveyed routes, actual session failover, measured bandwidth and long-loss retention. |
| T02 | verified in simulation | LOCAL_CHECKS_PASSED | Approved PM-01/PDU maps, MIB/OIDs, supported Redfish resources, SNMPv3 and TLS identities, calibrated read-only hardware comparison. |
| T03 | verified in simulation | LOCAL_CHECKS_PASSED | Owner-approved production CA/device keystore/attestation and provisioning access, operational rotation/revocation, broker/VPN integration and independent security acceptance. |
| T04 | verified in simulation | LOCAL_CHECKS_PASSED | Approved CTL-601 revision, exact installed point membership/polarity, commissioned timers/clear semantics, alarm routing and witnessed physical detection/readback. |
| T05 | verified in simulation | LOCAL_CHECKS_PASSED | Authorized UPS/end-of-life load rig, approved BMC/PLC startup sequence and local reset authority, actual GPU scheduler stop/checkpoint/readback, process-isolated field deployment. Actual NOC-leased CPU work stops conservatively during authority/transport loss; persistent local reporting/model operation is separate. A cold edge boot cannot recover an outstanding old reservation without authenticated previous-owner release or separately approved fencing. |
| T06 | verified in simulation | LOCAL_CHECKS_PASSED | Authorized measured Redfish write/readback and mapping, instrumented <=10second result, mapped PDU currents/priorities; fan-only shed recovery needs approved local policy. Simulation timing is not hardware timing. |
| T07 | verified in simulation | LOCAL_CHECKS_PASSED | Approved installed identity/map, phase reference, CT/scaling/units, capture clocks, calibration, signed configuration source and authorized meter comparison; no guessed allocation across a config boundary. |
| T08 | verified in simulation | LOCAL_CHECKS_PASSED | Approved PM10 entry/clear thresholds, dwell/hysteresis/recirculation limits, actual AT-101/damper readback, site topology/geometry, official feed policy and local incident authority. |
| T09 | still open | LOCAL_CHECKS_PASSED | The new signed-reporting/CPU package is implemented but the image has not been built and no Kubernetes cluster has executed it. Need a dedicated disposable NetworkPolicy-enforcing cluster, persistent storage, build/runtime tools and locally loaded image; run the V6.2 acceptance script and retain policy-cut plus both-pod replacement logs. Cold edge restart preserves unresolved old ownership; authenticated previous-owner release or separately approved fencing is required before work can resume. Actual GPU/field acceptance remains separate. |

## Actual run

- Commit: `6b52a50057a09a58eb863e0ec64f23b5e1520450`; tree: `b4226d6f996bd21164533ed88821a2cfaa4fb715`; clean checkout: **true**.
- Node: `v24.22.3`; OpenSSL: `OpenSSL 3.5.9 29 Sep 2026 (Library: OpenSSL 3.5.9 29 Sep 2026)`.
- Commands: **40 passed**, **0 failed**, **2 blocked**.
- The 18 suites inside `tests/all.js` are included in that command and are not another set of 18 commands.
- Cluster: **still open**. No dedicated authorized cluster was used. YAML or loopback success is not a cluster result.
- Hardware: **still open**. No authorized device or physical write was used.

## Every command

| Command | Outcome | Seconds | Raw log |
|---|---|---:|---|
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/all.js` | PASSED | 6.958 | [all.log](all.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/investor.js` | PASSED | 2.120 | [investor.log](investor.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/architecture-v4.js` | PASSED | 1.011 | [architecture-v4.log](architecture-v4.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/architecture-coverage-v4.js` | PASSED | 0.081 | [architecture-coverage-v4.log](architecture-coverage-v4.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/device-bench-v5.js` | PASSED | 0.190 | [device-bench-v5.log](device-bench-v5.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/regional-tls-v5.js` | PASSED | 0.874 | [regional-tls-v5.log](regional-tls-v5.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/compute-provider-v5.js` | PASSED | 0.118 | [compute-provider-v5.log](compute-provider-v5.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/catalog-v5.js` | PASSED | 11.587 | [catalog-v5.log](catalog-v5.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/energy-fleet-backup-v5.js` | PASSED | 0.421 | [energy-fleet-backup-v5.log](energy-fleet-backup-v5.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/commissioning-v5.js` | PASSED | 0.090 | [commissioning-v5.log](commissioning-v5.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/governance-v5.js` | PASSED | 0.744 | [governance-v5.log](governance-v5.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/fleet-load-v5.js` | PASSED | 3.371 | [fleet-load-v5.log](fleet-load-v5.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/architecture-coverage-v5.js` | PASSED | 0.062 | [architecture-coverage-v5.log](architecture-coverage-v5.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/fleet-ha-v5.js` | PASSED | 1.704 | [fleet-ha-v5.log](fleet-ha-v5.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/workset-compute.js` | PASSED | 2.164 | [workset-compute.log](workset-compute.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/investor-fleet.js` | PASSED | 10.323 | [investor-fleet.log](investor-fleet.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/investor-launcher.js` | PASSED | 1.393 | [investor-launcher.log](investor-launcher.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/snow-v6.js` | PASSED | 10.571 | [snow-v6.log](snow-v6.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/snow-v6-placement.js` | PASSED | 0.233 | [snow-v6-placement.log](snow-v6-placement.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/snow-v61-recovery.js` | PASSED | 4.063 | [snow-v61-recovery.log](snow-v61-recovery.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/snow-v61-meters.js` | PASSED | 0.114 | [snow-v61-meters.log](snow-v61-meters.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/snow-v61-advisories.js` | PASSED | 0.075 | [snow-v61-advisories.log](snow-v61-advisories.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/snow-v62-identity.js` | PASSED | 3.989 | [snow-v62-identity.log](snow-v62-identity.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/snow-v62-telemetry.js` | PASSED | 0.656 | [snow-v62-telemetry.log](snow-v62-telemetry.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/snow-v62-alarms.js` | PASSED | 0.978 | [snow-v62-alarms.log](snow-v62-alarms.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/snow-v62-power.js` | PASSED | 0.812 | [snow-v62-power.log](snow-v62-power.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/snow-v62-provenance.js` | PASSED | 0.218 | [snow-v62-provenance.log](snow-v62-provenance.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/snow-v62-alarm-integration.js` | PASSED | 16.327 | [snow-v62-alarm-integration.log](snow-v62-alarm-integration.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/snow-v62-workloads.js` | PASSED | 0.289 | [snow-v62-workloads.log](snow-v62-workloads.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/snow-v62-sync.js` | PASSED | 1.424 | [snow-v62-sync.log](snow-v62-sync.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/snow-v62-meter-quantities.js` | PASSED | 0.216 | [snow-v62-meter-quantities.log](snow-v62-meter-quantities.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/snow-v62-sensors.js` | PASSED | 0.311 | [snow-v62-sensors.log](snow-v62-sensors.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/snow-v62-thermal.js` | PASSED | 0.397 | [snow-v62-thermal.log](snow-v62-thermal.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/snow-v62-reporting.js` | PASSED | 0.101 | [snow-v62-reporting.log](snow-v62-reporting.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/snow-v62-demo.js` | PASSED | 3.215 | [snow-v62-demo.log](snow-v62-demo.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/snow-v62-viewer.js` | PASSED | 3.504 | [snow-v62-viewer.log](snow-v62-viewer.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/snow-v62-deployment.js` | PASSED | 5.840 | [snow-v62-deployment.log](snow-v62-deployment.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/snow-v62-traceability.js` | PASSED | 0.082 | [snow-v62-traceability.log](snow-v62-traceability.log) |
| `bash -n deploy/snow-v61/check-cluster.sh` | PASSED | 0.003 | [cluster-script-syntax.log](cluster-script-syntax.log) |
| `bash -n deploy/snow-v62/check-cluster.sh` | PASSED | 0.003 | [v62-cluster-script-syntax.log](v62-cluster-script-syntax.log) |
| `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node tests/browser.js` | BLOCKED | 0.335 | [browser.log](browser.log) |
| `python3 tests/investor-browser.py` | BLOCKED | 0.603 | [investor-browser.log](investor-browser.log) |

## Source and test mapping

171 complete rows are available as [Markdown](source-to-test-matrix.md), [CSV](source-to-test-matrix.csv) and [JSON](source-to-test-matrix.json).

No physical device, real carrier, Kubernetes cluster, clinical/domain product or production deployment is certified by this run. Sources and blocked access remain explicit in [source-census.json](source-census.json).
