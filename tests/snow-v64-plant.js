'use strict';

const assert = require('node:assert/strict');
const {observeDampers, observeP40, observeXS, observeEditorCaps, observeAirLoops, observeRackIntervals, runPlantExercise} =
  require('../runtime/snow-v6/plant-observer');
const sensors = require('../runtime/snow-v6/manual-sensors');
const equalKW = (actual, expected) => assert(Math.abs(actual - expected) < 1e-8, actual + ' != ' + expected);

const flags = ['gas', 'ash', 'powerLost', 'intakeBlocked'];
const nominal = Object.freeze({at: 0, quality: 'SIMULATED', gas: false, ash: false, powerLost: false,
  intakeBlocked: false, intakeClosed: false, returnOpen: true});
let damperCases = 0;
for (let mask = 1; mask < 16; mask++) {
  const d = {...nominal, ...Object.fromEntries(flags.map((f, index) => [f, !!(mask & (1 << index))]))};
  for (const second of [19, 20, 21]) for (const feedback of [false, true, null]) {
    const actual = observeDampers([d, {...d, at: second, intakeClosed: feedback}], second);
    const expected = feedback === true && second <= 20 ? 'TIMELY_CLOSURE_OBSERVED'
      : feedback === false && second >= 20 ? 'VIOLATION_OBSERVED'
      : second < 20 ? 'WAITING_FOR_READBACK' : 'INDETERMINATE';
    assert.equal(actual.episodes.length, 1);
    assert.equal(actual.episodes[0].closure, expected);
    assert.equal(actual.returnDamper, d.powerLost ? 'SPRING_OPEN_OBSERVED' : 'NO_SPRING_DEMAND');
    damperCases++;
  }
}
const ash = {...nominal, ash: true};
assert.equal(observeDampers([ash, {...ash, at: 20}, {...ash, at: 21, intakeClosed: true}], 21)
  .episodes[0].closure, 'VIOLATION_OBSERVED');
assert.equal(observeDampers([{...ash, intakeClosed: true}, {...ash, at: 1}], 1).episodes[0].reopenedDuringDemand, true);
assert.equal(observeDampers([ash, {...ash, at: 2, quality: 'INVALID'}, {...ash, at: 20}], 20)
  .episodes[0].closure, 'INDETERMINATE');
assert.equal(observeDampers([ash, {...ash, at: 100}], 100).episodes[0].closure, 'INDETERMINATE');
assert.equal(observeDampers([ash, {...nominal, at: 1}, {...ash, at: 4}], 4).episodes.length, 2);
assert.equal(observeDampers([{...ash, gas: undefined}], 61).springDemand, null);
assert.throws(() => observeDampers([ash, ash], 0), /ORDER/);
assert.throws(() => observeDampers([{...ash, at: 20}], 10), /ORDER/);
console.log('PASS W17: ' + damperCases + ' deadline/trigger/readback cases, independent return spring, gaps, reopen and history');

const p = Object.freeze({at: 0, quality: 'SIMULATED', liquidHeatKW: 213, roomHeatKW: 42, farmCduRunning: true,
  trimCduRunning: true, farmPumpRunning: true, farmAreaM2: 1000, lossWPerM2K: 9, setpointC: 20,
  ambientC: 6, pipeLengthM: 150, backupAvailableKW: 150, glycolPumps: 2, hydronicPowered: true,
  dryFansRunning: true, dryReturnC: 35, dryCapacityKW: 245, rawCoolerOutletC: 15,
  ircsAvailable: 3, fireHvacStop: false, roomC: 25, tcsC: 45});
