# Where the farm design comes from

The farm source list began on 29 November 2026. Each row says what Snow published and what our project chose to test. Find the R numbers in [the plan](../PLAN.md). The later [Power and website review](snow-v64-source-and-editor.md) covers the electrical manual, public circuit examples, company pages and guided Harvest map.

## Product and design sources

| ID | Where to read it and what it says | What we test |
|---|---|---|
| S1 | The [company overview](https://snowpod.eu/about/) reports two pod designs, one host farm, zero installed farm pods and a 2027 first-operation target. Its sections on hosting and compute describe farm compensation, exclusive GPUs and EEA data residency. | Mark every demonstration farm and reading as synthetic. Give the farmer visibility of heat, interruptions and backup needs. Preserve server ownership and location constraints. R06, R12, R15, R17, R19 |
| S2 | The [distributed design article](https://snowpod.eu/blog/lessons-from-life-on-earth/), 12 November, discusses how small pods could share compute under local heat, network and power constraints. The section table below covers its twelve topics. | Treat worked examples as design inputs. Test actual resource limits under shared failures. R01, R03–R10, R13–R15, R17–R18 |
| S3 | [40 ft host design](https://snowpod.eu/blog/agriculture-intelligence/), 5 October, sections on heat delivery and electricity plus notes 1–2. The farm pump circulates water between two buried pipes at approximately 53 °C supply and 28 °C return. Fans reject surplus heat. Farm heating covers interruptions and residual demand. Snow describes a separate transformer and meter, three-phase supply, fibre and roughly 17 × 6 m of space. | Present a separate water-side heat balance, farm pump availability, local backup and rejection path. A farm pump state is an observation until the farmer and controls engineer approve an interface. R01, R02, R05, R07, R15, R17 |
| S4 | [20 ft host design](https://snowpod.eu/blog/agriculture-intelligence-xs/), 5 October, electricity, site prerequisites and note 1. Snow describes utility power, fibre and roughly 9 × 5 m of ground at least 3 m from the boundary. The early estimate is 9,900 kWh/month or about 118,000 kWh/year. | Store the published revision, quantity, time basis and units. Include the lower estimate alongside S5 pending reconciliation. Siting dimensions describe an example for host screening. R01, R05, R20 |
| S5 | [XS with Bambahús](https://snowpod.eu/blog/the-bambahus/), 15 October, winter and summer sections, questions and notes 2/4. The bed-level inlet intercepts part of the exhaust plume across a 900 mm gap. A far-end fan draws air through the greenhouse. The cabinet alerts the grower on pod failure and Snow also learns of the outage. | Track heat available, captured, used and rejected separately. Model seasonal demand and two alert destinations. Validate with air-path measurements and a receipt test before field credit. R01–R03, R07, R09, R12, R15, R17 |
| S6 | [Snow Compute](https://compute.snowpod.eu/), hosting, reservation and FAQ sections. The site presents dedicated whole servers, a bring-your-own-server option and EEA data location. It discusses on-demand capacity and partners that bring customers to the platform. | Record host owner, tenant, allowed locations, mobility permission, reservations and scheduling rights. Confirm which commercial offer applies to a given installation. A free GPU indicator alone cannot authorize reassignment. R04, R06, R11, R16 |
| S7 | [Snow Power](https://power.snowpod.eu/) presents an interactive circuit editor with a manual, component inspection and circuit import/export. | A revisioned, authorized circuit export can identify feeder and protection dependencies for review. Field meter/register addresses, breaker settings, switching permissions and as-built wiring need commissioning records. R02, R05, R20 |
| S8 | The [specifications link](https://snowpod.eu/specifications/) returned HTTP 401 during this review. S5 cites SNW-P002 and SNW-P002-GRH-001. The [mining article](https://snowpod.eu/blog/applied-ai-to-africas-mines/) cites SNW-P001 in note 63. | Obtain authorized, revision-labelled documents from Snow. Reconcile them against the public numbers, then update profiles, device inventory and verification obligations. R01–R03, R09, R20 |
| S9 | The [Harvest map](https://snowpod.eu/harvest/) labels its illustrative monetary flows and discusses clean power, heat reuse, local food, lifetime of parts and supply-chain visibility. The [articles index](https://snowpod.eu/blog/) listed ten pieces on the review date. | Use these to select workload examples, explain regional constraints and expose assumptions. Tenant application machinery has its own owner and control boundary. R04, R06, R15, R19 |

Short phrases that locate the underlying evidence include “0 pods on farms” (S1), “different ground” (S2), “Your own pump” (S3), “9,900 kWh” (S4), “cabinet tells you immediately” (S5), “Whole servers, yours alone” (S6), and “Import file…” (S7). S8 records the observed HTTP response. The S9 article index labels the total as “10 pieces”.

The [homepage](https://snowpod.eu/) asks about greenhouse area, existing heating, crops and nearby power. These are sensible site-registration fields. The [team page](https://snowpod.eu/team/) and [careers page](https://snowpod.eu/careers/) describe Snow's organisation, early stage and engineering interests. The [contact page](https://snowpod.eu/contact/) separates farm, compute and general enquiries. Published business addresses serve enquiries. A pilot needs a commissioned on-call roster, backup contacts and acknowledgement targets.

## All twelve topics in the architecture article

The rows follow the order of the [distributed design article](https://snowpod.eu/blog/lessons-from-life-on-earth/). Use the last column to find the test or the question for a site owner.

| Section | What Snow describes | What to check |
|---|---|---|
| 1 | A larger box has less cooling surface for each unit of space inside it. | **R01, R07** Give each cooling design its own recovery and rejection limits. |
| 2 | Concentrating machines increases local cooling and infrastructure demands. | **R05, R07** Can a destination reject heat at maximum simulated load if the farm stops taking heat? |
| 3 | Putting many machines on one power supply puts them at risk from the same fault. | **R05, R10, R18** Show the jobs a substation failure interrupts and what still fits at other sites. |
| 4 | Distance limits tightly coupled training. Independent rendering, simulation, inference, fine-tuning and batch tasks can be distributed. | **R04, R06** Keep each indivisible job within its approved locality and reject impossible placements. |
| 5 | Pod power passes through rural lines, substations and the wider grid. | **R05** Check spare capacity at each level after reserving power for other jobs and local users. |
| 6 | Two fibre links sharing a trench can fail together. | **R10, R14** Record shared route sections and test one cut that breaks both links. |
| 7 | Separate changes at many sites can partly cancel each other out. | **R05, R18** Compare separate changes with one cold front that hits every site at once. |
| 8 | Time zones supply night work, while local temperatures, tank state and forecasts inform placement. | **R04** Under the same offers and limits, change a forecast or demand window and inspect the decision. |
| 9 | Stored hot water bridges outages or gaps before auxiliary heat is needed. | **R07, R15, R17** Use up the stored heat step by step and show how much heat the farm still needs. |
| 10 | Eruptions can close roads. XS air intakes can be isolated. Liquid-cooled server air stays isolated. | **R08–R10, R12–R13** Distinguish inaccessible sites, loss of utilities and ash exposure. Track local capability and inspection clearance. |
| 11 | Site selection depends on access to energy and users of recovered heat. | **R01, R05, R15, R20** Record usable seasonal demand, electrical headroom, fibre and fallback at onboarding. |
| 12 | Linked small pods can span many sites, each serving nearby heat demand. | **R14, R18** Exercise reconnection and fleet scale with independent and shared outages. Report measured limits with workload and hardware details. |

## Reading the published numbers

| Subject | Published figure | How to use it |
|---|---|---|
| XS electrical input | S4's 9,900 kWh over 30 days implies 13.75 kW average. S5 note 2 gives roughly 89 kW at 72% chip utilisation, equivalent to 64,080 kWh over 30 days or 779,640 kWh over a 365-day year. S2 also uses 89 kW. | Preserve both dated cases. Ask Snow which revision, hardware, metering boundary and load profile each describes. Obtain approved maximum draw and measured traces before setting an electrical limit. |
| 40 ft quantities | S2 gives 220 kW electrical draw. S3 gives 162,000 kWh/month, about 180 kW average heat, an approximate headline of 210 kW peak heat and 212 kW in note 1. | Tag each quantity as input power, input energy or recoverable thermal output. Keep engineering rounding explicit. Useful heat delivered additionally depends on demand and transfer efficiency. |
| XS heat utilisation | S5 estimates roughly 780 MWh/year exhausted. Its smallest-house example uses 10,700 kWh/year at 18 °C in Akureyri, with significant seasonal variation. | The gap and partial plume capture prevent assigning the whole pod output to a greenhouse. The approved site design and measured transfer determine the actual usable fraction. |
| Heat storage | S2's ideal water example assumes about 10 m³ and a usable 25 K temperature swing. That gives approximately 290 kWh and 2.9 hours at 100 kW before losses. | Bind a store only at a site with a compatible physical connection. Record efficiency, rate limits, available temperature, state of charge and backup status. The interview uses the term *thermochemical sinks*. The public example stores sensible heat. A chemical storage device would need its own material, charge and discharge process, instrumentation and performance evidence. |
| Connectivity | S3 and S4 request a fibre line and S1 mentions a first host's route. S2 calls for two routes on separate ground. | Capture installed and surveyed path counts independently of the target. Record common ducts and upstream outages. No published survey establishes route diversity at the pilot. |
| Fleet scale | S2's example of 10,000 independent sites uses the statistical square-root scaling assumption in note 15. | Retain joint weather, utility, network and hazard failures in stress tests. One illustrative load-spread calculation gives no site capacity guarantee. |

## Ten Harvest articles

| No. and publication | Public context and use in this design |
|---|---|
| 000 · 24 Sep · [African Solarpunk](https://snowpod.eu/blog/african-solarpunk/) | Community-oriented infrastructure and local clean power motivate scheduling objectives and transparency. |
| 001 · 26 Sep · [You Are the Oil](https://snowpod.eu/blog/you-are-the-oil/) | The discussion of data ownership, compute and waste heat provides context for tenant boundaries. |
| 002 · 5 Oct · [Agriculture Intelligence](https://snowpod.eu/blog/agriculture-intelligence/) | S3. Defines the farm-facing 40 ft interface, metering, rejection and backup assumptions. |
| 003 · 5 Oct · [Agriculture Intelligence XS](https://snowpod.eu/blog/agriculture-intelligence-xs/) | S4. Early XS energy estimate and host site prerequisites. |
| 004 · 15 Oct · [The Bambahús](https://snowpod.eu/blog/the-bambahus/) | S5. Air path, small greenhouse demand, local cabinet and outage notification. |
| 005 · 8 Nov · [Icelandic Solarpunk](https://snowpod.eu/blog/icelandic-solarpunk/) | Its fishing examples include each vessel's weekly sorting-model retraining and overnight robot simulation. Use a periodic job, a deadline and a tenant boundary in scheduler fixtures. |
| 006 · 12 Nov · [Lessons AI can learn from life on Earth](https://snowpod.eu/blog/lessons-from-life-on-earth/) | S2. Full architecture mapping above. |
| 007 · 13 Nov · [Applied robotics in Icelandic care settings](https://snowpod.eu/blog/applied-robotics/) | The closing pod section places recurrent provider-specific training in Iceland and specifies that patient data stays in Iceland. An Iceland-only job and its checkpoints must retain this narrower constraint even if other EEA capacity is free. Use synthetic identifiers only. |
| 008 · 15 Nov · [Applied AI to Africa's mines](https://snowpod.eu/blog/applied-ai-to-africas-mines/) | Its mine-site scenario keeps the site's data there, allocates capacity around overnight retraining and uses liquid-cooled heat for showers and laundry. Carry a required-site constraint and deadline in workload metadata. Its application equipment and scripted performance estimates belong to the tenant scenario. |
| 009 · 24 Nov · [Applied AI in a vet clinic](https://snowpod.eu/blog/applied-ai-in-a-vet-clinic/) | The article proposes an on-site XS, overnight retraining for five models and other customers' jobs in spare hours. Use deadlines and explicit schedulable reservations. Confirm exclusivity against the customer's contract before offering spare capacity. |

## Who issues the hazard information

| ID | Public authority and evidence | Use |
|---|---|---|
| H1 | [IMO Volcanoes API](https://api.vedur.is/volcanoes/) and [published OpenAPI document](https://api.vedur.is/volcanoes/openapi.json) distinguish ground-focused volcanic status from aviation notices and codes. | Retain product, issuer, volcano identifier, timestamps, notice identity, revisions and source evidence. Version-pin fixture and parser together. |
| H2 | [IMO level descriptions](https://en.vedur.is/earthquakes-and-volcanism/volcanoes/volcano-alert-level-system/) describe four activity levels from 0 to 3. | Preserve their original scales. Site exposure and allowed responses require a separate decision record. |
| H3 | [IMO regional hazard assessments](https://en.vedur.is/volcanoes/fagradalsfjall-eruption/hazard-map/) carry an issue date, assessment area, validity and the possibility of earlier updates. | Associate only confirmed geographic coverage, including dependent roads and shared infrastructure. Record unknown geometry or an expired assessment explicitly. |
| H4 | [Icelandic Civil Protection](https://www.almannavarnir.is/english/general-information/emergency-response/) describes official emergency response. | Attribute civil protection instructions to their publisher. Operator acknowledgement, authority clearance and site inspection are separate events. |
| H5 | [IMO forecasts and observations](https://en.vedur.is/) distinguish forecasts, observations and weather warnings. | Carry issue time, validity, units, source and geographic match on each weather input. Obtain service terms and update policy for field use. |

## When a source changes

Record the URL, publication date, date read, section or file version, affected R numbers and what changed. For a private vendor file, save its version and digest in the private site register. Check permission before publishing any excerpt.

| Who | What they need to confirm |
|---|---|
| Snow and the host farm | Installed equipment and routes, approved alarms and recipients, heat diagrams, device addresses and units, calibration, safe local limits, storage, backup and customer job rights. |
| A2 and A4 | Which actual device and connector uses each approved point. |
| A5 and A6 | Confirm power limits, customer rights, official hazard coverage and which local assets share the risk. |
| A9 | Independently review the field evidence. |

The later source review checked all eight visible Harvest tours and 50 captions, plus two public native Snow Power circuit files. The private specifications link required authorisation. An approved as-built design for a farm remains an owner input. The [current source review](snow-v64-source-and-editor.md) gives the exact scope. The [company requirement list](company-coverage.md) ties the ten Harvest articles to C01–C16.
