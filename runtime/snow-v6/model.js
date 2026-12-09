'use strict';
const {createHash}=require('node:crypto');
const {catalog,derived,alarms}=require('./alarms');
const alarmInputs=require('./alarm-observations');
const meterSchema=require('./meter-schema');
const {instrumentReading}=require('./telemetry');
const manualSensors=require('./manual-sensors');
const thermalReference=require('./thermal-reference');
const PROFILES=Object.freeze({
  XS:Object.freeze({revision:'P-002 Rev D',servers:9,nominalW:136000,heat:'air',upsFabric:true,fixtureMaxJobW:14500}),
  P40:Object.freeze({revision:'P-001 Rev B',servers:21,nominalW:257000,heat:'liquid',upsFabric:false,fixtureMaxJobW:11000})
});
const LIMITS=Object.freeze({upsEscalationS:120,networkCutS:480,restartDelayS:120,restartSpacingS:30,capDeadlineS:10,capLiftS:300,feedCapW:11700,fanCapW:12200,pduLimitA:25.6,shedSpacingS:10});
const MAX_OUTBOX=128;
// Conservative local workload latch, preserving V5 protection semantics. These
// are simulator stop rules, not new CTL priorities or permission to operate plant.
const ashReference=require('./ash-reference');
const LATCHING_INDICATIONS=new Set(['fire-escalation','touch-hazard','no-protective-earth','intrusion',
  'server-trip','incomer-trip','sustained-low-air','supply-fan-failed','inlet-hot','inlet-cold',
  'room-hot','coolant-hot','coolant-flow-or-level','glycol-flow','blocked-intake']);
