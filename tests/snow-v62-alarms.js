'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {initial,observe,evaluate,POINTS,RULES,SUPPLEMENTAL}=require('../runtime/snow-v6/alarm-observations');
const legacy=require('../runtime/snow-v6/alarms');
// Independent fixture values and expected outcomes taken from the reviewed
// manual, not generated from the evaluator's predicate expressions.
const NOMINAL={
  pm01_supply_live:true,incomer_trip:false,busway_a_live:true,busway_b_live:true,
  ups_on_battery:false,ups_output_live:true,server_trip:false,bms_available:true,
  protective_earth_present:true,touch_hazard:false,intrusion_armed:false,intrusion_triggered:false,
  fire_alarm:false,fire_confirmed:false,gas_released:false,suppression_cylinder_discharged:false,
  branch_trip:false,ups_bypass:false,server_single_feed:false,bms_on_battery:false,
  fire_panel_on_battery:false,fire_panel_present:true,wan_fibre_available:true,
  supply_fan_failed:false,fan_powered:true,fan_speed_signal_present:true,ash_mode:false,storm_mode:false,
  coolant_low:false,cdu_pump_fault:false,dry_cooler_fans_failed:false,dry_cooler_powered:true,
  pcp_available:true,leak_detected:false,rack_inlet_c:25,server_room_c:25,tcs_supply_c:45,
  glycol_supply_c:20,supply_air_m3h:26000,server_air_need_m3h:24000,coolant_flow_l_min:263,
  glycol_flow_l_min:272,transformer_load_pct:70,pdu_phase_max_a:20,intake_dp_pa:100,
  servers_capped_count:0,cdus_running:2,ircs_failed:0,ircs_running:3,glycol_pumps_running:2,
  source_offline_count:0,asd_level:'CLEAR',noc_reporting_transport:'FIBRE'
};
function send(s,point,value,at,extra={}){
  return observe(s,{point,value,at,observedAt:at,quality:'SIMULATED',...extra},s.profile);
}
function seed(profile='XS',overrides={},options={}){
  let s=initial(profile,options);
  for(const [p,v] of Object.entries({...NOMINAL,...overrides}))if(POINTS[p].profiles.includes(profile))s=send(s,p,v,0);
  return s;
}
function renew(s,at,overrides={}){
  for(const [p,r] of Object.entries(s.points))s=send(s,p,Object.hasOwn(overrides,p)?overrides[p]:r.value,at);
  return s;
}
const active=(s,id,at=s.lastReceivedAt)=>evaluate(s,at,s.profile).alarms.find(a=>a.id===id);
const detail=(s,id,at=s.lastReceivedAt)=>evaluate(s,at,s.profile).details.find(a=>a.id===id);
const CASES=[
  ['grid-lost','XS',{pm01_supply_live:false}],
  ['incomer-trip','XS',{incomer_trip:true}],
  ['inlet-hot','XS',{rack_inlet_c:32.001}],
  ['inlet-cold','XS',{rack_inlet_c:9.999}],
  ['sustained-low-air','XS',{supply_air_m3h:23999},16],
  ['supply-fan-failed','XS',{supply_fan_failed:true}],
  ['feed-lost','XS',{busway_a_live:false}],
  ['ups-prolonged','XS',{ups_on_battery:true},120],
  ['ups-output-off','XS',{ups_output_live:false}],
  ['server-trip','XS',{server_trip:true}],
  ['room-hot','P40',{server_room_c:32.001}],
  ['coolant-hot','P40',{tcs_supply_c:55.001}],
  ['coolant-flow-or-level','P40',{coolant_flow_l_min:0}],
  ['glycol-flow','P40',{glycol_flow_l_min:0}],
  ['bms-unavailable','XS',{bms_available:false}],
  ['transformer-overload','XS',{transformer_load_pct:100.001}],
  ['no-protective-earth','XS',{protective_earth_present:false}],
  ['touch-hazard','XS',{touch_hazard:true}],
  ['intrusion','XS',{intrusion_armed:true,intrusion_triggered:true}],
  ['fire-escalation','XS',{fire_alarm:true}],
  ['suppression-depleted','XS',{suppression_cylinder_discharged:true}],
  ['branch-trip','XS',{branch_trip:true}],
  ['inlet-warning','XS',{rack_inlet_c:30.001}],
  ['fan-signal','XS',{fan_speed_signal_present:false}],
  ['ups-initial','XS',{ups_on_battery:true}],
  ['ups-bypass','XS',{ups_bypass:true}],
  ['server-capped','XS',{servers_capped_count:1}],
  ['thermal-warning','P40',{glycol_supply_c:27.001}],
  ['liquid-redundancy','P40',{cdus_running:1}],
  ['dry-cooler-fault','P40',{dry_cooler_fans_failed:true}],
  ['pcp-unavailable','P40',{pcp_available:false}],
  ['server-single-feed','XS',{server_single_feed:true}],
  ['pdu-current','XS',{pdu_phase_max_a:25.601}],
  ['blocked-intake','XS',{intake_dp_pa:150}],
  ['ash-mode','XS',{ash_mode:true}],
  ['controller-battery','XS',{bms_on_battery:true}],
  ['transformer-warning','XS',{transformer_load_pct:80.001}],
  ['fire-panel-absent','XS',{fire_panel_present:false}],
  ['smoke-prealarm','XS',{asd_level:'ALERT'}],
  ['storm','XS',{storm_mode:true}],
  ['cellular','XS',{wan_fibre_available:false,noc_reporting_transport:'4G'}],
  ['source-offline','XS',{source_offline_count:1}]
];

