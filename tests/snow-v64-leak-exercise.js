'use strict';

const assert=require('node:assert/strict');
const {observeLeakIntervals,runLeakExercise}=require('../runtime/snow-v6/leak-exercise');
const {runPlantExercise}=require('../runtime/snow-v6/plant-observer');
const ids=['R2','R3','R4','R5','R6','R7','R8'];
const frame=(leaks,closed)=>({start:0,end:60,pumpsAvailable:true,panelPowered:true,racks:ids.map((id,i)=>({
  id,leak:!!(leaks&(1<<i)),dropsOpen:!(closed&(1<<i)),cableConnected:true,runningServers:3}))});
const count=n=>n.toString(2).split('1').length-1;
for(let leaks=0;leaks<128;leaks++)for(let closed=0;closed<128;closed++) {
  const s=observeLeakIntervals([frame(leaks,closed)]).samples[0];
  assert.deepEqual(s.lostLitres,[3*count(leaks&~closed),3*count(leaks&~closed)]);
  assert.equal(s.runningWithoutCoolant,3*count(closed));
  assert.equal(s.panelIndication,leaks?'ACTIVE':'CLEAR');
}
const {isolated,prolonged}=runLeakExercise();
assert.deepEqual(isolated.samples.map(s=>s.lostLitres[0]),[3,6,5,0]);
assert.deepEqual(isolated.samples.map(s=>s.panelIndication),['ACTIVE','UNKNOWN','ACTIVE','CLEAR']);
assert.deepEqual(isolated.samples[2].coolingLost,['R4']);
assert.equal(isolated.samples[2].runningWithoutCoolant,0);
assert.deepEqual(prolonged.samples.map(s=>s.reservoirLow),[false,true]);
assert.equal(prolonged.samples[1].runningWithoutCoolant,21);
assert.deepEqual(runPlantExercise().phases.leakMargin.prolonged,prolonged);
const f=frame(1,0);f.racks[0].cableConnected=false;
assert.equal(observeLeakIntervals([f]).samples[0].panelIndication,'UNKNOWN');
f.racks[1].leak=true;
assert.equal(observeLeakIntervals([f]).samples[0].panelIndication,'ACTIVE');
const d=frame(1,0); d.racks[0].id='R8';
assert.throws(()=>observeLeakIntervals([d]),/RACK/);
assert.throws(()=>observeLeakIntervals([frame(0,0),frame(1,0)]),/TIMELINE/);
const blind=frame(1,0);blind.racks[1].dropsOpen=null;const pending=observeLeakIntervals([blind]).samples[0];
assert.deepEqual(pending.coolingUnknown,['R3']);assert.equal(pending.runningWithUncertainCoolant,3);
console.log('PASS 16,384 P40 leak/isolation masks; panel blindness, strict reservoir boundary, rack-local loss, open/duplicate timeline rejection and bounded simulated refill');
