# V5 guide to device reads, local workers and recovery

V5 had 18 open items from the earlier 36 requirements. This edition added a software check to each. Real site approvals remain with their owners. Use the [V5 ledger](architecture-status-v5.json) for each row and the [README](../README.md) for the current full check.

## Start the whole local demo

Use Node 24 and OpenSSL. Run from the repo root. Choose a new private state folder for a clean test.

```sh
node runtime/investor.js --showcase-all --mtls --ha --state-dir ../snow-v5-demo
```

Open the two addresses the launcher prints. Use its private access file to try the roles. The [investor guide](investor-release.md) walks through the screens. Enter `ha-status` to inspect the supervisor, then `crash-central` to kill its known test child. All five gateways should reconnect and an existing local hold should stay set. An intentional `stop-central` stays stopped until `start-central`. The local supervisor allows up to three restarts. It can recover its own stopped child's verified lock. An unknown lock needs investigation.

## Find a requirement and its test

| ID | What the software checks | Test file |
|---|---|---|
| R02 | Read 35 points over local Modbus or Redfish sockets. All 134 example points remain in the list. | `tests/device-bench-v5.js` |
| R06 | Check the computer’s available CPU slots and any dedicated slots. Only an authorised, selected CUDA device can enter the optional GPU path. | `tests/compute-provider-v5.js`, `tests/investor-fleet.js` |
| R08 | Read a signed hazard area and site survey. Check their dates and map system before comparing locations. | `tests/commissioning-v5.js`, `tests/hazards.test.js` |
| R14 | Give the fleet one writer. Stop its central child, restore its state and confirm all five gateways still know their holds. | `tests/fleet-ha-v5.js`, `tests/energy-fleet-backup-v5.js` |
| R15 | Record each finished model step once. Check that electricity, heat and tank energy balance. | `tests/energy-fleet-backup-v5.js` |
| R16 | Remove or replace credentials offline. Verify signed audit records, regional TLS and separate approval for data removal. | `tests/governance-v5.js`, `tests/catalog-v5.js`, `tests/regional-tls-v5.js` |
| R18 | Send 500 allowed gateway writes and 1,024 reads using 32 reader loops. Count errors and measure time. | `tests/fleet-load-v5.js` |
| R20 | Check 19 kinds of private site documents for the right signer, site, dates and digest. Mark missing files clearly. | `tests/commissioning-v5.js` |
| C03 | Count running CPU work and slots set aside for a customer together. Check the optional GPU identity. | `tests/compute-provider-v5.js`, `tests/architecture-v4.js` |
| C04 | Connect to seven local regional processes over TLS 1.3. Check both certificates and signed messages. | `tests/regional-tls-v5.js`, `tests/catalog-v5.js` |
| C05 | Register and remove example partners. Limit allowed sites and customers. Sign sample usage records. | `tests/governance-v5.js` |
| C06 | Keep the generated data at its site. Require a second approver for removal, and protect any data a current or rollback model still needs. | `tests/catalog-v5.js`, `tests/architecture-v4.js` |
| C09 | Run five fisheries examples through training, checks, release and prediction. Two future profiles stay disabled. | `tests/catalog-v5.js` |
| C10 | Run six care and five vet examples using made-up numbers. Clinical and animal care decisions need qualified people. | `tests/catalog-v5.js` |
| C11 | Run fifteen mine examples at three separate fictional sites. Two hazardous-control entries stay disabled. | `tests/catalog-v5.js` |
| C12 | Run four community workflows using different generated inputs. | `tests/catalog-v5.js` |
| C13 | Check a neutral circuit file against its signed reference. Check voltage, phases, capacity and reserve. The result is a design review. | `tests/commissioning-v5.js`, `tests/investor.js` |
| C14 | Keep the modeled energy history and export signed local usage and audit records. | `tests/energy-fleet-backup-v5.js`, `tests/governance-v5.js` |

## Read the numbers from the saved run

