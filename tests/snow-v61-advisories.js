'use strict';
const assert=require('node:assert/strict');
const {view}=require('../runtime/snow-v6/advisories');
const {createHazardReader}=require('../runtime/hazards');
async function main(){
  const stamp='2026-01-01T10:00:00Z';let now=Date.parse(stamp), failing=false, calls=0;
  const r=createHazardReader({live:true,clock:()=>now,cooldownMs:0,fetchImpl:async input=>{
    calls++;
    if(failing)return new Response('fixture failure',{status:503});
    const base={id:1,volcano_code:'DEMO.NET',published_at:stamp};
    const row=input.endsWith('/vals')?{...base,alert_level_info:{level:2}}:{...base,notice_number:1,aviation_color:{code:'YELLOW'}};
    return Response.json([row]);
  }});
  const local={snapshot:{localAsh:false,at:8},fresh:true};
  const v=view(await r.refresh(),local);
  assert.equal(v.sourceStatus,'ok');assert.equal(v.notices.length,2);
  assert.equal(v.notices.find(n=>n.kind==='VALS').level,2);
  assert.equal(v.notices.find(n=>n.kind==='VONA').aviationColor,'YELLOW');
  assert(v.notices.every(x=>x.siteCoverage==='UNASSESSED'));assert.equal(v.local.ashMode,false);
  failing=true;now+=60000;
  const fail=view(await r.refresh(),{...local,fresh:false});
  assert.equal(calls,4);assert.equal(fail.sourceStatus,'stale');assert.equal(fail.notices.length,2);
  assert(fail.notices.every(n=>n.streamState==='stale'));
  assert.equal(fail.local.state,'LAST_KNOWN_SIMULATED');
  const replay=view(createHazardReader().snapshot());
  assert.equal(replay.sourceStatus,'replay');assert(replay.notices.every(n=>n.exercise));
  assert.equal(replay.local.ashMode,null);
  console.log('PASS V5 advisory decoder through V6 NOC projection: separate VALS/VONA, stale source retention, no local mode changes, no inferred site coverage');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