test('catalog retains all 42 source table rows and one separately labelled supplemental row',()=>{
  assert.equal(RULES.length,42);assert.equal(SUPPLEMENTAL.length,1);
  assert.deepEqual(RULES.map(r=>r.id).sort(),Object.keys(legacy.catalog).sort());
  assert.deepEqual(CASES.map(c=>c[0]).sort(),Object.keys(legacy.catalog).sort());
  for(const r of RULES)assert.equal(r.priority,legacy.catalog[r.id].priority);
  for(const profile of ['XS','P40']){
    const r=evaluate(seed(profile),0,profile);
    assert.equal(r.alarms.length,0);assert.equal(r.unknown.length,0);
    assert.equal(r.sourceRows,42);assert.equal(r.supplementalRows,1);
    assert.equal(r.freshnessPolicy.provenance,'FIXTURE_POLICY_NOT_SNOW_REQUIREMENT');
  }
});

for(const [id,profile,values,end=0] of CASES)test(`${id}: positive, negative, recovery, provenance and stale cases`,()=>{
  assert.equal(active(seed(profile),id),undefined);
  let s=seed(profile,values);
  for(let t=60;t<end;t+=60)s=renew(s,t);
  if(end)s=renew(s,end);
  const found=active(s,id);
  assert.ok(found,id);assert.equal(found.basis,'OBSERVATION_DERIVED');assert.equal(found.evidenceScope,'SIMULATION_ONLY');
  assert.equal(found.priority,legacy.catalog[id].priority);assert.equal(found.source.article,'field-alarms');
  assert.ok(found.clauses.some(c=>c.status==='ACTIVE'));
  const stale=evaluate(s,s.lastReceivedAt+61,profile);
  assert.ok(stale.unknown.some(x=>x.id===id),`${id} must be unknown when evidence expires`);
  assert.ok(!stale.alarms.some(x=>x.id===id),`${id} cannot claim a current assertion from stale evidence`);
  const restore=Object.fromEntries(Object.keys(values).map(p=>[p,NOMINAL[p]]));
  s=renew(s,s.lastReceivedAt+1,restore);
  assert.equal(active(s,id),undefined);assert.equal(detail(s,id).status,'INACTIVE');
});