- The V5 benchmark on one runner recorded zero errors. It took 4,176 ms. Half of reads completed within 87 ms, 95% within 120 ms and 99% within 578 ms. Compare with your own measured times. The sites all ran on one machine.
- The energy test ran 13 model steps, or 3.25 model hours. Model energy totals count each completed step once. A real meter needs its own calibration.
- All 35 enabled profiles and the separate CPU benchmark ran with generated data. The same small numeric learning method tests the service path. Site-specific model accuracy needs real, approved data. Private removal checks cover local files. Backups have their own retention process.
- The [V5 runtime run](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/46212865590) and [specialists' run](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/46212865595) tested commit `5425c7f645575515a218333ec98297ba12d44a44`. See the [saved output](../evidence/architecture-v5-ci.txt).

## Optional local GPU

The tested default uses the CPU. On a machine whose owner permits it, list the local NVIDIA devices.

```sh
node runtime/compute-provider.js inventory
```

Only try the next command with a compatible driver, PyTorch and a real reported GPU ID. Replace the placeholder. The test service checks the allowed site, the device and its local lock. It refuses a selected GPU job if CUDA is unavailable. The V5 CI run tested selection and syntax. It did not train on a physical GPU.

```sh
node runtime/investor.js --mtls --ha --cuda-device GPU-REPLACE-WITH-OBSERVED-UUID --cuda-site FI-FIXTURE --state-dir ../snow-v5-demo
```

Use `--cuda-python` to select an already-installed trusted Python. Use `--cpu-slots N` to lower the CPU limit within the detected capacity.

## Back up and restore both parts

Enter `quit` and wait for the whole launcher to exit. Back up the fleet and company separately. Each backup may hold sensitive state. Prepare private parent directories first, including the parent of the restored fleet and company directories. Replace the paths below with new destination names. Existing output directories cannot be overwritten.

```sh
node runtime/fleet-backup.js export ../snow-v5-demo/fleet /private/path/fleet-backup
node runtime/fleet-backup.js verify /private/path/fleet-backup
node runtime/fleet-backup.js restore /private/path/fleet-backup /private/path/restored/fleet
node runtime/backup.js export ../snow-v5-demo/company /private/path/company-backup
node runtime/backup.js verify /private/path/company-backup
node runtime/backup.js restore /private/path/company-backup /private/path/restored/company
node runtime/local-access.js ../snow-v5-demo/company list
node runtime/local-access.js ../snow-v5-demo/company rotate viewer
node runtime/local-access.js ../snow-v5-demo/company revoke fish-co:owner
```

The first six lines export, verify and restore each part. A fleet restore preserves the earlier energy history and local holds. A company restore keeps its keys and models. The last three commands are separate optional offline exercises. `list` shows the actors. `rotate` puts a new credential in the private access file. `revoke` disables the named actor. Keep a separate trusted copy of the signer's fingerprint for checking an audit export.

## Check private site documents

Without an approved private bundle, the review reports `BLOCKED_MISSING_EVIDENCE`. An authorised owner can use `node runtime/commissioning.js PRIVATE_DOSSIER_DIR PRIVATE_TRUST_JSON`, or the launcher's `--commissioning-dir` and `--commissioning-trust` options. An independent owner supplies the trusted keys. A record gives its scope, site, profile, revision, file name, SHA-256 digest, dates and signature. A matching result lets a qualified person review it. Only the site owners can approve a field change. The later [Snow Power guide](snow-v64-source-and-editor.md) covers the public native format.

## Run the V5 tests

```sh
node tests/device-bench-v5.js
node tests/regional-tls-v5.js
node tests/compute-provider-v5.js
node tests/catalog-v5.js
node tests/energy-fleet-backup-v5.js
node tests/commissioning-v5.js
node tests/governance-v5.js
node tests/fleet-load-v5.js
node tests/fleet-ha-v5.js
node tests/architecture-coverage-v5.js
```

The [V4 guide](architecture-v4.md), [investor guide](investor-release.md) and [full project instructions](../README.md) cover the earlier checks and the browsers. For physical sensors, measured heat, real GPU rights, independent networks and field release, use the [site checks](decisions.md).
