'use strict';
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {create,step,snapshot}=require('../runtime/snow-v6/model');
const {applyNominal}=require('../runtime/snow-v6/observation-fixture');
const {TAGS}=require('../runtime/snow-v6/manual-sensors');
const {acceptPage,SCHEMA}=require('../runtime/snow-v6/recovery');
const go=(s,at,kind,fields={})=>step(s,{at,kind,...fields});
const observation=(s,at,point,value,quality='SIMULATED')=>go(s,at,'observation',{point,value,quality,observedAt:at});
function consume(model){
  let state={stream:null,cursor:0,head:0,latest:null,gaps:0,saved:[]};const stream=randomUUID();
  const rows=model.noc.receipts;
  for(let i=0;i<rows.length;i+=8)state=acceptPage(state,{mode:'SIMULATION_ONLY',schema:SCHEMA,stream,pod:model.pod,head:model.seq,events:rows.slice(i,i+8)},model.pod);
  return state;
}
let xs=applyNominal(create('XS','XS-01'));
assert.equal(xs.observationHold,false);assert.equal(snapshot(xs).alarmUnknown.length,0);
xs=go(xs,0,'job',{id:'J-ALARM',watts:9000,portable:true,checkpoint:true});
xs=go(xs,1,'wan',{fibre:false,cellular:false});
const before=xs.noc.last;
xs=observation(xs,2,'rack_inlet_c',33);
assert.equal(xs.jobs[0].owner,'THROTTLED');assert(xs.observationHoldLatched);
assert(snapshot(xs).alarms.some(a=>a.id==='inlet-hot'&&a.basis==='OBSERVATION_DERIVED'&&a.priority===1));
assert.deepEqual(xs.noc.last,before);
xs=observation(xs,3,'rack_inlet_c',25);
assert(!snapshot(xs).alarms.some(a=>a.id==='inlet-hot'));
assert(xs.observationHoldLatched&&xs.observationHold);assert.equal(xs.jobs[0].owner,'THROTTLED');
assert.throws(()=>go(xs,3,'reset'),/EVENT/);
xs=go(xs,4,'wan',{fibre:true,cellular:true});
const noc=consume(xs);
assert(noc.saved.some(r=>r.kind==='state'&&r.value.alarms.some(a=>a.id==='inlet-hot'&&a.priority===1)));
assert(noc.latest.observationHoldLatched);assert(!noc.latest.alarms.some(a=>a.id==='inlet-hot'));
for(const row of noc.saved){if(row.kind==='state'){
  const priorities=row.value.alarms.map(a=>a.priority);assert(priorities.every((v,i)=>!i||priorities[i-1]<=v));
}}
for(const point of ['server_trip','incomer_trip']){
  let s=applyNominal(create());s=go(s,0,'job',{id:'J-TRIP',watts:9000,portable:false,checkpoint:true});
  s=observation(s,1,point,true);s=observation(s,2,point,false);assert(s.observationHoldLatched);assert.equal(s.jobs[0].owner,'THROTTLED');
}
let liquid=applyNominal(create('P40','L1'));
liquid=go(liquid,0,'job',{id:'J-LEAK',watts:9000,portable:false,checkpoint:true});
liquid=observation(liquid,1,'leak_detected',true);
assert(liquid.observationHoldLatched);assert.equal(liquid.jobs[0].owner,'THROTTLED');
assert(!snapshot(liquid).alarms.some(a=>a.id==='leak-detected')); // no invented CTL priority
for(const quality of ['MISSING','STALE','INVALID']){
  let uncertain=applyNominal(create('P40','L1'));
  uncertain=go(uncertain,0,'job',{id:'J-LEAK-UNKNOWN',watts:9000,portable:false,checkpoint:true});
  uncertain=observation(uncertain,1,'leak_detected',false,quality);
  assert(uncertain.observationHold);assert.equal(uncertain.observationHoldLatched,false);
  assert.equal(uncertain.jobs[0].owner,'THROTTLED');assert.equal(snapshot(uncertain).alarmUnclassified.status,'UNKNOWN');
  const projection=consume(uncertain);assert.equal(projection.latest.alarmUnclassified.status,'UNKNOWN');
  uncertain=observation(uncertain,2,'leak_detected',false);assert.equal(uncertain.observationHold,false);
  assert.equal(uncertain.jobs[0].owner,'LOCAL');
}
let stale=applyNominal(create());stale=go(stale,0,'job',{id:'J-STALE',watts:9000,portable:true,checkpoint:true});
stale=go(stale,61,'clock');assert(stale.observationHold);assert(!stale.observationHoldLatched);
assert.equal(stale.jobs[0].owner,'THROTTLED');assert(snapshot(stale).alarmUnknown.some(a=>a.priority===1));
stale=applyNominal(stale,62);assert.equal(stale.observationHold,false);assert.equal(stale.jobs[0].owner,'LOCAL');
// No cooler = hold staged restart. Time spent blocked does not accumulate a
// backlog that would energize all servers at once when cooling returns.
let p40=applyNominal(create('P40','L2'));
p40=go(p40,1,'grid',{up:false});p40=observation(p40,2,'ircs_running',0);
p40=go(p40,3,'grid',{up:true});
for(let at=30;at<=150;at+=30)p40=applyNominal(p40,at,{ircs_running:0});
assert.equal(snapshot(p40).running,0);assert(p40.restartHold);
p40=applyNominal(p40,151,{ircs_running:3});assert.equal(snapshot(p40).running,0);
for(let at=180;at<=270;at+=30)p40=applyNominal(p40,at);
p40=go(p40,270,'clock');assert.equal(snapshot(p40).running,0);
p40=applyNominal(p40,271);assert.equal(snapshot(p40).running,1);
p40=applyNominal(p40,300);assert.equal(snapshot(p40).running,1);
p40=applyNominal(p40,301);assert.equal(snapshot(p40).running,2);
// Every physical tag keeps its own reading. Hot R1 must not hide a cold R2.
const tagValues={'TT-101':5,'MT-101':60,'AT-101':10,'PDT-102':50,'PDT-101':40,'TT-102':22,
  'TT-111':25,'TT-112':25,'TT-113':25,'MT-111':50,'PDT-111':20,'TT-121':40,'TT-122':38,'TT-131':22};
