# V4 guide to schedules, receipts and saved state

A customer should be able to retry a request, keep data at the chosen site and find the same model after a restart. This guide describes the V4 software checks. For the full current test, start with the [README](../README.md). The [36-row V4 ledger](architecture-status-v4.json) preserves the owner, test and open work for each original requirement.

## What to check

| Try this | What the program checks |
|---|---|
| Train a job and use its model. | A regional worker saves 512 generated training rows and 192 separate test rows privately. Its signed result links the data, source, permission, version and file digest. Later checks compare those records before using the model. Old V3 models keep their earlier checks. |
| Set a schedule in a named time zone. | Pick a time, weekdays and an IANA zone. When clocks go back, use the first occurrence of a repeated hour. When clocks go forward, skip the missing time. Deadlines start from the scheduled time. Missed intervals combine, and expired work is counted. Test places include Iceland, Finland, New York and Kolkata. Resuming a schedule keeps a withdrawn consent in force. |
| Send the same job, workflow or contract twice. | With the same `requestId` and same body, the sender gets its original receipt. Changing the body while keeping that ID is refused. When the saved request list is full, new entries must wait. |
| Change site rights after training. | The service checks ownership again before validating, releasing, rolling back or using a model. It checks consent and the current site offer before prediction. A receipt dated in the future cannot pass a freshness check. |
| Inspect a command and its reply. | The controller signs the site, tenant, job, request, sequence number and expiry using Ed25519. The worker checks these before doing work. The reply carries the matching request digest and sequence. A worker can skip a sequence number but cannot reuse one. The keys and last number survive restart. |
| Stop a worker or restart the company service. | A worker can restart a limited number of times. An uncertain old request stays unresolved. Only one process can own the state folder. The service checks its audit history on startup. Investigate an unknown lock before changing it. |
| Read fleet history. | SQLite keeps up to 2,000 observations. Each records time, source status, holds and modeled power, useful heat, backup, shortfall and tank energy. A missing value is null. An unchanged snapshot need not be stored repeatedly. Only authorised global roles can read the history. |

## Run the checks

Use Node 24 and OpenSSL in the repo root. Pick a private output folder.

```sh
node runtime/investor.js --showcase --mtls --state-dir ../snow-v4-demo
```

Open the printed addresses. Use the [investor guide](investor-release.md) to inspect the result. Enter `quit` to stop the service. Run these from the same repo root.

```sh
node tests/architecture-v4.js
node tests/architecture-coverage-v4.js
```

The first exercises the working services. The second checks that all 36 requirements have a record. The [V4 runtime checks](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/46210616105) and [specialist checks](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/46210616089) record the results at commit `cf62078b1e23e427113fdecd0c765953fb345bbb`.

## Test an offline company backup

First stop the whole service. Use new, private destinations in an existing parent directory. Source and destination must be separate. These example paths assume you started the launcher from the command above.

```sh
node runtime/backup.js export ../snow-v4-demo/company ../snow-v4-company-backup
node runtime/backup.js verify ../snow-v4-company-backup
node runtime/backup.js restore ../snow-v4-company-backup ../snow-v4-restored-company
```

The backup checks SQLite, the audit history, file layout, sizes and SHA-256 digests. The restored company keeps its model, keys and sequence numbers. This backup includes private keys and access tokens. Keep it private. To restart the combined launcher with prior data, restore into the `company` subfolder of a new private state folder. For both fleet and company state use the [V5 backup steps](architecture-v5.md).

## What still needs owners outside this demo

The V4 ledger records zero field approvals. Reference files and local device checks have expanded since this edition. See the [current engineering guide](snow-v64-acceptance.md). A real site still needs signed drawings and device addresses, calibrated meters, reviewed local controls, confirmed hazard areas and warning delivery, real tenant rights and worker locations, qualified operators and an independent restore drill. The [G0–G8 table](decisions.md) names the owners.