test('strict numeric boundaries follow source above/below wording, including inclusive 150 Pa',()=>{
  const boundaries=[
    ['XS','inlet-hot','rack_inlet_c',32,false],['XS','inlet-warning','rack_inlet_c',30,false],
    ['XS','inlet-cold','rack_inlet_c',10,false],['XS','pdu-current','pdu_phase_max_a',25.6,false],
    ['XS','blocked-intake','intake_dp_pa',150,true],['XS','blocked-intake','intake_dp_pa',149.999,false],
    ['XS','transformer-warning','transformer_load_pct',80,false],['XS','transformer-overload','transformer_load_pct',100,false],
    ['P40','room-hot','server_room_c',32,false],['P40','thermal-warning','server_room_c',29,false],
    ['P40','coolant-hot','tcs_supply_c',55,false],['P40','thermal-warning','tcs_supply_c',50,false],
    ['P40','thermal-warning','glycol_supply_c',27,false]
  ];
  for(const [profile,id,p,v,want] of boundaries)assert.equal(!!active(seed(profile,{[p]:v}),id),want,`${id} at ${v}`);
});

test('UPS moves from P2 to P1 at 120 s; fresh sampled continuity survives restart',()=>{
  let s=seed('XS',{ups_on_battery:true});s=renew(s,60);s=renew(s,119);
  assert.ok(active(s,'ups-initial'));assert.equal(active(s,'ups-prolonged'),undefined);
  s=JSON.parse(JSON.stringify(s));
  assert.ok(active(s,'ups-prolonged',120));assert.equal(active(s,'ups-initial',120),undefined);
  s=renew(s,121,{ups_on_battery:false});assert.equal(active(s,'ups-prolonged'),undefined);
  s=renew(s,122,{ups_on_battery:true});assert.ok(active(s,'ups-initial'));assert.equal(active(s,'ups-prolonged'),undefined);
});

test('low air requires more than 15 s continuously and resets on recovery or a freshness gap',()=>{
  let s=seed('XS',{supply_air_m3h:20000});
  assert.equal(active(s,'sustained-low-air',15),undefined);assert.ok(active(s,'sustained-low-air',16));
  s=renew(s,17,{supply_air_m3h:26000});s=renew(s,18,{supply_air_m3h:20000});
  assert.equal(active(s,'sustained-low-air',33),undefined);assert.ok(active(s,'sustained-low-air',34));
  s=renew(s,100);assert.equal(active(s,'sustained-low-air'),undefined);
  assert.equal(s.timers.lowAir.since,100);assert.ok(active(s,'sustained-low-air',116));
});

test('missing, invalid, suspect, bad units and malformed values are unknown, never healthy zero',()=>{
  for(const quality of ['MISSING','UNAVAILABLE','INVALID','STALE','SUSPECT']){
    let s=seed('XS',{rack_inlet_c:40});s=send(s,'rack_inlet_c',null,1,{quality});
    assert.equal(s.points.rack_inlet_c.value,null);assert.equal(detail(s,'inlet-hot').status,'UNKNOWN');
  }
  for(const value of [null,undefined,'40',NaN,Infinity,-Infinity,{},[],true,201]){
    const s=send(seed(),'rack_inlet_c',value,1,{quality:'GOOD'});
    assert.equal(s.points.rack_inlet_c.quality,'INVALID');assert.equal(detail(s,'inlet-hot').status,'UNKNOWN');
  }
  const s=send(seed(),'rack_inlet_c',25,1,{unit:'F'});
  assert.equal(detail(s,'inlet-hot').status,'UNKNOWN');
  assert.equal(detail(send(seed('P40'),'coolant_flow_l_min',0,1),'coolant-flow-or-level').status,'ACTIVE');
  assert.equal(detail(send(seed('P40'),'coolant_flow_l_min',null,1),'coolant-flow-or-level').status,'UNKNOWN');
});