const tagFrame=(s,at,overrides={},cfg=s.config,observedAt=at)=>go(s,at,'sensor-frame',{observedAt,quality:'SIMULATED',
  configVersion:cfg.version,configHash:cfg.hash,readings:Object.entries({...tagValues,...overrides}).map(([tag,value])=>({tag,value,unit:TAGS[tag].unit}))});
let tagged=tagFrame(create(),0);tagged=go(tagged,0,'job',{id:'J-TAGS',watts:9000,portable:false,checkpoint:true});
const firstConfig=tagged.config;tagged=go(tagged,1,'wan',{fibre:false,cellular:false});
tagged=tagFrame(tagged,2,{'TT-111':33,'TT-112':9});
assert(tagged.observationHoldLatched);assert.equal(tagged.jobs[0].owner,'THROTTLED');
assert.deepEqual(snapshot(tagged).manualSensors.alarms.filter(a=>a.priority===1).map(a=>a.id),['inlet-hot','inlet-cold']);
tagged=tagFrame(tagged,3);assert(tagged.observationHold);assert.equal(snapshot(tagged).manualSensors.alarms.length,0);
tagged=go(tagged,4,'wan',{fibre:true,cellular:true});
tagged=go(tagged,5,'config',{version:2,settings:{samplePeriodS:10}});
tagged=tagFrame(tagged,6,{},firstConfig,4); // delayed capture retains its old definition
const tagNoc=consume(tagged);assert.equal(tagNoc.latest.manualSensors.readings.length,14);
assert(tagNoc.latest.manualSensors.readings.every(r=>r.captureConfiguration.hash===firstConfig.hash));
const tagBad=structuredClone(tagNoc.latest);tagBad.manualSensors.holdsWork=true;
assert.throws(()=>require('../runtime/snow-v6/validation').snapshot(tagBad,tagged.pod,tagged.now),/SNAPSHOT_SENSOR_PROVENANCE/);
assert.throws(()=>tagFrame(tagged,7,{},firstConfig,6),/SENSOR_CONFIGURATION/);
let missingTags=tagFrame(create(),0);missingTags=go(missingTags,61,'clock');
assert(missingTags.observationHold&&!missingTags.observationHoldLatched);
assert.equal(snapshot(missingTags).manualSensors.unknownTags.length,14);
missingTags=tagFrame(missingTags,62);assert.equal(missingTags.observationHold,false);
assert.throws(()=>tagFrame(create('P40','L1'),0),/SENSOR_PROFILE/);
const sensorStream=randomUUID(),sensorOld=tagFrame(create(),15);
const sensorPage=(seq,model)=>({mode:'SIMULATION_ONLY',schema:SCHEMA,stream:sensorStream,pod:model.pod,head:seq,
  events:[{pod:model.pod,seq,at:model.now,kind:'state',value:snapshot(model)}]});
