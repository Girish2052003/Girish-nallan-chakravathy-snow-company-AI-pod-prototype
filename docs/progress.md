# Work list and release history

For the checks Tim can run today, start with the [README](../README.md). To change one result, find its [engineering requirement](snow-v64-requirement-index.md), [manual passage](snow-v64-manual-clauses.json) and [test or field owner](snow-v64-evidence-map.json). Use the result for the commit being reviewed.

## Pick up a ticket

1. Record your issue or pull request, owner, reviewer and `git rev-parse HEAD`.
2. Name the source, requirement, files and test. In the table, “requires” means a specific output another ticket supplied. An agreed message format can be reused while its author works on a later change.
3. Save the command and actual result. Include the failing case, the fix, any missing input and who can supply it. The reviewer repeats the check before accepting it.

These T numbers identify **agent work packages**. Tim's **T01–T09 engineering requests** use a separate set of IDs. Use the [engineering index](snow-v64-requirement-index.md) when looking for his product checks.

| Ticket | Wave | Owner | Requires | Work and evidence | Reviewer |
|---|---|---|---|---|---|
| T00 | W0 | A0 | — | Pin the starting commit, versions and IDs (R11, R20). | A10 repeats the setup. |
| T01 | W0 | A1 | — | Record the source, units, pod type and open questions. Keep both XS energy estimates (R01, R08, R20). | A0 checks the source. |
| T02 | W1 | A2 | T00, T01 | Agree on the message, identity, version and receipt. Supply one accepted and one refused example (R02, R11, R14, R16). | A7 reads both examples. |
| T03 | W1 | A3 | T00, T01 | Give the clock, units and inputs. Show one air and one water case another reader can calculate (R01, R07, R15, R17). | A10 repeats the sums. |
| T09D | W1 | A9 | T00, T01 | Name the rule, assumptions and failure that would break it (R03, R06, R11, R13, R14, R16). | A0 records the limits. |
| T04 | W2 | A4 | T02, T03 | Test one read-only device or farm signal, bad data, link loss, replay and local recovery (R02, R03, R09, R13, R17). | A9 reviews the local response. |
| T05 | W2 | A5 | T02, T03 | Show an allowed job, a job that just fails to fit, and who holds the resource on link loss (R04–R06, R10, R18). | A10 checks the result independently. |
| T06 | W2 | A6 | T01, T02 | Test a notice, update, expiry and clearance. Check shared assets and confirm that seeing the alarm cannot restart work (R08–R10, R12, R13). | A9 checks who can clear the hold. |
| T07 | W2 | A7 | T02 | Check identity, a repeat request, service loss and saved receipts across a restart (R11, R14, R16). | A2 checks old and new messages. |
| T08 | W3 | A8 | T04, T06, T07 | Show the last gateway reading, source, drill label, fault and receipt in the browser (R12, R19). | A10 repeats the browser test. |
| T10 | W3 | A10 | T04, T05, T06, T07 | Test across real local processes. Save working and failing cases, versions and outputs. Count model sites and actual processes separately (R05, R14, R18). | A0 checks the recorded version. |
| T09R | W4 | A9 | T08, T09D, T10 | Check failures and passes independently. Record the model limits and remaining site evidence. | A reviewer other than the author signs the result. |
| T11 | W4 | A11 | T09R | Run the demo and restore from a fresh checkout. Publish instructions and evidence (R19, R20). | A0 checks the handoff. |

The [company work packages](company-platform.md#9-agent-work-packages--additive-no-cyclic-prerequisites) cover the C01–C16 requirements. The [site checks](decisions.md) name who can supply evidence for a rig test (W5) or limited field pilot (W6).

## Which release showed what?

| Version | What changed and where to find the result |
|---|---|
| First browser demo | Commit `8c87c80` contained 17 repeatable checks. The [fleet evidence](../evidence/verification.md) covers the later five-gateway demo. |
| Company and investor | The [company design](company-platform.md) introduced 39 workflow profiles. The [investor checks](../evidence/investor-v3.md) added SQLite, seven CPU workers, signed results and local contracts. [V3.1 CI](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/46207685081) exercised five gateways, worker leases, central loss and both browsers. |
| V4 and V5 | [V4](architecture-v4.md) added checks for rights, schedules, messages and saved history. [V5](architecture-v5.md) added more device reads, local TLS, recovery, load tests and backup. Both guides link to their actual GitHub runs. |
| V6 and V6.1 | The [first electrical simulator](snow-v6.md) covered the nine engineering requests. [V6.1](snow-v61.md) ran the controller and site in separate processes and kept restart records. |
| V6.2 | [Publication results](snow-v62-publication-results.md) record PR #5, 43 software commands, the isolated cluster and 171 source rows. The [first local run](../evidence/snow-v62/README.md) retains the earlier two blocked browser commands. |
| V6.3 | PR #6 added clock, recovery, ownership, stale alarm and source checks. The earlier shutdown timeout stayed in the record. The [matched run](../evidence/snow-v63/accepted-47967393207/README.md) and its [172-row matrix](../evidence/snow-v63/accepted-47967393207/source-to-test-matrix.md) identify what later passed. |
| V6.4 | PR #7 added the Power passage index, file review, device and network exercises. The [receipt](../evidence/snow-v64/integrated-run/README.md) records 74 passing regression commands for the earlier tested tree. Public file retrieval, network and cluster checks have separate results. |

Use the [engineering walkthrough](snow-v64-acceptance.md) to start with one XS and one NOC before adding the larger pod. The [field gates](snow-v62-field-gates.md) remain open until the named owners supply site evidence. The [earlier wording and records](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/blob/f0f7d6a941ab7e3af141d25c5024c0accde78984/docs/progress.md) include the dated branches, prior failures, review assignments and publication records.