const toggles = [false, true];
let balances = 0;
for (const farm of toggles) for (const trim of toggles) for (const circulate of toggles)
for (const power of toggles) for (const g of [0, 1, 2]) for (const fans of toggles)
for (const ircs of [0, 1, 2, 3]) for (const fire of toggles) for (const ambient of [-20, 6, 27, 35, 40]) {
  const f = {...p, farmCduRunning: farm, trimCduRunning: trim, farmPumpRunning: circulate, hydronicPowered: power,
    glycolPumps: g, dryFansRunning: fans, ircsAvailable: ircs, fireHvacStop: fire, ambientC: ambient};
  const b = observeP40(f, 0).balance;
  equalKW(b.cropKW + b.pipeLossKW + b.trimRejectedKW + b.unremovedLiquidKW, p.liquidHeatKW);
  equalKW(b.airRejectedKW + b.unremovedRoomKW, p.roomHeatKW);
  equalKW(b.cropKW + b.backupKW + b.unmetFarmKW, 9 * Math.max(0, 20 - ambient));
  equalKW(b.dryRejectedKW, b.trimRejectedKW + b.airRejectedKW);
  assert(b.dryRejectedKW <= p.dryCapacityKW);
  for (const [k,v] of Object.entries(b)) if (k.endsWith('KW')) assert(v >= 0);
  assert.equal(b.tcsPumping, farm || trim);
  assert.equal(b.holdStagedRestart, !power || g === 0 || fire || ircs === 0);
  if (!farm || !circulate) assert.equal(b.offeredKW, 0);
  if (!trim) assert.equal(b.trimRejectedKW, 0);
  if (!power || g === 0 || !fans || ambient >= p.dryReturnC) assert.equal(b.dryRejectedKW, 0);
  if (b.glycolFlow) assert(b.mixedSupplyC >= Math.max(ambient, 20));
  else assert.equal(b.mixedSupplyC, null);
  balances++;
}
const normal = observeP40(p, 0);
assert.deepEqual([normal.balance.demandKW, normal.balance.cropKW, normal.balance.pipeLossKW], [126,126,2.25]);
assert.equal(normal.balance.heldByCentral, undefined);
assert.equal(observeP40({...p, ambientC: -20}, 0).balance.unmetFarmKW, 0);
const summer = observeP40({...p, ambientC: 27, farmPumpRunning: false}, 0).balance;
assert.equal(summer.cropKW, 0);
assert.equal(summer.offeredKW, 0);
assert.equal(observeP40({...p, ambientC: 27}, 0).balance.offeredKW, 2.25);
const noFarm = observeP40({...p, farmCduRunning: false, dryCapacityKW: 255}, 0).balance;
assert.deepEqual([noFarm.cropKW,noFarm.trimRejectedKW,noFarm.unremovedLiquidKW], [0,213,0]);
const noTrim = observeP40({...p, trimCduRunning: false}, 0).balance;
assert(noTrim.unremovedLiquidKW > 0 && noTrim.tcsPumping);
assert.equal(observeP40({...p, farmCduRunning: false, trimCduRunning: false}, 0).balance.unremovedLiquidKW, 213);
for (const k of Object.keys(p).filter(k=>!['quality','at','tcsC'].includes(k))) {
  assert.equal(observeP40({...p, [k]: null}, 0).balance, null);
}
assert.equal(observeP40({...p, roomC: 33, dryCapacityKW: NaN}, 0).envelope.roomAlarmPriority, 1);
assert.equal(observeP40({...p, quality: 'INVALID'}, 0).balance, null);
assert.equal(observeP40(p, 61).quality, 'STALE');
assert.equal(observeP40({...p, at: 99}, 0).quality, 'INVALID_TIME');
for (const [roomC, priority, throttle, shutdown] of [[29,0,false,false],[29.1,2,false,false],[32,2,false,false],
  [32.1,1,false,false],[40,1,false,false],[40.1,1,true,false],[45,1,true,false],[45.1,1,true,true]]) {
  const e=observeP40({...p,roomC},0).envelope;
  assert.deepEqual([e.roomAlarmPriority,e.reference.room.localThrottleRange,e.reference.room.localShutdownRange],
    [priority,throttle,shutdown]);
}
console.log('PASS W19/W20/W21/W23: ' + balances + ' energy, availability, ambient, cooling, backup and fire cases');

const x = Object.freeze({at: 0, quality: 'SIMULATED', gapMm: 900, centred: true, enclosed: false, independentSupply: true,
  extractorPowered: true, extractorRunning: true, exhaustFlowM3h: 3000, exhaustC: 30,
  intakeC: 18, exhaustHeatKW: 20, demandKW: 2, requestedFlowM3h: 500});
let captures = 0;
for (const flow of [0, 50, 2000, 4000]) for (const temp of [10, 20, 30]) for (const run of toggles)
for(const power of toggles) for(const demand of [0, 0.1, 500]) {
  const c=observeXS({...x,requestedFlowM3h:flow,exhaustC:temp,extractorRunning:run,extractorPowered:power,demandKW:demand},0).capture;
  assert(c.flowM3h <= 2000 && c.flowM3h <= x.exhaustFlowM3h);
  assert(c.deliveredKW >= 0 && c.deliveredKW <= Math.min(demand,x.exhaustHeatKW));
  if(!power || !run || temp <= 20) assert.equal(c.deliveredKW,0);
  equalKW(c.deliveredKW+c.unmetKW,demand);
  equalKW(c.deliveredKW+c.remainingExhaustKW,x.exhaustHeatKW);
  captures++;
}
for(const bad of [{gapMm:899},{gapMm:901},{enclosed:true},{independentSupply:false},{centred:false},{exhaustC:Infinity}])
  assert.equal(observeXS({...x,...bad},0).capture,null);
assert.equal(observeXS({...x,exhaustHeatKW:0},0).capture.captureShare,null);
assert.equal(observeXS(x,61).quality,'STALE');
console.log('PASS W24: ' + captures + ' XS capture/independent extractor cases, geometry and unknown evidence');

