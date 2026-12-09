'use strict';
const assert = require('node:assert/strict');
const {inspectFieldFaults,fieldDiagnosticDemo} = require('../runtime/snow-v6/field-diagnostics');
const frame = (points,at=0) => ({quality:'SIMULATED',at,asset:'XS-1',configuration:'BOARD-A',profile:'XS',points});
const inspect = (...points) => inspectFieldFaults(points.map((p,i) => frame(p,5*i)),5*(points.length-1));
const row = (report,n,side='') => report.rows.find(r => r.row === n && r.symptom.endsWith(side));
const supported = r => r.hypotheses.filter(h => h.state === 'SUPPORTED').map(h => h.location);
const check = (report,n,expected,side) => assert.deepEqual(supported(row(report,n,side)),expected);
const dark = {busbar:false,buswayA:false,buswayB:false};
const distribution = {generationOnline:true,substationClosed:true,substationOutput:true,rmuClosed:true,
  rmuOutput:true,fuseClosed:true,fuseOutput:true,q0Closed:true};
const paths = [
  ['generation','generationOnline'],['substation feeder','substationClosed'],['RMU','rmuClosed'],
  ['fuse-switch','fuseClosed'],['Q0 incomer','q0Closed']
];
for (const [name,point] of paths) {
  const test = inspect({...dark,...distribution,[point]:false});
  check(test,2,[name]);
  assert.equal(row(test,2).result,'SUPPORTED_HYPOTHESIS');
}
assert.equal(row(inspect({...dark,...distribution}),2).result,'CAUSE_UNRESOLVED');
assert.equal(row(inspect({...dark,buswayA:true}),2).result,'SYMPTOM_ABSENT');
for (const side of ['A','B']) {
  const other = side==='A'?'B':'A';
  const p = {busbar:true,[`busway${side}`]:false,[`q${side}Closed`]:true,[`q${side}Output`]:true,
    [`cable${side}Output`]:true,[`endFeed${side}Connected`]:true};
  const affected = `${side} unavailable`;
  check(inspect({...p,[`q${side}Closed`]:false,[`q${side}Output`]:false,[`cable${side}Output`]:false}),3,[`Q-${side}`],affected);
  check(inspect({...p,[`cable${side}Output`]:false}),3,[`feeder cable ${side}`],affected);
  check(inspect({...p,[`endFeed${side}Connected`]:false}),3,[`end-feed ${side}`],affected);
  assert.equal(row(inspect({...p,busbar:false}),3,affected).result,'SYMPTOM_ABSENT');
  assert.equal(row(inspect(p),3,`${other} unavailable`).result,'SYMPTOM_UNKNOWN');
  const s = {[`server${side}`]:false,[`server${other}`]:true,[`busway${side}`]:true,
    [`tap${side}Closed`]:true,[`tap${side}Output`]:true,[`pdu${side}Input`]:true,[`pdu${side}Output`]:true,[`cord${side}Connected`]:true};
  check(inspect({...s,[`tap${side}Closed`]:false,[`tap${side}Output`]:false}),4,[`tap-off breaker ${side}`],side);
  check(inspect({...s,[`pdu${side}Input`]:false}),4,[`PDU input ${side}`],side);
  check(inspect({...s,[`cord${side}Connected`]:false}),4,[`server cord ${side}`],side);
  check(inspect({...s,[`busway${side}`]:false}),4,[`upstream busway ${side}`],side);
  assert.equal(row(inspect({...s,[`server${other}`]:false}),4,side).result,'SYMPTOM_ABSENT');
}
const t = {serverA:true,serverB:false,buswayA:true,buswayB:false,capEnabled:true,bmsToServer:true,managementSwitchOnline:true,bmsLanConnected:true};
const repeated = overrides => inspect({...t,tapTripCount:4},{...t,tapTripCount:5},{...t,tapTripCount:6,...overrides});
check(repeated({capEnabled:false}),5,['single feed with capping disabled']);
assert.equal(row(repeated({buswayB:true,capEnabled:false}),5).result,'CAUSE_UNRESOLVED');
check(repeated({bmsToServer:false,managementSwitchOnline:false}),5,['R1-MGMT management path']);
check(repeated({bmsToServer:false,bmsLanConnected:false}),5,['BMS-01 LAN path']);
assert.equal(row(repeated({bmsToServer:false,bmsLanConnected:false,managementSwitchOnline:false}),5).result,'MULTIPLE_SUPPORTED');
assert.equal(row(repeated({bmsToServer:false}),5).result,'CAUSE_UNRESOLVED');
assert.equal(row(inspect({tapTripCount:5},{tapTripCount:6}),5).result,'SYMPTOM_ABSENT');
assert.equal(row(inspect({tapTripCount:5},{tapTripCount:0}),5).result,'SYMPTOM_UNKNOWN');
assert.equal(row(inspect({tapTripCount:3},{},{tapTripCount:5}),5).result,'SYMPTOM_UNKNOWN');
const stationary = {fanPowered:true,fanTurning:false};
check(inspect({...stationary,bmsSpeedOutput:true,fanSpeedInput:false,fanSignalConnected:false}),6,['BMS fan-speed wire']);
check(inspect({...stationary,bmsSpeedOutput:false,fanSpeedInput:false}),6,['BMS fan-speed source']);
check(inspect({...stationary,fanSpeedInput:true}),6,['fan response with signal present']);
assert.equal(row(inspect(stationary),6).result,'CAUSE_UNRESOLVED');
assert.equal(row(inspect({...stationary,fanPowered:false}),6).result,'SYMPTOM_ABSENT');
const warm = overrides => inspect({rackInletC:26},{rackInletC:26.5,fanTurning:true,damper24V:true,
  damperTracksDemand:true,mixSensorsConsistent:true,...overrides});
