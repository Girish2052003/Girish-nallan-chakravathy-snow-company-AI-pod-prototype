'use strict';
const {compareAlarmRows}=require('./alarm-order');

// Read-only evaluator for synthetic observations. Source: Snow Power's public
// field manual, P-002 Rev D / P-001 Rev B, reviewed 2026-12-07. It does not
// implement a PLC, issue commands, reset protection, or establish device truth.
const DEFAULT_MAX_AGE_S=60; // Demonstration policy, not a Snow timing requirement.
const PROFILES=['XS','P40'];
const GOOD=new Set(['GOOD','SIMULATED']);
const QUALITY=new Set([...GOOD,'MISSING','UNAVAILABLE','INVALID','STALE','SUSPECT']);
const POINTS={};
function point(name,type,profiles=PROFILES,unit=null,min=null,max=null,values=null){
  POINTS[name]=Object.freeze({type,profiles:Object.freeze([...profiles]),unit,min,max,values:values&&Object.freeze(values)});
}
const both=PROFILES,xs=['XS'],p40=['P40'];
for(const name of ['pm01_supply_live','incomer_trip','busway_a_live','busway_b_live',
  'ups_on_battery','ups_output_live','server_trip','bms_available','protective_earth_present',
  'touch_hazard','intrusion_armed','intrusion_triggered','fire_alarm','fire_confirmed','gas_released',
  'suppression_cylinder_discharged','branch_trip','ups_bypass','server_single_feed',
  'bms_on_battery','fire_panel_on_battery','fire_panel_present','wan_fibre_available']) point(name,'boolean');
for(const name of ['supply_fan_failed','fan_powered','fan_speed_signal_present','ash_mode','storm_mode']) point(name,'boolean',xs);
for(const name of ['coolant_low','cdu_pump_fault','dry_cooler_fans_failed','dry_cooler_powered','pcp_available','leak_detected']) point(name,'boolean',p40);
for(const name of ['rack_inlet_c'])point(name,'number',xs,'Cel',-100,200);
for(const name of ['server_room_c','tcs_supply_c','glycol_supply_c'])point(name,'number',p40,'Cel',-100,200);
for(const name of ['supply_air_m3h','server_air_need_m3h'])point(name,'number',xs,'m3/h',0,1e7);
for(const name of ['coolant_flow_l_min','glycol_flow_l_min'])point(name,'number',p40,'L/min',0,1e7);
point('transformer_load_pct','number',both,'%',0,1000);
point('pdu_phase_max_a','number',both,'A',0,1e5);
point('intake_dp_pa','number',xs,'Pa',0,1e5);
point('servers_capped_count','integer',both,'count',0,21);
point('cdus_running','integer',p40,'count',0,2);
point('ircs_failed','integer',p40,'count',0,3);
point('ircs_running','integer',p40,'count',0,3);
point('glycol_pumps_running','integer',p40,'count',0,2);
point('source_offline_count','integer',both,'count',0,10000);
point('asd_level','enum',both,null,null,null,['CLEAR','ALERT','ACTION','FIRE1','FIRE2']);
point('noc_reporting_transport','enum',both,null,null,null,['FIBRE','4G','DOWN']);
Object.freeze(POINTS);

const cmp=(name,op,value)=>({point:name,op,value});
const eq=(name,value)=>cmp(name,'eq',value);
const gt=(name,value)=>cmp(name,'gt',value);
const lt=(name,value)=>cmp(name,'lt',value);
const and=(...terms)=>({all:terms});
const any=(...terms)=>({any:terms});
const RULES=[];
function rule(id,priority,profiles,clauses,article='field-alarms',extra={}){
  RULES.push(Object.freeze({id,priority,profiles:Object.freeze([...profiles]),clauses:Object.freeze(clauses),
    source:{url:'https://power.snowpod.eu/',article,reviewedAt:'2026-12-07',basis:'PUBLIC_EDUCATIONAL_MANUAL'},...extra}));
}
const clause=(id,predicate,kind='REPORTED_LOCAL_STATUS')=>({id,predicate,observationKind:kind});
const num=(id,predicate)=>clause(id,predicate,'RAW_NUMERIC_PREDICATE');

