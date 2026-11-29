# V3 investor extension — verification record

Baseline: GitHub `main` 41ee3c3c7ea2d06ec84d13a632d93c95f80ff3f3 before this work. The existing V2 evidence remains intact and is not represented as a newly rerun full regression.

Executed locally with Node v22.16.0, built-in SQLite and operating-system child processes. The GitHub host could not be resolved by the execution container; a fresh clone was unavailable. The test harness used a **locally reproduced catalog fixture** with the same 39 profile identifiers and site/tenant policies (checked against the fetched repository catalog) and a controlled HTTP fleet snapshot fixture. The uploaded code imports the original `model/company.js` in an actual checkout. The local reproduction is not included in the repository. No real pods, GPU cards, sector data, customers or field commands were exercised.

| Actual run | Observed result | Raw evidence |
|---|---|---|
| `node tests/investor.js` | 11 printed PASS groups, including seven independent Node workers; denied unauthorized, cross-origin, cross-tenant and invalid placements; training, held-out evaluation, cryptographic receipt, release, inference, rollback, fleet gating, usage budget, graph validation, recurrence and consent, SQLite restart, tamper rejection, 32 additional deterministic learning fixtures. | [HTTP/IPC stdout](investor-http-local.txt) |
| Showcase via real authenticated HTTP API and fixture fleet | Eight generated-data CPU models delivered and inferred on; signed artifact digests and measured metrics printed. Accuracy in this particular synthetic run ranged from 97.9% to 100%. These are not domain validation results. | [Showcase stdout](investor-showcase-local.txt) |
| `CHROMIUM_PATH=/usr/bin/chromium python tests/investor-browser.py` | **BLOCKED** before first page load by browser administrator policy (`ERR_BLOCKED_BY_ADMINISTRATOR` on the local HTTP URL). This is not a browser pass. No screenshot claimed. | [Browser failure](investor-browser-local.txt) |
| `node tests/investor-fleet.js` | **NOT RUN** in this container because original repository checkout was unavailable. Runner included for actual five-gateway and seven-worker integration with mTLS, eight delivered workflows, original central outage and restoration. | Source in tests/investor-fleet.js |
| Original combined and browser suites | **NOT RERUN** in this container. Original evidence remains a baseline only. | Original evidence/verification.md |

Reviewers must execute the full checkout tests before treating this candidate as an accepted investor release. The service is a real local software stack exercising generated-data learning and operational state; no production, safety, commercial or domain-validation claim is made. Preserve actual failure outputs. Do not mark a test as passed because the file exists.
