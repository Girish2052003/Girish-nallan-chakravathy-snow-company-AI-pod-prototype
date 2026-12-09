'use strict';
const {compareAlarmRows,compareSimultaneousEvents,manualReference}=require('./alarm-order');

// Read-only presentation/accounting helpers for the public Snow Power manual's
// start-console and start-trend articles (reviewed 2026-12-07). These functions
// consume fixture evidence. They have no device, network, reset or alert API.
const {createHash}=require('node:crypto');
const ALARM_SCHEMA='snow.alarm-report/1',POWER_SCHEMA='snow.power-window/1';
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,64}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x);
const timeOk=x=>Number.isSafeInteger(x)&&x>=0&&x<=1e9;
const hashOk=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const GOOD=new Set(['GOOD','SIMULATED']);
const QUALITY=new Set([...GOOD,'MISSING','UNAVAILABLE','INVALID','STALE','SUSPECT']);
const PRIORITIES=Object.freeze({
  1:Object.freeze({number:1,shape:'square',glyph:'■',colour:'red',text:'P1 — act now'}),
  2:Object.freeze({number:2,shape:'triangle',glyph:'▲',colour:'amber',text:'P2 — act today'}),
  3:Object.freeze({number:3,shape:'circle',glyph:'●',colour:'grey',text:'P3 — information'})
});
const CLEARED=Object.freeze({number:null,shape:'circle',glyph:'●',colour:'grey',text:'Cleared'});
const clone=x=>structuredClone(x);
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const family=id=>['ups-initial','ups-prolonged'].includes(id)?'ups-battery':id;
const exactKeys=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===[...keys].sort().join(',');

