'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {create, step, snapshot} = require('../runtime/snow-v6/model');
const validation = require('../runtime/snow-v6/validation');
const sensors = require('../runtime/snow-v6/manual-sensors');
const {openCoordinator,createLocalEdge,fixtureIdentity} = require('../runtime/snow-v6/workload-bridge');

const pod='XS-REVIEW';
const change=(s,at,kind,fields={})=>step(s,{at,kind,...fields});
function frame(s,at,pm,quality='SIMULATED') {
  return change(s,at,'sensor-frame',{observedAt:at,configVersion:s.config.version,configHash:s.config.hash,
    quality,readings:sensors.IDS.map(tag=>({tag, unit:sensors.TAGS[tag].unit,
      value:tag==='AT-101'?pm:tag==='PDT-102'?90:20}))});
}
function high() {
  let s=create('XS',pod);
  for(const t of [0,60,120,180,240,299]) s=frame(s,t,1001);
  assert.equal(s.ash,false);
  s=frame(s,300,1001);
  assert.equal(s.ash,true);
  assert.equal(snapshot(s).running,0);
  return s;
}

function validationCases() {
  const clean=snapshot(create('XS',pod));
  const held=snapshot(high());
  const attempt=x=>validation.snapshot(x,x.pod,x.at);
  assert.doesNotThrow(()=>attempt(held));
  assert.throws(()=>attempt({...clean,ashRecovery:{held:true,restartAt:null}}));
  assert.throws(()=>attempt({...held,ashRecovery:{held:false,restartAt:null}}));
  assert.throws(()=>attempt({...clean,ashRecovery:{held:false,restartAt:clean.at}}));
  assert.throws(()=>attempt({...clean,ashRecovery:{held:true,restartAt:clean.at}}));
  const p40=snapshot(create('P40','P40-REVIEW'));
  assert.throws(()=>attempt({...p40,ashRecovery:{held:true,restartAt:null}}));
  // Original V6.3 wire snapshot: preserve immutable input bytes under legacy validation.
  const legacy={...clean,localAsh:true,intake:'CLOSED_SIMULATED'};delete legacy.ashRecovery;
  assert.doesNotThrow(()=>attempt(legacy));
}
function configurationCase() {
  let s=high();
  for(let t=301;t<=901;t+=60) s=frame(s,t,999);
  assert.equal(s.ash,false);assert.equal(s.ashRecovery.held,true);
  s=change(s,902,'config',{version:2,settings:{samplePeriodS:10}});
  assert.throws(()=>change(s,903,'ash-review'),/ASH_REVIEW_DENIED/);
}
function exerciseIndependentBands() {
  let s=create('XS',pod);
  for(const t of [0,60,120,180,240,300])s=frame(s,t,1000);
  assert.equal(s.ash,false);
  for(const t of [301,361,421,481,541])s=frame(s,t,1001);
  s=frame(s,601,1001,'INVALID');s=frame(s,602,1001);
  assert.equal(s.ash,false);
  for(const t of [662,722,782,842,902])s=frame(s,t,1001);
  assert.equal(s.ash,true);
  for(const t of [903,963,1023,1083,1143,1203])s=frame(s,t,900);
  s=frame(s,1264,900);
  for(const t of [1324,1384,1444,1504,1564,1624,1684,1744,1804])s=frame(s,t,900);
  assert.equal(s.ash,true);
  s=frame(s,1864,900);assert.equal(s.ash,false);
  assert.equal(snapshot(s).running,0);
  assert.throws(()=>change(s,1925,'ash-review'),/ASH_REVIEW_DENIED/);
  s=frame(s,1925,900);s=change(s,1925,'ash-review');
  s=frame(s,1985,900);s=frame(s,2044,900);assert.equal(snapshot(s).running,0);
  s=frame(s,2045,900);assert.equal(snapshot(s).running,1);
  s=frame(s,2075,900);assert.equal(snapshot(s).running,2);
  s=change(s,2076,'ash',{active:true});assert.equal(snapshot(s).running,0);
}

async function legacyEdge() {
  const site={pod,profile:'XS',country:'IS',tenant:'tenant-a'};
  let legacy=change(create('XS',pod),0,'job',{id:'J-REVIEW',watts:500,portable:true,checkpoint:true});
  // Old checksummed model payload had a true indication with servers still on.
  legacy.ash=true;legacy.intake='CLOSED_SIMULATED';delete legacy.ashRecovery;delete legacy.reportedAsh;
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-ash-review-'));
  const identity=fixtureIdentity(pod);
  let edge,coordinator;
  try {
    edge=createLocalEdge({site,identity,model:legacy});
    coordinator=await openCoordinator({filename:path.join(dir,'bridge.db'),sites:[site],identities:[identity]});
    coordinator.registerJob({...legacy.jobs[0],originPod:pod,tenant:site.tenant,allowedPods:[pod],allowedCountries:['IS']});
    edge.connect(coordinator.url);await edge.sync();
    assert.deepEqual(edge.snapshot().worker.work,[]);
    assert.equal(edge.snapshot().worker.execution.activeLease,null);
    assert.equal(coordinator.snapshot().reservations.some(r=>r.jobs.includes('J-REVIEW')),false);
  } finally {if(edge)await edge.close();if(coordinator)await coordinator.close();fs.rmSync(dir,{recursive:true,force:true});}
}

(async()=>{
  exerciseIndependentBands();console.log('PASS independent AT-101 threshold, invalid samples, dwell gaps, stale review, staged restart and re-entry');
  validationCases();console.log('PASS snapshot-level cross-checks for both pod profiles with legacy wire compatibility');
  configurationCase();console.log('PASS obsolete configuration cannot supply current local clearance');
  await legacyEdge();console.log('PASS legacy active-ash checkpoint restarts and signed bridge refuses CPU ownership');
})().catch(err=>{console.error(err);process.exitCode=1;});
