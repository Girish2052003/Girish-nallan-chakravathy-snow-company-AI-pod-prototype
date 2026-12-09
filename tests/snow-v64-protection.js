'use strict';

const assert = require('node:assert/strict');
const {
  standbyTrace, networkStandbyTrace, detectorEvidence, fireTrace, emergencyStopWitness, panelRecoveryWitness,
  leakTrace, earthingWitness, commissioningWitness, protectionDemo
} = require('../runtime/snow-v6/protection-observer');

const base = {detectors:{'ASD-01':'CLEAR','SD-01':false,'SD-02':false,'SD-03':false},
  panelAlive:true,hold:false,lockOff:false,doorOpen:false};
const alarm = {...base,detectors:{...base.detectors,'ASD-01':'FIRE1','SD-03':true}};
const truths = [false,true,null];
let census = 0;
for (const level of ['CLEAR','ALERT','ACTION','FIRE1','FIRE2',null]) {
  for (const first of truths) for (const second of truths) for (const third of truths) {
    const data = {'ASD-01':level,'SD-01':first,'SD-02':second,'SD-03':third};
    const values = [level === null ? null : ['FIRE1','FIRE2'].includes(level),first,second,third];
    const completions = [];
    for (let bits=0; bits<16; bits++) completions.push(values.filter((v,i)=>v ?? !!(bits & (1<<i))).length>=2);
    const expected = completions.every(Boolean) ? true : completions.some(Boolean) ? null : false;
    const observed=detectorEvidence(data);
    assert.equal(observed.confirmed, expected);
    const anyPreAlarm = level !== null && level !== 'CLEAR' || [first,second,third].includes(true);
    const anyUnknown = [level,first,second,third].includes(null);
    assert.equal(observed.preAlarm,anyPreAlarm ? true : anyUnknown ? null : false);
    census++;
  }
}
assert.throws(()=>detectorEvidence({'SD-04':true}), /FIRE_DETECTOR_ID/);
assert.throws(()=>detectorEvidence({'ASD-01':'OTHER'}), /FIRE_ASD_LEVEL/);
console.log('PASS independent-detector oracle over', census, 'typed complete/partial evidence combinations');

let histories = 0;
for (const profile of ['XS','P40']) for(const paused of [0,1,7,30]) for(const inhibited of ['none','door','lock','both']) {
  for(const at of [1,24,25,26,29,30,31,61]) {
    const exercise = [{...base,at:0},{...alarm,at:1,hold:paused>0}];
    if(paused) exercise.push({...alarm,at:1+paused});
    // Exercise keeps the release interlocks fixed from confirmation onward.
    const expectedGas = at >= 30 && inhibited === 'none';
    exercise.push({...alarm,at:1+paused+at,readback:{q0ShuntTrip:at>=25,upsOutputOff:at>=25,gasReleased:expectedGas}});
    const samples = exercise.map(s=>({...s,doorOpen:inhibited==='door'||inhibited==='both',lockOff:inhibited==='lock'||inhibited==='both'}));
    const r=fireTrace(profile,samples).at(-1);
    assert.deepEqual(r.activeSeconds,[at,at]);
    assert.deepEqual(r.expected,{coolingStopped:true,q0ShuntTrip:at>=25,upsOutputOff:at>=25,gasReleased:expectedGas});
    assert.equal(r.checks.q0ShuntTrip,'MATCH');assert.equal(r.checks.gasReleased,'MATCH');histories++;
  }
}
const capture = (events)=>fireTrace('XS',events).at(-1);
const started=[{...base,at:0},{...alarm,at:1}];
assert.equal(capture([...started,{...alarm,at:32,doorOpen:true}]).expected.gasReleased,true);
assert.equal(capture([...started,{...alarm,at:31,doorOpen:true}]).expected.gasReleased,false);
assert.equal(capture([...started,{...alarm,at:11,hold:null},{...alarm,at:31,readback:{q0ShuntTrip:true}}]).checks.q0ShuntTrip,'UNKNOWN');
assert.equal(capture([...started,{...alarm,at:11,panelAlive:false},{...alarm,at:72}]).expected.q0ShuntTrip,null);
assert.equal(capture([{...base,at:0},{...base,at:5,manualInitiated:true}]).observedConfirmation,true);
assert.equal(capture([{...base,at:0},{...base,at:5,manualInitiated:null}]).expected.coolingStopped,null);
assert.equal(capture([{...alarm,at:10}]).expected.q0ShuntTrip,null);
assert.equal(capture([...started,{...alarm,at:30,readback:{gasReleased:true}}]).checks.gasReleased,'DISAGREEMENT');
assert.equal(capture([...started,{...alarm,at:31,lockOff:null,readback:{gasReleased:false}}]).checks.gasReleased,'UNKNOWN');
assert.throws(()=>capture([{...base,at:1},{...base,at:1}]),/CAPTURE_ORDER/);
assert.throws(()=>capture([{...base,at:2},{...base,at:1}]),/CAPTURE_ORDER/);
console.log('PASS', histories, 'simulated fire histories, boundary interlock changes, ambiguity, lost panel, and false readback');

