'use strict';

const assert=require('node:assert/strict');
const {synchronizedPower,serviceBranch,heaterBranch,mixing,mixingPI,transfer,xsServiceExercise}=require('../runtime/snow-v6/xs-service');
const ref=require('../runtime/snow-v6/xs-service-reference.json');
const d=ref.observations;
const close=(a,b,t=1e-6)=>assert.ok(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=t, a+' vs '+b);
assert.equal(ref.scope,'PUBLIC_EDITOR_SIMULATION_ONLY');
assert.equal(ref.browserExternalRequests,0);
const x=xsServiceExercise();
const jobStart=d.jobStart.meterKW-d.jobOff.meterKW;
assert(jobStart>100);assert.equal(d.jobStart.at-d.jobOff.at,1);
for(const s of d.sync){
  const load=synchronizedPower(s.at-0.25,s.at);
  close(load.itKW,s.itKW);assert.deepEqual(s.perServerKW,Array(9).fill(load.perServerKW));
}
assert(d.sync[0].meterKW-d.sync[4].meterKW>60);
close(synchronizedPower(4,64).itKW,d.syncMean.itKW);
close(synchronizedPower(.75,1.25).perServerKW,10.725);
close(synchronizedPower(1,2,0).itKW,0);
for(const b of [[-1,0],[0,Infinity],[1,1],[2,1,9],[0,1,10]])assert.equal(synchronizedPower(...b),null);
assert.deepEqual(x.restart.map(a=>a.running),[0,1,1,2,2,3,9]);

const branch={feederLive:true,links:Array(6).fill(true)};
function compareBranch(inputs,want){
  const actual=serviceBranch({...branch,...inputs});
  assert.deepEqual(actual.lights,want.lights);assert.deepEqual(actual.sockets,want.sockets);
  assert.equal(actual.residualProtectionTripped,want.residualProtectionTripped);
  assert.equal(actual.pendingLeakOnEnergizedTool,want.danger);
  return actual;
}
compareBranch({},d.service.intact);
compareBranch({links:[true,true,false,true,true,true]},d.service.openChain);
compareBranch({toolKW:2,leakMA:40},d.service.leak);
compareBranch({toolKW:2,leakMA:40,rcdMA:0},d.service.withoutResidualProtection);
assert.equal(serviceBranch({...branch,toolKW:2}).toolKW,d.service.toolKW);
for(const [leak,want] of [[29.999,false],[30,true],[40,true],[null,null]])assert.equal(
  serviceBranch({...branch,leakMA:leak}).residualProtectionTripped,want);
assert.equal(serviceBranch({...branch,toolKW:2,links:[true,true,null,true,true,true]}).toolKW,null);
assert.equal(serviceBranch({...branch,alreadyTripped:true,leakMA:0}).toolKW,0);
assert.equal(serviceBranch({...branch,links:[false,null,true,true,true,true]}).lights.every(v=>v===false),true);
assert.equal(serviceBranch(branch).tripTimeMeasuredMs,null);assert.equal(serviceBranch(branch).measuredLux,null);

const heater={selector:'auto',feederLive:true,connected:true,bmsOnline:true,fire:false,ash:false,storm:false,ice:0,blocked:false};
for(const [key,changes] of Object.entries({mild:{},first:{storm:true},second:{storm:true,ice:.35},
  third:{storm:true,ice:.55},noFeeder:{storm:true,feederLive:false},openWire:{storm:true,connected:false},
  fire:{storm:true,selector:'hand',fire:true}})){
  const actual=heaterBranch({...heater,...changes});close(actual.elementKW,d.heater[key].elementKW);
  assert.equal(actual.stages,d.heater[key].stages);assert.equal(actual.installedRatingKW,null);
}
assert(d.heater.fire.fireSignal);
for(const [ice,stages] of [[.15,0],[.1501,1],[.3,1],[.3001,2],[.5,2],[.5001,3],[null,null]])
  assert.equal(heaterBranch({...heater,ice}).stages,stages);
