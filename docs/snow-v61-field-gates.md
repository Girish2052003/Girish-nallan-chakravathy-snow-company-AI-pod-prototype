# Snow acceptance gate | what is still needed

This list records what the team still needed after the V6.1 tests. Each row says who needs to provide information or run a test, and what result to keep. For the current test steps, open the [main guide](../README.md).

| Gate | Please provide or approve | Evidence to collect before passing |
|---|---|---|
| Source baseline | Authorized copies of the latest XS and 40 ft revisioned specs and control/alarm exports, including CTL-601, approved diagrams and the point/authority split. Share privately, not in this public repo. | Signed revision and change map. Record what supersedes the public app. |
| Connectivity | Approved carrier setup and rules, outbound VPN and management/customer segmentation, test path to an isolated NOC. | Fibre → 4G, both-links-down, restart and history recovery records from an isolated test. |
| Devices and identity | Actual PM-01, PDU, BMC and HM-FARM/PCP-01 point maps and supported scoped enrollment/revocation method. Redacted info only; no secrets by email or in Git. | Identify each device, verify provenance and stale/missing states, exercise rotation/revocation, and demonstrate config-linked calibrated readings. |
| Workload and cap | Approve a bench environment and define local safety authority/stop-receipt interface. Confirm how the one-feed exception and cap loss are evaluated. | Witness local grid/restart timing, instrument per-server cap readback under isolated approved conditions, show fault fallback and no duplicate work. |
| Alarms and ash | Obtain approved predicates, alarm timings, grouped-alarm semantics, independent reviewer and authorized site scopes. | Replay the approved alarm feed, distinguish official stale data from confirmed local ash/damper indications, and preserve local authority. |
| Kubernetes | Provide an authorized disposable test cluster with NetworkPolicy enforcement and persistent storage, not a site cluster. | Run deploy/snow-v61/check-cluster.sh; retain manifests/version, policy-cut and restart evidence; follow with separate operations review. |

## Copy-ready note to Tim (not sent)
Hi Tim,

I’ve finished the simulator tests for fibre-to-4G failover, the outage and restart sequence, and recovery after the edge and NOC processes restart. To validate those against Snow’s equipment rather than the public model, could you share the approved XS and 40 ft specs and CTL-601 alarm definitions, or point me to the right person for access? The redacted meter, PDU and BMC point maps and a supervised bench environment would let me verify telemetry, identity and cap readback.

I’ll keep the demo evidence separate from anything still awaiting hardware validation.

Best,
Girish