rule('grid-lost',1,both,[clause('supply-absent',eq('pm01_supply_live',false))]);
rule('incomer-trip',1,both,[clause('incomer-status',eq('incomer_trip',true))]);
rule('inlet-hot',1,xs,[num('above-32',gt('rack_inlet_c',32))]);
rule('inlet-cold',1,xs,[num('below-10',lt('rack_inlet_c',10))]);
rule('sustained-low-air',1,xs,[num('below-demand-over-15s',{timer:'lowAir',op:'gt',seconds:15})]);
rule('supply-fan-failed',1,xs,[clause('failed-status',eq('supply_fan_failed',true))]);
rule('feed-lost',1,both,[clause('feed-down-with-meter-live',and(eq('pm01_supply_live',true),
  any(eq('busway_a_live',false),eq('busway_b_live',false))))]);
rule('ups-prolonged',1,both,[clause('battery-at-least-120s',{timer:'upsBattery',op:'gte',seconds:120})]);
rule('ups-output-off',1,both,[clause('output-off',eq('ups_output_live',false))]);
rule('server-trip',1,both,[clause('trip-reported',eq('server_trip',true))]);
rule('room-hot',1,p40,[num('above-32',gt('server_room_c',32))]);
rule('coolant-hot',1,p40,[num('above-55',gt('tcs_supply_c',55))]);
rule('coolant-flow-or-level',1,p40,[num('flow-zero',eq('coolant_flow_l_min',0)),clause('low-level',eq('coolant_low',true))]);
rule('glycol-flow',1,p40,[num('flow-zero',eq('glycol_flow_l_min',0))]);
rule('bms-unavailable',1,both,[clause('bms-unavailable',eq('bms_available',false))]);
rule('transformer-overload',1,both,[num('above-100',gt('transformer_load_pct',100))]);
rule('no-protective-earth',1,both,[clause('earth-status',eq('protective_earth_present',false))]);
rule('touch-hazard',1,both,[clause('local-hazard-status',eq('touch_hazard',true))]);
rule('intrusion',1,both,[clause('armed-and-triggered',and(eq('intrusion_armed',true),eq('intrusion_triggered',true)))]);
// path-11-fire: one detector in alarm establishes the fire alarm. An adverse ASD
// stage must survive a contradictory summary, but does not establish a second
// independent detector, confirmed fire, or gas release.
rule('fire-escalation',1,both,[clause('alarm',eq('fire_alarm',true)),clause('confirmed',eq('fire_confirmed',true)),
  clause('released',eq('gas_released',true)),clause('asd-fire1',eq('asd_level','FIRE1')),clause('asd-fire2',eq('asd_level','FIRE2'))],
  'field-alarms',{supportingArticles:['path-11-fire']});
rule('suppression-depleted',1,both,[clause('cylinder-discharged',eq('suppression_cylinder_discharged',true))]);
rule('branch-trip',2,both,[clause('branch-status',eq('branch_trip',true))]);
rule('inlet-warning',2,xs,[num('above-30',gt('rack_inlet_c',30))]);
rule('fan-signal',2,xs,[clause('power-without-signal',and(eq('fan_powered',true),eq('fan_speed_signal_present',false)))]);
rule('ups-initial',2,both,[clause('battery-before-120s',{timer:'upsBattery',op:'lt',seconds:120})]);
rule('ups-bypass',2,both,[clause('bypass-status',eq('ups_bypass',true))]);
rule('server-capped',2,both,[num('nonzero-cap-count',gt('servers_capped_count',0))]);
rule('thermal-warning',2,both,[
  {...num('inlet-above-30',gt('rack_inlet_c',30)),profiles:xs},
  {...num('room-above-29',gt('server_room_c',29)),profiles:p40},
  {...num('tcs-above-50',gt('tcs_supply_c',50)),profiles:p40},
  {...num('glycol-above-27',gt('glycol_supply_c',27)),profiles:p40}
]);
rule('liquid-redundancy',2,p40,[num('one-cdu',eq('cdus_running',1)),clause('cdu-pump-fault',eq('cdu_pump_fault',true)),
  num('irc-failed',gt('ircs_failed',0)),num('one-glycol-pump',eq('glycol_pumps_running',1))]);
