# How the company service works

The farm and the customer use different parts of Snow Nexus. The farm needs to know how much heat is coming and whether the pod is healthy. A customer needs to know where a job runs, who can use its data and whether the result was checked. To try both, follow the [investor guide](investor-release.md). The [company requirement list](company-coverage.md) ties the design to Snow's public pages.

## 1. Who has the final say

The fleet owns power, fibre, heat limits, job offers and gateway receipts. A site can always hold unsafe work. A separate customer service tracks rights, models, contracts, usage and partner offers. It reads a summary from `GET /api/fleet`. The V2 [company screen](../company.html) and [model](../model/company.js) run in memory. The investor launcher runs the later saved service and workers. A region shown on this computer is a fictional local worker.

## 2. Keep customer data in the agreed place

Record the owner, purpose, consent or other valid permission, data type, source, allowed sites, recipients, storage, expiry, deletion terms, licence and whether the model may leave the site. Check those rights before training, release and use of the model. A different customer needs separate files, keys and working space.

| Setting | Rule for the example |
|---|---|
| Farm compute | The customer sets the allowed countries and EEA sites. A dedicated or customer-owned server stays with its owner. Spare time needs the owner's explicit agreement. |
| Care | Patient information, model and saved job stay at the approved Icelandic site. Clinical staff review the work. |
| Mine | Keep each mine's data at its own site, even when two mines are in the same country. Test separate platinum, copper and coal sites. |
| Veterinary | Keep the example data at its own clinic. Try training at night and delivery before opening. |
| Fisheries | Check vessel, farm or factory ownership. The example uses training in Iceland. Keep datasets separate unless their owners agree. |
| Community | Respect local control, contributor terms, language, bandwidth and sensitive wildlife locations. A solar timing rule would need local supply, forecast and storage data. |

## 3. Train, review, deliver and roll back

1. Save a versioned description of the job. Include its data source and permission, site, local clock, deadline, training method, checks, reviewer and fallback model. The same schedule can recur nightly, weekly or seasonally. A scheduled time grants no access rights.
2. Check rights, site offer, available capacity and deadline. Wait when the old job owner is uncertain. Save why a refused or expired job could not start.
3. Train on the permitted local data. Keep separate data for checking the result. Record the version, seed, software, file digest, elapsed time, success and failure cases. The running examples train on generated numbers. A real domain owner must set and check accuracy and acceptable failure rates.
4. Keep a candidate model private until the separate reviewer and approver accept that exact version. A stale approval cannot release a changed file. Stage delivery, check the receipt and keep a previously approved version ready for rollback.
5. Handle withdrawn permission, changed labels and later failures. Keep audit records for each version, actor, time, policy, duplicate request and reason. A higher-risk field use needs an independent expert, health checks and a way to stop or roll back locally.

The [V4 guide](architecture-v4.md) shows repeat requests, time zones and signed records. The [V5 guide](architecture-v5.md) shows data removal checks, local TLS and an approved model's dependencies.

## 4. What the 39 customer examples represent

| Group | Examples from Snow's articles | What the prototype can show |
|---|---|---|
| Fisheries · 7 | Seasonal route assistance, weekly species and size checks, fillet defects, packing practice, cold-store pallets, freight planning and salmon pens. | Five can run. Pallet and freight examples need future data. Navigation, animal care and machinery remain with the operator. |
| Care · 6 | Cleanable room robot, food and drink intake, medicine check, bed-exit mat, Icelandic draft notes and stock counts. | Test local data, schedules and release. A professional must review care decisions and draft notes. Real equipment also needs cleaning, access and safety checks. |
| Mining · 17 | Core, seismic, ground support, haulage, scans, cooling, robot inspection, routing, flotation, tankhouse, tailings, drone inspection, continuous mining, belts and blending. Two hazardous-control entries remain disabled. | Fifteen use generated inputs. Safety decisions, machinery and site access stay with mine staff. The site's liquid pod could heat showers or laundry if the local heat demand and backup are verified. |
| Veterinary · 5 | Swab counts, instrument packs, dispensing checks, register review and repeat lump measurement. | Test local nightly training and separate human review. Clinical decisions belong to clinic staff. Snow's article leaves imaging diagnostics, lab/cytology, parasite, cardiac, recovery, pain and notes products to existing tools. |
| Community · 4 | Local crop help, language tools, conservation and nearby services. | Test local compute, data rights, access, permission to share and energy-aware schedules. Community owners decide what may be published. |

Real inputs could include approved camera, sound, thermal, scan, weather, speech, text and instrument readings. Use read-only connectors and record origin, unit and permission. Public examples do not contain personal, patient or customer data. Schooling a small model on numbers shows the delivery process. A real product needs its own equipment, domain data and independent review.

## 5. Hosts, capacity and usage

