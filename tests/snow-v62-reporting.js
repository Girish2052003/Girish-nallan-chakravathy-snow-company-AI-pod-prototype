'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {alarmHeader,createAlarmReporter,fromMeterReceipt,powerWindow,pue}=require('../runtime/snow-v6/reporting');
const model=require('../runtime/snow-v6/model');
const near=(actual,expected)=>assert(Math.abs(actual-expected)<=Math.max(1,Math.abs(expected))*1e-12,`${actual} != ${expected}`);
const A='a'.repeat(64),B='b'.repeat(64);
const history=[{version:1,hash:A,activeAt:0}];
const boundary={pod:'XS-01',device:'PM-01',kind:'FACILITY_TOTAL',unit:'kW'};
const view=(at,alarms=[],extra={})=>({pod:'XS-01',profile:'XS',at,alarms,alarmUnknown:[],alarmUnclassified:null,...extra});
const alarm=(id,priority,extra={})=>({id,priority,status:'ACTIVE',basis:'OBSERVATION_DERIVED',...extra});
const sample=(at,value,extra={})=>({pod:'XS-01',device:'PM-01',sampleId:'capture-'+at,unit:'kW',quality:'SIMULATED',
  observedAt:at,receivedAt:at,value,configVersion:1,configHash:A,...extra});
const window=(samples,extra={})=>powerWindow({boundary,samples,configurations:history,from:0,to:10,asOf:10,maxHoldS:20,...extra});
const itWindow=(power,extra={})=>window([sample(0,power,{device:'IT-NETWORK-FIXTURE'})],{
  boundary:{...boundary,device:'IT-NETWORK-FIXTURE',kind:'IT_NETWORK'},...extra});

test('W25 header and every priority carry the manual text and shape from the same alarm list',()=>{
  const rows=[alarm('cellular',3),alarm('ups-initial',2),alarm('grid-lost',1)];
  const header=alarmHeader(view(1,rows));
  assert.equal(header.status,'Fault');assert.deepEqual(header.counts,{P1:1,P2:1,P3:1});
  assert.deepEqual(header.alarms.map(a=>[a.priority,a.symbol.shape,a.symbol.colour,a.symbol.number]),[
    [1,'square','red',1],[2,'triangle','amber',2],[3,'circle','grey',3]
  ]);
  assert(header.alarms.every(a=>a.priorityText.includes('P'+a.priority)));
  assert.equal(alarmHeader(view(1,[rows[1]])).status,'Degraded');
  assert.equal(alarmHeader(view(1,[rows[0]])).status,'Normal');
  assert.equal(alarmHeader(view(1)).status,'Normal');
  assert.equal(header.mode,'SIMULATION_ONLY');
});

test('unknown or unclassified evidence and retained local holds cannot display Normal',()=>{
  const missing=view(1,[],{alarmUnknown:[{id:'grid-lost',priority:1,status:'UNKNOWN'}]});
  assert.equal(alarmHeader(missing).status,'Unknown');assert(alarmHeader(missing).uncertain);
  assert.equal(alarmHeader(view(1),{quality:'STALE'}).status,'Unknown');
  assert.equal(alarmHeader(view(1,[alarm('grid-lost',1)]),{quality:'STALE'}).status,'Fault');
  assert(alarmHeader(view(1,[alarm('grid-lost',1)]),{quality:'STALE'}).uncertain);
  assert.equal(alarmHeader(view(1,[],{observationHoldLatched:true})).status,'Degraded');
  assert.equal(alarmHeader(view(1,[],{alarmUnclassified:{id:'leak-detected',status:'ACTIVE',priority:null}})).status,'Degraded');
  const activeUncertain=alarmHeader(view(1,[alarm('pcp-unavailable',2)],{
    alarmUnclassified:{id:'leak-detected',status:'ACTIVE',priority:null,uncertain:true}}));
  assert.equal(activeUncertain.status,'Degraded');assert(activeUncertain.uncertain);
  assert.equal(activeUncertain.unclassified.status,'ACTIVE');
  assert.throws(()=>alarmHeader(view(1,[],{alarmUnclassified:{id:'leak-detected',status:'ACTIVE',priority:null,uncertain:'yes'}})),/REPORT_UNCLASSIFIED/);
});

