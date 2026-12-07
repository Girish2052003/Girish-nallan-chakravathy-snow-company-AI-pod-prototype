'use strict';
const assert=require('node:assert/strict');
const {evaluate}=require('../runtime/snow-v6/thermal-reference');
const {initial,observe}=require('../runtime/snow-v6/alarm-observations');
const {create,step,snapshot}=require('../runtime/snow-v6/model');
const {applyNominal}=require('../runtime/snow-v6/observation-fixture');
const {snapshot:validateSnapshot}=require('../runtime/snow-v6/validation');
const {acceptPage,SCHEMA}=require('../runtime/snow-v6/recovery');
const {randomUUID}=require('node:crypto');
const reading=(value,overrides={})=>({value,unit:'Cel',quality:'SIMULATED',observedAt:0,receivedAt:0,...overrides});
const inputs=(tcs=45,room=25)=>({tcs_supply_c:reading(tcs),server_room_c:reading(room)});
function numericBoundaries(){
  const cases=[
    [49.999,null,false,false],[50,null,false,false],[50.001,9000,false,false],
    [53,9000,false,false],[53.001,7000,false,false],[55,7000,false,false],
    [55.001,7000,true,false],[59.999,7000,true,false],[60,7000,true,true],[60.001,7000,true,true]
  ];
  for(const [temperature,cap,throttle,shutdown] of cases){
    const result=evaluate('P40',inputs(temperature),0);
    assert.equal(result.tcs.modelCapW,cap);assert.equal(result.tcs.localThrottleRange,throttle);
    assert.equal(result.tcs.localShutdownRange,shutdown);assert.equal(result.authority.actuation,false);
    assert.equal(result.tcs.protectionEvidence,'TEMPERATURE_RANGE_ONLY_NOT_CONFIRMED_DEVICE_ACTION');
  }
  const rooms=[
    [29,false,false,false,false],[29.001,true,false,false,false],
    [32,true,false,false,false],[32.001,true,true,false,false],
    [40,true,true,false,false],[40.001,true,true,true,false],
    [45,true,true,true,false],[45.001,true,true,true,true]
  ];
  for(const [temperature,cap,faster,throttle,shutdown] of rooms){
    const result=evaluate('P40',inputs(45,temperature),0);
    assert.equal(result.room.capRequired,cap);assert.equal(result.room.fasterCapStepRequired,faster);
    assert.equal(result.room.localThrottleRange,throttle);assert.equal(result.room.localShutdownRange,shutdown);
    assert.equal(result.room.modelCapW,null);assert.equal(result.room.numericCapStatus,'NOT_PUBLISHED_IN_PUBLIC_SOURCE');
  }
  const incomplete=evaluate('P40',inputs(51,33),0);
  assert.equal(incomplete.tcs.modelCapW,9000);assert.equal(incomplete.envelopeStatus,'ROOM_CAP_UNSPECIFIED');
  assert.equal(evaluate('P40',inputs(54,41),0).envelopeStatus,'LOCAL_PROTECTION_RANGE');
  console.log('PASS W22 TCS >50/9kW and >53/7kW educational boundaries; >55 throttle and 60 shutdown reference ranges; exact room boundaries retain unpublished numeric cap');
}
function unusableObservations(){
  for(const point of ['tcs_supply_c','server_room_c']){
    for(const bad of [undefined,null,25,{},
      reading(25,{quality:'MISSING'}),reading(25,{quality:'UNAVAILABLE'}),reading(25,{quality:'INVALID'}),
      reading(25,{quality:'STALE'}),reading(25,{quality:'SUSPECT'}),reading(25,{quality:'fresh'}),
      reading(NaN),reading(Infinity),reading(-Infinity),reading('25'),reading(false),reading(-274),
      reading(25,{unit:'K'}),reading(25,{unit:undefined}),reading(25,{observedAt:-1}),
      reading(25,{observedAt:1}),reading(25,{observedAt:0.5}),reading(25,{receivedAt:1})
    ]){
      const source=inputs();source[point]=bad;
      const result=evaluate('P40',source,0);
      assert.equal(result.quality,'UNKNOWN');assert.equal(result.envelopeStatus,'UNKNOWN');
      assert(result.unknownPoints.includes(point));
      assert.equal(result.observations[point==='tcs_supply_c'?'tcs':'room'].known,false);
      if(point==='tcs_supply_c'){
        assert.equal(result.tcs.modelCapW,null);assert.equal(result.tcs.capStatus,'UNKNOWN');
        assert.equal(result.tcs.localThrottleRange,null);assert.equal(result.tcs.localShutdownRange,null);
      }else{
        assert.equal(result.room.capRequired,null);assert.equal(result.room.fasterCapStepRequired,null);
        assert.equal(result.room.localThrottleRange,null);assert.equal(result.room.localShutdownRange,null);
      }
    }
  }
  const source=inputs(60,25);source.server_room_c=null;
  const mixed=evaluate('P40',source,0);
  assert.equal(mixed.envelopeStatus,'UNKNOWN');assert.equal(mixed.localProtectionRange,true);
  assert.equal(mixed.tcs.localShutdownRange,true);assert.equal(mixed.authority.measuredHardwareReadback,false);
  assert.equal(evaluate('P40',{},0).unknownPoints.length,2);
  console.log('PASS W22 missing/stale/invalid/nonfinite/unit/time evidence yields UNKNOWN with null undecidable predicates; known severe ranges remain visible alongside unknown inputs');
}
function freshnessAndAuthority(){
  const source=inputs();const untouched=structuredClone(source);
  assert.equal(evaluate('P40',source,60).envelopeStatus,'BASELINE_REFERENCE');
  const aged=evaluate('P40',source,61);assert.equal(aged.quality,'UNKNOWN');assert.equal(aged.observations.tcs.quality,'STALE');
  const retried=structuredClone(source);retried.tcs_supply_c.receivedAt=61;retried.server_room_c.receivedAt=61;
  assert.equal(evaluate('P40',retried,61).envelopeStatus,'UNKNOWN');
  assert.deepEqual(source,untouched);
  // Existing normalized observation state supplies the module directly. The
  // feed observation does not introduce the XS one-feed cap into a P40 model.
  let state=initial('P40');
  for(const [point,value] of [['tcs_supply_c',54],['server_room_c',25],['busway_a_live',false]]){
    state=observe(state,{point,value,unit:point==='busway_a_live'?null:'Cel',at:10,observedAt:10,quality:'SIMULATED'},'P40');
  }
  let result=evaluate('P40',state.points,10);assert.equal(result.tcs.modelCapW,7000);
  const withoutFeed=structuredClone(state.points);delete withoutFeed.busway_a_live;
  assert.deepEqual(result,evaluate('P40',withoutFeed,10));
  assert.equal(result.authority.oneFeedRule,'P40_HAS_NO_ONE_FEED_CAP');
  assert.equal(result.authority.numericCaps,'EDUCATIONAL_MODEL_ONLY');assert.equal(result.authority.remoteReset,false);
  assert.equal(result.authority.measuredHardwareApplication,false);
  assert.match(result.freshnessPolicy.basis,/FIXTURE_POLICY/);
  assert.throws(()=>evaluate('XS',inputs(),0),/THERMAL_PROFILE/);
  for(const now of [-1,0.5,NaN,Infinity])assert.throws(()=>evaluate('P40',inputs(),now),/THERMAL_TIME/);
  assert.throws(()=>evaluate('P40',inputs(),0,{maxAgeS:0}),/THERMAL_MAX_AGE/);
  assert.throws(()=>evaluate('P40',[],0),/THERMAL_OBSERVATIONS/);
  console.log('PASS W22 capture-time aging, duplicate receipt cannot refresh, existing normalized points integrate, P40 one-feed exception preserved and no input mutation or control authority');
}
function modelAndNoc(){
  let state=applyNominal(create('P40','P40-THERMAL'));
  state=step(state,{kind:'observation',point:'tcs_supply_c',value:54,unit:'Cel',quality:'SIMULATED',at:1,observedAt:1});
  state=step(state,{kind:'feeds',count:1,at:2});
  let projection=snapshot(state);validateSnapshot(projection,state.pod,state.now);
  assert.equal(projection.thermalReference.tcs.modelCapW,7000);
  assert.equal(projection.thermalReferenceInputs.tcs_supply_c.value,54);
  assert(projection.servers.every(s=>s.capW===null)); // Read-only reference; no XS feed cap or physical command.
  let noc={stream:null,cursor:0,head:0,latest:null,gaps:0,saved:[]};const stream=randomUUID();
  for(let i=0;i<state.noc.receipts.length;i+=8){
    noc=acceptPage(noc,{schema:SCHEMA,mode:'SIMULATION_ONLY',stream,pod:state.pod,head:state.seq,
      events:state.noc.receipts.slice(i,i+8)},state.pod,{profile:'P40',receivedAt:100+i});
  }
  assert.equal(noc.cursor,state.seq);assert.equal(noc.latest.thermalReference.tcs.modelCapW,7000);
  assert.deepEqual(noc.latest.thermalReferenceInputs,projection.thermalReferenceInputs);
  for(const mutate of [v=>{v.thermalReference.tcs.modelCapW=11700;},
    v=>{v.thermalReference.authority.actuation=true;},
    v=>{v.thermalReferenceInputs.tcs_supply_c.value=5;},
    v=>{v.thermalReference.room.modelCapW=9000;}]){
    const forged=structuredClone(projection);mutate(forged);
    assert.throws(()=>validateSnapshot(forged,state.pod,state.now),/SNAPSHOT_THERMAL_REFERENCE/);
    assert.throws(()=>acceptPage(noc,{schema:SCHEMA,mode:'SIMULATION_ONLY',stream,pod:state.pod,head:state.seq+1,
      events:[{pod:state.pod,seq:state.seq+1,at:state.now,kind:'state',value:forged}]},state.pod),/SNAPSHOT_THERMAL_REFERENCE/);
  }
  let running=applyNominal(create('P40','THERMAL-HOLD'));
  running=step(running,{kind:'job',id:'J-THERMAL',watts:9000,portable:false,checkpoint:true,at:0});
  assert.equal(running.jobs[0].owner,'LOCAL');
  for(const [point,change] of [['tcs_supply_c',{value:56}],['server_room_c',{value:33}],
    ['tcs_supply_c',{quality:'MISSING'}],['server_room_c',{unit:'bananas'}]]){
    const forged=snapshot(running);Object.assign(forged.thermalReferenceInputs[point],change);
    // The forged reference is internally recomputed correctly, but contradicts
    // the claimed local admission/hold/alarm state. Recompute equality alone
    // must not let it authorize the still-LOCAL job.
    forged.thermalReference=evaluate('P40',forged.thermalReferenceInputs,forged.at);
    assert.throws(()=>validateSnapshot(forged,running.pod,running.now),/SNAPSHOT_THERMAL_REFERENCE/);
  }
  const legacy=snapshot(running);legacy.alarmMonitoring='LEGACY_SCENARIO';
  assert.throws(()=>validateSnapshot(legacy,running.pod,running.now),/SNAPSHOT_THERMAL_REFERENCE/);
  running=step(running,{kind:'observation',point:'tcs_supply_c',value:56,unit:'Cel',quality:'SIMULATED',at:1,observedAt:1});
  assert(running.observationHold&&running.observationHoldLatched);assert.equal(running.jobs[0].owner,'THROTTLED');
  const severe=snapshot(running);validateSnapshot(severe,running.pod,running.now);
  for(const mutate of [v=>{v.observationHold=false;v.observationHoldLatched=false;},
    v=>{v.observationHoldLatched=false;},
    v=>{v.alarms=v.alarms.filter(a=>a.id!=='coolant-hot');},
    v=>{v.alarms.find(a=>a.id==='coolant-hot').basis='INJECTED_ALARM';}]){
    const forged=structuredClone(severe);mutate(forged);
    assert.throws(()=>validateSnapshot(forged,running.pod,running.now),/SNAPSHOT_THERMAL_REFERENCE/);
  }
  state=step(state,{kind:'clock',at:62});projection=snapshot(state);
  assert.equal(projection.thermalReference.quality,'UNKNOWN');validateSnapshot(projection,state.pod,state.now);
  assert.equal(projection.thermalReferenceInputs.tcs_supply_c.observedAt,1);
  const xs=snapshot(create());assert.equal(xs.thermalReference,null);assert.equal(xs.thermalReferenceInputs,null);
  xs.thermalReference=noc.latest.thermalReference;
  assert.throws(()=>validateSnapshot(xs,xs.pod,xs.at),/SNAPSHOT_THERMAL_REFERENCE/);
  console.log('PASS W22 real model -> snapshot -> strict validation -> NOC path preserves original captures and read-only educational reference; forged caps/authority/input/room magnitude and XS substitution denied');
  console.log('PASS W22 recomputed high/unknown thermal reference cannot hide LOCAL work or remove the corresponding observed P1, conservative hold or severe latch');
}
numericBoundaries();unusableObservations();freshnessAndAuthority();modelAndNoc();
console.log('VERIFIED IN SIMULATION: read-only educational thermal ranges; no physical cap, OEM protection operation, Redfish timing or approved field threshold claim.');
