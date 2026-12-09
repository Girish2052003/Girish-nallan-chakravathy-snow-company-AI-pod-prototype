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
assert.equal(farmCapacity({siteLimitConfirmed:false}),null);
const board={siteLimitConfirmed:true,spareA:315,lineVoltageV:400,powerFactor:0.8,transformerKVA:400,otherFarmKW:300};
assert.equal(farmCapacity(board),20);
const farm=observeSourceTrace([{...base,at:0,farmBoard:board},{...base,at:1,farmBoard:{siteLimitConfirmed:false}}]).readings;
assert.deepEqual(farm.map(r=>r.servedKW),[20,null]);
assert.throws(()=>observeSourceTrace([{...base,at:8}]),/FRAME/);
console.log('PASS optional power: 72 switch/grid/fault/source histories, readback-only farm limits, transfer/return ordering, battery depletion and latched generator conflict');