test('observed model timeline records UPS raised, 120-second escalation and recovery without double counting',()=>{
  const reporter=createAlarmReporter();let s=model.create();
  assert.deepEqual(reporter.observe(model.snapshot(s)).events,[]);
  s=model.step(s,{kind:'grid',up:false,at:1});
  const raised=reporter.observe(model.snapshot(s),{sequence:s.seq});
  assert(raised.events.some(e=>e.id==='ups-battery'&&e.kind==='RAISED'&&e.priorityAfter===2));
  s=model.step(s,{kind:'clock',at:121});
  const escalated=reporter.observe(model.snapshot(s),{sequence:s.seq});
  assert.deepEqual(escalated.events.filter(e=>e.id==='ups-battery').map(e=>[e.kind,e.priorityBefore,e.priorityAfter]),[['ESCALATED',2,1]]);
  s=model.step(s,{kind:'grid',up:true,at:122});
  const cleared=reporter.observe(model.snapshot(s),{sequence:s.seq}).events.find(e=>e.id==='ups-battery');
  assert.equal(cleared.kind,'CLEARED');assert.equal(cleared.symbol.shape,'circle');assert.equal(cleared.symbol.colour,'grey');assert.equal(cleared.priorityAfter,null);
});

test('same-priority fire stage escalation is visible and does not synthesize detector states',()=>{
  const reporter=createAlarmReporter();
  const fire=stage=>alarm('fire-escalation',1,{clauses:['alarm','confirmed','released'].map((id,i)=>({id,status:i<=stage?'ACTIVE':'INACTIVE'}))});
  const first=reporter.observe(view(1,[fire(0)]));assert.equal(first.events[0].kind,'RAISED');
  const next=reporter.observe(view(2,[fire(1)])).events[0];
  assert.equal(next.kind,'ESCALATED');assert.equal(next.priorityBefore,1);assert.equal(next.priorityAfter,1);assert.equal(next.stageAfter,2);
  const released=reporter.observe(view(3,[fire(2)])).events[0];assert.equal(released.kind,'ESCALATED');assert.equal(released.stageAfter,3);
});

test('missing evidence never clears an alarm and JSON restart retains the unresolved condition',()=>{
  let reporter=createAlarmReporter();reporter.observe(view(1,[alarm('inlet-hot',1)]));
  const unknown=reporter.observe(view(2,[],{alarmUnknown:[{id:'inlet-hot',priority:1,status:'UNKNOWN'}]}));
  assert.deepEqual(unknown.events.map(e=>e.kind),['EVIDENCE_LOST']);
  reporter=createAlarmReporter({state:JSON.parse(JSON.stringify(reporter.snapshot()))});
  const stillUnknown=reporter.observe(view(3),{quality:'MISSING'});assert.deepEqual(stillUnknown.events,[]);
  const clear=reporter.observe(view(4));assert.deepEqual(clear.events.map(e=>e.kind),['CLEARED']);
  assert.deepEqual(Object.keys(reporter.snapshot().active),[]);
});