assert.equal(heaterBranch({...heater,storm:true,bmsOnline:null}).stages,null);
assert.equal(heaterBranch({...heater,selector:'off',fire:null,ice:null}).stages,0);
assert.equal(heaterBranch({...heater,storm:true,blocked:true,ash:true}).stages,0);
assert.equal(heaterBranch({...heater,storm:false,blocked:true}).stages,3);
const off=d.heater.disabled;
assert(off.every(f=>f.elementKW===0&&f.stages===0));assert(off[0].pdtPa<60);
assert(off.some(f=>f.pdtPa>145&&!f.blocked));assert(off.at(-1).blocked);
assert(off.at(-1).pdtPa<40); // latched even after the model closes the intake

for(const season of ['mild','winter','summer','heat'])for(const f of d.air[season]){
  const m=mixing({outsideC:f.outsideC,returnC:f.exhaustC,outsideFraction:f.outsideFraction});
  // The editor advances exhaust temperature after it records this mixing step.
  close(m.mixedC,f.mixedC,season==='heat'?.1:.001);
}
const winter=d.air.winter.at(-1);
const bound=mixing({outsideC:-20,returnC:winter.exhaustC,outsideFraction:1});
assert(bound.maxOutsideFraction>.30&&bound.maxOutsideFraction<.32);
assert(winter.outsideFraction<bound.maxOutsideFraction);close(winter.inletC,16,.01);
assert.equal(mixing({outsideC:-20,returnC:10,outsideFraction:.9}).minimumFeasible,false);
assert.equal(mixing({outsideC:15,returnC:15,outsideFraction:.9}).maxOutsideFraction,1);
assert.equal(mixing({outsideC:-20,returnC:null,outsideFraction:.9}).mixedC,null);
assert.equal(mixing({outsideC:-20,returnC:30,outsideFraction:1.01}).mixedC,null);
assert(d.air.heat.some(f=>f.exhaustC>=40&&f.exhaustC<50));
assert(winter.exhaustC<40);
for(const sample of x.pi){
  // The local integral uses just the first and last readings, whereas the
  // source advances its air temperature within the step.
  close(sample.expected.integral,sample.afterIntegral,.001);
  close(sample.expected.returnDemand,sample.returnDemand,.005);
}
assert.deepEqual(x.pi.slice(-2).map(r=>r.expected.returnDemand),[1,0]);
assert.equal(mixingPI({initialIntegral:0.4,startInletC:16,endInletC:null,seconds:1}).returnDemand,null);
assert.equal(mixingPI({initialIntegral:0.4,startInletC:16,endInletC:16,seconds:60}).returnDemand,null);
const front=d.air.coolingWeather,first=front[0],last=front.at(-1);
assert(last.intakeOpening<first.intakeOpening&&last.returnOpening>first.returnOpening);
assert(front.some(t=>t.inletC<15));assert(last.inletC>15&&last.inletC<16.1);
for(const initialRoomC of [6,35]){
  const [flowing,cut]=d.transfer.filter(r=>r.initialRoomC===initialRoomC).map(r=>r.after);
  const heat=transfer({running:flowing.transferRunning,aisleC:flowing.inletC,roomC:initialRoomC});
  const stopped=transfer({running:cut.transferRunning,aisleC:cut.inletC,roomC:initialRoomC});
  assert.equal(heat.transferM3h,300);assert.equal(stopped.forcedHeatToRoomKW,0);
  assert.equal(Math.sign(heat.forcedHeatToRoomKW),Math.sign(flowing.powerRoomC-cut.powerRoomC));
}
assert.equal(transfer({running:null,roomC:15,aisleC:20}).forcedHeatToRoomKW,null);
assert.equal(transfer({running:true,roomC:null,aisleC:20}).forcedHeatToRoomKW,null);
assert.equal(x.fieldAccepted,false);assert.equal(x.physicalWrites,0);
console.log('PASS XS ancillary and synchronized load observations against the pinned public editor: 9 synchronized servers, exact interval averages, PM-01 steps and restart spacing, service/RCD/battens, heater stages and inhibition, winter mixing and thermal transfer');
