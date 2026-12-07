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
| T09 | still open | LOCAL_CHECKS_PASSED | The recorded one-node isolated fixture has built and executed the image, CNI cut/recovery, both Pod replacements, durable projection and exclusive CPU transfer. See evidence/snow-v62/github-acceptance/47937458882/cluster-independent-review.md for exact tested source and limits. Production/multi-host placement and previous-owner recovery remain open: a cold edge preserves unresolved old ownership and requires authenticated previous-owner release or a separately approved fencing protocol. Actual GPU/tenant checkpoint and hardware acceptance remain separate. |

## Actual run

- Commit: `818cecaa46895af949f808b33e198446cb35a949`; tree: `62d76183feb865b2409a1807ce567fda69fa4f59`; clean checkout: **true**.
- Node: `v24.22.3`; OpenSSL: `OpenSSL 3.0.13 30 Jan 2024 (Library: OpenSSL 3.0.13 30 Jan 2024)`.
- Commands: **42 passed**, **1 failed**, **0 blocked**.
- The 18 suites inside `tests/all.js` are included in that command and are not another set of 18 commands.
- Cluster: **still open**. No dedicated authorized cluster was used. YAML or loopback success is not a cluster result.
- Hardware: **still open**. No authorized device or physical write was used.

## Every command

| Command | Outcome | Seconds | Raw log |
|---|---|---:|---|
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/all.js` | PASSED | 7.368 | [all.log](all.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/investor.js` | PASSED | 2.159 | [investor.log](investor.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/architecture-v4.js` | PASSED | 1.199 | [architecture-v4.log](architecture-v4.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/architecture-coverage-v4.js` | PASSED | 0.029 | [architecture-coverage-v4.log](architecture-coverage-v4.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/device-bench-v5.js` | PASSED | 0.128 | [device-bench-v5.log](device-bench-v5.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/regional-tls-v5.js` | PASSED | 1.127 | [regional-tls-v5.log](regional-tls-v5.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/compute-provider-v5.js` | PASSED | 0.057 | [compute-provider-v5.log](compute-provider-v5.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/catalog-v5.js` | PASSED | 15.470 | [catalog-v5.log](catalog-v5.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/energy-fleet-backup-v5.js` | PASSED | 0.618 | [energy-fleet-backup-v5.log](energy-fleet-backup-v5.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/commissioning-v5.js` | PASSED | 0.061 | [commissioning-v5.log](commissioning-v5.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/governance-v5.js` | PASSED | 0.736 | [governance-v5.log](governance-v5.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/fleet-load-v5.js` | PASSED | 3.550 | [fleet-load-v5.log](fleet-load-v5.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/architecture-coverage-v5.js` | PASSED | 0.029 | [architecture-coverage-v5.log](architecture-coverage-v5.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/fleet-ha-v5.js` | PASSED | 1.986 | [fleet-ha-v5.log](fleet-ha-v5.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/workset-compute.js` | PASSED | 2.070 | [workset-compute.log](workset-compute.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/investor-fleet.js` | PASSED | 10.189 | [investor-fleet.log](investor-fleet.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/investor-launcher.js` | PASSED | 1.729 | [investor-launcher.log](investor-launcher.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/snow-v6.js` | PASSED | 9.106 | [snow-v6.log](snow-v6.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/snow-v6-placement.js` | PASSED | 0.167 | [snow-v6-placement.log](snow-v6-placement.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/snow-v61-recovery.js` | PASSED | 3.956 | [snow-v61-recovery.log](snow-v61-recovery.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/snow-v61-meters.js` | PASSED | 0.106 | [snow-v61-meters.log](snow-v61-meters.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/snow-v61-advisories.js` | PASSED | 0.054 | [snow-v61-advisories.log](snow-v61-advisories.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/snow-v62-identity.js` | PASSED | 3.237 | [snow-v62-identity.log](snow-v62-identity.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/snow-v62-telemetry.js` | PASSED | 0.460 | [snow-v62-telemetry.log](snow-v62-telemetry.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/snow-v62-alarms.js` | PASSED | 0.830 | [snow-v62-alarms.log](snow-v62-alarms.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/snow-v62-power.js` | PASSED | 0.560 | [snow-v62-power.log](snow-v62-power.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/snow-v62-provenance.js` | PASSED | 0.187 | [snow-v62-provenance.log](snow-v62-provenance.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/snow-v62-alarm-integration.js` | PASSED | 13.225 | [snow-v62-alarm-integration.log](snow-v62-alarm-integration.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/snow-v62-workloads.js` | PASSED | 0.387 | [snow-v62-workloads.log](snow-v62-workloads.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/snow-v62-sync.js` | PASSED | 1.468 | [snow-v62-sync.log](snow-v62-sync.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/snow-v62-meter-quantities.js` | PASSED | 0.213 | [snow-v62-meter-quantities.log](snow-v62-meter-quantities.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/snow-v62-sensors.js` | PASSED | 0.128 | [snow-v62-sensors.log](snow-v62-sensors.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/snow-v62-thermal.js` | PASSED | 0.317 | [snow-v62-thermal.log](snow-v62-thermal.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/snow-v62-reporting.js` | PASSED | 0.070 | [snow-v62-reporting.log](snow-v62-reporting.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/snow-v62-demo.js` | PASSED | 3.462 | [snow-v62-demo.log](snow-v62-demo.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/snow-v62-viewer.js` | PASSED | 3.672 | [snow-v62-viewer.log](snow-v62-viewer.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/snow-v62-deployment.js` | PASSED | 5.195 | [snow-v62-deployment.log](snow-v62-deployment.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/snow-v62-traceability.js` | PASSED | 0.042 | [snow-v62-traceability.log](snow-v62-traceability.log) |
| `bash -n deploy/snow-v61/check-cluster.sh` | PASSED | 0.002 | [cluster-script-syntax.log](cluster-script-syntax.log) |
| `bash -n deploy/snow-v62/check-cluster.sh` | PASSED | 0.002 | [v62-cluster-script-syntax.log](v62-cluster-script-syntax.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/browser.js` | PASSED | 12.230 | [browser.log](browser.log) |
| `python3 tests/investor-browser.py` | PASSED | 3.198 | [investor-browser.log](investor-browser.log) |
| `/opt/hostedtoolcache/node/24.22.3/x64/bin/node tests/snow-v62-viewer-browser.js` | FAILED | 5.987 | [viewer-browser.log](viewer-browser.log) |

## Source and test mapping

171 complete rows are available as [Markdown](source-to-test-matrix.md), [CSV](source-to-test-matrix.csv) and [JSON](source-to-test-matrix.json).

No physical device, real carrier, Kubernetes cluster, clinical/domain product or production deployment is certified by this run. Sources and blocked access remain explicit in [source-census.json](source-census.json).
