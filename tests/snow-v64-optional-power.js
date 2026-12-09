'use strict';
const assert=require('node:assert/strict');
const {farmCapacity,observeSourceTrace,optionalSourceExercise}=require('../runtime/snow-v6/optional-power');
const base={normalLive:true,parallelObserved:false,mode:'AUTO',backup:'GENERATOR',generatorMode:'AUTO',batteryMode:'OFF',demandKW:130};
const trace=optionalSourceExercise().readings;
assert.deepEqual(trace.map(r=>[r.at,r.source]),[[0,'NORMAL'],[2,'NONE'],[19,'GENERATOR'],[61,'NORMAL'],[79,'NORMAL']]);
for(const mode of ['AUTO','NORMAL','EMERGENCY','OFF'])for(const normalLive of [true,false,null])
for(const parallelObserved of [true,false,null])for(const backup of ['GENERATOR','BATTERY']) {
  const frames=Array.from({length:30},(_,at)=>({...base,at,mode,normalLive,parallelObserved,backup,batteryMode:'ISLAND'}));
  for (const r of observeSourceTrace(frames).readings) {
    if(normalLive===null||parallelObserved===null)assert.equal(r.servedKW,null);
    else assert.equal(r.servedKW+r.unservedKW,130);
    if(mode==='OFF' && normalLive!==null && parallelObserved!==null)assert.equal(r.source,'NONE');
    if(normalLive && parallelObserved)assert.notEqual(r.source,backup);
  }
}
const battery=Array.from({length:4},(_,at)=>({...base,at,mode:'EMERGENCY',backup:'BATTERY',batteryMode:'ISLAND',normalLive:false,demandKW:180}));
const samples=observeSourceTrace(battery,{generatorKVA:200,batteryKW:150,batteryKWh:1,initialSOC:0.1}).readings;
assert.deepEqual(samples.map(r=>Math.round(r.servedKW)),[150,150,60,0]);
assert.equal(samples.at(-1).batterySOC,0);
const emptyBattery={generatorKVA:200,batteryKW:150,batteryKWh:1,initialSOC:0};
const chargeFrames=[
  {...base,normalLive:false,batteryMode:'STANDBY'},
  {...battery[0]},
  {...base,normalLive:null,batteryMode:'STANDBY'},
  {...base,batteryMode:'STANDBY',farmBoard:{siteLimitConfirmed:true,spareA:0,lineVoltageV:400,powerFactor:1,transformerKVA:50,otherFarmKW:0}},
  {...base,batteryMode:'STANDBY'},
  {...battery[0]}
].map((frame,at)=>({...frame,at}));
const charged=observeSourceTrace(chargeFrames,emptyBattery).readings;
assert.deepEqual(charged.slice(0,4).map(r=>r.batterySOC),[0,0,0,0]);
assert.equal(charged[1].servedKW,0);
assert.equal(charged[2].batteryEnergyUncertain,true);
assert.ok(charged[4].batterySOC>0);
assert.ok(Math.abs(charged[5].servedKW-0.2)<1e-10);
assert.equal(charged[5].batterySOC,0);
const spareLimit={siteLimitConfirmed:true,spareA:315,lineVoltageV:400,powerFactor:1,transformerKVA:130.1,otherFarmKW:0};
const capped=observeSourceTrace([{...base,at:0,farmBoard:spareLimit,batteryMode:'STANDBY'}],emptyBattery).readings[0];
assert.ok(Math.abs(capped.batterySOC*3600-0.1)<1e-10);
const rearm=observeSourceTrace([true,false,false,false].map((conflict,at)=>({...battery[at],normalLive:true,
  parallelObserved:conflict,batteryMode:at===2?'STANDBY':'ISLAND'}))).readings;
assert.deepEqual(rearm.map(r=>r.batteryForcedStandby),[true,true,false,false]);
const unknownEnergy=observeSourceTrace([{...battery[0],parallelObserved:null},{...battery[1]}],
  {generatorKVA:200,batteryKW:150,batteryKWh:1,initialSOC:0.05}).readings;
assert.equal(unknownEnergy[0].servedKW,null);assert.ok(unknownEnergy[1].batteryEnergyUncertain);
assert.equal(Math.round(unknownEnergy[1].servedKW),30);
const reload=observeSourceTrace(Array.from({length:50},(_,at)=>({...base,at,normalLive:at<2||at===11,parallelObserved:at===45,generatorMode:'RUN'})));
assert.equal(reload.readings[11].source,'NORMAL');
const conflict=observeSourceTrace(Array.from({length:30},(_,at)=>({...base,at,parallelObserved:at===15,generatorMode:'RUN'})));
assert.ok(conflict.readings[15].generatorTrip && conflict.readings[29].generatorTrip);
const fuelFrames=Array.from({length:12},(_,at)=>({...base,at,mode:'EMERGENCY',normalLive:false,generatorMode:'RUN',demandKW:160}));
const lowFuel={generatorKVA:200,batteryKW:150,batteryKWh:300,initialFuel:0.25/(8*3600)};
const fuelEnd=observeSourceTrace(fuelFrames,lowFuel).readings;
assert.equal(fuelEnd[10].servedKW,40);
assert.equal(fuelEnd[10].unservedKW,120);
assert.equal(fuelEnd[10].fuel,0);
assert.equal(fuelEnd[11].servedKW,0);
const unknownFuelEnd=observeSourceTrace(fuelFrames.map(f=>f.at===10?{...f,parallelObserved:null}:f),lowFuel).readings;
assert.equal(unknownFuelEnd[10].servedKW,null);
assert.equal(unknownFuelEnd[10].fuelUncertain,true);
assert.equal(unknownFuelEnd[11].servedKW,0);
assert.equal(farmCapacity({siteLimitConfirmed:false}),null);
const board={siteLimitConfirmed:true,spareA:315,lineVoltageV:400,powerFactor:0.8,transformerKVA:400,otherFarmKW:300};
assert.equal(farmCapacity(board),20);
const farm=observeSourceTrace([{...base,at:0,farmBoard:board},{...base,at:1,farmBoard:{siteLimitConfirmed:false}}]).readings;
assert.deepEqual(farm.map(r=>r.servedKW),[20,null]);
assert.throws(()=>observeSourceTrace([{...base,at:8}]),/FRAME/);
console.log('PASS optional power: 72 switch/grid/fault/source histories, readback-only farm limits, transfer/return ordering, battery depletion and latched generator conflict');
