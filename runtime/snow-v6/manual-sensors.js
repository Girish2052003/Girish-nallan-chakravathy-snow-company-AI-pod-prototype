'use strict';

// Read-only XS sensor inventory from the public Snow Power manual, part-sensor.
// Tag identities and roles are public; these canonical units are an explicit
// fixture convention, not vendor registers, scaling, calibration or wire units.
// Every capture is a complete frame. Missing tags are unknown, never zero.
const {createHash}=require('node:crypto');
const SCHEMA='snow.xs-manual-sensors.v1',MAX_HISTORY=64,MAX_CONFIGURATIONS=256;
const QUALITY=new Set(['GOOD','SIMULATED','MISSING','UNAVAILABLE','INVALID','STALE','SUSPECT']);
const GOOD=new Set(['GOOD','SIMULATED']);
const SOURCE=Object.freeze({url:'https://power.snowpod.eu/',article:'part-sensor',basis:'PUBLIC_EDUCATIONAL_MANUAL'});
const definitions=[
  ['TT-101','Outside temperature','Cel',-273.15],
  ['MT-101','Outside humidity','%',0,100],
  ['AT-101','Outside dust PM10','ug/m3',0],
  ['PDT-102','Intake pressure drop','Pa',0],
  ['PDT-101','Filter pressure drop','Pa',0],
  ['TT-102','Mixed air at fans','Cel',-273.15],
  ['TT-111','Rack R1 inlet','Cel',-273.15],
  ['TT-112','Rack R2 inlet','Cel',-273.15],
  ['TT-113','Rack R3 inlet','Cel',-273.15],
  ['MT-111','Aisle humidity','%',0,100],
  ['PDT-111','Aisle pressure over hot zone','Pa',null],
  ['TT-121','Hot zone temperature','Cel',-273.15],
  ['TT-122','Exhaust temperature','Cel',-273.15],
  ['TT-131','Power room temperature','Cel',-273.15]
];
const TAGS=Object.freeze(Object.fromEntries(definitions.map(([tag,label,unit,min,max=null])=>
  [tag,Object.freeze({tag,label,unit,min,max})])));
const IDS=Object.freeze(Object.keys(TAGS)),RACKS=Object.freeze(['TT-111','TT-112','TT-113']);
const POLICY=Object.freeze({id:'ALL_14_XS_TAGS_REQUIRED_FOR_WORK_FIXTURE_POLICY',
  provenance:'CONSERVATIVE_FIXTURE_POLICY_NOT_SNOW_CRITICALITY_OR_COMMISSIONING',
  units:'NORMALIZED_FIXTURE_CONVENTIONS_NOT_VENDOR_WIRE_UNITS',
  fullFrame:true,localControls:'READ_ONLY_NO_ACTUATION_OR_RESET'});
const time=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e9;
const hash=s=>createHash('sha256').update(s).digest('hex');
const validValue=(spec,value)=>typeof value==='number'&&Number.isFinite(value)&&
  (spec.min===null||value>=spec.min)&&(spec.max===null||value<=spec.max);
function configuration(version,digest){
  if(version===undefined&&digest===undefined)return null;
  if(!Number.isSafeInteger(version)||version<1||version>1e6||typeof digest!=='string'||!/^[a-f0-9]{64}$/.test(digest))throw Error('SENSOR_CONFIGURATION');
  return {version,hash:digest};
}
function blank(tag){return {tag,unit:TAGS[tag].unit,reportedUnit:null,value:null,quality:'MISSING',
  observedAt:null,receivedAt:null,reason:'NO_CAPTURE',configuration:null};}