- A farm application records pod family, greenhouse size, crop, existing heating, nearby power and fibre. A review checks the site. Rent, access, heat compensation, downtime and metering need the owner’s signed terms.
- A non-binding request uses no real capacity. A reviewed contract sets the site, customer, slot, time, rate and budget. Only approved partners can see their permitted offers. Keep whole servers exclusive and customer hardware pinned. Snow's published plans include dedicated hosting, colocation, partners and possible on-demand work.
- The demo records elapsed CPU seconds and sample integer amounts. Refuse work that exceeds budget. Accept each usage event once and keep its version. Real GPU rates, tax, bills and disputes require commercial agreements and trusted meters.
- Report electrical input, useful heat, spilled heat, farm backup and time separately. An avoided fuel, cost or carbon estimate needs a stated baseline and uncertainty. Publish only consented totals.

## 6. Review a Snow Power circuit

Export a public Snow Power v3 board with **Save As → Export as file**. The company screen can keep the original bytes for download. The engineering service checks parts, wires, pins and graph structure and saves the file digest. A separate neutral example checks supply, feeder and pod links. See the [editor and file guide](snow-v64-source-and-editor.md). A real installation needs approved drawings, protection studies and utility limits.

## 7. Proposed field messages and roles

The proposed `company/v1` messages have an ID, version, type, site, customer, verified actor, policy, expected state, purpose, time, expiry and receipt. Sign the request, save the outcome and reject stale repeats. Keep a queue for undelivered messages. A published offer describes possible capacity. Only a granted, applied job with a receipt can claim to be running. Hold uncertain resources across a link loss.

Roles cover customer requests, partner offers, training and release, regional jobs, engineering review and fleet summaries. Give each actor only the sites, data and operations it needs. Keep raw customer data and real controller writes out of this API. The original [V2 design record](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/blob/f0f7d6a941ab7e3af141d25c5024c0accde78984/docs/company-platform.md) preserves the proposed field names, complete lifecycle states, transaction details and domain review conditions.

## 8. Test when an action must be refused

Test a different tenant, the wrong country or mine, revoked consent, a missing dataset, a corrupt or expired file, a stale approval, a duplicate billing event, a full server, a withdrawn offer, a missed deadline and an unchecked partner. Try to release a model with the wrong role. Try to recover from a rejected version. Check that the company page only reads the fleet. Use [C01–C16](company-coverage.md) and the [whole-system guide](../README.md) to find the test and its limits.

<a id="9-agent-work-packages--additive-no-cyclic-prerequisites"></a>

## 9. Work packages for agents

Each row names one owner, inputs it can reuse, and a reviewer. Give each change a source, requirement ID, branch and runnable test. The [farm work list](progress.md) explains the A role names and first steps.

| Ticket | Owner | Needs | What to deliver | Reviewer |
|---|---|---|---|---|
| C-T01 | A1 | original source register | Keep the source list, file versions, unresolved questions and conflicting values. | A0 |
| C-T02 | A2 | C-T01 | Agree on company/v1 messages, identity, approvals, receipts and refused cases. Preserve wire 1.0. | A7 |
| C-T03 | A5 | C-T02 | Check site offers against actual job rights, space, lost contact and release receipts. | A9 |
| C-T04 | A7 | C-T02 | Save models and data records. Test training, independent checks, delivery and rollback. | A9 |
| C-T05 | A4 | C-T02 | Give each sector read-only example inputs. Test the connector and the local limits. | A9/domain reviewer |
| C-T06 | A7 | C-T02 | Check contracts, partners, budget and repeat meter events. Use sample amounts. | A10 |
| C-T07 | A3 | C-T01, C-T02 | Check the site and power graph, file source, topology and units. Review heat reuse. | qualified electrical reviewer/A9 |
| C-T08 | A6 | C-T02 | Check the regional hazard source, site rules, access and data permission. | A9 |
| C-T09 | A8 | C-T03, C-T04, C-T06 | Connect role-limited screens to the customer service and read-only fleet summary. Test desktop and mobile. | A10 |
| C-T10 | A10 | C-T03–C-T09 outputs | Test across services. Include simultaneous requests, missing data, limits and failure cases. Keep repeatable logs. | A0 |
| C-T11 | A9 | C-T10 | Have an independent reviewer check safety, identity, privacy, model rights and open questions. | independent qualified reviewer |
| C-T12 | A11 | C-T11 | Repeat from a fresh checkout. Supply clear guides for the grower, customer and operator and list site sign-offs. | A0 |

## 10. Run the company examples

Use the [investor walkthrough](investor-release.md) for all enabled profiles and saved customer jobs. To inspect the older in-memory model, start `node runtime/demo.js`, open the company page from the fleet page, and load its read-only fleet summary. Queue sample jobs, move through review and release, reject a candidate, withdraw consent or capacity, and roll back to an earlier approved model. Compare a non-binding request with a reviewed contract. Use the [site sign-offs](decisions.md) for a real deployment decision.