function config(profile,version,settings){
  if(!Number.isSafeInteger(version)||version<1||!settings||
     Object.keys(settings).length!==1||!Number.isInteger(settings.samplePeriodS)||
     settings.samplePeriodS<1||settings.samplePeriodS>60) throw Error('CONFIG');
  if(!Object.hasOwn(PROFILES,profile))throw Error('CONFIG');
  const definition={profile,revision:PROFILES[profile].revision,version,settings:{samplePeriodS:settings.samplePeriodS},
    reference:{mode:'PUBLIC_MANUAL_SIMULATION',modelVersion:'6.2',meterSchema:meterSchema.VERSION,manualSensorSchema:manualSensors.SCHEMA,thermalSchema:thermalReference.SCHEMA,profile:PROFILES[profile],limits:LIMITS}};
  return Object.freeze({...definition,hash:createHash('sha256').update(JSON.stringify(definition)).digest('hex')});
}
function create(profile='XS',pod='XS-01'){
  if(!Object.hasOwn(PROFILES,profile)||!/^[A-Z0-9-]{1,32}$/.test(pod)) throw Error('PROFILE_OR_POD');
  const cfg=config(profile,1,{samplePeriodS:5});
  const s={profile,pod,now:0,downAt:null,latestReturn:null,feedLostAt:null,bothAt:null,fanFailed:false,
    feeds:2,fibre:true,cellular:true,trip:false,ash:false,transport:'FIBRE',servers:Array.from({length:PROFILES[profile].servers},(_,i)=>({id:i+1,on:true,capW:null,capFault:false,priority:i+1})),
    capAvailable:true,pendingCapRelease:false,capRequest:null,capEvidence:[],pduReadings:[],nextShedAt:null,shed:[],feedShed:[],powerEvents:[],powerHold:false,
    intakeBlockedHold:false,
    alarmObservations:null,manualSensors:null,observationHold:false,observationHoldLatched:false,
    restartBlockedAt:null,restartDelayedS:0,restartHold:false,
    config:cfg,configHistory:[{activeAt:0,definition:cfg}],observed:[],
    outbox:[],seq:0,dropped:0,noc:{last:null,receipts:[]},jobs:[]};
  refresh(s);return s;
}
function refresh(s){
  // Upgrade old edge checkpoints without reinterpreting their signed history.
  s.reportedAsh ??= s.ash;
  s.ashRecovery ??= {held:false,restartAt:null};
  s.ash = s.reportedAsh || s.pm10Reference?.active === true || s.panelAsh === true;
  if(s.profile==='XS' && s.ash) {
    s.ashRecovery.held=true;
    s.ashRecovery.restartAt=null;
  }
  let observedHold=false;
  if(s.alarmObservations){
    const evaluated=alarmInputs.evaluate(s.alarmObservations,s.now,s.profile);
    // The local worker's conservative hold is a simulator policy, not a PLC reset.
    // Confirmed severe indications latch it for the rest of this exercise.
    if(evaluated.alarms.some(a=>LATCHING_INDICATIONS.has(a.id))||evaluated.unclassified?.status==='ACTIVE')s.observationHoldLatched=true;
    if(evaluated.alarms.some(a=>a.id==='blocked-intake'))s.intakeBlockedHold=true;
    observedHold=evaluated.alarms.some(a=>a.priority===1)||evaluated.unknown.some(a=>a.priority===1||a.id==='blocked-intake')||evaluated.unclassified?.status==='UNKNOWN';
    s.restartHold=s.profile==='P40'&&(evaluated.alarms.some(a=>a.id==='irc-unavailable')||evaluated.unknown.some(a=>a.id==='irc-unavailable'));
  }
  if(s.manualSensors){
    const tagged=manualSensors.view(s.manualSensors,s.now);
    if(tagged.alarms.some(a=>a.priority===1))s.observationHoldLatched=true;
    if(tagged.alarms.some(a=>a.id==='blocked-intake')){s.intakeBlockedHold=true;s.observationHoldLatched=true;}
    observedHold=observedHold||tagged.holdsWork;
  }
  s.observationHold=s.observationHoldLatched||observedHold||s.ashRecovery.held;
  if(s.latestReturn!==null){
    if(s.restartHold&&s.restartBlockedAt===null)s.restartBlockedAt=s.now;
    if(!s.restartHold&&s.restartBlockedAt!==null){s.restartDelayedS+=s.now-s.restartBlockedAt;s.restartBlockedAt=null;}
  }
  const faultAge=s.now-s.downAt;
  s.management=!s.trip&&(s.downAt===null||faultAge<LIMITS.networkCutS);
  s.bmsPower=s.downAt===null?'MAINS':faultAge<14400?'BATTERY':'UNAVAILABLE';
  s.fabric=s.management&&(s.downAt===null||PROFILES[s.profile].upsFabric);
  s.transport=!s.management?'DOWN':s.fibre?'FIBRE':s.cellular?'4G':'DOWN';
  s.intake=s.ash?'CLOSED_SIMULATED':'NORMAL_SIMULATED';
  const single=s.profile==='XS'&&s.feeds===1;
  const retained=s.profile==='XS'&&s.bothAt!==null&&s.now-s.bothAt<LIMITS.capLiftS;
  const cap=single||retained?LIMITS.feedCapW:(s.profile==='XS'&&s.fanFailed?LIMITS.fanCapW:null);
  // A past limit can still apply at a server after the reason for it clears.
  // An old checkpoint with a lost management link cannot prove the last setting.
  s.pendingCapRelease??=s.profile==='XS'&&(s.capRequest?.watts!=null||!s.capAvailable);
  if(cap!==null)s.pendingCapRelease=true;
  const waitingForRelease=cap===null&&s.pendingCapRelease&&(!s.capAvailable||s.servers.some(x=>x.capFault));
  if(cap===null&&!waitingForRelease)s.pendingCapRelease=false;
  if((s.capRequest?.watts??null)!==cap||s.capRequest?.available!==s.capAvailable){
    s.capRequest={watts:cap,at:s.now,available:s.capAvailable};
    s.capEvidence=s.servers.map(x=>({server:x.id,requestedW:cap,requestedAt:s.now,
      appliedW:cap===null?null:s.capAvailable&&!x.capFault?cap:null,
      readbackAt:s.capAvailable&&!x.capFault?s.now:null,
      elapsedSimSeconds:s.capAvailable&&!x.capFault?0:null,
      measuredHardwareMilliseconds:null,basis:'SIMULATED_READBACK',
      status:cap===null?(waitingForRelease&&(!s.capAvailable||x.capFault)?'UNAVAILABLE':'NO_CAP_REQUESTED'):
        s.capAvailable&&!x.capFault?'APPLIED_SIMULATED':'UNAVAILABLE'}));
  }
  const missingCap=cap!==null&&!s.capAvailable;
  s.powerHold=missingCap||(waitingForRelease&&!s.capAvailable);
  if(missingCap){
    if(s.nextShedAt===null)s.nextShedAt=s.now+LIMITS.shedSpacingS;
    if(s.now>=s.nextShedAt){
      // Input is a read-only, explicitly synthetic PDU sample. No inferred current
      // drop or invented device map after shedding; another sample is needed.
      const overloaded=s.pduReadings.filter(p=>p.quality==='SIMULATED'&&p.observedAt<=s.now&&s.now-p.observedAt<=60&&p.currentA>LIMITS.pduLimitA);
      const candidates=s.servers.filter(x=>x.on&&Number.isInteger(x.priority)&&x.priority>=1&&x.priority<=1000&&
        !s.shed.includes(x.id)&&overloaded.some(p=>p.servers.includes(x.id)))
        // Public part-b200: shed priority 1 is shed first. Equal values use
        // ascending server ID as an explicit deterministic fixture tie-break.
        .sort((a,b)=>a.priority-b.priority||a.id-b.id);
      if(!s.trip&&s.downAt===null&&s.feeds>0&&candidates.length){
        const x=candidates[0],pdu=overloaded.find(p=>p.servers.includes(x.id));
        s.shed.push(x.id);
        // Only a feed-related shed belongs to the feed restoration contract.
        // A later feed episode cannot authorize an earlier fan-only restart.
        s.feedShed??=[];
        if(single||retained)s.feedShed.push(x.id);
        s.powerEvents.push({at:s.now,kind:'SHED_SIMULATED',server:x.id,pdu:pdu.id,currentA:pdu.currentA,observedAt:pdu.observedAt,basis:'PUBLIC_MANUAL_MODEL',
          recoveryBasis:single||retained?'FEED_RESTORATION':'LOCAL_RECOVERY_POLICY_REQUIRED'});
        s.powerEvents=s.powerEvents.slice(-128);
      }
      s.nextShedAt=s.now+LIMITS.shedSpacingS;
    }
  }else s.nextShedAt=null;
  if(s.downAt===null&&s.feeds===2&&s.bothAt!==null&&s.now-s.bothAt>=LIMITS.capLiftS&&s.capAvailable&&!waitingForRelease&&!s.fanFailed){
    const recoverable=new Set(s.feedShed||[]);
    s.shed=s.shed.filter(id=>!recoverable.has(id));s.feedShed=[];
    // Consume this completed episode; it must never become reusable authority.
    s.bothAt=null;s.feedLostAt=null;
  }
  for(const x of s.servers){
    const ready=s.latestReturn===null||!s.restartHold&&s.now>=s.latestReturn+s.restartDelayedS+LIMITS.restartDelayS+(x.id-1)*LIMITS.restartSpacingS;
    const ashReady=s.ashRecovery.restartAt===null || s.now>=s.ashRecovery.restartAt+LIMITS.restartDelayS+(x.id-1)*LIMITS.restartSpacingS;
    x.on=!s.ashRecovery.held&&ashReady&&!s.trip&&!s.intakeBlockedHold&&s.downAt===null&&s.feeds>0&&ready&&!s.shed.includes(x.id)&&!(x.capFault&&(cap!==null||waitingForRelease));
    x.capW=x.on&&s.capAvailable?cap:null;
  }
}
function record(s,kind,value){
  const e={pod:s.pod,seq:++s.seq,at:s.now,kind,value};
  s.outbox.push(e);
  if(s.outbox.length>MAX_OUTBOX){s.outbox.shift();s.dropped++;}
  if(s.transport!=='DOWN'){
    s.noc.receipts.push(...s.outbox);
    if(s.noc.receipts.length>1024) s.noc.receipts.splice(0,s.noc.receipts.length-1024);
    s.outbox=[];
  }
}
function snapshot(s){
  const thermalReferenceInputs=s.profile==='P40'?Object.fromEntries(thermalReference.POINTS
    .filter(p=>s.alarmObservations?.points[p]).map(p=>[p,structuredClone(s.alarmObservations.points[p])])):null;
  const tagged=s.manualSensors?manualSensors.view(s.manualSensors,s.now):null;
  if(tagged)for(const r of tagged.readings){
    const entry=r.configuration&&s.configHistory.find(c=>c.definition.version===r.configuration.version);
    const next=entry&&s.configHistory[s.configHistory.indexOf(entry)+1];
    r.captureConfiguration=entry?structuredClone(entry.definition):null;
    r.configurationActiveAt=entry?.activeAt??null;r.configurationSupersededAt=next?.activeAt??null;
  }
  return {profile:s.profile,revision:PROFILES[s.profile].revision,at:s.now,pod:s.pod,
    transport:s.transport,management:s.management,bmsPower:s.bmsPower,fabric:s.fabric,
    intactFeeds:s.feeds,running:s.servers.filter(x=>x.on).length,servers:structuredClone(s.servers),
    ...(s.ashRecovery ? {ashRecovery:structuredClone(s.ashRecovery)} : {}),
    localAsh:s.ash,intake:s.intake,trip:s.trip,gridAvailable:s.downAt===null,alarms:alarms(s),configHash:s.config.hash,
    configuration:structuredClone(s.config),configurationActiveAt:s.configHistory.at(-1).activeAt,
    powerHold:s.powerHold,capEvidence:structuredClone(s.capEvidence),powerEvents:structuredClone(s.powerEvents),
    shedRecoveryRequired:s.shed.length>0&&s.capRequest?.watts===null,
    shedRecoveryBasis:s.shed.length>0&&s.capRequest?.watts===null?'LOCAL_RECOVERY_POLICY_REQUIRED':null,
    observationHold:s.observationHold,observationHoldLatched:s.observationHoldLatched,
    restartHold:s.restartHold,restartDelayedS:s.restartDelayedS,
    alarmMonitoring:s.alarmObservations||s.manualSensors?'OBSERVATION_MONITORED':'LEGACY_SCENARIO',
    alarmUnknown:s.alarmObservations?alarmInputs.evaluate(s.alarmObservations,s.now,s.profile).unknown:[],
    alarmUnclassified:s.alarmObservations?alarmInputs.evaluate(s.alarmObservations,s.now,s.profile).unclassified:null,
    manualSensors:tagged,
    thermalReferenceInputs,thermalReference:s.profile==='P40'?thermalReference.evaluate('P40',thermalReferenceInputs,s.now):null,
    jobs:structuredClone(s.jobs),buffered:s.outbox.length,dropped:s.dropped};
}
function publish(s){const view=snapshot(s);record(s,'state',view);if(s.transport!=='DOWN')s.noc.last=view;}
function place(s){
  const assigned=new Set(s.jobs.filter(j=>j.owner==='LOCAL'&&j.server!==null).map(j=>j.server));
  for(const j of s.jobs){
    if(j.owner==='LOCAL'){
      const x=s.servers.find(x=>x.id===j.server);
      if(s.powerHold||s.observationHold){j.owner='THROTTLED';j.server=null;assigned.delete(x.id);}
      else if(!x.on&&s.downAt===null&&!s.trip){j.owner='HELD';j.server=null;assigned.delete(x.id);}
      else if(x.on&&x.capW!==null&&j.watts>x.capW){j.owner='THROTTLED';j.server=null;assigned.delete(x.id);}
    }
  }
  for(const j of s.jobs.filter(j=>!s.powerHold&&!s.observationHold&&['HELD','THROTTLED'].includes(j.owner))){
    const x=s.servers.find(x=>x.on&&!assigned.has(x.id)&&(x.capW===null||x.capW>=j.watts));
    if(x){j.owner='LOCAL';j.server=x.id;assigned.add(x.id);}
  }
}
const bool=(x)=>{if(typeof x!=='boolean')throw Error('BOOLEAN');return x;};
function step(state,event){
  if(!event||!Number.isSafeInteger(event.at)||event.at<state.now||event.at>1e9) throw Error('MODEL_TIME');
  const s=structuredClone(state);
  // Publish each crossed observable timing boundary, including long time jumps.
  const due=new Set();
  if(s.downAt!==null) for(const d of [LIMITS.upsEscalationS,LIMITS.networkCutS,14400]) due.add(s.downAt+d);
  if(s.latestReturn!==null&&!s.restartHold) for(const x of s.servers) due.add(s.latestReturn+s.restartDelayedS+LIMITS.restartDelayS+(x.id-1)*LIMITS.restartSpacingS);
  if(s.ashRecovery?.restartAt!=null)for(const x of s.servers)due.add(s.ashRecovery.restartAt+LIMITS.restartDelayS+(x.id-1)*LIMITS.restartSpacingS);
  if(s.bothAt!==null) due.add(s.bothAt+LIMITS.capLiftS);
  if(s.alarmObservations){
    for(const r of Object.values(s.alarmObservations.points))due.add(r.observedAt+s.alarmObservations.maxAgeS+1);
    for(const [name,t] of Object.entries(s.alarmObservations.timers))due.add(t.since+(name==='lowAir'?16:120));
  }
  if(s.manualSensors)for(const p of Object.values(s.manualSensors.points))if(p.observedAt!==null)due.add(p.observedAt+61);
  if(s.nextShedAt!==null){
    // At most six decisions per fresh 60-second synthetic observation window.
    // After expiry the current is unknown; never extrapolate a physical reading.
    const lastFresh=Math.max(s.now,...s.pduReadings.map(p=>p.observedAt+60));
    for(let at=s.nextShedAt;at<event.at&&at<=lastFresh;at+=LIMITS.shedSpacingS)due.add(at);
  }
  for(const at of [...due].filter(t=>t>s.now&&t<event.at).sort((a,b)=>a-b)){
    s.now=at;refresh(s);place(s);publish(s);
  }
  s.now=event.at;
  // A link or device failure at the release deadline takes effect before the
  // new limit can be treated as confirmed. Events at earlier times ran above.
  if(event.kind!=='cap-link'&&event.kind!=='cap-fixture')refresh(s);
  const wasConnected=s.transport!=='DOWN';
  switch(event.kind){
    case 'clock':break;
    case 'wan':s.fibre=bool(event.fibre);s.cellular=bool(event.cellular);break;
    case 'grid':
      if(bool(event.up)){
        if(s.downAt!==null){
          s.downAt=null;s.latestReturn=s.now;s.restartDelayedS=0;s.restartBlockedAt=null;
          if(s.profile==='XS'&&s.feeds===2&&s.feedLostAt!==null)s.bothAt=s.now;
        }
      }else if(s.downAt===null){
        s.downAt=s.now;s.latestReturn=null;s.restartDelayedS=0;s.restartBlockedAt=null;
        // An unpowered interval is not stable operation on both feeds.
        s.bothAt=null;
        for(const j of s.jobs) if(j.owner==='LOCAL'){
          j.owner='UNCERTAIN';j.server=null;
        }
      }
      break;
    case 'feeds':
      if(![0,1,2].includes(event.count))throw Error('FEEDS');
      if(event.count===1&&s.feeds!==1){s.feedLostAt=s.now;s.bothAt=null;}
      if(event.count===2&&s.feeds!==2&&s.feedLostAt!==null&&s.downAt===null)s.bothAt=s.now;
      if(event.count===0)s.bothAt=null;
      s.feeds=event.count;break;
    case 'fan':s.fanFailed=bool(event.failed);break;
    case 'cap-link':s.capAvailable=bool(event.available);break; // Local simulated Redfish reachability, not a physical write.
    case 'pdu-observation':{
      if(s.profile!=='XS'||typeof event.id!=='string'||!/^[A-Za-z0-9._-]{1,48}$/.test(event.id)||
        !Array.isArray(event.servers)||!event.servers.length||event.servers.some(id=>!s.servers.some(x=>x.id===id))||
        new Set(event.servers).size!==event.servers.length||!Number.isSafeInteger(event.observedAt)||event.observedAt<0||event.observedAt>s.now||
        !['SIMULATED','MISSING','INVALID','STALE'].includes(event.quality)||
        event.quality==='SIMULATED'&&(!Number.isFinite(event.currentA)||event.currentA<0))throw Error('PDU_OBSERVATION');
      const old=s.pduReadings.find(p=>p.id===event.id);
      if(old&&event.observedAt<old.observedAt)throw Error('PDU_OBSERVATION_ORDER');
      s.pduReadings=s.pduReadings.filter(p=>p.id!==event.id);
      if(s.pduReadings.length>=32)throw Error('PDU_OBSERVATION_LIMIT');
      s.pduReadings.push({id:event.id,servers:[...event.servers],quality:event.quality,observedAt:event.observedAt,
        currentA:event.quality==='SIMULATED'?event.currentA:null,mappingBasis:'EXPLICIT_FIXTURE_MAPPING'});break;}
    case 'server-priority':{
      const x=s.servers.find(x=>x.id===event.server);
      if(!x||!Number.isInteger(event.priority)||event.priority<1||event.priority>1000)throw Error('SERVER_PRIORITY');
      x.priority=event.priority;break;}
    case 'cap-fixture':{
      const server=s.servers.find(x=>x.id===event.server);if(!server)throw Error('SERVER');
      server.capFault=bool(event.fails);s.capRequest=null;break;}
    case 'observation':
      s.alarmObservations=alarmInputs.observe(s.alarmObservations||alarmInputs.initial(s.profile),event,s.profile);
      if(event.point==='ash_mode'){
        const point=s.alarmObservations.points.ash_mode;
        if(point && ['GOOD','SIMULATED'].includes(point.quality) && event.at-point.observedAt<=s.alarmObservations.maxAgeS)
          s.panelAsh=point.value;
      }
      break;
    case 'sensor-frame':{
      if(s.profile!=='XS')throw Error('SENSOR_PROFILE');
      const entry=s.configHistory.find(c=>c.definition.version===event.configVersion);
      const next=entry&&s.configHistory[s.configHistory.indexOf(entry)+1];
      if(!entry||event.configHash!==entry.definition.hash||event.observedAt<entry.activeAt||
        next&&event.observedAt>next.activeAt)throw Error('SENSOR_CONFIGURATION');
      s.manualSensors=manualSensors.capture(s.manualSensors||manualSensors.initial(s.profile),event);
      s.pm10Reference=ashReference.capture(s.pm10Reference,s.manualSensors.points['AT-101'],event.at);break;
    }
    case 'trip':
      s.trip=true;
      for(const j of s.jobs) if(j.owner==='LOCAL'){j.owner='UNCERTAIN';j.server=null;}
      break; // No remote or automatic reset in this model.
    case 'ash-review': {
      const panel=s.alarmObservations?.points.ash_mode;
      const panelClear=!panel || (['SIMULATED','GOOD'].includes(panel.quality) && panel.value===false && s.now-panel.observedAt<=s.alarmObservations.maxAgeS);
      if(s.profile!=='XS'||s.ash||!s.ashRecovery.held||s.trip||s.downAt!==null||s.feeds===0||
          s.observationHoldLatched||!panelClear||!ashReference.clearanceCurrent(s.pm10Reference,s.now)||
          (s.pm10Reference && s.pm10Reference.config!==s.config.hash))throw Error('ASH_REVIEW_DENIED');
      s.ashRecovery={held:false,restartAt:s.now};break;
    }
    case 'ash': s.reportedAsh=bool(event.active);break; // Local BMS observation, not an actuator.
    case 'alarm':{
      if(!Object.hasOwn(catalog,event.id)||derived.has(event.id)||![s.profile,'both'].includes(catalog[event.id].profile))throw Error('ALARM');
      const set=new Set(s.observed);if(bool(event.active))set.add(event.id);else set.delete(event.id);
      s.observed=[...set];break;}
    case 'config':{
      if(!wasConnected||s.trip||event.version!==s.config.version+1||s.configHistory.length>=256)throw Error('CONFIG_AUTHORITY_OR_ORDER');
      s.config=config(s.profile,event.version,event.settings);
      s.configHistory.push({activeAt:s.now,definition:s.config});break;}
    case 'instrument':record(s,'instrument',instrumentReading(event.reading,s.pod));break;
    case 'meter':{
      const quantity=event.quantity??'power';
      const measurement=meterSchema.descriptor(event.id,s.profile,quantity,event.channel),unit=measurement?.unit;
      if(!unit||!Number.isSafeInteger(event.observedAt)||event.observedAt<0||event.observedAt>s.now||
        !meterSchema.validValue(measurement,event.value)||(event.unit!==undefined&&event.unit!==unit)||
        event.quality!==undefined&&event.quality!=='SIMULATED')throw Error('METER');
      const entry=s.configHistory.find(x=>x.definition.version===event.configVersion);
      const next=entry&&s.configHistory[s.configHistory.indexOf(entry)+1];
      // The collection path supplies the version at capture; time alone cannot
      // resolve a reading on the same simulated second as a configuration change.
      if(event.sampleId!==undefined&&(typeof event.sampleId!=='string'||!/^[A-Za-z0-9._-]{1,48}$/.test(event.sampleId)))throw Error('METER_SAMPLE_ID');
      if(!entry||event.configHash!==entry.definition.hash||event.observedAt<entry.activeAt||(next&&event.observedAt>next.activeAt))throw Error('METER_CONFIGURATION');
      const counterEpoch=event.counterEpoch??'fixture-meter-1';
      if(typeof counterEpoch!=='string'||!/^[A-Za-z0-9._-]{1,48}$/.test(counterEpoch))throw Error('METER_COUNTER_EPOCH');
      record(s,'meter',{id:event.id,profile:s.profile,quantity,source:event.id==='PM-01'?'MODBUS_FIXTURE':'PCP-01_FIXTURE',unit,value:event.value,
        ...(event.channel===undefined?{}:{channel:event.channel}),
        observedAt:event.observedAt,quality:'SIMULATED',configVersion:event.configVersion,configHash:event.configHash,
        configuration:structuredClone(entry.definition),configurationActiveAt:entry.activeAt,
        configurationSupersededAt:next?.activeAt??null,...(quantity==='energy'?{counterEpoch}:{}),
        ...(event.sampleId===undefined?{}:{sampleId:event.sampleId})});break;}
    case 'job':
      if(!wasConnected||s.trip||s.downAt!==null||s.feeds===0||s.powerHold||s.observationHold||s.jobs.length>=128||!(/^[a-zA-Z0-9.-]{1,48}$/).test(event.id)||
        s.jobs.some(j=>j.id===event.id)||!Number.isInteger(event.watts)||event.watts<1||event.watts>PROFILES[s.profile].fixtureMaxJobW)throw Error('ADMISSION');
      s.jobs.push({id:event.id,owner:'HELD',server:null,watts:event.watts,portable:bool(event.portable),checkpoint:bool(event.checkpoint)});break;
    case 'release':{
      const j=s.jobs.find(x=>x.id===event.id);
      if(!wasConnected||!j||j.owner!=='UNCERTAIN'||event.fixtureStopReceipt!==true)throw Error('OWNERSHIP');
      j.owner=j.portable&&j.checkpoint?'RELEASED_TO_NOC':'HELD';break;
    }
    default:throw Error('EVENT');
  }
  refresh(s);place(s);publish(s);return s;
}
module.exports={create,step,snapshot,config,PROFILES,LIMITS,MAX_OUTBOX,LATCHING_INDICATIONS};