test('partial unknown fire feedback cannot lower a retained stage across duplicates or JSON restart',()=>{
  let reporter=createAlarmReporter();
  const fire=stage=>alarm('fire-escalation',1,{clauses:['alarm','confirmed','released'].map((id,i)=>({id,status:i<=stage?'ACTIVE':'INACTIVE'}))});
  reporter.observe(view(1,[fire(2)]),{sequence:1});
  const partial=view(2,[fire(0)],{alarmUnknown:[{id:'fire-escalation',priority:1,status:'UNKNOWN',partial:true,missing:['gas_released','fire_confirmed']}]});
  const lost=reporter.observe(partial,{sequence:2});
  assert.deepEqual(lost.events.map(e=>e.kind),['EVIDENCE_LOST']);assert(lost.header.uncertain);
  assert.equal(reporter.snapshot().active['fire-escalation'].stage,3);
  assert.equal(reporter.snapshot().active['fire-escalation'].confidence,'UNKNOWN');
  assert(reporter.observe(partial,{sequence:2}).duplicate);
  reporter=createAlarmReporter({state:JSON.parse(JSON.stringify(reporter.snapshot()))});
  assert.deepEqual(reporter.observe({...partial,at:3},{sequence:3}).events,[]);
  assert.equal(reporter.snapshot().active['fire-escalation'].stage,3);
  const complete=reporter.observe(view(4,[fire(0)]),{sequence:4});
  assert.deepEqual(complete.events.map(e=>[e.kind,e.stageBefore,e.stageAfter]),[['DEESCALATED',3,1]]);
  assert.equal(reporter.snapshot().active['fire-escalation'].confidence,'KNOWN');
  assert.equal(reporter.observe(view(5),{sequence:5}).events[0].kind,'CLEARED');
});

test('explicit unknown fire clauses retain uncertainty even when the optional aggregate is omitted',()=>{
  let reporter=createAlarmReporter();
  const fire=states=>alarm('fire-escalation',1,{clauses:['alarm','confirmed','released'].map((id,i)=>({id,status:states[i]}))});
  reporter.observe(view(1,[fire(['ACTIVE','ACTIVE','ACTIVE'])]));
  reporter=createAlarmReporter({state:JSON.parse(JSON.stringify(reporter.snapshot()))});
  const partial=view(2,[fire(['ACTIVE','INACTIVE','UNKNOWN'])]);delete partial.alarmUnknown;
  const lost=reporter.observe(partial);
  assert.deepEqual(lost.events.map(e=>e.kind),['EVIDENCE_LOST']);assert(lost.header.uncertain);
  assert.equal(reporter.snapshot().active['fire-escalation'].stage,3);
  assert.equal(reporter.snapshot().active['fire-escalation'].confidence,'UNKNOWN');
  assert(lost.header.unknown.some(x=>x.id==='fire-escalation'&&x.missingClauses.includes('released')));
  assert.deepEqual(reporter.observe({...partial,at:3}).events,[]);
  const fresh=reporter.observe(view(4,[fire(['ACTIVE','INACTIVE','INACTIVE'])]));
  assert.deepEqual(fresh.events.map(e=>[e.kind,e.stageBefore,e.stageAfter]),[['DEESCALATED',3,1]]);
  assert.equal(fresh.header.uncertain,false);
});

test('independent fresh worsening survives partial unknowns without falsely restoring complete evidence',()=>{
  const reporter=createAlarmReporter();
  const fire=stage=>alarm('fire-escalation',1,{clauses:['alarm','confirmed','released'].map((id,i)=>({id,status:i<=stage?'ACTIVE':'INACTIVE'}))});
  reporter.observe(view(1,[fire(0)]));
  const partial={alarmUnknown:[{id:'fire-escalation',priority:1,status:'UNKNOWN',partial:true,missing:['gas_released']}]};
  const worse=reporter.observe(view(2,[fire(1)],partial));
  assert.deepEqual(worse.events.map(e=>[e.kind,e.stageBefore,e.stageAfter]),[['ESCALATED',1,2]]);
  assert.equal(reporter.snapshot().active['fire-escalation'].confidence,'UNKNOWN');
  assert.deepEqual(reporter.observe(view(3,[fire(1)],partial)).events,[]);
  const restored=reporter.observe(view(4,[fire(1)]));
  assert.deepEqual(restored.events.map(e=>e.kind),['EVIDENCE_RESTORED']);
  assert.equal(reporter.snapshot().active['fire-escalation'].confidence,'KNOWN');
});

test('stale snapshots cannot lower saved alarm severity; restored fresh evidence remains explicit',()=>{
  const reporter=createAlarmReporter();reporter.observe(view(1,[alarm('ups-prolonged',1)]));
  reporter.observe(view(2,[alarm('ups-initial',2)]),{quality:'STALE'});
  assert.equal(reporter.snapshot().active['ups-battery'].priority,1);
  const restored=reporter.observe(view(3,[alarm('ups-prolonged',1)]));
  assert.equal(restored.events[0].kind,'EVIDENCE_RESTORED');
});

