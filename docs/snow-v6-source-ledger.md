# Snow Power source inventory (V6)

Use the table to find the article for a part, a circuit or an alarm. The article ID stays the same when the part name changes on screen. For today’s list of software checks, open the [requirement index](snow-v64-requirement-index.md).

Public manual: https://power.snowpod.eu/. Entries use the manual’s article IDs. Inclusion is not evidence that the underlying device is modeled. See the [brief and test matrix](snow-v6.md). Restricted specifications and real hardware are not represented.

| Section | Article ID | Scope/disposition |
|---|---|---|
| start | start-here | Manual/editor reference, not a Nexus feature. |
| start | start-controls | Manual/editor reference, not a Nexus feature. |
| start | start-wires | Manual/editor reference, not a Nexus feature. |
| start | start-console | Local/NOC timeline JSON and alarm ordering (T01/T04/T05); not a replica of the interactive manual. |
| start | start-trend | Local/NOC timeline JSON and alarm ordering (T01/T04/T05); not a replica of the interactive manual. |
| path | path-01-station | Grid/Circuit: outage represented at utility boundary (T05); other electrical behavior is not a control feature. |
| path | path-02-grid | Grid/Circuit: outage represented at utility boundary (T05); other electrical behavior is not a control feature. |
| path | path-03-kiosk | Grid/Circuit: outage represented at utility boundary (T05); other electrical behavior is not a control feature. |
| path | path-04-cable-earth | Grid/Circuit: outage represented at utility boundary (T05); other electrical behavior is not a control feature. |
| path | path-05-msb | Grid/Circuit: outage represented at utility boundary (T05); other electrical behavior is not a control feature. |
| path | path-06-busways | Feed, caps and work represented in V6 (T05–T06); conductors, PDUs and actual control not proven. |
| path | path-07-racks | Feed, caps and work represented in V6 (T05–T06); conductors, PDUs and actual control not proven. |
| path | path-08-ups | Modeled management outage and restart (T05); real backed load, interlocks and UPS hardware open. |
| path | path-09-air | Local state, modeled caps and alarm input (T04/T06/T08); exact airflow/control authority requires Snow. |
| path | path-10-bms | Local state, modeled caps and alarm input (T04/T06/T08); exact airflow/control authority requires Snow. |
| path | path-11-fire | Read-only alarm indications (T04); fire, entry and emergency actuation out of scope. |
| path | path-12-people | Read-only alarm indications (T04); fire, entry and emergency actuation out of scope. |
| path | path-13-other-sources | Grid/Circuit: outage represented at utility boundary (T05); other electrical behavior is not a control feature. |
| pod40 | p40-01-liquid | 40 ft / XS heat context preserved; fixture meters and read-only cooling alarms. Actual hydraulic/air system, control, capacity and bench acceptance open. |
| pod40 | p40-02-cdus | 40 ft / XS heat context preserved; fixture meters and read-only cooling alarms. Actual hydraulic/air system, control, capacity and bench acceptance open. |
| pod40 | p40-03-hveragerdi | 40 ft / XS heat context preserved; fixture meters and read-only cooling alarms. Actual hydraulic/air system, control, capacity and bench acceptance open. |
| pod40 | p40-04-glycol | 40 ft / XS heat context preserved; fixture meters and read-only cooling alarms. Actual hydraulic/air system, control, capacity and bench acceptance open. |
| pod40 | p40-05-air | 40 ft / XS heat context preserved; fixture meters and read-only cooling alarms. Actual hydraulic/air system, control, capacity and bench acceptance open. |
| pod40 | p40-06-leaks | 40 ft / XS heat context preserved; fixture meters and read-only cooling alarms. Actual hydraulic/air system, control, capacity and bench acceptance open. |
| pod40 | heat-bambahus | 40 ft / XS heat context preserved; fixture meters and read-only cooling alarms. Actual hydraulic/air system, control, capacity and bench acceptance open. |
| field | field-energise | Installation/commissioning references; qualify and verify externally. Fixture timers tested where applicable. |
| field | field-alarms | 42 classified rows mapped in alarms.js, ten derived; grouped predicates and field wiring open (T04). |
| field | field-faults | Installation/commissioning references; qualify and verify externally. Fixture timers tested where applicable. |
| field | field-earthing | Installation/commissioning references; qualify and verify externally. Fixture timers tested where applicable. |
| field | field-epo-test | Installation/commissioning references; qualify and verify externally. Fixture timers tested where applicable. |
| field | field-numbers | Installation/commissioning references; qualify and verify externally. Fixture timers tested where applicable. |
| physics | phys-why-high-voltage | Physics and safety context, not a verified simulator or deployable control. |
| physics | phys-three-phase | Physics and safety context, not a verified simulator or deployable control. |
| physics | phys-kw-kva | Physics and safety context, not a verified simulator or deployable control. |
| physics | phys-volt-drop | Physics and safety context, not a verified simulator or deployable control. |
| physics | phys-fault-current | Physics and safety context, not a verified simulator or deployable control. |
| physics | phys-selectivity | Physics and safety context, not a verified simulator or deployable control. |
| physics | phys-earthing | Physics and safety context, not a verified simulator or deployable control. |
| physics | phys-rcd | Physics and safety context, not a verified simulator or deployable control. |
| physics | phys-derating | Physics and safety context, not a verified simulator or deployable control. |
| parts | part-plant_geo | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-plant_hydro | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-line_hv | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-substation | Grid/Circuit: outage represented at utility boundary (T05); other electrical behavior is not a control feature. |
| parts | part-line_mv | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-farm_db | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-gen_dsl | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-bess | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-ats | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-rmu | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-tx | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-lv_fs | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-cable_lv | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-earth | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-cable_al | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-mccb | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-meter | Sourced meter points / model provenance covered in part; approved register and as-built engineering open (T02/T07). |
| parts | part-spd | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-busbar | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-mcb4 | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-mcb1 | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-met | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-cable_fdr | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-acb | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-ups | Modeled management outage and restart (T05); real backed load, interlocks and UPS hardware open. |
| parts | part-db_ups | Modeled management outage and restart (T05); real backed load, interlocks and UPS hardware open. |
| parts | part-db_f | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-cb103 | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-htr131 | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-tf01 | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-epo | Modeled UPS and trip boundary / alarm inputs; actual emergency hardware and interlocks out of scope. |
| parts | part-bms | Revision-specific roles considered; fixture transport, telemetry, identity or timing only (T01–T06). Actual inventory/enforcement open. |
| parts | part-facp | Modeled UPS and trip boundary / alarm inputs; actual emergency hardware and interlocks out of scope. |
| parts | part-ig55 | Modeled UPS and trip boundary / alarm inputs; actual emergency hardware and interlocks out of scope. |
| parts | part-asd | Modeled UPS and trip boundary / alarm inputs; actual emergency hardware and interlocks out of scope. |
| parts | part-busway | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-tapoff | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-pdu | Revision-specific roles considered; fixture transport, telemetry, identity or timing only (T01–T06). Actual inventory/enforcement open. |
| parts | part-b200 | Revision-specific roles considered; fixture transport, telemetry, identity or timing only (T01–T06). Actual inventory/enforcement open. |
| parts | part-sn5600 | Revision-specific roles considered; fixture transport, telemetry, identity or timing only (T01–T06). Actual inventory/enforcement open. |
| parts | part-storage | Revision-specific roles considered; fixture transport, telemetry, identity or timing only (T01–T06). Actual inventory/enforcement open. |
| parts | part-mgmt_sw | Revision-specific roles considered; fixture transport, telemetry, identity or timing only (T01–T06). Actual inventory/enforcement open. |
| parts | part-router | Revision-specific roles considered; fixture transport, telemetry, identity or timing only (T01–T06). Actual inventory/enforcement open. |
| parts | part-r1pdu | Revision-specific roles considered; fixture transport, telemetry, identity or timing only (T01–T06). Actual inventory/enforcement open. |
| parts | part-fibre | Revision-specific roles considered; fixture transport, telemetry, identity or timing only (T01–T06). Actual inventory/enforcement open. |
| parts | part-odf | Revision-specific roles considered; fixture transport, telemetry, identity or timing only (T01–T06). Actual inventory/enforcement open. |
| parts | part-htr103 | Local observation / modeled cap or ash where applicable; actual sensors, wiring and actuation open (T04/T06/T08). |
| parts | part-md01 | Local observation / modeled cap or ash where applicable; actual sensors, wiring and actuation open (T04/T06/T08). |
| parts | part-md02 | Local observation / modeled cap or ash where applicable; actual sensors, wiring and actuation open (T04/T06/T08). |
| parts | part-md04 | Local observation / modeled cap or ash where applicable; actual sensors, wiring and actuation open (T04/T06/T08). |
| parts | part-fan | Local observation / modeled cap or ash where applicable; actual sensors, wiring and actuation open (T04/T06/T08). |
| parts | part-sensor | Local observation / modeled cap or ash where applicable; actual sensors, wiring and actuation open (T04/T06/T08). |
| parts | part-busway8 | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-b200l | Revision-specific roles considered; fixture transport, telemetry, identity or timing only (T01–T06). Actual inventory/enforcement open. |
| parts | part-cdm | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-irc | Heat/cooling design context and input alarms; actual process and bench validation open. |
| parts | part-r1pdu3 | Revision-specific roles considered; fixture transport, telemetry, identity or timing only (T01–T06). Actual inventory/enforcement open. |
| parts | part-sse_t8264 | Revision-specific roles considered; fixture transport, telemetry, identity or timing only (T01–T06). Actual inventory/enforcement open. |
| parts | part-asg_storage | Revision-specific roles considered; fixture transport, telemetry, identity or timing only (T01–T06). Actual inventory/enforcement open. |
| parts | part-tcs_main | Heat/cooling design context and input alarms; actual process and bench validation open. |
| parts | part-cdu_farm | Heat/cooling design context and input alarms; actual process and bench validation open. |
| parts | part-cdu_gly | Heat/cooling design context and input alarms; actual process and bench validation open. |
| parts | part-pcp01 | Sourced meter points / model provenance covered in part; approved register and as-built engineering open (T02/T07). |
| parts | part-leak | Heat/cooling design context and input alarms; actual process and bench validation open. |
| parts | part-heatmeter | Sourced meter points / model provenance covered in part; approved register and as-built engineering open (T02/T07). |
| parts | part-gly_main | Heat/cooling design context and input alarms; actual process and bench validation open. |
| parts | part-hm01 | Heat/cooling design context and input alarms; actual process and bench validation open. |
| parts | part-dc01 | Heat/cooling design context and input alarms; actual process and bench validation open. |
| parts | part-farm_pipe | Heat/cooling design context and input alarms; actual process and bench validation open. |
| parts | part-gh_water | Heat/cooling design context and input alarms; actual process and bench validation open. |
| parts | part-bambahus | Heat/cooling design context and input alarms; actual process and bench validation open. |
| parts | part-batten | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-emlum | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-socket | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-sd | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-sounder | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-fbs | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-door | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-ids | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-pir | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |
| parts | part-fault | Component inventory/reference only. No applicable telemetry or control claimed; approved device/point mapping remains open. |

## Public simulator missions

These are independent scenarios in Snow’s editor. V6 has related local fixtures for some scenarios; the editor missions themselves were not executed as acceptance tests.

- first-light
- two-feeds
- network
- air
- full-load
- lose-feed
- storm
- grid-loss
- fire
- commission
- p40-heat
- p40-cdu
- p40-heatwave
- p40-leak

The separate original public company sources are already tracked in [source-register.md](source-register.md). The mail-specific technical requirements are summarized as T01–T09 in the brief, without reproducing private email.
