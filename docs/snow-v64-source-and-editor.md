# What we read on Snow’s websites and how to check it

On 9 December 2026 the team opened the Snow Power manual, the named company and Harvest pages and both public example boards in the editor. It compared each manual article with the previous saved copy. For each page the source list gives its address, the result of opening it and a SHA-256 fingerprint. A second list follows each visible block of the manual in reading order. [Page list](snow-v64-source-audit.json) · [Block-by-block list](snow-v64-manual-clauses.json)

## Check the saved pages or compare them with the live site

1. Run `node tests/snow-v64-manual-census.js` offline to check the saved structure, source links and page list. The tests try removing a block, removing its old group link and damaging a test reference. Each change should fail.
2. With curl, Playwright and Chromium installed, run `node scripts/snow-v64-manual-census.js` for the live manual. Set `CHROMIUM_PATH` when you installed the browser separately. The command fetches current public files over HTTPS and renders them in Chromium. A denied read or missing file stops the check. It reads every visible article and compares the text, each block’s fingerprint, tags, and row and column positions. The repo keeps fingerprints and review notes.
3. Run `node scripts/verify-snow-v64-public-model.js` to check the published circuit calculation and compare its readings and saved circuit states. Add `--module-dir DIRECTORY` to use an offline copy of the exact model files. [Public model test on GitHub](../.github/workflows/snow-v64-public-model.yml)

## What was reviewed

| Source | What the review reached |
| --- | --- |
| English Snow Power manual | 121 of 121 menu entries, 1,999 visible blocks. Every article digest matched the earlier snapshot. |
| Company, Compute and Harvest | 43 main English page views, including 10 Harvest articles, plus 28 other linked English views. The source list has the addresses and view settings. |
| Harvest tours | 8 published tours and all 50 individually rendered stop captions. |
| Icelandic selection | Of 69 requests, 66 opened in Icelandic, one opened in English, and two returned English access pages (HTTP 401). The review records the language it received. |
| Limits on finding other pages | None of the three public hosts returned a page list at `/sitemap.xml`. The count covers the listed public views. Private or unlinked pages, supplier material, every possible animation state or search, and external references fall outside that list. |

## Where each part of the manual goes

Each heading, paragraph, list item, table cell and visible control gets its own entry. An entry can point to a test for a specific behavior. All 42 alarm groups have individual ALARM IDs. The table keeps each alarm’s meaning, its action, the order of cells and the headings.

| What the block contains | All blocks | Of the 387 that previously had only an article link |
|---|---:|---:|
| A specific behavior checked by a test | 363 | 227 |
| Further software comparison required | 0 | 0 |
| Device, system or explanation reference | 502 | 144 |
| An explanation or a control in Snow’s editor | 246 | 9 |
| Human procedure or physical consequence | 54 | 7 |
| Heading or navigation | 830 | 0 |
| Disagreement between published passages | 4 | 0 |
| **Total** | **1,999** | **387** |

The list preserves the identity and original location of all 387 blocks that once had only a link to their article. Each now has its own review. A paragraph can describe a tested behavior and a second claim that needs other evidence. The list records both. All 42 alarm explanations and the order of their table cells remain available alongside links to the behavior tests.

### Seven topics that needed more work

The added checks compare the public editor and made-up sensor traces for seven topics. These cover power taken from the supply, cable and phase currents, which breaker opens for a fault, using a reading to find the faulty branch, servers changing load together, extra heating and service circuits, and how heat mixes. Read the named test for the conditions and values it covers. The checks use specific circuit layouts, ratings and assumptions. Changing the board can change the result. [Full mapping](snow-v64-manual-clauses.json)

The review keeps both passages when Snow gives different colours for the PM-01 trace or different temperature bands at the rack inlet. It also compares the manual and the running editor where they differ on the 40-foot pod’s heat cap, the coolant trip point, the network battery stop, the CB-103 stages and the transformer warning. [Heat model](snow-v64-plant.md) · [Protection model](snow-v64-protection.md)

## Open a board exported from Snow Power

Snow’s public editor exported files with `app="snow-silicon"`, version 3. The 40-foot board had 142 pieces of equipment, 20 drawing notes and 299 wires. The XS with Bambahús had 111 pieces, 18 notes and 181 wires. All 960 wire ends matched a part and a named pin. The reader knows all 81 kinds of part. Saving again can change a file’s fingerprint because the file contains the save time.

1. Open **Company platform → Host and circuit reviews** and choose **Review a Snow Power editor board (.json)**. Select a public board export. Look for its profile and counts. Download the original file from that screen to check it round trips.
2. Run `node tests/snow-v64-editor.js` for the saved examples, or add public export paths to check your own. The reader rejects missing or invalid terminals and unknown formats. Reimporting the same board is supported.
3. The signed-in engineering service stores a summary and fingerprint. The overview keeps private circuit details out. Service and browser checks are in `tests/investor.js` and `tests/browser.js`. The examples establish that these files can be read. An installed board, its measurements and accepted protection settings each need site evidence.

## Try the public Compute price estimate

Snow’s calculator offers a whole GPU server on an XS or P40, or space and electricity for a customer’s own servers, priced by kW. Open **Public compute estimate** on the company page. It uses the 9 December 2026 public prices. Compare three months paid in advance with the whole contract price, then check the on-demand price. Hosting electricity appears separately from the base price. The estimate excludes VAT. A free reservation, a signed contract, starting service and billing measured use each have their own workflow. [Snow Compute](https://compute.snowpod.eu/)

Run `node tests/snow-v64-compute-quote.js` offline. It checks all 336 combinations of pod, product, term and allowed quantity available on that date. To take a fresh public reading, run `node scripts/snow-v64-compute-offers.js /tmp/new-public-offer-capture.json`. The saved evidence records the displayed values and the calculator program fingerprint. Direct rental was enabled in the December snapshot. Earlier partner-led offers remain in the history. The local estimate just shows prices. [Saved calculator results](../evidence/snow-v64/public-compute-offers.json)

The ten Harvest articles link to requirement families H000–H009. Company, mission and Compute pages link to the requirements they describe. The review also records careers pages, application forms, team biographies and contact pages. These explain Snow as a company. Rebuilding recruiting is outside the pod control room’s job. [Source list](snow-v64-source-audit.json)