const off = {start: 0, end: 10, quality: 'SIMULATED', busy: true, tcsPumpAvailable: true,
  rackValvesOpen: false, roomC: 25, tcsC: 45};
const dry = observeRackIntervals([off, {...off, start: 10, end: 11}, {...off, start: 11, end: 15, rackValvesOpen: true}]);
assert.deepEqual(dry.map(row => row.modeledTrip), [false, true, true]);
assert.equal(observeRackIntervals([off, {...off, start: 11, end: 12}])[1].editorDryTrip, false);
assert.equal(observeRackIntervals([{...off, quality: 'STALE'}, {...off, start: 10, end: 11}])[1].editorDryTrip, false);
const tie = observeRackIntervals([{...off, tcsC: 60}])[0];
assert(tie.manualCoolantShutdownRange && !tie.editorThermalTrip);
assert.equal(observeRackIntervals([{...off, tcsC: 60.01}])[0].editorThermalTrip, true);
assert.equal(observeRackIntervals([{...off, busy: false, end: 20}])[0].editorDryTrip, false);
assert.throws(() => observeRackIntervals([off, {...off, start: 9}]), /ORDER/);

const point={at:0, quality:'SIMULATED', roomC:30, tcsC:45, tcsFlow:true, hasServers:true};
const cap=(samples, now=samples.at(-1).at)=>observeEditorCaps(samples.map(s=>({...point,...s})),now);
for(const [roomC,tcsC,period] of [[29.1,50,30],[32,53,30],[32.01,45,15],[29,53.01,15]]) {
  const h=cap([0,period-1,period].map(at=>({at,roomC,tcsC}))).history;
  [11.67*0.85,11.67*0.85,11.67*0.85**2].forEach((w,i)=>equalKW(h[i].lastObservedCapKW,w));
}
assert.equal(cap([{at:0,roomC:29,tcsC:50}]).editorReferenceKW,null);
const cold={roomC:27,tcsC:47};
const r=cap([{at:0},{...cold,at:59},{...cold,at:60},{...cold,at:120}]).history;
equalKW(r[0].lastObservedCapKW,r[1].lastObservedCapKW);
equalKW(r[2].lastObservedCapKW,11.67*0.85*1.1); assert.equal(r[3].lastObservedCapKW,null);
for(const override of [{roomC:27.5},{tcsC:48},{quality:'STALE'},{tcsFlow:false},{roomC:null}])
  equalKW(cap([{at:0},{at:60,...cold,...override}]).history[1].lastObservedCapKW,11.67*0.85);
const floor=cap(Array.from({length:40},(_,i)=>({at:i*15, roomC:35})));
assert.equal(floor.editorReferenceKW,2);
assert.equal(cap([{at:0}],61).known,false);
assert.equal(cap([{at:0},{at:1,hasServers:false}]).editorReferenceKW,null);
assert.throws(()=>cap([{at:5},{at:4}]),/ORDER/);
const frame=(values)=>sensors.capture(sensors.initial(), {at:0,observedAt:0,quality:'SIMULATED',
  readings:Object.entries(values).map(([tag,value])=>({tag,value,unit:sensors.TAGS[tag].unit}))});
const inputs={'TT-111':13,'TT-112':15,'TT-113':14,'TT-101':1,'MT-101':95,'TT-131':9.99,'PDT-111':2};
const opts={fansAvailable:2,serverAirDemandM3h:23000,clearAirPath:true};
const loop=(values,options=opts,at=0)=>observeAirLoops(frame(values),at,options);
assert.equal(loop(inputs).editorMixingErrorK,3);
assert.equal(loop({...inputs,'TT-131':10}).heaterDemandReference,false);
assert.equal(loop(inputs).heaterDemandReference,true);
assert.equal(loop({...inputs,'TT-101':2}).stormWeatherReference,false);
assert.equal(loop({...inputs,'MT-101':90}).stormWeatherReference,false);
assert.equal(loop(inputs).stormWeatherReference,true);
assert.equal(loop({...inputs,'TT-112':null}).coldestInletC,null);
assert.equal(loop({...inputs,'PDT-111':null}).unobstructedEditorFanFraction,null);
assert.equal(loop(inputs,{...opts,fansAvailable:1}).unobstructedEditorFanFraction,1);
equalKW(loop(inputs,{...opts,serverAirDemandM3h:40000}).unobstructedEditorFanFraction,26000/29139);
assert.equal(loop(inputs,{...opts,clearAirPath:false}).unobstructedEditorFanFraction,null);
assert.equal(loop(inputs,opts,61).heaterDemandReference,null);
assert.equal(runPlantExercise().phases.farmFirst.balance.cropKW,126);
console.log('PASS P40 editor cap intervals, floor and recovery; XS tag freshness, fault and boundary checks; synthetic only');