rule('dry-cooler-fault',2,p40,[clause('fans-failed',eq('dry_cooler_fans_failed',true)),clause('no-power',eq('dry_cooler_powered',false))]);
rule('pcp-unavailable',2,p40,[clause('pcp-dead',eq('pcp_available',false))]);
rule('server-single-feed',2,both,[clause('server-feed-status',eq('server_single_feed',true))]);
rule('pdu-current',2,both,[num('above-25-6',gt('pdu_phase_max_a',25.6))]);
rule('blocked-intake',2,xs,[num('at-least-150',cmp('intake_dp_pa','gte',150))]);
rule('ash-mode',2,xs,[clause('local-ash-mode',eq('ash_mode',true))]);
rule('controller-battery',2,both,[clause('bms-battery',eq('bms_on_battery',true)),clause('facp-battery',eq('fire_panel_on_battery',true))]);
rule('transformer-warning',2,both,[num('above-80',gt('transformer_load_pct',80))]);
rule('fire-panel-absent',2,both,[clause('panel-absent',eq('fire_panel_present',false))]);
rule('smoke-prealarm',2,both,[clause('asd-alert',eq('asd_level','ALERT')),clause('asd-action',eq('asd_level','ACTION'))]);
rule('storm',3,xs,[clause('local-storm-mode',eq('storm_mode',true))]);
rule('cellular',3,both,[clause('4g-reporting',and(eq('wan_fibre_available',false),eq('noc_reporting_transport','4G')))]);
rule('source-offline',3,both,[num('source-down',gt('source_offline_count',0))]);
const SUPPLEMENTAL=[];
rule('irc-unavailable',1,p40,[num('all-ircs-failed',eq('ircs_failed',3)),num('no-irc-running',eq('ircs_running',0))],'p40-05-air',{supplemental:true});
SUPPLEMENTAL.push(RULES.pop());
Object.freeze(RULES);Object.freeze(SUPPLEMENTAL);

const OPEN_OBLIGATIONS=Object.freeze([
  'All device mappings, state polarities, calibration, per-device membership and freshness limits require approved as-built evidence.',
  'A reported local boolean or aggregate count is consumed as a status; it is not proof of physical detection or independent device verification.',
  'Ash/storm numeric entry and clear predicates, hysteresis, latching and recovery authority are not supplied by the public manual.',
  'General alarm clear timers and latches are unspecified. This evaluator reports current observation state and cannot reset protective controls.',
  'No numeric touch-hazard threshold or certified electrical/fire detection algorithm is supplied; only explicit local status is accepted.',
  'PCP-01 leak indication is supported separately, but its priority is not stated in the public 42-row alarm list.',
  'Sustained-state timers use piecewise-constant fresh samples under the declared fixture maximum-age policy; real sampling/timing must be commissioned.'
]);