test('late samples and conflicting duplicates cannot clear a newer fault or refresh capture time',()=>{
  let s=send(seed(),'rack_inlet_c',40,10);
  s=send(s,'rack_inlet_c',20,11,{observedAt:5});assert.ok(active(s,'inlet-hot'));assert.equal(s.receipts.late,1);
  s=send(s,'rack_inlet_c',40,20,{observedAt:10});assert.equal(s.points.rack_inlet_c.observedAt,10);
  assert.equal(s.receipts.duplicates,1);assert.equal(detail(s,'inlet-hot',71).status,'UNKNOWN');
  s=send(s,'rack_inlet_c',20,21,{observedAt:10});assert.equal(s.receipts.conflicts,1);
  assert.equal(detail(s,'inlet-hot').status,'UNKNOWN');assert.equal(s.points.rack_inlet_c.reason,'CONFLICTING_CAPTURE');
  s=send(s,'rack_inlet_c',20,22);assert.equal(detail(s,'inlet-hot').status,'INACTIVE');
});

test('each grouped source condition is separately observable and missing siblings stay disclosed',()=>{
  const groups=[
    ['coolant-flow-or-level','P40','coolant_low',true,'low-level'],
    ['fire-escalation','XS','fire_confirmed',true,'confirmed'],
    ['fire-escalation','XS','gas_released',true,'released'],
    ['thermal-warning','XS','rack_inlet_c',31,'inlet-above-30'],
    ['thermal-warning','P40','server_room_c',30,'room-above-29'],
    ['thermal-warning','P40','tcs_supply_c',51,'tcs-above-50'],
    ['thermal-warning','P40','glycol_supply_c',28,'glycol-above-27'],
    ['liquid-redundancy','P40','cdu_pump_fault',true,'cdu-pump-fault'],
    ['liquid-redundancy','P40','ircs_failed',1,'irc-failed'],
    ['liquid-redundancy','P40','glycol_pumps_running',1,'one-glycol-pump'],
    ['dry-cooler-fault','P40','dry_cooler_powered',false,'no-power'],
    ['controller-battery','XS','fire_panel_on_battery',true,'facp-battery'],
    ['smoke-prealarm','XS','asd_level','ACTION','asd-action']
  ];
  for(const [id,profile,p,v,c] of groups){
    const s=seed(profile,{[p]:v}),a=active(s,id);assert.ok(a);assert.ok(a.clauses.some(x=>x.id===c&&x.status==='ACTIVE'));
  }
  let s=initial('P40');s=send(s,'coolant_low',true,0);
  const e=evaluate(s,0,'P40');assert.ok(e.alarms.some(a=>a.id==='coolant-flow-or-level'));
  assert.ok(e.unknown.some(a=>a.id==='coolant-flow-or-level'&&a.partial&&a.missing.includes('coolant_flow_l_min')));
});

test('profile-specific detection and supplementary all-IRC-off are separate from physical controls',()=>{
  let s=seed('P40',{ircs_running:0});
  const a=active(s,'irc-unavailable');assert.equal(a.priority,1);assert.equal(a.source.article,'p40-05-air');assert.ok(a.supplemental);
  s=send(s,'leak_detected',true,1);const e=evaluate(s,1,'P40');
  assert.equal(e.unclassified.status,'ACTIVE');assert.equal(e.unclassified.priority,null);assert.equal(e.unclassified.priorityOpen,true);
  assert.throws(()=>send(s,'ash_mode',true,2),/ALARM_POINT/);
  assert.throws(()=>send(seed(),'coolant_low',true,1),/ALARM_POINT/);
  assert.equal(detail(seed('P40'),'inlet-hot').status,'NOT_APPLICABLE');
  assert.equal(detail(seed(),'irc-unavailable').status,'NOT_APPLICABLE');
  assert.ok(e.openObligations.some(x=>x.includes('hysteresis')));
  assert.ok(e.openObligations.some(x=>x.includes('not proof')));
});

