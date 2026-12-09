# Match the company website to a software check

Snow's public articles describe farm hosting and uses for compute. This table records what our independent demo does with them. P numbers refer to company pages. H000–H009 are the ten Harvest articles. C numbers identify customer and company requirements. The farm requirements use a separate set, R01–R20. See the [design plan](../PLAN.md), [farm sources](source-register.md) and [engineering source review](snow-v64-source-and-editor.md).

## Company pages and Harvest articles

| Source | Public material reviewed | Extension implications |
|---|---|---|
| P01 [Homepage](https://snowpod.eu/) | Host form: pod size, farm, area, existing heat, nearby power, crop; visual full model | C01 host intake and survey; interactive 3D models not extracted |
| P02 [About](https://snowpod.eu/about/) | Farm-first heat/rent, exclusive GPUs, EEA, open designs; early stage, first target 2027 | C01, C02, C04, C14; do not claim deployed sites |
| P03 [Compute](https://compute.snowpod.eu/) | Dedicated whole servers, customer hardware, nonbinding reservation, contract term, USD/VAT, upcoming metered on-demand, partner channel, first-pod direct-rental qualification | C02–C05; signed offers and terms required |
| P04 [Power](https://power.snowpod.eu/) | Circuit editor, inspect, wire current, import/export, share state in URL | C13. Current v3 read-only import and the full published manual were checked in V6.4. Approved installation drawings remain a field gate. |
| P05 [Harvest map](https://snowpod.eu/harvest/) | V6.4 checked eight tours and all 50 stop captions. The map labels amounts as examples. | C14 covers shared totals, permission and the source of each number. Private map state and arbitrary queries remain outside the recorded tour. |
| P06 [Team](https://snowpod.eu/team/), [Careers](https://snowpod.eu/careers/), [Contact](https://snowpod.eu/contact/) | Organisation, engineering/research interests, enquiry channels | C01/C15 role and ownership design; no contact form submissions or personal data |
| P07 [Specifications](https://snowpod.eu/specifications/) | HTTP 401; exact vendor spec and drawing content not accessed | C13/C16 and G0 need the owner’s approved drawings. |
| H000 [African Solarpunk](https://snowpod.eu/blog/african-solarpunk/) | Community compute, solar-aware timing, local inference, agricultural data, local language, conservation, rights, institutions and human decision accountability | C04/C06/C12/C14; country/site policy and consent, not EEA export |
| H001 [You Are the Oil](https://snowpod.eu/blog/you-are-the-oil/) | Data ownership, permissions, local/open models, data/energy/money transparency and shared benefit | C06/C14/C15; provenance, licenses, consent, aggregate ledger |
| H002 [Agriculture Intelligence](https://snowpod.eu/blog/agriculture-intelligence/) | 40 ft water heat, farm pump, utility and fiber, rent, backup | Existing R01–R20; C01/C14 host contract/accounting |
| H003 [Agriculture Intelligence XS](https://snowpod.eu/blog/agriculture-intelligence-xs/) | XS host screening and early power/energy estimate | Existing R01–R20; C01; keep discrepancy with H004/H006 |
| H004 [The Bambahús](https://snowpod.eu/blog/the-bambahus/) | XS air heat, greenhouse design, local cabinet warning, measured boundary needed | Existing R01–R20; C01/C14; no assumed water store |
| H005 [Icelandic Solarpunk](https://snowpod.eu/blog/icelandic-solarpunk/) | Seasonal route, weekly deck, fillet, overnight packing simulation, future cold-store/freight data, weekly salmon model; local training | C06–C09; fish-route/sort/fillet/pack/cold/freight/salmon |
| H006 [Lessons AI can learn from life on Earth](https://snowpod.eu/blog/lessons-from-life-on-earth/) | Original twelve architecture topics, local useful heat, shared constraints, follow-the-sun, geography, storage, hazard | Existing R01–R20; C04/C07/C16 preserve constraints |
| H007 [Applied Robotics](https://snowpod.eu/blog/applied-robotics/) | Room/cleanable arm, intake, medicine check, bed-exit mat, Icelandic speech notes, inventory; weekly local training and medical device ambitions | C06–C08/C10; care-room/intake/dose/night/note/stock; no clinical actuation |
| H008 [Applied AI to Africa's mines](https://snowpod.eu/blog/applied-ai-to-africas-mines/) | Platinum, copper, coal workflows; per-mine weekly data, overnight return, liquid pod, local showers/laundry heat, spare hours | C04/C06–C08/C11/C14; all 17 workflow sections catalogued, blasting-related control excluded |
| H009 [Applied AI in a vet clinic](https://snowpod.eu/blog/applied-ai-in-a-vet-clinic/) | Five local clinic workflows, overnight/nightly model delivery, XS, spare hours, existing products explicitly not built | C04/C06–C08/C10; vet-swab/pack/dispense/vial/lump; exclusions retained |

## Company requirements C01–C16

| ID | What the source calls for | What you can check locally | What needs a real owner or site |
|---|---|---|---|
| C01 | Screen a farm and its heat needs (P01/P02/H002–H004). | Keep its site application and review in the local service. | Survey, signed terms and real site capacity. |
| C02 | Separate a request from a contract (P03). | Request, review and cancel a local contract. A request alone cannot reserve a slot. | Signed customer terms and agreed service times. |
| C03 | Respect dedicated and customer-owned servers (P03/H008/H009). | Test host capacity, slot ownership, duplicate reservations and opt-in for spare time. | Real hardware and agreed job rights. |
| C04 | Keep jobs within allowed regions and sites (P02/P03/H000/H005/H007–H009). | Seven local workers check site, country and owner again. Two mines in the same country stay separate. TLS and signed results protect the local exchanges. | Actual regions, access rules, leases and networks. |
| C05 | Support approved partner offers and metered use (P03). | Check partner scope, sample rates, repeat events and budget. Export signed local usage. | Approved partner agreements, trusted meters, real prices and billing review. |
| C06 | Keep data and models under the owner’s control (H000/H001/H005/H007–H009). | Check purpose, consent, data digest and local deletion with two roles. Revoking access holds work. | Real data rights, licences, retention, private backups and verified removal. |
| C07 | Run recurring jobs at the right local time (H005/H007–H009/H006). | Use saved schedules, time zones, deadlines, pause and restart. A withdrawn offer can hold a job. | Tenant schedules, actual available capacity and field timing. |
| C08 | Check each model version before release (H005/H007–H009). | Separate reviewer and approver, signed results, refused stale releases, predictions and rollback. | A qualified owner’s data, accuracy rules and delivery sign-off. |
| C09 | Represent fisheries work (H005). | Seven entries. Five run with generated data. Cold-store pallets and freight await data. | Permission, working site connectors and fisheries review. |
| C10 | Represent care and vet work (H007/H009). | Six care and five vet entries run with generated data and local site rules. | Qualified clinical and veterinary review, privacy and real equipment. |
| C11 | Represent mine work and local heat (H008). | Seventeen entries and three fictional sites. Fifteen entries run. Two hazardous controls stay disabled. | Mine-approved data, its own heat measurements and local safety staff. |
| C12 | Represent community-owned compute (H000). | Four community workflows run with generated data and scoped site access. | Community permission, local power, language review and offline service checks. |
| C13 | Read a Snow Power circuit (P04/P07/H006). | Import native Snow Power v3 and neutral examples. Verify public XS and P40 reference files. | Approved installation drawing, measured quantities and electrical sign-off. |
| C14 | Explain where energy, data and value go (H000/H001/P01–P03/H002–H006/H008). | The fleet stores modeled energy history. The customer service can sign local sample usage records. | Actual meters, agreed baselines, benefit sharing and permission to publish. |
| C15 | Show the right information to each role (P02/P03/P06/H001). | Check signed-in views and saved company records. The company page reads the fleet summary. | Production identities, partner permissions and staffed contact routes. |
| C16 | Keep earlier behaviour and site approvals (P07/H006). | Run old and new checks, browser and whole-system tests. The evidence says which revision passed. | Independent review and each named field sign-off. |

There are 39 customer workflow entries. Thirty-five can run a generated-data job. Four stay disabled. A separate CPU benchmark also runs. Each test checks the software path. For the ready-to-run steps see the [investor guide](investor-release.md) and [current full test](../README.md).

## Which evidence goes with each version?

- The [original company model](../model/company.js) and its [tests](../tests/company.js) show the in-memory examples. The [V2 design](company-platform.md) explains the roles and limits.
- [V3 results](../evidence/investor-v3.md) show saved local jobs, roles, training and signed results. The [V3.1 whole-fleet run](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/46207685081) exercised real local worker processes and both browsers.
- [V4 records](architecture-v4.md) cover schedules, rights, signed messages, history and private restore. [V5 records](architecture-v5.md) cover all enabled workflows, local TLS, data removal rules, device reads and the engineering document review.
- [V6.4](snow-v64-source-and-editor.md) covers the native public circuit files, Power manual and all 50 Harvest tour captions. Actual installed wiring, protected documents and customer records still need the [site owners](decisions.md).