function alarmInput(snapshot,quality){
  if(!snapshot||!idOk(snapshot.pod)||!['XS','P40'].includes(snapshot.profile)||!timeOk(snapshot.at)||
    !Array.isArray(snapshot.alarms)||snapshot.alarms.length>64||!['FRESH','STALE','MISSING','INVALID','UNKNOWN'].includes(quality))throw Error('REPORT_ALARM_SNAPSHOT');
  const alarms=clone(snapshot.alarms),unknown=clone(snapshot.alarmUnknown??[]),seen=new Set();
  for(const a of alarms){
    if(!a||!idOk(a.id)||![1,2,3].includes(a.priority)||a.status!==undefined&&a.status!=='ACTIVE'||seen.has(a.id)||
      a.basis!==undefined&&(typeof a.basis!=='string'||a.basis.length>128)||
      a.clauses!==undefined&&(!Array.isArray(a.clauses)||a.clauses.length>64||a.clauses.some(c=>!c||!idOk(c.id)||!['ACTIVE','INACTIVE','UNKNOWN'].includes(c.status))))throw Error('REPORT_ALARM_ROW');
    seen.add(a.id);
  }
  if(!Array.isArray(unknown)||unknown.length>64||unknown.some(a=>!a||!idOk(a.id)||![1,2,3].includes(a.priority)))throw Error('REPORT_UNKNOWN_ROW');
  // A caller may omit the optional aggregate, but an explicitly unknown
  // clause is still missing evidence. It must not be erased by that omission.
  for(const a of alarms)if(a.clauses?.some(c=>c.status==='UNKNOWN')&&!unknown.some(x=>x.id===a.id))
    unknown.push({id:a.id,priority:a.priority,status:'UNKNOWN',partial:true,
      missingClauses:a.clauses.filter(c=>c.status==='UNKNOWN').map(c=>c.id)});
  const unclassified=snapshot.alarmUnclassified??null;
  if(unclassified&&(!idOk(unclassified.id)||!['ACTIVE','INACTIVE','UNKNOWN'].includes(unclassified.status)||unclassified.priority!==null||
    unclassified.uncertain!==undefined&&typeof unclassified.uncertain!=='boolean'))throw Error('REPORT_UNCLASSIFIED');
  return {pod:snapshot.pod,profile:snapshot.profile,at:snapshot.at,quality,
    alarms:alarms.sort(compareAlarmRows),
    unknown:unknown.sort(compareAlarmRows),unclassified:clone(unclassified),
    protectiveHold:!!(snapshot.observationHold||snapshot.observationHoldLatched||snapshot.powerHold||snapshot.restartHold)};
}
function headerFor(v){
  const counts={P1:0,P2:0,P3:0};for(const a of v.alarms)counts['P'+a.priority]++;
  const uncertain=v.quality!=='FRESH'||v.unknown.length>0||v.unclassified?.status==='UNKNOWN'||v.unclassified?.uncertain===true;
  // Unknown is an explicit prototype extension: unavailable evidence is never a
  // Normal indication. A known P1/P2 keeps its severity and discloses uncertainty.
  const status=counts.P1?'Fault':counts.P2?'Degraded':uncertain?'Unknown':v.protectiveHold||v.unclassified?.status==='ACTIVE'?'Degraded':'Normal';
  return {pod:v.pod,profile:v.profile,at:v.at,status,counts,uncertain,observationQuality:v.quality,
    protectiveHold:v.protectiveHold,unknown:clone(v.unknown),unclassified:clone(v.unclassified),
    alarms:v.alarms.map(a=>({...a,manualReference:manualReference(a.id),symbol:PRIORITIES[a.priority],priorityText:PRIORITIES[a.priority].text})),
    mode:'SIMULATION_ONLY',source:{url:'https://power.snowpod.eu/',articles:['field-alarms','start-console','start-trend']}};
}
function alarmHeader(snapshot,{quality='FRESH'}={}){return headerFor(alarmInput(snapshot,quality));}
function grouped(alarms){
  const result=Object.create(null);
  for(const a of alarms){
    const key=family(a.id),old=result[key];
    const stage=a.id==='fire-escalation'?(a.clauses?.some(c=>c.id==='released'&&c.status==='ACTIVE')?3:
      a.clauses?.some(c=>c.id==='confirmed'&&c.status==='ACTIVE')?2:1):0;
    if(!old||a.priority<old.priority||a.priority===old.priority&&stage>old.stage)
      result[key]={id:key,alarmIds:[a.id],priority:a.priority,stage,basis:a.basis??'UNSPECIFIED_FIXTURE_BASIS',confidence:'KNOWN'};
    else old.alarmIds.push(a.id);
  }
  return result;
}
function createAlarmReporter({state}={}){
  let saved=state===undefined?{schema:ALARM_SCHEMA,pod:null,profile:null,lastAt:null,lastSequence:null,lastHash:null,active:{}}:clone(state);
  if(!exactKeys(saved,['schema','pod','profile','lastAt','lastSequence','lastHash','active'])||saved.schema!==ALARM_SCHEMA||
    !saved.active||typeof saved.active!=='object'||Array.isArray(saved.active)||Object.keys(saved.active).length>64||
    saved.lastAt!==null&&!timeOk(saved.lastAt)||saved.lastSequence!==null&&(!Number.isSafeInteger(saved.lastSequence)||saved.lastSequence<1)||
    saved.lastAt===null&&(saved.pod!==null||saved.profile!==null||saved.lastHash!==null||saved.lastSequence!==null||Object.keys(saved.active).length)||
    saved.lastAt!==null&&(!idOk(saved.pod)||!['XS','P40'].includes(saved.profile)||!hashOk(saved.lastHash)))throw Error('REPORT_STATE');
  for(const [id,a] of Object.entries(saved.active))if(!idOk(id)||!exactKeys(a,['id','alarmIds','priority','stage','basis','confidence'])||
    a.id!==id||![1,2,3].includes(a.priority)||!(id==='fire-escalation'?[1,2,3].includes(a.stage):a.stage===0)||
    !['KNOWN','UNKNOWN'].includes(a.confidence)||typeof a.basis!=='string'||a.basis.length>128||!Array.isArray(a.alarmIds)||
    !a.alarmIds.length||a.alarmIds.length>64||new Set(a.alarmIds).size!==a.alarmIds.length||a.alarmIds.some(x=>!idOk(x)||family(x)!==id))throw Error('REPORT_STATE');
  return {
    observe(snapshot,{quality='FRESH',sequence=null}={}){
      const v=alarmInput(snapshot,quality);
      // The persisted schema-1 snapshot hash predates CTL table sorting.
      // Keep that canonical encoding so an unchanged replay still deduplicates.
      const encoded=digest({...v,alarms:[...v.alarms].sort((a,b)=>a.priority-b.priority||a.id.localeCompare(b.id)),
        unknown:[...v.unknown].sort((a,b)=>a.id.localeCompare(b.id))});
      if(sequence!==null&&(!Number.isSafeInteger(sequence)||sequence<1))throw Error('REPORT_SEQUENCE');
      if(saved.lastSequence!==null&&sequence===null)throw Error('REPORT_SEQUENCE_REQUIRED');
      if(saved.pod!==null&&(saved.pod!==v.pod||saved.profile!==v.profile))throw Error('REPORT_IDENTITY');
      if(saved.lastAt!==null&&(v.at<saved.lastAt||sequence!==null&&saved.lastSequence!==null&&sequence<saved.lastSequence))throw Error('REPORT_SNAPSHOT_ORDER');
      if(v.at===saved.lastAt&&encoded===saved.lastHash&&(sequence===null||sequence===saved.lastSequence))return {header:headerFor(v),events:[],duplicate:true};
      if(saved.lastAt!==null&&(sequence!==null&&saved.lastSequence!==null&&sequence<=saved.lastSequence||v.at===saved.lastAt&&(sequence===null||saved.lastSequence===null)))throw Error('REPORT_SNAPSHOT_CONFLICT');
      const current=grouped(v.alarms),unknown=new Set(v.unknown.map(a=>family(a.id))),next=Object.create(null),events=[];
      const emit=(kind,a,old=null)=>events.push({at:v.at,pod:v.pod,kind,id:a.id,alarmIds:[...a.alarmIds],
        priorityBefore:old?.priority??null,priorityAfter:kind==='CLEARED'?null:a.priority,
        manualReference:manualReference(a.alarmIds[0]),stageBefore:old?.stage??null,stageAfter:kind==='CLEARED'?null:a.stage,basis:a.basis,
        symbol:kind==='CLEARED'?CLEARED:PRIORITIES[a.priority],mode:'SIMULATION_ONLY'});
      for(const [id,a] of Object.entries(current)){
        const old=saved.active[id];next[id]={...a};
        if(v.quality!=='FRESH'){
          next[id]={...(old??a),confidence:'UNKNOWN'};if(old?.confidence==='KNOWN')emit('EVIDENCE_LOST',old,old);continue;
        }
        const partial=unknown.has(id);
        // A grouped alarm can remain active while a more severe subordinate
        // condition becomes unknown (for example fire alarm still reported,
        // gas-release feedback missing). That is lost evidence, not recovery.
        // Keep the previous severity/stage until fresh complete evidence can
        // lower it; independently observed worsening remains reportable.
        if(partial&&old&&(a.priority>old.priority||a.priority===old.priority&&a.stage<old.stage)){
          next[id]={...old,confidence:'UNKNOWN'};
          if(old.confidence==='KNOWN')emit('EVIDENCE_LOST',old,old);
          continue;
        }
        next[id].confidence=partial?'UNKNOWN':'KNOWN';
        if(!old)emit('RAISED',a);
        else if(a.priority<old.priority||a.priority===old.priority&&a.stage>old.stage)emit('ESCALATED',a,old);
        else if(a.priority>old.priority||a.priority===old.priority&&a.stage<old.stage)emit('DEESCALATED',a,old);
        else if(partial&&old.confidence==='KNOWN')emit('EVIDENCE_LOST',old,old);
        else if(!partial&&old.confidence==='UNKNOWN')emit('EVIDENCE_RESTORED',a,old);
      }
      for(const [id,old] of Object.entries(saved.active))if(!current[id]){
        if(v.quality!=='FRESH'||unknown.has(id)){
          next[id]={...old,confidence:'UNKNOWN'};if(old.confidence==='KNOWN')emit('EVIDENCE_LOST',old,old);
        }else emit('CLEARED',old,old);
      }
      if(Object.keys(next).length>64)throw Error('REPORT_ALARM_LIMIT');
      saved={schema:ALARM_SCHEMA,pod:v.pod,profile:v.profile,lastAt:v.at,lastSequence:sequence,lastHash:encoded,active:next};
      return {header:headerFor(v),events:events.sort(compareSimultaneousEvents),duplicate:false};
    },
    snapshot(){return clone(saved);}
  };
}

