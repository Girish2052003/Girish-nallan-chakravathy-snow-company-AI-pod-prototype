'use strict';
// Bounded contracts against the actual transition implementation. The oracle
// uses the source clauses, not the implementation's sort/cap helper functions.
// This is executable bounded verification, not an unbounded refinement proof.
const assert=require('node:assert/strict');
const actual=require('../runtime/snow-v6/model');
const {applyNominal}=require('../runtime/snow-v6/observation-fixture');
const go=(m,s,at,kind,fields={})=>m.step(s,{at,kind,...fields});
const permutations=[[1,2,3],[1,3,2],[2,1,3],[2,3,1],[3,1,2],[3,2,1]];
function equal(observed,expected,id,trace){
  assert.equal(JSON.stringify(observed),JSON.stringify(expected),id+' '+JSON.stringify(trace));
}
function shedding(m,c){
  let s=m.create(c.profile,c.profile==='XS'?'XS-CONTRACT':'L-CONTRACT');
  for(let i=0;i<3;i++)s=go(m,s,0,'server-priority',{server:i+1,priority:c.priorities[i]});
  s=go(m,s,0,c.fault==='feed'?'feeds':'fan',c.fault==='feed'?{count:1}:{failed:true});
  s=go(m,s,0,'cap-link',{available:c.available});
  const mapped=[1,2,3].filter(id=>c.mask&(1<<(id-1))),at=Math.max(0,c.age-10);
  const observation={id:'EXPLICIT-MAPPING',servers:mapped,currentA:c.current,quality:c.quality,observedAt:0};
  if(c.profile==='P40')assert.throws(()=>go(m,s,at,'pdu-observation',observation),/PDU_OBSERVATION/,'C-P40-EXCEPTION');
  else s=go(m,s,at,'pdu-observation',observation);
  // A stale reading is first supplied after the earlier no-data decisions.
  const decision=Math.max(10,c.age);
  s=go(m,s,decision,'clock');
  const eligible=c.profile==='XS'&&!c.available&&c.quality==='SIMULATED'&&c.current>25.6&&decision<=60;
  // Independently enumerate the lexicographically least (priority, server).
  let first=null;
  if(eligible)for(const id of mapped)if(first===null||c.priorities[id-1]<c.priorities[first-1]||
    c.priorities[id-1]===c.priorities[first-1]&&id<first)first=id;
  equal(s.powerEvents.length? s.powerEvents[0].server:null,first,'C-SHED-ORDER',c);
  if(first!==null){
    equal(s.powerEvents[0].at,10,'C-SHED-SPACING',c);
    equal(s.powerEvents[0].recoveryBasis,c.fault==='feed'?'FEED_RESTORATION':'LOCAL_RECOVERY_POLICY_REQUIRED','C-SHED-CAUSE',c);
  }
  equal(s.powerHold,c.profile==='XS'&&!c.available,'C-UNKNOWN-CAP-HOLD',c);
  assert(s.capEvidence.every(e=>e.measuredHardwareMilliseconds===null),'C-NO-HARDWARE-CLAIM');
  return s;
}
function recovery(m,c){
  let s=m.create(),t=0;
  function cycle(){
    s=go(m,s,t,'feeds',{count:1});s=go(m,s,t+1,'feeds',{count:2});
    s=go(m,s,t+301,'clock');t+=302;
  }
  for(let i=0;i<c.priorCycles;i++)cycle();
  s=go(m,s,t,'fan',{failed:true});s=go(m,s,t,'cap-link',{available:false});
  s=go(m,s,t,'pdu-observation',{id:'FAN-ONLY',servers:[1],currentA:30,quality:'SIMULATED',observedAt:t});
  s=go(m,s,t+10,'clock');s=go(m,s,t+11,'cap-link',{available:true});s=go(m,s,t+12,'fan',{failed:false});
  s=go(m,s,t+400,'clock');t+=401;
  equal(s.servers[0].on,false,'C-NO-REUSED-RECOVERY',c);
  for(let i=0;i<c.futureCycles;i++){cycle();equal(s.servers[0].on,false,'C-NO-UNRELATED-RECOVERY',c);}
  // Reconstruct the persisted JSON form, preserving cause/fence metadata.
  s=go(m,JSON.parse(JSON.stringify(s)),t,'clock');
  equal(s.servers[0].on,false,'C-RECOVERY-RESTART',c);
  equal(m.snapshot(s).shedRecoveryRequired,true,'C-RECOVERY-VISIBILITY',c);
  return s;
}
function intake(m,c){
  let s=applyNominal(m.create());
  s=go(m,s,0,'job',{id:'J-CONTRACT',watts:9000,portable:false,checkpoint:true});
  s=go(m,s,1,'observation',{point:'intake_dp_pa',value:c.pressure,quality:c.quality,observedAt:1});
  const known=c.quality==='SIMULATED',blocked=known&&c.pressure>=150;
  const view=m.snapshot(s);
  equal(view.running,blocked?0:9,'C-D33-STOP',c);
  equal(view.observationHold,blocked||!known,'C-D33-UNKNOWN-HOLD',c);
  equal(s.jobs[0].owner,blocked||!known?'THROTTLED':'LOCAL','C-D33-WORK',c);
  equal(view.alarms.some(a=>a.id==='blocked-intake'&&a.priority===2),blocked,'C-D33-PRIORITY',c);
  s=go(m,JSON.parse(JSON.stringify(s)),2,'observation',{point:'intake_dp_pa',value:50,quality:'SIMULATED',observedAt:2});
  equal(m.snapshot(s).running,blocked?0:9,'C-D33-LATCH-RESTART',c);
  equal(s.jobs[0].owner,blocked?'THROTTLED':'LOCAL','C-D33-RECOVERY',c);
  return s;
}
function gridRecovery(m,c){
  let s=go(m,m.create(),0,'feeds',{count:1});s=go(m,s,1,'feeds',{count:2});
  s=go(m,s,c.lossAt,'grid',{up:false});s=go(m,s,c.returnAt,'grid',{up:true});
  s=go(m,s,c.returnAt+120,'clock');equal(s.servers[0].capW,11700,'C-ENERGIZED-RETURN',c);
  s=go(m,s,c.returnAt+299,'clock');equal(s.servers[0].capW,11700,'C-ENERGIZED-STABILITY',c);
  s=go(m,s,c.returnAt+300,'clock');equal(s.servers[0].capW,null,'C-ENERGIZED-RECOVERY',c);
}
function run(m=actual){
  let shedCases=0,recoveryCases=0,intakeCases=0,gridCases=0;
  for(const profile of ['XS','P40'])for(const fault of ['feed','fan'])for(const available of [false,true])
    for(const quality of ['SIMULATED','MISSING','STALE','INVALID'])for(const current of [25.6,25.61])
      for(const priorities of permutations)for(let mask=1;mask<8;mask++){
        shedding(m,{profile,fault,available,quality,current,priorities,mask,age:10});shedCases++;
      }
  for(let mask=1;mask<8;mask++){
    shedding(m,{profile:'XS',fault:'feed',available:false,quality:'SIMULATED',current:25.61,priorities:[2,2,2],mask,age:10});shedCases++;
  }
  // Age 60 remains usable, age 61 does not. A reading supplied late is not
  // retrospectively available for earlier 10-second shedding decisions.
  for(const age of [60,61]){
    const start=age-60;
    let s=m.create();s=go(m,s,start,'feeds',{count:1});s=go(m,s,start,'cap-link',{available:false});
    s=go(m,s,age-10,'pdu-observation',{id:'AGE',servers:[1],currentA:30,quality:'SIMULATED',observedAt:0});
    equal(s.powerEvents.length,0,'C-NO-RETROACTIVE-SHED',{age});
    s=go(m,s,age,'clock');equal(s.powerEvents.length,age===60?1:0,'C-OBSERVATION-AGE-BOUNDARY',{age});
    if(age===60)equal(s.powerEvents[0].at,60,'C-OBSERVATION-AGE-BOUNDARY',{age});
    shedCases++;
  }
  for(let priorCycles=0;priorCycles<=3;priorCycles++)for(let futureCycles=0;futureCycles<=2;futureCycles++){
    recovery(m,{priorCycles,futureCycles});recoveryCases++;
  }
  for(const lossAt of [1,2,300])for(const duration of [1,300,1000]){
    gridRecovery(m,{lossAt,returnAt:lossAt+duration});gridCases++;
  }
  for(const pressure of [0,149.99,150,151,100000])for(const quality of ['SIMULATED','MISSING','STALE','INVALID']){
    intake(m,{pressure,quality});intakeCases++;
  }
  return {shedCases,recoveryCases,intakeCases,gridCases,total:shedCases+recoveryCases+intakeCases+gridCases,
    bounds:{servers:3,mappings:7,priorityPermutations:6,equalPriorityCase:true,profiles:2,faultKinds:2,capAvailability:2,
      qualities:4,currentBoundaries:[25.6,25.61],feedHistoryCycles:[0,1,2,3],futureFeedCycles:[0,1,2],
      intakePressures:[0,149.99,150,151,100000],gridLossTimes:[1,2,300],gridOutageDurations:[1,300,1000],
      clock:'nondecreasing integer simulated seconds'},
    assumptions:['honest explicitly synthetic observations','fixed public-manual thresholds',
      'atomic step transitions','cause metadata retained in local JSON checkpoint',
      'no unbounded schedule, real sensor, Redfish timing or hardware proof']};
}
module.exports={run,shedding,recovery,intake,gridRecovery};
if(require.main===module)console.log(JSON.stringify(run(),null,2));
