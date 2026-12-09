'use strict';
// Strict validation of the versioned simulator stream. This is not device attestation.
const {isDeepStrictEqual}=require('node:util');
const {config,PROFILES,LIMITS,MAX_OUTBOX}=require('./model');
const {catalog}=require('./alarms');
const {SUPPLEMENTAL}=require('./alarm-observations');
const meterSchema=require('./meter-schema');
const manualSensors=require('./manual-sensors');
const thermalReference=require('./thermal-reference');
const seq=n=>Number.isSafeInteger(n)&&n>=0;
const id=s=>typeof s==='string'&&/^[A-Za-z0-9._-]{1,48}$/.test(s);
function configuration(c){
  try{
    if(!c||!Object.hasOwn(PROFILES,c.profile)||!isDeepStrictEqual(c,config(c.profile,c.version,c.settings)))throw Error();
  }catch{throw Error('CONFIGURATION_DEFINITION');}
  return c;
}
function meter(value,at){
  const v=value;
  const measurement=meterSchema.descriptor(v?.id,v?.profile,v?.quantity,v?.channel),unit=measurement?.unit;
  if(!unit||v.unit!==unit||!Object.hasOwn(PROFILES,v.profile)||!meterSchema.validValue(measurement,v.value)||
    v.quality!=='SIMULATED'||v.source!==(v.id==='PM-01'?'MODBUS_FIXTURE':'PCP-01_FIXTURE')||
    !seq(at)||!seq(v.observedAt)||v.observedAt>at||!id(v.sampleId)||
    !seq(v.configurationActiveAt)||v.observedAt<v.configurationActiveAt||
    !(v.configurationSupersededAt===null||seq(v.configurationSupersededAt)&&v.observedAt<=v.configurationSupersededAt)||
    v.quantity==='energy'&&!id(v.counterEpoch))throw Error('METER_PROVENANCE');
  try{configuration(v.configuration);}catch{throw Error('METER_PROVENANCE');}
  if(v.configuration.profile!==v.profile||v.configuration.version!==v.configVersion||v.configuration.hash!==v.configHash)throw Error('METER_PROVENANCE');
  return v;
}
function snapshot(v,pod,at){
  if(!v||v.pod!==pod||v.at!==at||!seq(at)||!Object.hasOwn(PROFILES,v.profile)||v.revision!==PROFILES[v.profile].revision||
    !['DOWN','FIBRE','4G'].includes(v.transport)||!['MAINS','BATTERY','UNAVAILABLE'].includes(v.bmsPower)||
    ['management','fabric','localAsh','trip','gridAvailable','powerHold','observationHold','observationHoldLatched'].some(k=>typeof v[k]!=='boolean')||
    ![0,1,2].includes(v.intactFeeds)||!seq(v.running)||!Array.isArray(v.servers)||v.servers.length!==PROFILES[v.profile].servers||
    !seq(v.buffered)||v.buffered>MAX_OUTBOX||!seq(v.dropped)||
    v.intake!==(v.localAsh?'CLOSED_SIMULATED':'NORMAL_SIMULATED')||
    v.transport!=='DOWN'&&!v.management||v.fabric&&!v.management||
    (v.trip||!v.gridAvailable||v.intactFeeds===0)&&v.running!==0||
    !v.gridAvailable&&v.profile==='P40'&&v.fabric||
    v.observationHoldLatched&&!v.observationHold||
    (v.gridAvailable?v.bmsPower!=='MAINS':v.bmsPower==='MAINS')||
    !['LEGACY_SCENARIO','OBSERVATION_MONITORED'].includes(v.alarmMonitoring)||!Array.isArray(v.alarmUnknown)||
    !Array.isArray(v.alarms)||v.alarms.length>256||!Array.isArray(v.jobs)||v.jobs.length>128)throw Error('SNAPSHOT');
  // Older immutable reports retain their original format. Work admission
  // separately checks the localAsh bit even for those older reports.
  if(v.ashRecovery!==undefined){
    const r=v.ashRecovery;
    if(!r||typeof r.held!=='boolean'||!(r.restartAt===null||seq(r.restartAt)&&r.restartAt<=at)||
        (r.held&&(!v.observationHold||v.running!==0||r.restartAt!==null))||
        (v.profile==='XS'&&v.localAsh&&!r.held)||(v.profile!=='XS'&&(r.held||r.restartAt!==null))||
        (r.restartAt!==null&&v.servers.some(s=>s.on && at<r.restartAt+LIMITS.restartDelayS+(s.id-1)*LIMITS.restartSpacingS)))throw Error('SNAPSHOT_ASH_PROTECTION');
  }
  try{configuration(v.configuration);}catch{throw Error('SNAPSHOT');}
  if(v.configuration.profile!==v.profile||v.configHash!==v.configuration.hash||!seq(v.configurationActiveAt)||v.configurationActiveAt>at)throw Error('SNAPSHOT');
  if(v.profile==='P40'){
    try{
      const expected=thermalReference.evaluate('P40',v.thermalReferenceInputs,at);
      if(!isDeepStrictEqual(v.thermalReference,expected))throw Error();
      if(Object.keys(v.thermalReferenceInputs).length&&v.alarmMonitoring!=='OBSERVATION_MONITORED')throw Error();
      if(v.alarmMonitoring==='OBSERVATION_MONITORED'&&expected.unknownPoints.length&&!v.observationHold)throw Error();
      for(const [point,limit,id] of [['tcs',55,'coolant-hot'],['room',32,'room-hot']]){
        const observed=expected.observations[point];
        if(observed.known&&observed.value>limit&&(!v.observationHold||!v.observationHoldLatched||
          !v.alarms.some(a=>a.id===id&&a.priority===1&&a.basis==='OBSERVATION_DERIVED')))throw Error();
      }
    }catch{throw Error('SNAPSHOT_THERMAL_REFERENCE');}
  }else if(v.thermalReference!=null||v.thermalReferenceInputs!=null)throw Error('SNAPSHOT_THERMAL_REFERENCE');
  if(v.manualSensors!=null){
    try{
      if(v.profile!=='XS'||v.alarmMonitoring!=='OBSERVATION_MONITORED'||!Array.isArray(v.manualSensors.readings)||
        v.manualSensors.readings.length!==14)throw Error();
      const rebuilt=manualSensors.initial('XS');rebuilt.receipts=v.manualSensors.receipts;
      const seenTags=new Set();
      for(const row of v.manualSensors.readings){
        if(seenTags.has(row.tag)||!Object.hasOwn(manualSensors.TAGS,row.tag))throw Error();seenTags.add(row.tag);
        rebuilt.points[row.tag]={...row,quality:row.captureQuality};
        rebuilt.lastReceivedAt=Math.max(rebuilt.lastReceivedAt,row.receivedAt??0);
        if(row.configuration!==null){
          configuration(row.captureConfiguration);
          if(row.captureConfiguration.profile!==v.profile||row.captureConfiguration.version!==row.configuration.version||
            row.captureConfiguration.hash!==row.configuration.hash||row.configuration.version>v.configuration.version||
            row.configuration.version===v.configuration.version&&row.configuration.hash!==v.configuration.hash||
            !seq(row.configurationActiveAt)||row.observedAt<row.configurationActiveAt||
            !(row.configurationSupersededAt===null||seq(row.configurationSupersededAt)&&row.observedAt<=row.configurationSupersededAt)||
            row.configuration.version<v.configuration.version&&row.observedAt>v.configurationActiveAt)throw Error();
          rebuilt.configurations[row.configuration.version]=row.configuration.hash;
        }else if(row.captureConfiguration!==null||row.configurationActiveAt!==null)throw Error();
      }
      const expected=manualSensors.view(rebuilt,at);
      for(const [key,value] of Object.entries(expected))if(key!=='readings'&&!isDeepStrictEqual(v.manualSensors[key],value))throw Error();
      for(let i=0;i<expected.readings.length;i++)for(const [key,value] of Object.entries(expected.readings[i]))
        if(!isDeepStrictEqual(v.manualSensors.readings[i][key],value))throw Error();
      if(expected.holdsWork&&!v.observationHold)throw Error();
      for(const a of expected.alarms)if(!v.alarms.some(b=>b.id===a.id&&b.priority===a.priority&&b.basis==='OBSERVATION_DERIVED'))throw Error();
    }catch{throw Error('SNAPSHOT_SENSOR_PROVENANCE');}
  }
  const servers=new Set(), jobs=new Set(), occupied=new Set();
  for(const s of v.servers){
    if(!Number.isInteger(s.priority)||s.priority<1||s.priority>1000)throw Error('SNAPSHOT_PRIORITY');
    if(!Number.isInteger(s.id)||s.id<1||s.id>v.servers.length||servers.has(s.id)||typeof s.on!=='boolean'||typeof s.capFault!=='boolean'||
      !(s.capW===null||[LIMITS.feedCapW,LIMITS.fanCapW].includes(s.capW))||!s.on&&s.capW!==null||v.profile==='P40'&&s.capW!==null)throw Error('SNAPSHOT');
    servers.add(s.id);
  }
  if(v.running!==v.servers.filter(s=>s.on).length)throw Error('SNAPSHOT');
  for(const j of v.jobs){
    if(!id(j.id)||jobs.has(j.id)||!['HELD','LOCAL','THROTTLED','UNCERTAIN','RELEASED_TO_NOC'].includes(j.owner)||
      !Number.isInteger(j.watts)||j.watts<1||j.watts>PROFILES[v.profile].fixtureMaxJobW||
      typeof j.portable!=='boolean'||typeof j.checkpoint!=='boolean'||
      j.owner==='RELEASED_TO_NOC'&&!(j.portable&&j.checkpoint))throw Error('SNAPSHOT');
    jobs.add(j.id);
    if(j.owner==='LOCAL'){
      const s=v.servers.find(s=>s.id===j.server);
      if(!s?.on||v.powerHold||v.observationHold||v.observationHoldLatched||occupied.has(j.server)||s.capW!==null&&j.watts>s.capW)throw Error('SNAPSHOT');
      occupied.add(j.server);
    }else if(j.server!==null)throw Error('SNAPSHOT');
  }
  let lastPriority=0;const alarms=new Set();
  for(const a of v.alarms){
    const known=catalog[a?.id]||SUPPLEMENTAL.find(x=>x.id===a?.id);
    if(!known||a.priority!==known.priority||!(known.profiles?known.profiles.includes(v.profile):[v.profile,'both'].includes(known.profile))||
      !['SCENARIO_DERIVED','INJECTED_ALARM','OBSERVATION_DERIVED'].includes(a.basis)||alarms.has(a.id)||a.priority<lastPriority)throw Error('SNAPSHOT');
    lastPriority=a.priority;alarms.add(a.id);
  }
  if(v.alarmMonitoring==='OBSERVATION_MONITORED'&&!v.observationHold&&
    (v.alarms.some(a=>a.basis==='OBSERVATION_DERIVED'&&a.priority===1)||v.alarmUnknown.some(a=>a.priority===1||a.id==='blocked-intake')||
     v.alarmUnclassified&&v.alarmUnclassified.status!=='INACTIVE'))throw Error('SNAPSHOT');
  if(v.alarms.some(a=>a.id==='blocked-intake'&&a.basis==='OBSERVATION_DERIVED')&&
    (!v.observationHold||!v.observationHoldLatched||v.running!==0))throw Error('SNAPSHOT_BLOCKED_INTAKE');
  if(v.alarmMonitoring==='OBSERVATION_MONITORED'&&v.profile==='P40'){
    if(v.alarmUnclassified?.id!=='leak-detected'||v.alarmUnclassified.priority!==null||
      !['ACTIVE','INACTIVE','UNKNOWN'].includes(v.alarmUnclassified.status))throw Error('SNAPSHOT');
  }else if(v.alarmUnclassified!=null)throw Error('SNAPSHOT');
  if(!Array.isArray(v.capEvidence)||v.capEvidence.length!==v.servers.length)throw Error('SNAPSHOT');
  for(const [i,e] of v.capEvidence.entries()){
    if(e.server!==i+1||e.basis!=='SIMULATED_READBACK'||e.measuredHardwareMilliseconds!==null||
      ![null,LIMITS.feedCapW,LIMITS.fanCapW].includes(e.requestedW)||![null,LIMITS.feedCapW,LIMITS.fanCapW].includes(e.appliedW)||
      !seq(e.requestedAt)||e.requestedAt>at||
      !(e.readbackAt===null&&e.elapsedSimSeconds===null||seq(e.readbackAt)&&e.readbackAt>=e.requestedAt&&e.readbackAt<=at&&e.elapsedSimSeconds===e.readbackAt-e.requestedAt)||
      !['NO_CAP_REQUESTED','APPLIED_SIMULATED','UNAVAILABLE'].includes(e.status))throw Error('SNAPSHOT');
  }
  return v;
}
function meterIdentity(v){return v.id+'/'+(v.quantity??'power')+'/'+(v.channel??'TOTAL')+'/'+v.sampleId;}
function meterCanonical(v){
  return JSON.stringify([v.id,v.quantity??'power',v.unit??null,v.profile??null,v.sampleId,v.observedAt,v.configVersion,v.configHash,v.value,v.counterEpoch??null,v.channel??null]);
}
// Totalizer differences are computed by capture time, never by arrival order.
// Cross-configuration and reset-epoch boundaries stay explicit; no guessed rollover.
function energyIntervals(rows){
  const seen=new Map(),groups=new Map();
  for(const row of rows){
    const v=meter(row.value,row.at);if(v.quantity!=='energy')continue;
    const key=row.pod+'/'+meterIdentity(v),canonical=meterCanonical(v);
    if(seen.has(key)){if(seen.get(key)!==canonical)throw Error('METER_SAMPLE_CONFLICT');continue;}
    seen.set(key,canonical);
    const group=row.pod+'/'+v.id+'/'+v.counterEpoch;
    if(!groups.has(group))groups.set(group,[]);groups.get(group).push({pod:row.pod,...v});
  }
  const intervals=[];
  for(const samples of groups.values()){
    samples.sort((a,b)=>a.observedAt-b.observedAt||a.sampleId.localeCompare(b.sampleId));
    for(let i=1;i<samples.length;i++){
      const a=samples[i-1],b=samples[i];
      if(b.value<a.value)throw Error('METER_COUNTER_ROLLBACK');
      if(b.observedAt===a.observedAt&&b.value!==a.value)throw Error('METER_COUNTER_AMBIGUOUS_TIME');
      if(b.observedAt===a.observedAt)continue;
      intervals.push({pod:a.pod,id:a.id,unit:a.unit,from:a.observedAt,to:b.observedAt,delta:b.value-a.value,
        counterEpoch:a.counterEpoch,fromConfig:a.configHash,toConfig:b.configHash,
        allocation:a.configHash===b.configHash?'SINGLE_CONFIGURATION':'CROSSES_CONFIGURATION_NO_SPLIT_ESTIMATED',
        quality:'SIMULATED'});
    }
  }
  return intervals;
}
module.exports={configuration,meter,snapshot,meterIdentity,meterCanonical,energyIntervals};
