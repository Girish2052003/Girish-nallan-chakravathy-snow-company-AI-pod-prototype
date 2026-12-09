'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const sensors=require('../runtime/snow-v6/manual-sensors');
const {config}=require('../runtime/snow-v6/model');
const {checkpoint}=require('../runtime/snow-v6/recovery');
const EXPECTED=['TT-101','MT-101','AT-101','PDT-102','PDT-101','TT-102','TT-111','TT-112','TT-113',
  'MT-111','PDT-111','TT-121','TT-122','TT-131'];
const FIRST=config('XS',1,{samplePeriodS:5}),SECOND=config('XS',2,{samplePeriodS:10});
const nominal={'TT-101':-5,'MT-101':95,'AT-101':2,'PDT-102':100,'PDT-101':90,'TT-102':24,
  'TT-111':25,'TT-112':26,'TT-113':27,'MT-111':40,'PDT-111':-10,'TT-121':50,'TT-122':45,'TT-131':20};
function frame(at,overrides={},options={}){
  const definition=options.configuration??FIRST;
  return {at,observedAt:options.observedAt??at,quality:options.quality??'SIMULATED',
    configVersion:definition.version,configHash:definition.hash,
    readings:EXPECTED.map(tag=>({tag,value:Object.hasOwn(overrides,tag)?overrides[tag]:nominal[tag],unit:sensors.TAGS[tag].unit}))};
}
const find=(v,tag)=>v.readings.find(p=>p.tag===tag);
const active=v=>v.alarms.map(a=>a.id);
function inventory(){
  assert.deepEqual(sensors.IDS,EXPECTED);assert.equal(new Set(sensors.IDS).size,14);
  let state=sensors.initial('XS'),v=sensors.view(state,0);
  assert.equal(v.readings.length,14);assert(v.readings.every(p=>p.quality==='MISSING'&&p.value===null&&!p.known));
  assert.equal(v.holdsWork,true);assert.equal(v.unknownTags.length,14);
  assert.throws(()=>sensors.initial('P40'),/SENSOR_PROFILE/);
  const untouched=JSON.stringify(state);state=sensors.capture(state,frame(0));
  assert.equal(untouched,JSON.stringify(sensors.initial()));
  v=sensors.view(state,0);assert.equal(v.status,'READY');assert.equal(v.holdsWork,false);
  assert.deepEqual(active(v),[]);assert.equal(find(v,'TT-101').value,-5);assert.equal(find(v,'TT-121').value,50);
  assert.equal(find(v,'PDT-111').value,-10);assert.equal(find(v,'AT-101').unit,'ug/m3');
  assert(v.readings.every(p=>p.configuration.version===1&&p.configuration.hash===FIRST.hash));
  assert.equal(v.policy.id,'ALL_14_XS_TAGS_REQUIRED_FOR_WORK_FIXTURE_POLICY');
  assert.equal(v.policy.units,'NORMALIZED_FIXTURE_CONVENTIONS_NOT_VENDOR_WIRE_UNITS');
  assert.match(v.ashStorm,/NO_NUMERIC/);
  console.log('PASS W18 all 14 XS tags, independent rack readings, explicit normalized units and all-required fixture policy; P40 rejected and missing values never zero');
}
function thresholds(){
  const evaluate=(overrides)=>sensors.view(sensors.capture(sensors.initial(),frame(1,overrides)),1);
  let v=evaluate({'TT-111':32,'TT-112':10,'TT-113':30,'PDT-102':149.99});
  assert.deepEqual(active(v),['inlet-warning']);assert.equal(v.holdsWork,false);assert.equal(v.status,'DEGRADED');
  v=evaluate({'TT-111':33,'TT-112':9,'TT-113':31,'PDT-102':150});
  assert.deepEqual(active(v),['inlet-hot','inlet-cold','inlet-warning','blocked-intake']);
  assert.equal(v.holdsWork,true);assert.equal(v.status,'HOLD');
  assert.deepEqual(v.alarms.find(a=>a.id==='inlet-hot').triggeredTags,['TT-111']);
  assert.deepEqual(v.alarms.find(a=>a.id==='inlet-cold').triggeredTags,['TT-112']);
  assert.deepEqual(v.alarms.find(a=>a.id==='inlet-warning').triggeredTags,['TT-111','TT-113']);
  // Every rack independently reaches both severe predicates; no max-only
  // reduction can hide a simultaneous cold rack behind a hot one.
  for(const tag of ['TT-111','TT-112','TT-113']){
    assert(evaluate({[tag]:32.001}).alarms.some(a=>a.id==='inlet-hot'&&a.triggeredTags.includes(tag)));
    assert(evaluate({[tag]:9.999}).alarms.some(a=>a.id==='inlet-cold'&&a.triggeredTags.includes(tag)));
  }
  v=evaluate({'AT-101':1e6,'MT-101':100,'PDT-102':150});
  assert.deepEqual(active(v),['blocked-intake']);assert.equal(v.alarms[0].priority,2);
  assert.equal(v.holdsWork,true);assert.equal(v.status,'HOLD');
  for(const dp of [0,149,149.999]){
    const clear=evaluate({'PDT-102':dp});assert.equal(clear.holdsWork,false);assert(!active(clear).includes('blocked-intake'));
  }
  for(const dp of [150,150.001,300]){
    const blocked=evaluate({'PDT-102':dp});assert.equal(blocked.holdsWork,true);
    assert.deepEqual(active(blocked),['blocked-intake']);assert.equal(blocked.alarms[0].priority,2);
  }
  console.log('PASS W18 exact >32, <10, >30 and >=150 boundaries; simultaneous hot/cold racks retained; D33 blocked intake holds local work while remaining P2; no ash/storm threshold invented');
}
function quality(){
  for(const tag of EXPECTED){
    const e=frame(1);e.readings=e.readings.filter(p=>p.tag!==tag);
    const v=sensors.view(sensors.capture(sensors.initial(),e),1);
    assert.equal(find(v,tag).quality,'MISSING');assert.equal(find(v,tag).value,null);assert(v.holdsWork);
  }
  for(const quality of ['MISSING','UNAVAILABLE','INVALID','STALE','SUSPECT']){
    const e=frame(1);e.readings.find(p=>p.tag==='TT-111').quality=quality;
    const v=sensors.view(sensors.capture(sensors.initial(),e),1);
    assert.equal(find(v,'TT-111').quality,quality);assert.equal(find(v,'TT-111').value,null);assert(v.holdsWork);
    assert.equal(v.alarmCandidates.find(a=>a.id==='inlet-hot').status,'UNKNOWN');
    const unavailable=frame(2,{}, {quality});
    for(const row of unavailable.readings)row.quality='GOOD';
    const all=sensors.view(sensors.capture(sensors.initial(),unavailable),2);
    assert(all.holdsWork);assert.equal(all.unknownTags.length,14);
    assert(all.readings.every(p=>p.quality===quality&&p.value===null));
  }
  for(const bad of [NaN,Infinity,-Infinity,'25',null,{},-274]){
    const v=sensors.view(sensors.capture(sensors.initial(),frame(1,{'TT-111':bad})),1);
    assert.equal(find(v,'TT-111').quality,'INVALID');assert.equal(find(v,'TT-111').value,null);assert(v.holdsWork);
  }
  for(const unit of ['K','C','bananas',undefined]){
    const e=frame(1);e.readings.find(p=>p.tag==='TT-112').unit=unit;
    const v=sensors.view(sensors.capture(sensors.initial(),e),1);assert.equal(find(v,'TT-112').quality,'INVALID');assert(v.holdsWork);
  }
  for(const [tag,value] of [['MT-101',101],['MT-111',-1],['AT-101',-1],['PDT-102',-1]]){
    assert.equal(find(sensors.view(sensors.capture(sensors.initial(),frame(1,{[tag]:value})),1),tag).quality,'INVALID');
  }
  let s=sensors.capture(sensors.initial(),frame(0));assert.equal(sensors.view(s,60).status,'READY');
  assert.equal(sensors.view(s,61).unknownTags.length,14);
  s=sensors.capture(s,{...frame(90),observedAt:0});
  assert.equal(s.receipts.duplicates,14);assert.equal(find(sensors.view(s,90),'TT-111').receivedAt,0);
  assert(sensors.view(s,90).holdsWork);assert.equal(find(sensors.view(s,90),'TT-111').captureQuality,'SIMULATED');
  console.log('PASS W18 every missing tag, bad quality, malformed/nonfinite/range/unit value and aged capture holds work; successful duplicate arrival cannot renew freshness');
}
function historyAndRestart(){
  let s=sensors.capture(sensors.initial(),frame(10));
  s=sensors.capture(s,frame(20,{}, {configuration:SECOND}));
  s=sensors.capture(s,frame(30,{'TT-111':99},{observedAt:10}));
  assert.equal(s.receipts.late,14);assert.equal(s.history.at(-1).configuration.hash,FIRST.hash);
  assert.equal(find(sensors.view(s,30),'TT-111').value,25);
  assert.equal(find(sensors.view(s,30),'TT-111').configuration.hash,SECOND.hash);
  const conflict=frame(31,{'TT-111':9},{observedAt:20,configuration:SECOND});
  s=sensors.capture(s,conflict);assert.equal(s.receipts.conflicts,1);
  assert.equal(find(sensors.view(s,31),'TT-111').reason,'CONFLICTING_CAPTURE');
  s=sensors.capture(s,frame(32,{}, {observedAt:20,configuration:SECOND}));
  assert.equal(find(sensors.view(s,32),'TT-111').quality,'INVALID');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-xs-sensors-'));
  try{
    const file=path.join(dir,'capture.sqlite');let db=checkpoint(file,'xs-manual-sensors',s);
    db.write(s);db.close();db=checkpoint(file,'xs-manual-sensors',{});
    const recovered=db.read();assert.deepEqual(recovered,s);db.close();
    s=sensors.capture(recovered,frame(33,{}, {configuration:SECOND}));
    assert.equal(sensors.view(s,33).status,'READY');assert.equal(s.receipts.late,14);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
  const before=JSON.stringify(s);
  assert.throws(()=>sensors.capture(s,{...frame(34),configHash:'f'.repeat(64)}),/CONFIGURATION_CONFLICT/);
  assert.equal(JSON.stringify(s),before);
  for(const change of [{configHash:undefined},{configVersion:undefined},{configVersion:0},{configHash:'bogus'}]){
    assert.throws(()=>sensors.capture(s,{...frame(34),...change}),/SENSOR_CONFIGURATION/);
  }
  const unbound=frame(1);delete unbound.configVersion;delete unbound.configHash;
  const v=sensors.view(sensors.capture(sensors.initial(),unbound),1);
  assert(v.readings.every(p=>p.configuration===null));assert.match(v.configurationBinding,/CALLER_VALIDATES_ACTIVE_INTERVAL/);
  console.log('PASS W18 late frames, duplicate counters, sticky conflicting captures, immutable version/hash binding and original per-tag configuration survive actual SQLite close/reopen; later capture permits recovery');
}
function malformedAndBounds(){
  const initial=sensors.initial(),valid=frame(10);
  for(const change of [{at:-1},{at:1.2},{observedAt:11},{observedAt:NaN},{quality:'fresh'},{readings:null}]){
    assert.throws(()=>sensors.capture(initial,{...valid,...change}),/SENSOR_/);
  }
  assert.throws(()=>sensors.capture(initial,{...valid,readings:[{tag:'TT-999',value:1,unit:'Cel'}]}),/SENSOR_TAG/);
  assert.throws(()=>sensors.capture(initial,{...valid,readings:[valid.readings[0],valid.readings[0]]}),/DUPLICATE_TAG/);
  assert.throws(()=>sensors.capture(initial,{...valid,readings:[{...valid.readings[0],quality:'MAGIC'}]}),/QUALITY/);
  const s=sensors.capture(initial,valid);assert.throws(()=>sensors.capture(s,frame(9)),/SENSOR_TIME/);
  assert.throws(()=>sensors.view(s,9),/SENSOR_TIME/);assert.throws(()=>sensors.view(s,10,{maxAgeS:0}),/MAX_AGE/);
  const corrupt=structuredClone(s);corrupt.points['TT-111'].value=NaN;assert.throws(()=>sensors.view(corrupt,10),/SENSOR_STATE/);
  let bounded=initial;
  for(let at=1;at<=80;at++)bounded=sensors.capture(bounded,frame(at));
  assert.equal(bounded.history.length,sensors.MAX_HISTORY);assert.equal(bounded.receipts.frames,80);
  let configs=initial;
  for(let version=1;version<=sensors.MAX_CONFIGURATIONS;version++)configs=sensors.capture(configs,
    {...frame(version),configVersion:version,configHash:version.toString(16).padStart(64,'0')});
  assert.throws(()=>sensors.capture(configs,{...frame(257),configVersion:257,configHash:'f'.repeat(64)}),/CONFIGURATION_LIMIT/);
  console.log('PASS W18 malformed tags/frames/time/config/state rejected without mutation; bounded 64-frame receipt history and 256 immutable configuration hashes');
}
inventory();thresholds();quality();historyAndRestart();malformedAndBounds();
console.log('VERIFIED IN SIMULATION: tagged normalized observations and actual local persistence only; no physical sensor map, calibration, protective actuation or qualified recovery proof.');