test('PCP availability gates leak clearance while a positive leak survives dependency loss',()=>{
  assert.equal(evaluate(seed('P40'),0,'P40').unclassified.status,'INACTIVE');
  for(const quality of ['SIMULATED','MISSING','UNAVAILABLE','INVALID','STALE','SUSPECT']){
    let s=send(seed('P40'),'pcp_available',false,1,{quality});
    let leak=evaluate(s,1,'P40').unclassified;
    assert.equal(leak.status,'UNKNOWN',quality);assert.equal(leak.uncertain,true);
    assert(leak.missing.includes('pcp_available'));assert.equal(leak.priority,null);
    s=send(s,'leak_detected',true,2);leak=evaluate(s,2,'P40').unclassified;
    assert.equal(leak.status,'ACTIVE',quality);assert.equal(leak.uncertain,true);
    assert.equal(leak.priorityOpen,true);
    s=send(s,'pcp_available',true,3);leak=evaluate(s,3,'P40').unclassified;
    assert.equal(leak.status,'ACTIVE');assert.equal(leak.uncertain,true);
    assert.equal(leak.dependency.recoveredAt,3);assert.equal(leak.dependency.leakCaptureCurrent,false);
    s=send(s,'leak_detected',false,4);leak=evaluate(s,4,'P40').unclassified;
    assert.equal(leak.status,'INACTIVE');assert.deepEqual(leak.missing,[]);
  }
  let missing=seed('P40');delete missing.points.pcp_available;
  assert.equal(evaluate(missing,0,'P40').unclassified.status,'UNKNOWN');
  const atBoundary=evaluate(seed('P40'),60,'P40').unclassified;
  assert.equal(atBoundary.status,'INACTIVE');assert.equal(atBoundary.uncertain,false);
  const stalePcp=send(seed('P40'),'leak_detected',false,61);
  assert.equal(evaluate(stalePcp,61,'P40').unclassified.status,'UNKNOWN');
  assert.equal(evaluate(stalePcp,61,'P40').unclassified.dependency.status,'UNKNOWN');
});

test('PCP recovery fences pre-outage negative captures across quality loss, freshness gaps and JSON restart',()=>{
  for(const quality of ['SIMULATED','MISSING','UNAVAILABLE','INVALID','STALE','SUSPECT']){
    let s=send(seed('P40'),'pcp_available',false,1,{quality});
    s=send(s,'pcp_available',true,2);
    assert.equal(evaluate(s,2,'P40').unclassified.status,'UNKNOWN',quality);
    s=JSON.parse(JSON.stringify(s));
    s=send(s,'pcp_available',true,3); // an uninterrupted heartbeat preserves recovery at 2
    s=send(s,'leak_detected',false,3,{observedAt:1});
    let leak=evaluate(s,3,'P40').unclassified;
    assert.equal(leak.status,'UNKNOWN');assert.equal(leak.dependency.recoveredAt,2);
    assert(leak.missing.includes('leak_detected'));
    s=send(s,'leak_detected',false,4,{observedAt:2});
    leak=evaluate(s,4,'P40').unclassified;
    assert.equal(leak.status,'INACTIVE');assert.equal(leak.uncertain,false);
  }
  let gap=send(seed('P40'),'leak_detected',false,59);
  assert.equal(evaluate(gap,60,'P40').unclassified.status,'INACTIVE');
  gap=send(JSON.parse(JSON.stringify(gap)),'pcp_available',true,61);
  assert.equal(evaluate(gap,61,'P40').unclassified.status,'UNKNOWN');
  assert.equal(evaluate(gap,61,'P40').unclassified.dependency.recoveredAt,61);
  gap=send(gap,'leak_detected',false,61);
  assert.equal(evaluate(gap,61,'P40').unclassified.status,'INACTIVE');
  const continuous=send(seed('P40'),'pcp_available',true,59);
  assert.equal(evaluate(continuous,59,'P40').unclassified.status,'INACTIVE');
  assert.equal(evaluate(continuous,59,'P40').unclassified.dependency.recoveredAt,0);
  let legacy=send(seed('P40'),'pcp_available',true,10);delete legacy.timers.pcpAvailable;
  assert.equal(evaluate(legacy,10,'P40').unclassified.status,'UNKNOWN');
  legacy=send(legacy,'leak_detected',false,10);
  assert.equal(evaluate(legacy,10,'P40').unclassified.status,'INACTIVE');
  let conflict=send(seed('P40'),'pcp_available',false,0);
  assert.equal(conflict.points.pcp_available.quality,'INVALID');
  conflict=send(conflict,'pcp_available',true,1);
  assert.equal(evaluate(conflict,1,'P40').unclassified.status,'UNKNOWN');
});