for (const [point,label] of [['fanTurning','supply fan response'],['damper24V','DB-F damper supply'],
  ['damperTracksDemand','damper response'],['mixSensorsConsistent','mixing sensor readbacks']])
  check(warm({[point]:false}),7,[label]);
assert.equal(row(warm({rackInletC:26}),7).result,'SYMPTOM_ABSENT');
assert.equal(row(warm({rackInletC:999}),7).result,'SYMPTOM_UNKNOWN');
check(inspect({rcdTripped:true,toolLeakObserved:true,cableLeakObserved:false}),8,['tool residual-current evidence']);
check(inspect({rcdTripped:true,toolLeakObserved:false,cableLeakObserved:true}),8,['cable residual-current evidence']);
assert.equal(row(inspect({rcdTripped:true}),8).result,'CAUSE_UNRESOLVED');
const epo = {epoInitiated:true,responseCaptureComplete:true,q0Tripped:true,upsRpoActive:true,
  epoSTSignal:true,epoRpoSignal:true,q0STSignal:true,upsRpoSignal:true};
assert.equal(row(inspect(epo),9).result,'SYMPTOM_ABSENT');
check(inspect({...epo,q0Tripped:false,q0STSignal:false}),9,['Q0 shunt-trip signal path']);
check(inspect({...epo,upsRpoActive:false,upsRpoSignal:false}),9,['UPS RPO signal path']);
check(inspect({...epo,q0Tripped:false,upsRpoActive:false}),9,['Q0 response with ST received','UPS response with RPO received']);
assert.equal(row(inspect({...epo,q0Tripped:false,responseCaptureComplete:null}),9).result,'SYMPTOM_UNKNOWN');
assert.equal(row(inspect({...epo,q0Tripped:null,upsRpoActive:null}),9).result,'SYMPTOM_UNKNOWN');
const sensors = [{id:'INTAKE',connected:false,visible:false},{id:'RACK',connected:false,visible:false}];
const b = {bmsOnline:true,visibleSensorCount:0,inventoryComplete:true,sensorBusOnline:true,sensors};
check(inspect(b),10,['individual sensor bus connections']);
check(inspect({...b,sensorBusOnline:false}),10,['shared BMS sensor bus']);
check(inspect({...b,sensors:[{...sensors[0],visible:true}]}),10,['contradictory sensor inventory']);
for (const overrides of [{inventoryComplete:false},{sensors:[]},{sensors:[sensors[0],sensors[0]]},{sensors:[{...sensors[0],connected:null}]}])
  assert.equal(row(inspect({...b,...overrides}),10).result,'CAUSE_UNRESOLVED');
assert.equal(row(inspect({...b,bmsOnline:false}),10).result,'SYMPTOM_ABSENT');
assert.equal(row(inspect({...b,visibleSensorCount:1}),10).result,'SYMPTOM_ABSENT');
assert.deepEqual(inspect(b).sensorWires,sensors);
check(inspect({earthingTT:true,starMetBondObserved:false}),11,['TX-01 star-to-MET bond']);
check(inspect({earthingTT:true,starMetBondObserved:true}),11,['conflicting TT and bond observations']);
const data = frame({...dark,...distribution});
for (const report of [inspectFieldFaults([data],61),inspect({}),inspectFieldFaults([{...data,quality:'GOOD'}],0)])
  assert(report.rows.every(r => r.result === 'SYMPTOM_UNKNOWN' && !r.hypotheses.length));
const sample = (value,at,quality='SIMULATED') => ({value,at,quality});
for (const signal of [sample(false,0),sample(false,62),sample(false,61,'SUSPECT'),sample('false',61)])
  assert.equal(row(inspectFieldFaults([frame({...dark,busbar:signal},61)],61),2).result,'SYMPTOM_UNKNOWN');
assert.equal(row(inspect({rackInletC:sample(23,0)},{rackInletC:sample(26,0)}),7).result,'SYMPTOM_UNKNOWN');
assert.equal(row(inspectFieldFaults([frame({rackInletC:23}),frame({rackInletC:26},61)],61),7).result,'SYMPTOM_UNKNOWN');
for (const change of [{asset:'OTHER'},{configuration:'BOARD-B'},{at:0},{at:4},{profile:'P40'}])
  assert.throws(() => inspectFieldFaults([frame({},1),{...frame({},2),...change}],3),/DIAGNOSTIC_FRAME/);
assert.throws(() => inspectFieldFaults([],0),/DIAGNOSTIC_TRACE/);
const report = fieldDiagnosticDemo();
assert.equal(report.physicalWrites,0);
assert.equal(report.fieldDiagnosisCertified,false);
assert.deepEqual([...new Set(report.rows.map(r => r.row))].sort((a,b) => a-b),[2,3,4,5,6,7,8,9,10,11]);
assert.equal(row(report,3,'A unavailable').hypotheses.find(h => h.location==='feeder cable A').readbacks[0].observed,true);
assert.equal(row(report,7).result,'SUPPORTED_WITH_OPEN_ALTERNATIVES');
console.log('PASS field-faults table rows 2–11, both feeds, all published fault locations, multiple/contradictory causes, stale/partial fixtures, independent endpoints and coherent histories');
