# Final supplemental release evidence index

Reviewer: `/root/email_sources`, 7 December 2026. **Safe packaging and focused-review record; the final clean-checkout manifest remains the authority for release command outcomes.** Runtime and documentation files were not edited by this audit.

## Audited extension

`release-final-evidence-allowlist.json` pins 47 additional files by relative path, SHA-256 and byte count. All 124 original allowlisted files remain byte-identical; no override or deletion is needed. The earlier index and allowlist are preserved unchanged as history. This extension includes this index; the extension JSON itself is packaging metadata and is not self-hashed in its own file list.

| Added set | Files | Scope |
|---|---:|---|
| `viewer/` | 29 | Static HTML outputs, source review, exact commands, test logs, before/after quality witnesses and reproducible parser probes |
| `deployment/` | 13 | Process/TLS/ownership tests, initial syntax failure, shell syntax checks, source hashes and independent review |
| Two named `root-checks/` additions | 2 | Read-only remote-head result and explicitly transcribed pending-document failure excerpt |
| Audit metadata | 3 | Original index, original allowlist and this supplemental index |

All additional files were screened for private keys, credential values, private mail identifiers/URLs and email addresses, with no such material found. HTML contains fixture configurations and synthetic results, not copied articles or private source bodies. Injection strings in the independent probes are deliberate test text. Continue excluding all private email and all copied webpage material except the one previously allowlisted alarm test log. Future additions require a new audit; do not recursively package `research/`.

## Viewer findings closed

The first independent review reproduced four accepted contradictions: invalid covered power, coverage beyond declared sample age, unknown alarm groups labeled certain, and a stale alarm envelope labeled certain. Covered power now requires usable quality within the hold interval, matching configuration and consistent accounting. Alarm status/uncertainty is recomputed, and source observation quality is displayed.

The final root-requested sensor check reproduced two more contradictions: known data older than the freshness limit and invalid capture quality rehabilitated as usable. Both now reject. A reading exactly at the age limit and a retained historical value correctly labeled STALE/unknown remain valid.

Unchanged before/after witnesses are retained. The final independent `node tests/snow-v62-viewer.js` exits 0. Static HTMLParser checks of normal and adversarial content found no injected tags, event handlers, network assets, forms or controls. All fourteen sensor tags retain their historical timing/quality/configuration, later unknowns stay separate, and historical window-end power is never presented as live. The final HTML is `viewer/snow-nexus-v62-report-final.html`; earlier HTML files remain historical.

**Actual browser layout, accessibility conformance and operator acceptance remain open.** Static rendering neither replays nor attests its imported report. Both existing browser suites remain blocked by the unavailable Chromium environment.

## Deployment findings and remaining limits

`deployment-first.log` records an incomplete test-file JavaScript syntax error; no test ran. The corrected and final process suites pass. Review fixes provide atomic no-overwrite local command publication, a UUID process-boot identity distinct from PID, and a namespace-read guard that aborts on failure. Shell checks remain syntax-only.

The reviewed package now includes the signed reporting and CPU-worker stack, separate durable NOC/XS/P40 placement, TLS credentials generated outside the image and a guarded cluster procedure. Actual local processes, TLS, signatures, SQLite, CPU stop/readback, NOC restart and conservative ownership fencing were exercised. An image has **not** been built and Kubernetes/CNI/DNS/Secret projection/volume/pod-replacement behavior has **not** been executed. Local leased CPU work stops while transport is lost. After a cold edge restart, unresolved previous ownership still requires authenticated old-owner release or a separately approved and verified recovery/fencing protocol. No unsafe timeout release was introduced.

Independent deployment signoff, exact hashes and final local test output are in `deployment/website-independent-review.md`, `website-independent-final-manifest.json` and `website-independent-deployment-final.log`. This supersedes the earlier index's statement that full-stack packaging itself was still open; actual cluster acceptance remains open.

## Additional historical notes

- `root-checks/remote-head-check.json` records read-only `git ls-remote origin refs/heads/main`, exit 0, with remote main still `7021425cc08297d6edfc8d6bbfbd1e42615bee49`. It records no remote mutation.
- `root-checks/traceability-pending-readme.log` is explicitly a **transcribed error excerpt**, not a full raw verification log. Mapping ran before `deploy/snow-v62/README.md` existed. The file now exists and the parent reported the subsequent 171-row mapping pass. This was documentation sequencing, not a runtime defect; final clean raw mapping evidence remains authoritative.

## Current matrix disposition

The two final notes in `matrix-review/FINAL-REVIEW.md` remain resolved. W21 names the retained thermal implementation. T09 now names the new deployment package while explicitly retaining image/cluster and ownership-recovery gaps. W25 includes static rendering evidence; R19 keeps both browser gates open. Reviewed matrix SHA-256: `d68fa556c815f71a7dbcbd184431ef52f8315190a91f1299861c8f3f927f3b13`.

No local pass closes approved private specifications, physical/device/calibration, real WAN/Redfish/GPU/UPS, production security or operator gates. Refer to the current field-gate table and final clean manifest for acceptance status.