const power=[{at:0,bms:false,facp:false,intrusion:false,exitLight:false}];
const charges={bms:1,facp:1,intrusion:1,exitLight:1};
for(const [id,seconds] of Object.entries({bms:14400,facp:259200,intrusion:43200,exitLight:3600})) {
  for (const delta of [-1,0,1]) {
    const r=standbyTrace([...power,{...power[0],at:seconds+delta}],charges).at(-1);
    assert.equal(r.devices[id].alive,delta<0);
  }
}
assert.throws(()=>standbyTrace(power,{bms:-0.1}), /BATTERY_FRACTION/);
assert.equal(standbyTrace(power).at(-1).devices.facp.alive,null);
const charged=standbyTrace([{at:0,bms:true,facp:false},{at:1,bms:false,facp:false},{at:2,bms:false,facp:false}],
  {bms:0,facp:1}).at(-1);
assert.ok(charged.devices.bms.chargeFraction[0]>0 && charged.devices.bms.chargeFraction[1]<0.001);
assert.equal(charged.devices.facp.alive,true);
assert.deepEqual(standbyTrace([{at:0,bms:null},{at:14400,bms:false}],{bms:1}).at(-1).devices.bms.chargeFraction,[0,1]);
assert.equal(standbyTrace([{at:0,exitLight:true}],{exitLight:1})[0].devices.exitLight.illuminated,false);
console.log('PASS four independent battery budgets, unknown initial charge, recharge without instantaneous recovery, loss and restoration');

const cold={bmsAutoAndAlive:true,inletC:35,bothFansFailed:false,remainingAutonomyS:1799};
for (const profile of ['XS','P40']) for(const age of [479,480,481]) for(const autonomy of [1799,1800,1801])
  for(const inletC of [35,35.01]) for(const bothFansFailed of [true,false]) {
    const data={...cold,remainingAutonomyS:autonomy,inletC,bothFansFailed};
    const out=networkStandbyTrace(profile,[{...data,at:0,onBattery:false},{...data,at:1,onBattery:true},
      {...data,at:age+1,onBattery:true}]).at(-1);
    assert.equal(out.manualNominalCondition,age>=480);
    assert.equal(out.editorStopCondition, (age>480 && autonomy<1800) || (profile==='XS' && inletC>35));
  }
const transient=networkStandbyTrace('XS',[{...cold,at:1,onBattery:false},{...cold,at:2,onBattery:true},
  {...cold,at:203,onBattery:false},{...cold,at:204,onBattery:true},{...cold,at:604,onBattery:true}]);
assert.equal(transient.at(-1).knownBatteryEpisodeAgeS,400);
assert.equal(networkStandbyTrace('XS',[{...cold,at:499,onBattery:true}])[0].editorStopCondition,null);
assert.equal(networkStandbyTrace('XS',[{...cold,inletC:36,bothFansFailed:true,at:0,onBattery:false}])[0].editorStopCondition,true);
assert.equal(networkStandbyTrace('P40',[{...cold,inletC:36,bothFansFailed:true,at:0,onBattery:false}])[0].editorStopCondition,false);
console.log('PASS 72 nominal/manual vs public editor network boundary profiles; thermal, prolonged outage, unknown start and interrupted episode');