test('same snapshot retry is idempotent and clock, identity, sequence and same-time conflicts reject atomically',()=>{
  const reporter=createAlarmReporter(),first=view(5,[alarm('branch-trip',2)]);
  reporter.observe(first,{sequence:1});const saved=JSON.stringify(reporter.snapshot());
  assert(reporter.observe(first,{sequence:1}).duplicate);
  assert.throws(()=>reporter.observe(view(4),{sequence:2}),/REPORT_SNAPSHOT_ORDER/);
  assert.throws(()=>reporter.observe(view(6),{sequence:1}),/REPORT_SNAPSHOT_CONFLICT/);
  assert.throws(()=>reporter.observe(view(6)),/REPORT_SEQUENCE_REQUIRED/);
  assert.throws(()=>reporter.observe({...first,pod:'P40-02'},{sequence:2}),/REPORT_IDENTITY/);
  assert.equal(JSON.stringify(reporter.snapshot()),saved);
  assert.equal(reporter.observe(view(5),{sequence:2}).events[0].kind,'CLEARED');
  const unsequenced=createAlarmReporter();unsequenced.observe(view(1));
  assert.throws(()=>unsequenced.observe(view(1,[alarm('grid-lost',1)])),/REPORT_SNAPSHOT_CONFLICT/);
});

test('invalid priority, duplicate IDs and malformed snapshot metadata never render a normal header',()=>{
  for(const rows of [[alarm('bad',0)],[alarm('bad',NaN)],[alarm('__proto__',1)],[alarm('grid-lost',1),alarm('grid-lost',1)]])
    assert.throws(()=>alarmHeader(view(1,rows)),/REPORT_ALARM_ROW/);
  assert.throws(()=>alarmHeader(view(-1)),/REPORT_ALARM_SNAPSHOT/);
  assert.throws(()=>alarmHeader(view(1),{quality:'HEALTHY'}),/REPORT_ALARM_SNAPSHOT/);
  assert.throws(()=>alarmHeader(view(1,[],{alarmUnknown:{}})),/REPORT_UNKNOWN_ROW/);
  const reporter=createAlarmReporter();reporter.observe(view(1,[alarm('grid-lost',1)]));
  for(const replacement of [{lastSequence:'1'},{lastHash:'bad'},{pod:null},{profile:'UNKNOWN'},{lastAt:null},{extra:'forbidden'}])
    assert.throws(()=>createAlarmReporter({state:{...reporter.snapshot(),...replacement}}),/REPORT_STATE/);
  const corrupt=reporter.snapshot();corrupt.active['grid-lost'].alarmIds=null;
  assert.throws(()=>createAlarmReporter({state:corrupt}),/REPORT_STATE/);
  for(const replacement of [{alarmIds:['intrusion']},{basis:{}},{stage:2},{extra:true},{id:'different-id'}]){
    const state=reporter.snapshot();Object.assign(state.active['grid-lost'],replacement);
    assert.throws(()=>createAlarmReporter({state}),/REPORT_STATE/);
  }
  for(const state of [null,false,{},[],{...createAlarmReporter().snapshot(),lastHash:A}])
    assert.throws(()=>createAlarmReporter({state}),/REPORT_STATE/);
  assert.deepEqual(createAlarmReporter({state:createAlarmReporter().snapshot()}).snapshot(),createAlarmReporter().snapshot());
});

