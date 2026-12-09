# Public sources and Snow Power interoperability

The 9 December 2026 audit compared the rendered Snow Power manual with the V6.3 article digests, opened the named company and Harvest views, and exported both available public reference boards through the editor. Each accepted source has a locator, response or render status, and SHA-256 in the [source census](snow-v64-source-audit.json). The [block ledger](snow-v64-manual-clauses.json) identifies each visible text block in reading order.

## Reproducibility

Run `node tests/snow-v64-manual-census.js` for offline structure, source and link checks. A live comparison uses `node scripts/snow-v64-manual-census.js` with Playwright and Chromium. Set `CHROMIUM_PATH` for a separately installed browser. The online check iterates every visible article, reconstructs the full displayed text from its nodes, and then checks every article digest, block digest, tag and table coordinate. The checked-in ledger contains fingerprints and analysis only. Negative checks remove a block, remove a prior-cohort membership and corrupt a witness to demonstrate rejection.

The [public model replay workflow](../.github/workflows/snow-v64-public-model.yml) executes the real published solver and compares retained numerical readbacks and circuit frames. Run `node scripts/verify-snow-v64-public-model.js` or add `--module-dir DIRECTORY` to use an offline copy of the pinned modules.

## What was reviewed

| Published surface | Observed extent |
| --- | --- |
| English Snow Power manual | 121 of 121 menu entries, 1,999 visible blocks. Every article digest matched the earlier snapshot. |
| Company, Compute and Harvest | 43 principal English page views, including 10 Harvest articles, plus 28 additional linked English views. The source register identifies the URLs and view parameters. |
| Harvest tours | 8 published tours and all 50 individually rendered stop captions. |
| Icelandic selection | 69 views requested. 66 returned HTTP 200 with document language Icelandic, one returned HTTP 200 in English and two returned English access pages with HTTP 401. The selected language alone establishes no translation-equivalence claim. |
| Discovery boundary | The three public hosts did not return a sitemap at `/sitemap.xml`. Signed-in/supplier content, unlinked URLs, arbitrary animated states, unbounded queries and external references remain outside the enumerated public contents. |

## Manual coverage

The unit of source review is one heading, visible paragraph, list item, table cell or displayed control. A binding to a test is limited to its named software subclaim. Individual ALARM IDs identify all 42 published alarm groups, with separate meaning and action columns. Row/column order, headings, and explanatory text have their own dispositions.

| Classification | All blocks | Of the 387 previously linked only to their article |
|---|---:|---:|
| Named tested subclaim | 363 | 227 |
| Further software comparison required | 0 | 0 |
| Device, system or explanation reference | 502 | 144 |
| Educational content or upstream editor interaction | 246 | 9 |
| Human procedure or physical consequence | 54 | 7 |
| Heading or navigation | 830 | 0 |
| Disagreement between published passages | 4 | 0 |
| **Total** | **1,999** | **387** |

The ledger retains the exact membership and locator digest of the 387 originally article-only blocks. All received individual dispositions. Some tested paragraphs additionally carry a residual marker for another statement in the same paragraph. A demonstrated condition can coexist with a need for an independent reference comparison or commissioned evidence. The 42 table explanations retain their meanings as references, and the tested alarm subclaims and table order remain separately mapped.

### Scope of the former software validation gaps

The former open blocks covered seven topics. The public-editor comparison and synthetic traces now exercise the named subclaims for source loading, cable/phase currents, branch faults and selectivity, readback-based branch diagnosis, synchronized server load, ancillary heating and service circuits, and thermal mixing. The [ledger](snow-v64-manual-clauses.json) identifies the scoped witness per block. Rated examples, topology restrictions, unknown sensor values, idealizations and physical limits are retained. These bounded comparisons establish no general proof of equivalence for arbitrary edited circuits.

The different PM-01 trace colors and rack-inlet reference bands each retain both source locators. A second category of manual-to-executable differences includes the 40-foot thermal cap step law, coolant trip boundary and network battery-stop guard. CB-103 also disagrees with the measured editor stages, and the manual and editor use different transformer warning boundaries. Their public-solver and manual interpretations are documented in the [plant](snow-v64-plant.md) and [protection](snow-v64-protection.md) reviews.

## Native boards

The public editor exported `app="snow-silicon"`, version 3. The 40-foot example contained 142 equipment objects, 20 drawing annotations and 299 wires. The XS with the Bambahús contained 111 equipment objects, 18 annotations and 181 wires. All 960 connection endpoints resolved to components and named pins. The parser recognizes all 81 catalog kinds. Each export has its own file digest. Future exports can have a different digest because the file includes a save timestamp.

The company demo accepts a file through **Company platform → Electrical circuit review**. A successful review displays profile and graph counts and lets the user download the original bytes. The authenticated engineering endpoint stores a summary and digest, rejects malformed terminals or unsupported formats, handles repeated imports, and withholds private graph state from its overview. Run `node tests/snow-v64-editor.js` for fixture checks, or pass paths to public exports to exercise those files. The authenticated server and browser checks live in `tests/investor.js` and `tests/browser.js`. The engineering parser establishes format interoperability with current examples. Private as-built drawings, calibrated measurements, installed protective settings and authority to act remain separate.

## Compute offers and other public views

The [public Compute calculator](https://compute.snowpod.eu/) exposes whole-server GPU rental on XS and P40, customer-server hosting by kW, and time or term-based prices. The local **Public compute estimate** on the company page uses the public snapshot dated 9 December 2026. It keeps the three-month prepayment separate from total contract value, shows the on-demand alternative, separates colocation electricity from the base term price and excludes VAT. A free reservation, binding contract, service activation and actual measured usage retain their distinct existing company workflows.

The [browser receipt](../evidence/snow-v64/public-compute-offers.json) covers all 336 legal combinations of pod, product, term and discrete quantity on that date. The receipt binds the displayed values and calculator program digest. Reproduce the public read using `node scripts/snow-v64-compute-offers.js /tmp/new-public-offer-capture.json`. Run `node tests/snow-v64-compute-quote.js` offline to compare this checkout's full matrix. The source snapshot records direct rental enabled in December. Earlier partner-led or proposed offerings remain contextual and do not grant actual rental capacity. The local estimate does not submit anything.

The 10 written Harvest articles carry their existing H000–H009 family links. Linked company, mission and Compute pages retain their applicable requirement families. Career descriptions, applications, team biographies and contact journeys are explicitly identified in the [census](snow-v64-source-audit.json). Rendering an employment application is evidence of public content discovery. It supplies no NOC requirement to reproduce Snow's recruiting operations.