function validProfile(profile){if(!PROFILES.includes(profile))throw Error('ALARM_PROFILE');}
function initial(profile,options={}){
  validProfile(profile);
  const maxAgeS=options.maxAgeS??DEFAULT_MAX_AGE_S;
  if(!Number.isSafeInteger(maxAgeS)||maxAgeS<1||maxAgeS>86400)throw Error('ALARM_MAX_AGE');
  return {schema:'snow.alarm-observations.v1',profile,maxAgeS,lastReceivedAt:0,points:{},timers:{},
    receipts:{accepted:0,duplicates:0,late:0,conflicts:0}};
}
function assertState(state,profile){
  validProfile(profile);
  if(!state||state.schema!=='snow.alarm-observations.v1'||state.profile!==profile||!state.points||!state.timers||
    !Number.isSafeInteger(state.maxAgeS)||state.maxAgeS<1||state.maxAgeS>86400)throw Error('ALARM_STATE');
}
function reading(state,name,now){
  const p=state.points[name];
  if(!p)return {known:false,missing:[name],reason:'MISSING'};
  if(!GOOD.has(p.quality))return {known:false,missing:[name],reason:p.quality};
  if(p.observedAt>now)return {known:false,missing:[name],reason:'FUTURE'};
  if(now-p.observedAt>state.maxAgeS)return {known:false,missing:[name],reason:'STALE'};
  return {known:true,value:p.value,observedAt:p.observedAt,validUntil:p.observedAt+state.maxAgeS};
}
function result(value,missing=[]){return {value,missing:[...new Set(missing)]};}
function combine(kind,terms){
  const missing=terms.flatMap(x=>x.missing);
  // An unknown branch remains disclosed even when another branch decides OR/AND.
  if(kind==='any')return result(terms.some(x=>x.value===true)?true:terms.every(x=>x.value===false)?false:null,missing);
  return result(terms.some(x=>x.value===false)?false:terms.every(x=>x.value===true)?true:null,missing);
}
function compare(value,op,want){return op==='eq'?value===want:op==='gt'?value>want:op==='lt'?value<want:op==='gte'?value>=want:false;}
function timerCondition(state,timer,now){
  if(timer==='upsBattery'||timer==='pcpAvailable'){
    const r=reading(state,timer==='pcpAvailable'?'pcp_available':'ups_on_battery',now);
    return r.known?{...result(r.value===true),validUntil:r.validUntil,observedAt:r.observedAt}:result(null,r.missing);
  }
  const a=reading(state,'supply_air_m3h',now),b=reading(state,'server_air_need_m3h',now);
  if(!a.known||!b.known)return result(null,[...a.missing??[],...b.missing??[]]);
  return {...result(a.value<b.value),validUntil:Math.min(a.validUntil,b.validUntil),observedAt:Math.max(a.observedAt,b.observedAt)};
}
function refreshTimers(state,now){
  for(const name of ['upsBattery','lowAir','pcpAvailable']){
    const c=timerCondition(state,name,now),old=state.timers[name];
    if(c.value!==true){delete state.timers[name];continue;}
    // Missing samples cannot establish continuity over a freshness gap.
    state.timers[name]={since:old&&old.validUntil>=now?old.since:c.observedAt,validUntil:c.validUntil};
  }
}
function evalPredicate(state,p,now){
  if(p.any)return combine('any',p.any.map(t=>evalPredicate(state,t,now)));
  if(p.all)return combine('all',p.all.map(t=>evalPredicate(state,t,now)));
  if(p.timer){
    const c=timerCondition(state,p.timer,now);
    if(c.value!==true)return c;
    const t=state.timers[p.timer];
    if(!t||t.validUntil<now)return result(null,p.timer==='upsBattery'?['ups_on_battery']:['supply_air_m3h','server_air_need_m3h']);
    return result(compare(now-t.since,p.op,p.seconds));
  }
  const r=reading(state,p.point,now);
  return r.known?result(compare(r.value,p.op,p.value)):result(null,r.missing);
}
function valueValid(spec,value,profile){
  if(spec.type==='boolean')return typeof value==='boolean';
  if(spec.type==='enum')return spec.values.includes(value);
  return typeof value==='number'&&Number.isFinite(value)&&(spec.type!=='integer'||Number.isSafeInteger(value))&&
    value>=spec.min&&value<=spec.max&&!(spec===POINTS.servers_capped_count&&profile==='XS'&&value>9);
}
function observe(previous,event,profile){
  assertState(previous,profile);
  if(!event||!Object.hasOwn(POINTS,event.point)||!POINTS[event.point].profiles.includes(profile))throw Error('ALARM_POINT');
  if(!Number.isSafeInteger(event.at)||event.at<previous.lastReceivedAt||event.at>1e9||
    !Number.isSafeInteger(event.observedAt)||event.observedAt<0||event.observedAt>event.at)throw Error('ALARM_OBSERVATION_TIME');
  if(!QUALITY.has(event.quality))throw Error('ALARM_QUALITY');
  const state=structuredClone(previous),spec=POINTS[event.point],old=state.points[event.point];
  state.lastReceivedAt=event.at;
  let quality=event.quality,value=GOOD.has(quality)?event.value:null,reason=null;
  if(GOOD.has(quality)&&(!valueValid(spec,value,profile)||(event.unit!==undefined&&event.unit!==spec.unit))){
    quality='INVALID';value=null;reason='TYPE_RANGE_OR_UNIT';
  }
  const incoming={value,quality,unit:spec.unit,observedAt:event.observedAt,receivedAt:event.at,reason};
  if(old&&event.observedAt<old.observedAt){state.receipts.late++;refreshTimers(state,event.at);return state;}
  if(old&&event.observedAt===old.observedAt){
    if(old.value===incoming.value&&old.quality===incoming.quality&&old.unit===incoming.unit&&old.reason===incoming.reason){
      state.receipts.duplicates++;refreshTimers(state,event.at);return state;
    }
    // Conflicting values for one capture instant are evidence conflict, not a
    // permission for the last arrival to turn a fault into a healthy reading.
    state.points[event.point]={...incoming,value:null,quality:'INVALID',reason:'CONFLICTING_CAPTURE'};
    state.receipts.conflicts++;refreshTimers(state,event.at);return state;
  }
  state.points[event.point]=incoming;state.receipts.accepted++;
  refreshTimers(state,event.at);return state;
}
function evaluate(state,now,profile){
  assertState(state,profile);
  if(!Number.isSafeInteger(now)||now<state.lastReceivedAt||now>1e9)throw Error('ALARM_EVALUATION_TIME');
  const details=[];
  for(const r of [...RULES,...SUPPLEMENTAL]){
    if(!r.profiles.includes(profile)){
      details.push({id:r.id,priority:r.priority,status:'NOT_APPLICABLE',source:r.source,supplemental:!!r.supplemental,clauses:[],missing:[]});continue;
    }
    const clauses=r.clauses.filter(c=>!c.profiles||c.profiles.includes(profile)).map(c=>{
      const e=evalPredicate(state,c.predicate,now);
      return {id:c.id,status:e.value===true?'ACTIVE':e.value===false?'INACTIVE':'UNKNOWN',missing:e.missing,
        observationKind:c.observationKind};
    });
    const c=combine('any',clauses.map(x=>result(x.status==='ACTIVE'?true:x.status==='INACTIVE'?false:null,x.missing)));
    details.push({id:r.id,priority:r.priority,status:c.value===true?'ACTIVE':c.value===false?'INACTIVE':'UNKNOWN',
      source:r.source,supplemental:!!r.supplemental,clauses,missing:c.missing,
      basis:'OBSERVATION_DERIVED',observationKind:clauses.every(x=>x.observationKind==='RAW_NUMERIC_PREDICATE')?'RAW_NUMERIC_PREDICATE':
        clauses.every(x=>x.observationKind==='REPORTED_LOCAL_STATUS')?'REPORTED_LOCAL_STATUS':'COMPOSITE',
      evidenceScope:'SIMULATION_ONLY'});
  }
  const alarms=details.filter(x=>x.status==='ACTIVE').sort(compareAlarmRows);
  const unknown=details.filter(x=>x.status==='UNKNOWN'||x.missing.length).map(x=>({id:x.id,priority:x.priority,status:'UNKNOWN',
    partial:x.status!=='UNKNOWN',missing:x.missing,source:x.source})).sort(compareAlarmRows);
  const leak=profile==='P40'?reading(state,'leak_detected',now):null;
  const pcp=leak?reading(state,'pcp_available',now):null;
  // p40-06-leaks: the sensing cable terminates at PCP-01; when that panel is
  // dead, a leak goes unseen. A fresh false leak status therefore cannot
  // establish clearance without fresh, available PCP evidence. A reported
  // positive remains active, with the lost dependency disclosed separately.
  const pcpReady=pcp?.known&&pcp.value===true;
  // The persisted timer starts again after any observed outage, unusable PCP
  // sample, or freshness gap. Restoring PCP cannot resurrect a pre-outage
  // negative leak sample. Older v1 states without this optional timer remain
  // readable but conservatively require a leak capture at/after the latest
  // available PCP capture; they do not prove earlier continuity.
  const pcpTimer=state.timers.pcpAvailable;
  const recoveredAt=pcpReady?(pcpTimer&&pcpTimer.validUntil>=now?pcpTimer.since:pcp.observedAt):null;
  const leakCaptureCurrent=leak?.known&&pcpReady&&leak.observedAt>=recoveredAt;
  const leakMissing=leak?[...new Set([...(leak.missing??[]),...(!pcpReady?['pcp_available']:[]),
    ...(pcpReady&&!leakCaptureCurrent?['leak_detected']:[])])]:[];
  return {alarms,unknown,details,openObligations:[...OPEN_OBLIGATIONS],sourceRows:RULES.length,supplementalRows:SUPPLEMENTAL.length,
    freshnessPolicy:{maxAgeS:state.maxAgeS,provenance:'FIXTURE_POLICY_NOT_SNOW_REQUIREMENT'},
    unclassified:leak?{id:'leak-detected',status:leak.known&&leak.value?'ACTIVE':leakCaptureCurrent?'INACTIVE':'UNKNOWN',priority:null,
      uncertain:!leakCaptureCurrent,missing:leakMissing,
      dependency:{point:'pcp_available',status:pcpReady?'AVAILABLE':pcp.known?'UNAVAILABLE':'UNKNOWN',recoveredAt,
        leakCaptureCurrent:!!leakCaptureCurrent},
      source:{url:'https://power.snowpod.eu/',article:'part-pcp01',supportingArticles:['p40-06-leaks']},basis:'REPORTED_LOCAL_STATUS',priorityOpen:true}:null};
}
module.exports={initial,observe,evaluate,POINTS,RULES,SUPPLEMENTAL,OPEN_OBLIGATIONS,DEFAULT_MAX_AGE_S};