let sensorHistory=acceptPage({stream:null,cursor:0,head:0,latest:null,gaps:0,saved:[]},sensorPage(1,sensorOld),sensorOld.pod);
sensorHistory=JSON.parse(JSON.stringify(sensorHistory)); // durable-format reconstruction
const hiddenTransition=go(go(create(),10,'config',{version:2,settings:{samplePeriodS:10}}),20,'clock');
assert.throws(()=>acceptPage(sensorHistory,sensorPage(2,hiddenTransition),sensorOld.pod),/SENSOR_CONFIGURATION_HISTORY/);
// D33 is a stop rule independently of the CTL alarm's P2 notification class.
for(const pressure of [149.99,150,151]){
  let intake=applyNominal(create());
  intake=go(intake,0,'job',{id:'J-INTAKE',watts:9000,portable:false,checkpoint:true});
  intake=observation(intake,1,'intake_dp_pa',pressure);
  const view=snapshot(intake),blocked=pressure>=150;
  assert.equal(view.alarms.some(a=>a.id==='blocked-intake'&&a.priority===2),blocked);
  assert.equal(view.running,blocked?0:9);assert.equal(view.observationHold,blocked);
  assert.equal(intake.jobs[0].owner,blocked?'THROTTLED':'LOCAL');
  assert.equal(consume(intake).latest.running,view.running);
  if(blocked){
    const impossible=structuredClone(view);impossible.running=9;
    for(const server of impossible.servers)server.on=true;
    assert.throws(()=>require('../runtime/snow-v6/validation').snapshot(impossible,intake.pod,intake.now),/SNAPSHOT_BLOCKED_INTAKE/);
    intake=observation(intake,2,'intake_dp_pa',50);
    assert.equal(snapshot(intake).running,0);assert(intake.observationHoldLatched);
    assert.equal(intake.jobs[0].owner,'THROTTLED');
  }
}
for(const quality of ['MISSING','STALE','INVALID']){
  let unknown=applyNominal(create());
  unknown=go(unknown,0,'job',{id:'J-INTAKE-UNKNOWN',watts:9000,portable:false,checkpoint:true});
  unknown=observation(unknown,1,'intake_dp_pa',50,quality);
  assert(snapshot(unknown).alarmUnknown.some(a=>a.id==='blocked-intake'&&a.priority===2));
  assert(unknown.observationHold&&!unknown.observationHoldLatched);
  assert.equal(unknown.jobs[0].owner,'THROTTLED');assert.equal(snapshot(unknown).running,9);
  unknown=observation(unknown,2,'intake_dp_pa',50);
  assert.equal(unknown.jobs[0].owner,'LOCAL');
}
let taggedIntake=tagFrame(create(),0);
taggedIntake=go(taggedIntake,0,'job',{id:'J-TAG-INTAKE',watts:9000,portable:false,checkpoint:true});
taggedIntake=tagFrame(taggedIntake,1,{'PDT-102':150});
assert.equal(snapshot(taggedIntake).running,0);assert(taggedIntake.observationHoldLatched);
assert.equal(taggedIntake.jobs[0].owner,'THROTTLED');
assert.equal(consume(taggedIntake).latest.running,0);
taggedIntake=tagFrame(taggedIntake,2);
assert.equal(snapshot(taggedIntake).running,0);assert(taggedIntake.observationHold);
console.log('PASS T04 alarm observations -> local hold -> queued priority-ordered NOC receipts; clearing an alarm never clears a severe latch; missing inputs hold work');
console.log('PASS T05 P40 all-IRC loss pauses staged restart; no accumulated mass restart; explicit leak/trip holds preserve V5 protection without inventing CTL priority');
console.log('PASS W18 all14 tagged XS sensors -> offline local holds -> durable capture-configured NOC view; simultaneous hot/cold rack evidence; invalid projection denied');
console.log('PASS D33 blocked intake at exactly 150 Pa retains P2 and stops modeled servers/work; unknown pressure holds work; clear readings cannot reset confirmed local stop');