test('window means are time weighted: irregular samples yield 19 kW, not the 55 kW sample average',()=>{
  const w=window([sample(0,10),sample(9,100)]);
  assert(w.complete);assert.equal(w.meanKW,19);assert.equal(w.coveredSeconds,10);near(w.energyKWh,190/3600);
  assert.equal(w.minimumKW,10);assert.equal(w.maximumKW,100);assert.equal(w.windowEndKW,100);assert.equal(w.evaluatedAt,10);
  near(w.meanKW*w.spanSeconds/3600,w.energyKWh);
  const dense=window(Array.from({length:9},(_,i)=>sample(i,10)).concat(sample(9,100)));
  assert.equal(dense.meanKW,19);near(dense.energyKWh,w.energyKWh);
  assert.equal(w.policy.basis,'FIXTURE_POLICY_NOT_SNOW_REQUIREMENT');
});

test('constant power integrates to energy in hours, and a measured zero is complete usable data',()=>{
  const hour=window([sample(0,10)],{to:3600,asOf:3600,maxHoldS:3601});
  assert.equal(hour.meanKW,10);assert.equal(hour.energyKWh,10);
  const zero=window([sample(0,0)]);assert(zero.complete);assert.equal(zero.energyKWh,0);assert.equal(zero.meanKW,0);assert.equal(zero.windowEndKW,0);
  const oldWindow=window([sample(0,10),sample(15,100)],{asOf:20});
  assert.equal(oldWindow.windowEndKW,10);assert.equal(oldWindow.evaluatedAt,10);assert.equal(oldWindow.asOf,20);assert(!('nowKW' in oldWindow));
});

test('late arrivals and exact retries preserve capture time and cannot extend validity',()=>{
  const w=window([sample(9,100),sample(0,10,{receivedAt:9}),sample(0,10,{receivedAt:10})]);
  assert.equal(w.duplicates,1);assert.equal(w.meanKW,19);
  const stale=window([sample(0,10),sample(0,10,{receivedAt:10})],{maxHoldS:5});
  assert.equal(stale.complete,false);assert.equal(stale.coveredSeconds,5);assert.equal(stale.meanKW,null);
  assert.deepEqual(stale.gaps.map(g=>[g.from,g.to,g.reason]),[[5,10,'STALE']]);
});

test('stale intervals are explicit gaps, with partial energy separate from a complete-window statistic',()=>{
  const w=window([sample(0,10),sample(8,20)],{maxHoldS:3});
  assert(!w.complete);assert.equal(w.energyKWh,null);assert.equal(w.meanKW,null);assert.equal(w.coveredSeconds,5);
  near(w.partialEnergyKWh,70/3600);assert.equal(w.meanCoveredKW,14);
  assert.deepEqual(w.gaps.map(g=>[g.from,g.to,g.reason]),[[3,8,'STALE']]);
});

test('missing, invalid, suspect, NaN and infinite power break coverage instead of becoming zero or bridging a gap',()=>{
  for(const middle of [sample(2,null,{quality:'MISSING'}),sample(2,null,{quality:'UNAVAILABLE'}),sample(2,null,{quality:'INVALID'}),
    sample(2,null,{quality:'SUSPECT'}),sample(2,NaN),sample(2,Infinity),sample(2,-1)]){
    const w=window([sample(0,10),middle,sample(6,20)]);
    assert(!w.complete);assert.equal(w.coveredSeconds,6);assert.equal(w.meanKW,null);near(w.partialEnergyKWh,100/3600);
    assert.deepEqual(w.gaps.map(g=>[g.from,g.to]),[[2,6]]);
  }
});

test('configuration transitions terminate the old hold and need a new-version capture',()=>{
  const configs=[...history,{version:2,hash:B,activeAt:5}];
  const missing=window([sample(0,10)],{configurations:configs});
  assert(!missing.complete);assert.equal(missing.coveredSeconds,5);
  assert.deepEqual(missing.gaps.map(g=>[g.from,g.to,g.configVersion]),[[5,10,2]]);
  const w=window([sample(0,10),sample(5,100,{sampleId:'old-boundary'}),sample(5,20,{sampleId:'new-boundary',configVersion:2,configHash:B})],{configurations:configs});
  assert(w.complete);assert.equal(w.meanKW,15);near(w.energyKWh,150/3600);
  assert.deepEqual(w.segments.map(s=>[s.from,s.to,s.powerKW,s.configVersion]),[[0,5,10,1],[5,10,20,2]]);
  assert.deepEqual(w.configurationWindows.map(c=>[c.from,c.to,c.version]),[[0,5,1],[5,10,2]]);
  assert.throws(()=>window([sample(6,10)],{configurations:configs}),/REPORT_SAMPLE_CONFIGURATION/);
  assert.throws(()=>window([sample(0,10,{configHash:B})]),/REPORT_SAMPLE_CONFIGURATION/);
  assert.throws(()=>window([sample(0,10)],{configurations:[...history,{version:3,hash:B,activeAt:5}]}),/REPORT_CONFIGURATION_HISTORY/);
});