test('an unavailable PCP holds modeled P40 work without assigning a leak priority or clearing a positive latch',()=>{
  const {create,step,snapshot}=require('../runtime/snow-v6/model');
  const {applyNominal}=require('../runtime/snow-v6/observation-fixture');
  const {alarmHeader}=require('../runtime/snow-v6/reporting');
  const observeAt=(s,at,point,value)=>step(s,{kind:'observation',at,observedAt:at,quality:'SIMULATED',point,value});
  let s=applyNominal(create('P40','PCP-REVIEW'));
  s=step(s,{kind:'job',at:0,id:'PCP-WORK',watts:9000,portable:false,checkpoint:true});
  s=observeAt(s,1,'pcp_available',false);
  assert(s.observationHold);assert.equal(s.observationHoldLatched,false);assert.equal(s.jobs[0].owner,'THROTTLED');
  assert.equal(snapshot(s).alarmUnclassified.status,'UNKNOWN');assert(alarmHeader(snapshot(s)).uncertain);
  assert(snapshot(s).alarms.some(a=>a.id==='pcp-unavailable'&&a.priority===2));
  assert(!snapshot(s).alarms.some(a=>a.id==='leak-detected'));
  s=observeAt(s,2,'pcp_available',true);assert.equal(s.jobs[0].owner,'THROTTLED');
  assert.equal(snapshot(s).alarmUnclassified.status,'UNKNOWN');
  s=JSON.parse(JSON.stringify(s));s=observeAt(s,3,'leak_detected',false);assert.equal(s.jobs[0].owner,'LOCAL');
  s=observeAt(s,4,'leak_detected',true);assert(s.observationHoldLatched);
  s=observeAt(s,5,'pcp_available',false);
  assert.equal(snapshot(s).alarmUnclassified.status,'ACTIVE');assert(alarmHeader(snapshot(s)).uncertain);
  s=observeAt(s,6,'pcp_available',true);s=observeAt(s,7,'leak_detected',false);
  assert(s.observationHoldLatched);assert.equal(s.jobs[0].owner,'THROTTLED');
});

test('all three IRCs reported failed remains P1 even if running count conflicts',()=>{
  const s=seed('P40',{ircs_failed:3,ircs_running:1});
  const a=active(s,'irc-unavailable');
  assert.equal(a.priority,1);assert.equal(a.supplemental,true);
  assert.equal(a.clauses.find(c=>c.id==='all-ircs-failed').status,'ACTIVE');
  assert.equal(a.clauses.find(c=>c.id==='no-irc-running').status,'INACTIVE');
  assert.equal(active(seed('P40',{ircs_failed:2,ircs_running:1}),'irc-unavailable'),undefined);
  const {create,step}=require('../runtime/snow-v6/model');
  let model=create('P40','IRC-REVIEW');
  for(const [point,row] of Object.entries(s.points))model=step(model,{kind:'observation',point,value:row.value,quality:row.quality,observedAt:0,at:0});
  assert(model.observationHold);assert(model.restartHold);
  assert.throws(()=>step(model,{kind:'job',id:'review-job',portable:true,checkpoint:true,watts:1000,at:1}),/ADMISSION/);
  assert.equal(model.jobs.length,0);
});