const racks=Array.from({length:7},(_,i)=>({id:i+2,leaking:false,flowPathOpen:true,cableConnected:true}));
for(const wet of truths) for(const open of truths) for(const cable of truths) for(const pcp of truths){
  const one=[{...racks[0],leaking:wet,flowPathOpen:open,cableConnected:cable},...racks.slice(1)];
  const r=leakTrace([{at:0,pcpAvailable:pcp,racks:one},{at:60,pcpAvailable:pcp,racks:one}]).at(-1);
  assert.equal(r.indicators[0].visibleWet,pcp===true && cable===true ? wet : null);
  const priority=pcp===true && cable===true && wet===true && open!==null ? (open?1:2) : null;
  assert.equal(r.indicators[0].editorPriority,priority);
  assert.equal(r.indicators[0].fieldPriority,null);
  assert.deepEqual(r.lostLitres,[wet===true&&open===true?3:0,wet!==false&&open!==false?3:0]);
}
const leaking=racks.map(r=>({...r,leaking:true}));
const mixed=leakTrace([{at:0,pcpAvailable:false,racks:leaking},{at:60,pcpAvailable:false,racks:leaking}]);
assert.deepEqual(mixed[1].lostLitres,[21,21]);assert.equal(mixed[1].pcpUnavailableEditorPriority,2);
assert.equal(leakTrace([{at:0,racks}],60)[0].lowReservoir,false);
assert.equal(leakTrace([{at:0,racks}],61)[0].lowReservoir,true);
assert.deepEqual(leakTrace([{at:0,racks},{at:120,racks}],7).at(-1).lostLitres,[0,0]);
assert.throws(()=>leakTrace([{at:0,racks:[racks[0],...racks.slice(0,6)]}]),/RACK_ID/);
assert.throws(()=>leakTrace([{at:0,racks:racks.slice(1)}]),/SEVEN_RACKS/);
console.log('PASS all 81 leak, manifold, cable and PCP combinations; seven-rack flow, depletion, recovery and missing inventory');

for(const branch of truths) for(const parent of truths) {
  const x=earthingWitness({branchTripped:branch,parentTripped:parent});
  assert.equal(x.selectiveReadback,branch===false||parent===true?false:branch===null||parent===null?null:true);
}
assert.equal(earthingWitness({metElectrodeBond:false}).classification,'UNEARTHED');
assert.equal(earthingWitness({metElectrodeBond:true,transformerBond:false}).classification,'TT');
assert.equal(earthingWitness({metElectrodeBond:true,transformerBond:true}).classification,'TN-C-S');
assert.equal(earthingWitness({metElectrodeBond:true}).classification,'UNKNOWN');
const e=emergencyStopWitness({epoObserved:true,incomingLive:true,q0ShuntTripped:true,upsOutputOff:false,q8Live:true});
assert.deepEqual([e.q0,e.ups,e.lineSide.q6Live,e.lineSide.q8Live,e.isolatedForWork],['MATCH','DISAGREEMENT','UNKNOWN','MATCH',null]);
const clearance={panelAlive:true,localResetAccepted:true,manualInitiated:false,detectors:base.detectors};
assert.equal(panelRecoveryWitness('P40',{...clearance,serversRestarted:true,oneIrcRunning:false}).p40CoolingRestartEvidence,false);
assert.equal(panelRecoveryWitness('XS',{...clearance,detectors:alarm.detectors}).localResetConsistency,false);
assert.equal(panelRecoveryWitness('XS',{...clearance,manualInitiated:true}).localResetConsistency,false);
assert.equal(panelRecoveryWitness('XS',clearance).upsRestored,null);
const keys=Object.keys(commissioningWitness({}).details), complete=Object.fromEntries(keys.map(k=>[k,true]));
assert.equal(commissioningWitness(complete).completeFixtureEvidence,true);
for (const k of keys) {
  assert.equal(commissioningWitness({...complete,[k]:null}).completeFixtureEvidence,null);
  assert.equal(commissioningWitness({...complete,[k]:false}).completeFixtureEvidence,false);
}
assert.equal(commissioningWitness(complete).fieldAccepted,false);
assert.equal(commissioningWitness(complete).energisationAuthorized,false);
assert.equal(protectionDemo().physicalWrites,0);
console.log('PASS EPO readbacks, retained line side, local reset evidence, earth topology, selectivity and review-only commissioning');