test('unknown configuration time, conflicting sample IDs and conflicting same-capture values stay unresolved',()=>{
  const startLate=window([sample(2,10)],{configurations:[{version:1,hash:A,activeAt:2}]});
  assert(!startLate.complete);assert.equal(startLate.gaps[0].reason,'UNKNOWN_CONFIGURATION');
  assert.throws(()=>window([sample(0,10),sample(0,11)]),/REPORT_SAMPLE_CONFLICT/);
  assert.throws(()=>window([sample(0,10),sample(0,11,{sampleId:'different-id'})]),/REPORT_CAPTURE_CONFLICT/);
});

test('power reports reject cross-device, cross-pod, wrong-unit, future, unbounded and nonfinite arithmetic inputs',()=>{
  for(const change of [{device:'PM-02'},{pod:'P40-02'},{unit:'W'},{observedAt:11,receivedAt:11},{receivedAt:-1}])
    assert.throws(()=>window([sample(0,10,change)]),/REPORT_SAMPLE/);
  assert.throws(()=>window([sample(0,10)],{maxHoldS:0}),/REPORT_WINDOW_POLICY/);
  assert.throws(()=>window([sample(0,10)],{asOf:9}),/REPORT_WINDOW_POLICY/);
  assert.throws(()=>window([sample(0,10)],{from:10,to:10}),/REPORT_WINDOW_POLICY/);
  assert.throws(()=>window(Array(4097).fill(sample(0,10))),/REPORT_SAMPLE_LIMIT/);
  assert.throws(()=>window([sample(0,1e308)]),/REPORT_NUMERIC_RANGE/);
});

test('actual model meter receipts feed reporting with their exact capture configuration',()=>{
  let s=model.create();
  s=model.step(s,{kind:'meter',id:'PM-01',value:10,observedAt:0,configVersion:1,configHash:s.config.hash,sampleId:'model-a',at:0});
  s=model.step(s,{kind:'config',version:2,settings:{samplePeriodS:10},at:5});
  s=model.step(s,{kind:'meter',id:'PM-01',value:20,observedAt:5,configVersion:2,configHash:s.config.hash,sampleId:'model-b',at:5});
  s=model.step(s,{kind:'clock',at:10});
  const receipts=s.noc.receipts.filter(r=>r.kind==='meter');
  const w=powerWindow({boundary,samples:receipts.map(fromMeterReceipt),configurations:s.configHistory,from:0,to:10,asOf:s.now,maxHoldS:60});
  assert(w.complete);assert.equal(w.meanKW,15);assert.equal(w.configurationWindows.length,2);
  assert.throws(()=>fromMeterReceipt(s.noc.receipts.find(r=>r.kind==='state')),/REPORT_METER_RECEIPT/);
  assert.throws(()=>fromMeterReceipt({...receipts[0],value:{...receipts[0].value,quantity:'energy',unit:'kWh'}}),/REPORT_METER_RECEIPT/);
});

test('thermal power retains thermal energy units and cannot become the electrical PUE denominator',()=>{
  const w=window([sample(0,20,{unit:'kWth',device:'HM-FARM'})],{boundary:{...boundary,device:'HM-FARM',kind:'HEAT_RECOVERY',unit:'kWth'}});
  assert.equal(w.energyUnit,'kWhth');near(w.energyKWh,200/3600);
  assert.throws(()=>pue({facility:window([sample(0,100)]),itNetwork:w,minimumItKW:1}),/REPORT_PUE_INPUT/);
});