test('ASD Fire1 or Fire2 is a single-device P1 even if the FACP summary contradicts it',()=>{
  const {create,step}=require('../runtime/snow-v6/model');
  for(const profile of ['XS','P40'])for(const asd_level of ['FIRE1','FIRE2']){
    const observed=seed(profile,{asd_level,fire_alarm:false,fire_confirmed:false,gas_released:false});
    const alarm=active(observed,'fire-escalation');
    assert.ok(alarm);assert.equal(alarm.priority,1);
    assert.equal(alarm.clauses.find(c=>c.id==='alarm').status,'INACTIVE');
    assert.equal(alarm.clauses.find(c=>c.id==='confirmed').status,'INACTIVE');
    assert.equal(alarm.clauses.find(c=>c.id==='released').status,'INACTIVE');
    assert.equal(alarm.clauses.find(c=>c.id===`asd-${asd_level.toLowerCase()}`).status,'ACTIVE');
    assert.equal(observed.points.fire_confirmed.value,false);assert.equal(observed.points.gas_released.value,false);
    let model=create(profile,'FIRE-REVIEW');
    for(const [point,row] of Object.entries(observed.points))model=step(model,{kind:'observation',point,value:row.value,quality:row.quality,observedAt:0,at:0});
    assert(model.observationHold);assert(model.observationHoldLatched);
    assert.throws(()=>step(model,{kind:'job',id:'review-job',portable:true,checkpoint:true,watts:1000,at:1}),/ADMISSION/);
  }
  for(const asd_level of ['CLEAR','ALERT','ACTION'])assert.equal(active(seed('XS',{asd_level}),'fire-escalation'),undefined);
});

test('compound negatives prevent fabricated feed, intrusion, signal or cellular alarms',()=>{
  assert.equal(active(seed('XS',{pm01_supply_live:false,busway_a_live:false}),'feed-lost'),undefined);
  assert.equal(active(seed('XS',{intrusion_armed:false,intrusion_triggered:true}),'intrusion'),undefined);
  assert.equal(active(seed('XS',{fan_powered:false,fan_speed_signal_present:false}),'fan-signal'),undefined);
  assert.equal(active(seed('XS',{wan_fibre_available:false,noc_reporting_transport:'DOWN'}),'cellular'),undefined);
  assert.equal(active(seed('XS',{wan_fibre_available:true,noc_reporting_transport:'4G'}),'cellular'),undefined);
  for(const asd_level of ['CLEAR','FIRE1','FIRE2'])assert.equal(active(seed('XS',{asd_level}),'smoke-prealarm'),undefined);
});

test('envelope and range rejection are deterministic and do not mutate caller state',()=>{
  const s=seed(),copy=JSON.stringify(s);
  assert.throws(()=>send(s,'__proto__',true,1),/ALARM_POINT/);
  assert.throws(()=>send(s,'unknown',true,1),/ALARM_POINT/);
  assert.throws(()=>send(s,'rack_inlet_c',20,1,{observedAt:2}),/TIME/);
  assert.throws(()=>send(s,'rack_inlet_c',20,-1),/TIME/);
  assert.throws(()=>send(s,'rack_inlet_c',20,1,{quality:'OK'}),/QUALITY/);
  assert.throws(()=>evaluate(s,-1,'XS'),/TIME/);
  assert.throws(()=>observe(s,{point:'server_trip'},'P40'),/STATE/);
  assert.throws(()=>initial('OTHER'),/PROFILE/);assert.throws(()=>initial('XS',{maxAgeS:0}),/MAX_AGE/);
  assert.equal(send(s,'servers_capped_count',10,1).points.servers_capped_count.quality,'INVALID');
  assert.equal(JSON.stringify(s),copy);
});

test('bounded quality sequences never infer a healthy inlet from absent or malformed evidence',()=>{
  const input=[{value:25,quality:'SIMULATED'},{value:40,quality:'SIMULATED'},
    {value:null,quality:'MISSING'},{value:NaN,quality:'GOOD'},{value:25,quality:'STALE'}];
  let checked=0;
  function walk(s,depth){
    if(depth===4)return;
    for(const entry of input){
      const n=send(s,'rack_inlet_c',entry.value,depth+1,{quality:entry.quality});
      const d=detail(n,'inlet-hot');
      if(entry.quality!=='SIMULATED')assert.equal(d.status,'UNKNOWN');
      else assert.equal(d.status,entry.value>32?'ACTIVE':'INACTIVE');
      assert.equal(detail(n,'inlet-hot',depth+62).status,'UNKNOWN');
      checked++;walk(n,depth+1);
    }
  }
  walk(seed(),0);assert.equal(checked,780);
});