function initial(profile='XS'){
  if(profile!=='XS')throw Error('SENSOR_PROFILE');
  return {schema:SCHEMA,profile,lastReceivedAt:0,points:Object.fromEntries(IDS.map(tag=>[tag,blank(tag)])),
    configurations:{},receipts:{frames:0,accepted:0,duplicates:0,late:0,conflicts:0},history:[]};
}
function assertState(s){
  if(!s||s.schema!==SCHEMA||s.profile!=='XS'||!time(s.lastReceivedAt)||!s.points||
    Object.keys(s.points).length!==IDS.length||!s.configurations||Object.keys(s.configurations).length>MAX_CONFIGURATIONS||
    !s.receipts||['frames','accepted','duplicates','late','conflicts'].some(k=>!Number.isSafeInteger(s.receipts[k])||s.receipts[k]<0)||
    !Array.isArray(s.history)||s.history.length>MAX_HISTORY)throw Error('SENSOR_STATE');
  for(const [version,digest] of Object.entries(s.configurations))configuration(Number(version),digest);
  for(const tag of IDS){
    const p=s.points[tag];
    if(!p||p.tag!==tag||p.unit!==TAGS[tag].unit||!QUALITY.has(p.quality)||
      !(p.reportedUnit===null||typeof p.reportedUnit==='string'&&p.reportedUnit.length<=24)||
      !(p.observedAt===null&&p.receivedAt===null&&p.quality==='MISSING'||
        time(p.observedAt)&&time(p.receivedAt)&&p.observedAt<=p.receivedAt&&p.receivedAt<=s.lastReceivedAt)||
      (GOOD.has(p.quality)?!validValue(TAGS[tag],p.value):p.value!==null))throw Error('SENSOR_STATE');
    if(p.configuration!==null){
      const c=configuration(p.configuration?.version,p.configuration?.hash);
      if(!c||s.configurations[c.version]!==c.hash)throw Error('SENSOR_STATE');
    }
  }
}
function canonical(p){return JSON.stringify([p.tag,p.value,p.quality,p.unit,p.reportedUnit,p.reason,p.configuration]);}
function capture(previous,event){
  assertState(previous);
  if(!event||!time(event.at)||event.at<previous.lastReceivedAt||!time(event.observedAt)||event.observedAt>event.at)throw Error('SENSOR_TIME');
  if(!QUALITY.has(event.quality))throw Error('SENSOR_QUALITY');
  if(!Array.isArray(event.readings)||event.readings.length>IDS.length)throw Error('SENSOR_READINGS');
  const cfg=configuration(event.configVersion,event.configHash),provided=new Map();
  for(const row of event.readings){
    if(!row||!Object.hasOwn(TAGS,row.tag))throw Error('SENSOR_TAG');
    if(provided.has(row.tag))throw Error('SENSOR_DUPLICATE_TAG');
    if(row.quality!==undefined&&!QUALITY.has(row.quality))throw Error('SENSOR_QUALITY');
    if(row.unit!==undefined&&(typeof row.unit!=='string'||row.unit.length>24))throw Error('SENSOR_UNIT');
    provided.set(row.tag,row);
  }
  const state=structuredClone(previous);
  if(cfg){
    const known=state.configurations[cfg.version];
    if(known&&known!==cfg.hash)throw Error('SENSOR_CONFIGURATION_CONFLICT');
    if(!known&&Object.keys(state.configurations).length===MAX_CONFIGURATIONS)throw Error('SENSOR_CONFIGURATION_LIMIT');
    state.configurations[cfg.version]=cfg.hash;
  }
  const counts={accepted:0,duplicates:0,late:0,conflicts:0},frame=[];
  for(const tag of IDS){
    const row=provided.get(tag),spec=TAGS[tag];
    // Per-tag quality may degrade a usable frame. It cannot turn an unavailable,
    // stale or invalid whole-frame capture into fresh sensor evidence.
    let quality=row?(GOOD.has(event.quality)?row.quality??event.quality:event.quality):'MISSING';
    let value=GOOD.has(quality)?row.value:null;
    let reason=row?null:'ABSENT_FROM_FRAME';
    const reportedUnit=row?.unit??null;
    if(GOOD.has(quality)&&(!validValue(spec,value)||reportedUnit!==spec.unit)){
      quality='INVALID';value=null;reason='TYPE_RANGE_OR_UNIT';
    }
    const incoming={tag,unit:spec.unit,reportedUnit,value,quality,observedAt:event.observedAt,
      receivedAt:event.at,reason,configuration:cfg&&{...cfg}};
    frame.push(incoming);
    const old=state.points[tag];
    if(old.observedAt!==null&&incoming.observedAt<old.observedAt){counts.late++;continue;}
    if(old.observedAt===incoming.observedAt){
      if(canonical(old)===canonical(incoming)){counts.duplicates++;continue;}
      // The first conflict is sticky for this capture instant. A retry of an
      // earlier healthy value cannot erase it. A later capture can recover.
      state.points[tag]={...old,value:null,quality:'INVALID',reason:'CONFLICTING_CAPTURE'};
      counts.conflicts++;continue;
    }
    state.points[tag]=incoming;counts.accepted++;
  }
  state.lastReceivedAt=event.at;state.receipts.frames++;
  for(const [key,n] of Object.entries(counts))state.receipts[key]+=n;
  state.history.push({at:event.at,observedAt:event.observedAt,configuration:cfg,
    digest:hash(JSON.stringify(frame.map(p=>[p.tag,p.observedAt,canonical(p)]))),...counts});
  state.history=state.history.slice(-MAX_HISTORY);
  return state;
}
function view(state,now,{maxAgeS=60}={}){
  assertState(state);
  if(!time(now)||now<state.lastReceivedAt)throw Error('SENSOR_TIME');
  if(!Number.isSafeInteger(maxAgeS)||maxAgeS<1||maxAgeS>86400)throw Error('SENSOR_MAX_AGE');
  const readings=IDS.map(tag=>{
    const p=structuredClone(state.points[tag]);
    const quality=GOOD.has(p.quality)&&now-p.observedAt>maxAgeS?'STALE':p.quality;
    return {...p,label:TAGS[tag].label,quality,captureQuality:p.quality,
      known:GOOD.has(quality),ageS:p.observedAt===null?null:now-p.observedAt};
  });
  const byTag=Object.fromEntries(readings.map(p=>[p.tag,p]));
  const definitions=[
    ['inlet-hot',1,RACKS,v=>v>32],['inlet-cold',1,RACKS,v=>v<10],
    ['inlet-warning',2,RACKS,v=>v>30],['blocked-intake',2,['PDT-102'],v=>v>=150]
  ];
  const alarmCandidates=definitions.map(([id,priority,tags,predicate])=>{
    const triggeredTags=tags.filter(tag=>byTag[tag].known&&predicate(byTag[tag].value));
    const unknownTags=tags.filter(tag=>!byTag[tag].known);
    return {id,priority,status:triggeredTags.length?'ACTIVE':unknownTags.length?'UNKNOWN':'INACTIVE',
      triggeredTags,unknownTags,basis:'OBSERVATION_DERIVED',source:{...SOURCE,article:'field-alarms'},
      evidenceScope:'SIMULATION_ONLY_NORMALIZED_TAG_FRAME'};
  });
  const alarms=alarmCandidates.filter(a=>a.status==='ACTIVE');
  const unknownTags=readings.filter(p=>!p.known).map(p=>p.tag);
  // path-09-air D33 explicitly stops compute at PDT-102 >=150 Pa. The
  // field-alarms table still assigns this condition P2: workload protection
  // must not be inferred from priority alone. This is a local fixture hold,
  // not a command to the physical damper or a reset of local protection.
  const holdsWork=unknownTags.length>0||alarms.some(a=>a.priority===1||a.id==='blocked-intake');
  return {schema:SCHEMA,profile:'XS',at:now,readings,alarmCandidates,alarms,unknownTags,holdsWork,
    status:holdsWork?'HOLD':alarms.length?'DEGRADED':'READY',policy:{...POLICY,maxAgeS,
      freshnessProvenance:'FIXTURE_AGE_LIMIT_NOT_SNOW_REQUIREMENT'},receipts:{...state.receipts},
    source:SOURCE,configurationBinding:'PER_READING_CAPTURE_METADATA_CALLER_VALIDATES_ACTIVE_INTERVAL',
    ashStorm:'NO_NUMERIC_ASH_OR_STORM_THRESHOLD_OR_LOCAL_CONTROL_INVENTED'};
}
module.exports={initial,capture,view,TAGS,IDS,RACKS,POLICY,SCHEMA,MAX_HISTORY,MAX_CONFIGURATIONS};