function configurationHistory(input){
  if(!Array.isArray(input)||input.length<1||input.length>256)throw Error('REPORT_CONFIGURATIONS');
  const rows=input.map(c=>({version:c?.definition?.version??c?.version,hash:c?.definition?.hash??c?.hash,activeAt:c?.activeAt}));
  rows.sort((a,b)=>a.version-b.version);
  for(let i=0;i<rows.length;i++){
    const r=rows[i],old=rows[i-1];
    if(!Number.isSafeInteger(r.version)||r.version<1||!hashOk(r.hash)||!timeOk(r.activeAt)||old&&(r.version!==old.version+1||r.activeAt<old.activeAt))throw Error('REPORT_CONFIGURATION_HISTORY');
  }
  return rows;
}
function fromMeterReceipt(receipt){
  const v=receipt?.value;
  if(receipt?.kind!=='meter'||!idOk(receipt.pod)||!v||v.quantity!=='power'||!['kW','kWth'].includes(v.unit))throw Error('REPORT_METER_RECEIPT');
  return {pod:receipt.pod,device:v.id,sampleId:v.sampleId,value:v.value,unit:v.unit,quality:v.quality,
    observedAt:v.observedAt,receivedAt:receipt.at,configVersion:v.configVersion,configHash:v.configHash};
}
function powerWindow({boundary,samples,configurations,from,to,asOf,maxHoldS}={}){
  if(!boundary||!idOk(boundary.pod)||!idOk(boundary.device)||
    !['FACILITY_TOTAL','IT_NETWORK','COOLING','HEAT_RECOVERY'].includes(boundary.kind)||
    boundary.unit!==(boundary.kind==='HEAT_RECOVERY'?'kWth':'kW'))throw Error('REPORT_BOUNDARY');
  if(!timeOk(from)||!timeOk(to)||to<=from||to-from>31*86400||!timeOk(asOf)||asOf<to||
    !Number.isSafeInteger(maxHoldS)||maxHoldS<1||maxHoldS>86400)throw Error('REPORT_WINDOW_POLICY');
  if(!Array.isArray(samples)||samples.length>4096)throw Error('REPORT_SAMPLE_LIMIT');
  const history=configurationHistory(configurations),byVersion=new Map(history.map((c,i)=>[c.version,{...c,next:history[i+1]?.activeAt??null}]));
  if(history.some(c=>c.activeAt>asOf))throw Error('REPORT_CONFIGURATION_FUTURE');
  const seen=new Map(),captures=new Map(),byConfig=new Map(),points=new Set([from,to]);let duplicates=0;
  for(const raw of samples){
    if(!raw||raw.pod!==boundary.pod||raw.device!==boundary.device||raw.unit!==boundary.unit||!idOk(raw.sampleId)||
      !timeOk(raw.observedAt)||raw.observedAt>asOf||!timeOk(raw.receivedAt)||raw.receivedAt<raw.observedAt||raw.receivedAt>asOf||!QUALITY.has(raw.quality))throw Error('REPORT_SAMPLE');
    const cfg=byVersion.get(raw.configVersion);
    // At a configuration boundary the supplied capture version disambiguates
    // which side observed the point; no hold crosses that boundary below.
    if(!cfg||raw.configHash!==cfg.hash||raw.observedAt<cfg.activeAt||cfg.next!==null&&raw.observedAt>cfg.next)throw Error('REPORT_SAMPLE_CONFIGURATION');
    let value=null,quality=raw.quality,reason=GOOD.has(quality)?null:quality;
    if(GOOD.has(quality)){
      if(typeof raw.value!=='number'||!Number.isFinite(raw.value)||raw.value<0){quality='INVALID';reason='INVALID_VALUE';}
      else value=raw.value;
    }
    const r={sampleId:raw.sampleId,observedAt:raw.observedAt,configVersion:cfg.version,configHash:cfg.hash,quality,value,reason};
    const canonical=JSON.stringify(r),prior=seen.get(raw.sampleId);
    if(prior!==undefined){if(prior!==canonical)throw Error('REPORT_SAMPLE_CONFLICT');duplicates++;continue;}
    seen.set(raw.sampleId,canonical);
    const captureKey=cfg.version+'/'+raw.observedAt,capture=JSON.stringify([quality,value,reason]);
    if(captures.has(captureKey)&&captures.get(captureKey)!==capture)throw Error('REPORT_CAPTURE_CONFLICT');
    captures.set(captureKey,capture);
    if(!byConfig.has(cfg.version))byConfig.set(cfg.version,[]);byConfig.get(cfg.version).push(r);
    for(const t of [r.observedAt,r.observedAt+maxHoldS])if(t>from&&t<to)points.add(t);
  }
  for(const rows of byConfig.values())rows.sort((a,b)=>a.observedAt-b.observedAt||a.sampleId.localeCompare(b.sampleId));
  for(const c of history)if(c.activeAt>from&&c.activeAt<to)points.add(c.activeAt);
  function at(t){
    const cfg=history.findLast(c=>c.activeAt<=t);
    if(!cfg)return {reason:'UNKNOWN_CONFIGURATION',configVersion:null,configHash:null};
    const rows=byConfig.get(cfg.version)??[];
    let low=0,high=rows.length-1,index=-1;
    while(low<=high){const mid=(low+high)>>1;if(rows[mid].observedAt<=t){index=mid;low=mid+1;}else high=mid-1;}
    const sample=rows[index],base={configVersion:cfg.version,configHash:cfg.hash};
    if(!sample)return {...base,reason:'MISSING_READING_FOR_CONFIGURATION'};
    if(!GOOD.has(sample.quality))return {...sample,reason:sample.reason};
    if(t>=sample.observedAt+maxHoldS)return {...sample,reason:'STALE'};
    return {...sample,reason:null};
  }
  const times=[...points].sort((a,b)=>a-b),segments=[],gaps=[];let kwSeconds=0,coveredSeconds=0;
  for(let i=0;i<times.length-1;i++){
    const start=times[i],end=times[i+1],r=at(start),seconds=end-start;
    if(r.reason){
      const last=gaps.at(-1);
      if(last&&last.to===start&&last.reason===r.reason&&last.configVersion===r.configVersion)last.to=end;
      else gaps.push({from:start,to:end,reason:r.reason,configVersion:r.configVersion,configHash:r.configHash});
    }else{
      segments.push({from:start,to:end,seconds,powerKW:r.value,quality:r.quality,sampleId:r.sampleId,
        observedAt:r.observedAt,configVersion:r.configVersion,configHash:r.configHash});
      kwSeconds+=r.value*seconds;coveredSeconds+=seconds;
    }
  }
  if(!Number.isFinite(kwSeconds))throw Error('REPORT_NUMERIC_RANGE');
  const complete=gaps.length===0,spanSeconds=to-from,now=at(to),values=segments.map(s=>s.powerKW);
  const configurationWindows=history.map((c,i)=>({...c,from:Math.max(from,c.activeAt),to:Math.min(to,history[i+1]?.activeAt??to)})).filter(c=>c.to>c.from);
  return {schema:POWER_SCHEMA,mode:'SIMULATION_ONLY',boundary:clone(boundary),from,to,asOf,spanSeconds,coveredSeconds,complete,
    windowEndKW:now.reason?null:now.value,windowEndQuality:now.reason??now.quality,evaluatedAt:to,
    minimumKW:values.length?Math.min(...values):null,maximumKW:values.length?Math.max(...values):null,
    meanKW:complete?kwSeconds/spanSeconds:null,meanCoveredKW:coveredSeconds?kwSeconds/coveredSeconds:null,
    energyKWh:complete?kwSeconds/3600:null,partialEnergyKWh:kwSeconds/3600,energyUnit:boundary.unit==='kW'?'kWh':'kWhth',
    duplicates,segments,gaps,configurationWindows,
    policy:{interpolation:'LEFT_HOLD_UNTIL_NEXT_CAPTURE_OR_EXPIRY',maxHoldS,basis:'FIXTURE_POLICY_NOT_SNOW_REQUIREMENT',
      window:'[from,to)',minimumMaximum:'COVERED_INTERVALS_ONLY',configurationHistory:'CALLER_SUPPLIED_COMPLETE_HISTORY_THROUGH_ASOF',
      incompleteWindow:'NO_FULL_WINDOW_MEAN_OR_ENERGY',fieldSamplingAndCalibration:'NOT_VERIFIED'}};
}
function pue({facility,itNetwork,minimumItKW}={}){
  if(typeof minimumItKW!=='number'||!Number.isFinite(minimumItKW)||minimumItKW<0)throw Error('REPORT_PUE_POLICY');
  const base={value:null,minimumItKW,mode:'SIMULATION_ONLY',policy:'FIXTURE_POLICY_NOT_SNOW_REQUIREMENT',
    boundary:'PM-01 FACILITY_TOTAL / independently supplied IT_NETWORK',reason:null};
  if(!facility)return {...base,reason:'MISSING_FACILITY_BOUNDARY'};
  if(!itNetwork)return {...base,reason:'MISSING_IT_NETWORK_BOUNDARY'};
  for(const r of [facility,itNetwork])if(r.schema!==POWER_SCHEMA||r.mode!=='SIMULATION_ONLY'||r.boundary?.unit!=='kW')throw Error('REPORT_PUE_INPUT');
  if(facility.boundary.kind!=='FACILITY_TOTAL'||facility.boundary.device!=='PM-01'||itNetwork.boundary.kind!=='IT_NETWORK'||facility.boundary.pod!==itNetwork.boundary.pod||facility.boundary.device===itNetwork.boundary.device)
    return {...base,reason:'INVALID_OR_OVERLAPPING_BOUNDARY'};
  if(facility.from!==itNetwork.from||facility.to!==itNetwork.to||JSON.stringify(facility.configurationWindows)!==JSON.stringify(itNetwork.configurationWindows))
    return {...base,reason:'WINDOW_OR_CONFIGURATION_MISMATCH'};
  if(!facility.complete||!itNetwork.complete||facility.gaps.length||itNetwork.gaps.length)return {...base,reason:'INCOMPLETE_WINDOW'};
  if(![facility.energyKWh,itNetwork.energyKWh,facility.meanKW,itNetwork.meanKW].every(x=>typeof x==='number'&&Number.isFinite(x)&&x>=0))throw Error('REPORT_PUE_INPUT');
  if(itNetwork.meanKW<=minimumItKW||itNetwork.energyKWh<=0)return {...base,reason:'INSUFFICIENT_IT_LOAD'};
  if(facility.energyKWh<itNetwork.energyKWh)return {...base,reason:'INCONSISTENT_BOUNDARIES'};
  const value=facility.energyKWh/itNetwork.energyKWh;
  if(!Number.isFinite(value))return {...base,reason:'UNREPRESENTABLE_RATIO'};
  return {...base,value,from:facility.from,to:facility.to,
    pod:facility.boundary.pod,facilityDevice:facility.boundary.device,itNetworkDevice:itNetwork.boundary.device};
}
module.exports={PRIORITIES,alarmHeader,createAlarmReporter,fromMeterReceipt,powerWindow,pue};