test('PUE uses separate matching facility and IT+network energy windows, and missing denominator stays unavailable',()=>{
  const facility=window([sample(0,100)]),itNetwork=itWindow(80);
  const ratio=pue({facility,itNetwork,minimumItKW:1});near(ratio.value,1.25);
  assert.equal(ratio.facilityDevice,'PM-01');assert.equal(ratio.itNetworkDevice,'IT-NETWORK-FIXTURE');
  assert.equal(ratio.mode,'SIMULATION_ONLY');assert.equal(ratio.policy,'FIXTURE_POLICY_NOT_SNOW_REQUIREMENT');
  const missing=pue({facility,itNetwork:null,minimumItKW:1});assert.equal(missing.value,null);assert.equal(missing.reason,'MISSING_IT_NETWORK_BOUNDARY');
  assert.throws(()=>pue({facility,itNetwork}),/REPORT_PUE_POLICY/);
  for(const power of [0,1])assert.equal(pue({facility,itNetwork:itWindow(power),minimumItKW:1}).reason,'INSUFFICIENT_IT_LOAD');
});

test('PUE rejects overlap, mismatched time/configuration, gaps and inconsistent electrical boundaries',()=>{
  const facility=window([sample(0,100)]),itNetwork=itWindow(80);
  for(const changed of [{...itNetwork,boundary:{...itNetwork.boundary,device:'PM-01'}},
    {...itNetwork,boundary:{...itNetwork.boundary,pod:'OTHER'}}])
    assert.equal(pue({facility,itNetwork:changed,minimumItKW:1}).reason,'INVALID_OR_OVERLAPPING_BOUNDARY');
  assert.equal(pue({facility,itNetwork:itWindow(80,{to:9}),minimumItKW:1}).reason,'WINDOW_OR_CONFIGURATION_MISMATCH');
  assert.equal(pue({facility,itNetwork:{...itNetwork,configurationWindows:[{...itNetwork.configurationWindows[0],hash:B}]},minimumItKW:1}).reason,'WINDOW_OR_CONFIGURATION_MISMATCH');
  assert.equal(pue({facility,itNetwork:itWindow(80,{maxHoldS:5}),minimumItKW:1}).reason,'INCOMPLETE_WINDOW');
  assert.equal(pue({facility:window([sample(0,50)]),itNetwork,minimumItKW:1}).reason,'INCONSISTENT_BOUNDARIES');
  assert.equal(pue({facility:window([sample(0,1e307)]),itNetwork:itWindow(1e-300),minimumItKW:0}).reason,'UNREPRESENTABLE_RATIO');
});

test('bounded independent one-second oracle checks 81 power/quality sequences across a configuration transition',()=>{
  const times=[0,1,4,7],configs=[...history,{version:2,hash:B,activeAt:4}];let checked=0;
  for(let encoded=0;encoded<81;encoded++){
    let remaining=encoded;const readings=times.map(at=>{
      const state=remaining%3;remaining=Math.floor(remaining/3);
      return sample(at,state===0?0:state===1?10:null,{quality:state===2?'MISSING':'SIMULATED',configVersion:at<4?1:2,configHash:at<4?A:B});
    });
    let seconds=0,sum=0;
    for(let second=0;second<8;second++){
      const candidates=readings.filter(r=>r.observedAt<=second&&r.configVersion===(second<4?1:2));
      const latest=candidates[candidates.length-1];
      if(latest&&latest.quality==='SIMULATED'&&second-latest.observedAt<2){seconds++;sum+=latest.value;}
    }
    const w=window(readings,{to:8,asOf:8,maxHoldS:2,configurations:configs});
    assert.equal(w.coveredSeconds,seconds);near(w.partialEnergyKWh,sum/3600);
    assert.equal(w.complete,seconds===8);assert.equal(w.meanKW,seconds===8?sum/8:null);checked++;
  }
  assert.equal(checked,81);
});
