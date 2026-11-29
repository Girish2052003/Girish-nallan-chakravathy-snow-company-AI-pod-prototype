# Snow Nexus V4 — architecture completion audit and operational hardening
Independent prototype, not an official Snow product. The previous R01–R20 and C01–C16 contracts, gateway authority, wire 1.0, profiles, field gates and evidence remain intact. This audit does **not** mark every requirement finished. See the machine-readable [36-requirement architecture status](architecture-status-v4.json) for each exact implementation, check, residual obligation and accountable role.

## What V4 adds
- **Site-local provenance:** new jobs actually store a private generated-data record per regional worker, including separate 512 training and 192 held-out numeric rows. Hashes, scoped manifest, schema, source and synthetic-only license are linked to the trained artifact and included in the signed worker receipt. Model operations verify the local dataset record before validation, activation or inference. Previously persisted V3 artifacts keep their legacy deterministic validation path; they do not retroactively acquire a manifest. The generic binary learning task is not domain training on real customer data.
- **Civil-time scheduling:** interval schedules remain compatible; new workflows may use an IANA time zone, hour/minute and ISO weekdays. Resolve the earliest occurrence of a repeated autumn civil time; skip a missing spring civil time; compute UTC due time, anchor deadline to scheduled due time, coalesce downtime and count expired/unschedulable occurrences without inventing successes. Owner-scoped pause/resume does not automatically restore a withdrawn consent. Calendar calculations tested on Iceland, Finland, New York and Kolkata; real interval dispatch and calendar create/pause/resume/restart are tested.
- **Idempotency and entitlement:** optional `requestId` on job, workflow and contract creation is committed atomically with the result in the local journal. A replay of the exact serialized body returns the original receipt, while changed content with the same scoped ID is denied. No indefinite ledger eviction; bounded ledger fails closed. Site exclusivity is checked for model validation, release, rollback and inference, not just training. Inference also rechecks consent and offer revisions. Future-dated receipts are not fresh. A previously trained model cannot use a site currently reserved exclusively to another tenant.
- **Regional protocol:** both controller commands and worker receipts are signed with Ed25519. A controller signs the versioned site, tenant, job, operation, nonce, persistent site sequence, issued/expiry times and arguments; worker checks signature, site, scope, expiry and durable sequence fence before doing anything. The parent verifies the signed receipt, sequence and digest of the exact request. Each region pins the controller key; sequence gaps are allowed, reuse is rejected. Keys and fences remain local and persist across restart. This is authenticated local IPC, not an independently hosted international network, HSM or production key-rotation system.
- **Availability and integrity:** bounded per-site subprocess restart after exit, with no automatic replay of uncertain operations. Startup checks the local audit chain. A single local company-state owner is enforced using an exclusive file lock. An orphan lock requires operator investigation rather than automatic removal. Single-host ownership is not replicated HA.
- **Fleet observations:** bounded SQLite history stores timestamped modeled values and source outage, with per-row digest, freshness, hold count and aggregate power/useful heat/backup/unmet heat/buffer. Unknown is null, not zero. Repeated unchanged snapshots are throttled, history is bounded to 2,000 observations, only authenticated global roles can see it. This is a history of modeled kW and buffer kWh; neither measured consumption nor integrated actual electricity/heat nor financial/CO2 claims. Investor UI exposes the schedule, provenance digest, regional restart count and history.
- **Offline company-state restore:** checkpoint and check the SQLite database under exclusive ownership, verify the audit chain, copy only recognized regular files and use a SHA-256 manifest. Validate file layout, size, hashes, no overwrite and restored DB integrity; demonstrate same inference after restoration with identical model, keys and sequence state. Backup is offline, includes private keys and tokens, is not an external signed backup, and does not cover the independent fleet-state directory. Never publish a backup or use it to establish distributed failover.

## Local execution
Use the existing [investor runbook](investor-release.md). No new package or paid API dependency.

```sh
node runtime/investor.js --showcase --mtls --state-dir .nexus-investor
node tests/architecture-v4.js
node tests/architecture-coverage-v4.js
```

Use a clean state directory for a new showcase or a private previous state for migration. Existing `--state-dir` semantics persist. Stop the company service completely before backup. Example with an existing private parent directory (outside the public repository):

```sh
node runtime/backup.js export .nexus-investor/company /private/path/nexus-backup
node runtime/backup.js verify /private/path/nexus-backup
node runtime/backup.js restore /private/path/nexus-backup /private/path/restored-company
```

The source and destination must not overlap and the destination must not already exist. To use the restored company directory with the combined launcher, prepare a private new launcher state directory and restore to its `company` subdirectory; it will use a new fleet state unless separately and correctly restored. Never publish private credential files, regional keys, generated datasets, SQLite journals or the backup. Verify lock owner and process exit before manually addressing an orphaned lock.

## Closure status and field boundary

All 36 previously established requirements are inventoried, with explicit evidence and an owner for each remaining obligation. This is not a claim of 36 production-accepted requirements. **Zero** field acceptance rows are marked closed. The local runtime can be evaluated by running the five original gateways, seven regional CPU processes, authenticated API, artifact training/delivery/inference, fault exercises, thermal/power model, warning receipts, calendar and recovery/restore tests. The actual real-world gates remain:

1. Snow's approved product specifications (SNW-P001/P002 and greenhouse), electrical native format, calibrated sensor tags/OEM interfaces and actual site evidence. Restricted material was not accessed.
2. Field instrumentation, read-only hardware-in-loop, qualified thermal/electrical/controls/safety approvals, and actual hazard geographic and alert authority. No remote protective reset or live asset actuation.
3. Real dedicated GPU inventory, scheduler and capacity/lease integration, production regional networking, tenant data boundaries, actual domain data and model performance, signed commercial/partner agreements and real metering.
4. Replicated availability and disaster recovery, real key enrollment/rotation/revocation, independent security/privacy/safety assessment, operator and grower acceptance, authorized pilot and release decisions.

Some of these are external prerequisites; others are significant remaining software engineering for production. V4 does not falsely mark them implemented. The detailed R/C ledger records the exact remaining tasks.

## Acceptance evidence
The runtime candidate `cf62078b1e23e427113fdecd0c765953fb345bbb` passed [full clean-checkout investor acceptance](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/46210616105) and [all eight specialist lanes and coordinator](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/46210616089). This includes the unchanged 18 original offline suites, actual HTTP/SQLite/worker tests, the V4 negative tests, five lease-bound CPU checks, integrated mTLS gateways and regional workers, launcher console and both Chromium suites. Selected actual output is in [V4 CI evidence](../evidence/architecture-v4-ci.txt). The final audit adds a separate ledger consistency test; it checks traceability, not field behavior.
