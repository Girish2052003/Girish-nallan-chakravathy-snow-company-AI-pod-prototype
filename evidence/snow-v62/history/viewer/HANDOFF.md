# V6.2 read-only report viewer

Frozen code:

- `runtime/snow-v6/report-viewer.js`: `renderReport(report)` / `validateReport(report)` and Node CLI.
- `tests/snow-v62-viewer.js`: focused static renderer, schema, escaping, deterministic-output and file-write checks using a fresh actual integrated demo report.

Commands run successfully from the repository:

```sh
node tests/snow-v62-viewer.js
node runtime/snow-v6/report-viewer.js /workspace/scratch/e846d02d3ab4/research/demo/review-demo.json /workspace/scratch/e846d02d3ab4/research/viewer/snow-nexus-v62-report-final.html
```

The output path must be new; the CLI refuses to overwrite an existing artifact. It reads at most 4 MiB of JSON and writes a standalone HTML file. No network request, script, external asset, form, device operation or reset is part of the renderer.

The HTML presents the actual nine requirement results/gates; historical alarm snapshots and raised/cleared events with priority text, numbers and SVG shapes; all fourteen earlier sensor captures with their own quality/time/configuration; later unknown tags explicitly separate; supplied electrical and heat counter quantities; configuration-bound energy deltas; historical PM-01 plots and window-end values; accounting gaps; unavailable PUE; full attached configuration definitions and scope assumptions. It invents no missing data or timestamps.

Independent review by the email-source agent found four quality-consistency issues in the initial input validator. All were fixed and the unchanged witnesses now reject:

1. Invalid covered power segment.
2. A covered segment extending beyond its declared capture-age limit.
3. Unknown alarm groups presented as certain.
4. Stale alarm observation quality presented as certain.

The final validator recomputes alarm presentation with `reporting.alarmHeader`, checks interval quality/age/configuration and totals, and exposes observation quality. The independent HTML parser checks of normal and eight adversarial string placements found identical element counts and no injected tags, event handlers, assets or controls. Before/after review logs and witnesses remain in this directory.

A final focused sensor check found that a stale capture could be mislabeled known or an invalid capture could be mislabeled usable. The renderer now derives effective quality from capture quality and age using the same strict `age > maxAge` boundary as the sensor view. Both contradictory cases reject; age exactly 60 remains valid, and a retained historical value at age 61 is allowed only with effective STALE/unknown status. Targeted regression checks pass.

Final artifact: `snow-nexus-v62-report-final.html`. Earlier HTML outputs are retained for review history. `final-viewer-manifest.json` contains exact hashes; `viewer-test-final.log` is the latest full renderer-test result. Final valid HTML content is unchanged by the last sensor validation fence.

This closes the safely implementable static rendering gap for W25/R19. It does **not** close actual browser layout, accessibility conformance, operator usability or field acceptance. The viewer is a historical imported report, not a live operational dashboard, and does not independently replay or attest its input results.
