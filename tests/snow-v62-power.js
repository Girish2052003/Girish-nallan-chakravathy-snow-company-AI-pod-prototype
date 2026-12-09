'use strict';
const assert=require('node:assert/strict');
const {create,step,snapshot,LIMITS}=require('../runtime/snow-v6/model');
const go=(s,at,kind,fields={})=>step(s,{at,kind,...fields});
let s=create('XS','XS-01');
s=go(s,0,'job',{id:'portable',portable:true,checkpoint:true,watts:14000});
s=go(s,1,'feeds',{count:1});
assert(s.capEvidence.every(x=>x.requestedW===11700&&x.appliedW===11700&&x.elapsedSimSeconds<=10&&x.basis==='SIMULATED_READBACK'&&x.measuredHardwareMilliseconds===null));
assert.equal(s.jobs[0].owner,'THROTTLED');
s=go(s,2,'feeds',{count:0});s=go(s,3,'feeds',{count:2});
s=go(s,302,'clock');assert.equal(s.servers[0].capW,11700);
s=go(s,303,'clock');assert.equal(s.servers[0].capW,null);assert.equal(s.jobs[0].owner,'LOCAL');
s=go(s,304,'fan',{failed:true});assert.equal(s.servers[0].capW,12200);
s=go(s,305,'cap-link',{available:false});assert.equal(s.jobs[0].owner,'THROTTLED');
assert.throws(()=>go(s,305,'job',{id:'new',portable:true,checkpoint:true,watts:1000}),/ADMISSION/);
s=go(s,305,'server-priority',{server:1,priority:100});
s=go(s,305,'server-priority',{server:2,priority:10});
s=go(s,305,'server-priority',{server:3,priority:1});
for(const priority of [0,-1,1.5,1001])assert.throws(()=>go(s,305,'server-priority',{server:1,priority}),/SERVER_PRIORITY/);
s=go(s,305,'pdu-observation',{id:'SYNTHETIC-PDU',servers:[1,2,3],currentA:25.6,quality:'SIMULATED',observedAt:305});
s=go(s,315,'clock');assert.equal(s.powerEvents.length,0);
s=go(s,316,'pdu-observation',{id:'SYNTHETIC-PDU',servers:[1,2,3],currentA:25.61,quality:'SIMULATED',observedAt:316});
s=go(s,324,'clock');assert.equal(s.powerEvents.length,0);
s=go(s,325,'clock');assert.equal(s.powerEvents.length,1);assert.equal(s.powerEvents[0].server,3);
s=go(s,335,'clock');assert.equal(s.powerEvents.length,2);assert.equal(s.powerEvents[1].server,2);
s=go(s,336,'pdu-observation',{id:'SYNTHETIC-PDU',servers:[1,2,3],currentA:24,quality:'SIMULATED',observedAt:336});
s=go(s,345,'clock');assert.equal(s.powerEvents.length,2);
assert.equal(s.servers[0].on,true);assert.equal(s.servers[2].on,false);
s=go(s,346,'cap-link',{available:true});s=go(s,347,'fan',{failed:false});
assert.equal(s.servers[2].on,false);
assert.equal(snapshot(s).shedRecoveryRequired,true);
assert(s.powerEvents.every(e=>e.recoveryBasis==='LOCAL_RECOVERY_POLICY_REQUIRED'));
let stale=create();stale=go(stale,0,'feeds',{count:1});stale=go(stale,0,'cap-link',{available:false});
stale=go(stale,61,'pdu-observation',{id:'OLD',servers:[1],currentA:30,quality:'SIMULATED',observedAt:0});
stale=go(stale,71,'clock');assert.equal(stale.powerEvents.length,0);assert.equal(stale.powerHold,true);
for(const quality of ['INVALID','MISSING','STALE']){
  let x=go(create(),0,'feeds',{count:1});x=go(x,0,'cap-link',{available:false});
  x=go(x,1,'pdu-observation',{id:'UNKNOWN',servers:[1],currentA:null,quality,observedAt:1});x=go(x,11,'clock');
  assert.equal(x.powerEvents.length,0);assert(x.powerHold);
}
let p40=go(create('P40','L1'),0,'feeds',{count:1});p40=go(p40,1,'cap-link',{available:false});
assert(p40.servers.every(x=>x.capW===null&&x.on));assert.equal(p40.powerHold,false);
let fanOnly=go(create(),0,'fan',{failed:true});fanOnly=go(fanOnly,0,'cap-link',{available:false});
fanOnly=go(fanOnly,0,'pdu-observation',{id:'FAN-PDU',servers:[1],currentA:30,quality:'SIMULATED',observedAt:0});
fanOnly=go(fanOnly,10,'clock');fanOnly=go(fanOnly,11,'cap-link',{available:true});fanOnly=go(fanOnly,12,'fan',{failed:false});
fanOnly=go(fanOnly,400,'clock');assert.equal(fanOnly.servers[0].on,false);
assert.equal(snapshot(fanOnly).shedRecoveryRequired,true);assert.equal(snapshot(fanOnly).shedRecoveryBasis,'LOCAL_RECOVERY_POLICY_REQUIRED');
// A later, unrelated feed episode cannot release an existing fan-only shed.
fanOnly=go(fanOnly,401,'feeds',{count:1});fanOnly=go(fanOnly,402,'feeds',{count:2});
fanOnly=go(fanOnly,702,'clock');assert.equal(fanOnly.servers[0].on,false);
assert.equal(fanOnly.bothAt,null);assert.equal(fanOnly.feedLostAt,null);
// Feed-related fallback sheds recover only after the latest uninterrupted
// 300-second return, with cap communication restored and no fan fault.
let feed=go(create(),0,'feeds',{count:1});feed=go(feed,0,'cap-link',{available:false});
feed=go(feed,0,'pdu-observation',{id:'FEED-PDU',servers:[1],currentA:30,quality:'SIMULATED',observedAt:0});
feed=go(feed,10,'clock');assert.equal(feed.servers[0].on,false);
assert.equal(feed.powerEvents[0].recoveryBasis,'FEED_RESTORATION');
feed=go(feed,11,'cap-link',{available:true});feed=go(feed,12,'feeds',{count:2});
feed=go(feed,311,'clock');assert.equal(feed.servers[0].on,false);
feed=go(feed,311,'feeds',{count:1});feed=go(feed,312,'feeds',{count:2});
feed=go(feed,611,'clock');assert.equal(feed.servers[0].on,false);
feed=go(feed,612,'clock');assert.equal(feed.servers[0].on,true);
assert.equal(feed.bothAt,null);assert.equal(feed.feedLostAt,null);assert.deepEqual(feed.feedShed,[]);
let interrupted=go(create(),0,'feeds',{count:1});interrupted=go(interrupted,1,'feeds',{count:2});
interrupted=go(interrupted,2,'grid',{up:false});interrupted=go(interrupted,301,'clock');
assert.equal(interrupted.bothAt,null);assert.equal(interrupted.feedLostAt,0);
interrupted=go(interrupted,302,'grid',{up:true});assert.equal(interrupted.bothAt,302);
interrupted=go(interrupted,422,'clock');assert.equal(interrupted.servers[0].capW,11700);
interrupted=go(interrupted,601,'clock');assert.equal(interrupted.servers[0].capW,11700);
interrupted=go(interrupted,602,'clock');assert.equal(interrupted.servers[0].capW,null);
let dark=go(create(),0,'feeds',{count:1});dark=go(dark,1,'grid',{up:false});
dark=go(dark,2,'feeds',{count:2});assert.equal(dark.bothAt,null);
dark=go(dark,1000,'grid',{up:true});assert.equal(dark.bothAt,1000);
dark=go(dark,1120,'clock');assert.equal(dark.servers[0].capW,11700);
// Historical checkpoints with no cause metadata remain conservative. A feed
// timestamp alone is insufficient authority to release an unknown old shed.
let legacy=go(create(),0,'feeds',{count:1});legacy=go(legacy,1,'feeds',{count:2});
legacy.shed=[1];delete legacy.feedShed;legacy=go(legacy,301,'clock');
assert.equal(legacy.servers[0].on,false);assert.equal(snapshot(legacy).shedRecoveryRequired,true);
for(const profile of ['XS','P40']){
  let battery=go(create(profile,profile==='XS'?'XS-BATTERY':'L-BATTERY'),0,'grid',{up:false});
  battery=go(battery,14399,'clock');assert.equal(snapshot(battery).bmsPower,'BATTERY');
  assert.equal(snapshot(battery).management,false);assert.equal(snapshot(battery).running,0);
  battery=go(battery,14400,'clock');assert.equal(snapshot(battery).bmsPower,'UNAVAILABLE');
  battery=go(battery,14401,'grid',{up:true});assert.equal(snapshot(battery).bmsPower,'MAINS');
  assert.equal(snapshot(battery).running,0); // independent stable-return interval still applies
}
// A still-capped server cannot accept a larger job just because a fan or feed recovers.
for(const reason of ['fan','feed']){
  let x=go(create(),0,'job',{id:'large',portable:true,checkpoint:true,watts:13000});
  x=reason==='fan'?go(x,1,'fan',{failed:true}):go(x,1,'feeds',{count:1});
  assert.equal(x.jobs[0].owner,'THROTTLED');
  x=go(x,2,'cap-link',{available:false});
  x=reason==='fan'?go(x,3,'fan',{failed:false}):go(x,3,'feeds',{count:2});
  x=go(x,303,'clock');
  assert(x.powerHold);assert.equal(x.jobs[0].owner,'THROTTLED');
  assert(x.capEvidence.every(row=>row.status==='UNAVAILABLE'));
  assert.equal(x.nextShedAt,null);
  // Persist and reopen while a release is outstanding. One failed device stays fenced after the link returns.
  x=JSON.parse(JSON.stringify(x));
  x=go(x,304,'cap-fixture',{server:1,fails:true});
  x=go(x,305,'cap-link',{available:true});
  assert(!x.powerHold);assert.equal(x.jobs[0].owner,'LOCAL');assert.notEqual(x.jobs[0].server,1);assert.equal(x.servers[0].on,false);
  x=go(x,306,'cap-fixture',{server:1,fails:false});assert(!x.powerHold);assert.equal(x.jobs[0].owner,'LOCAL');
}
let deadline=go(create(),0,'job',{id:'at-deadline',portable:false,checkpoint:false,watts:13000});
deadline=go(deadline,1,'feeds',{count:1});deadline=go(deadline,2,'feeds',{count:2});
const lostAtDeadline=go(deadline,302,'cap-link',{available:false});
assert(lostAtDeadline.powerHold);assert.equal(lostAtDeadline.jobs[0].owner,'THROTTLED');
const deviceLostAtDeadline=go(deadline,302,'cap-fixture',{server:1,fails:true});
assert.equal(deviceLostAtDeadline.servers[0].on,false);assert.notEqual(deviceLostAtDeadline.jobs[0].server,1);
// Exhaustive short faults with boundary clocks; bounded state exploration, not field proof.
let transitions=0;
const actions=[{kind:'feeds',count:1},{kind:'feeds',count:2},{kind:'cap-link',available:false},{kind:'cap-link',available:true},{kind:'fan',failed:true},{kind:'trip'},{kind:'clock'}];
function walk(state,depth){if(!depth)return;for(const a of actions){
  const x=go(state,state.now+10,a.kind,a);transitions++;
  if(x.trip)assert.equal(snapshot(x).running,0);
  if(x.powerHold)assert(x.jobs.every(j=>j.owner!=='LOCAL'));
  assert(x.capEvidence.every(e=>e.measuredHardwareMilliseconds===null));
  for(let i=1;i<x.powerEvents.length;i++)assert(x.powerEvents[i].at-x.powerEvents[i-1].at>=LIMITS.shedSpacingS);
  walk(x,depth-1);
}}
let seed=go(create(),0,'job',{id:'j',portable:true,checkpoint:true,watts:9000});
seed=go(seed,0,'pdu-observation',{id:'P',servers:[1,2,3],currentA:30,quality:'SIMULATED',observedAt:0});walk(seed,4);
console.log('PASS T06 XS caps, interrupted-feed recovery, fan cap, simulated readback labels, exact PDU threshold, priority shedding every 10s, stale/invalid hold and 40ft exception');
console.log('PASS '+transitions+' bounded power-policy transitions (7 actions, depth 4, 10s steps, one job, one synthetic PDU); no hardware timing claim');
console.log('PASS consumed feed episodes cannot release later fan-only sheds; later feed episodes cannot release earlier fan-only sheds; cause-bound recovery and legacy unknown-cause hold');
console.log('PASS grid loss interrupts feed stability; five minutes must elapse on both energized feeds after return');
console.log('PASS W12 BMS simulated four-hour battery boundary in both profiles; no FACP autonomy time or physical battery result inferred');
