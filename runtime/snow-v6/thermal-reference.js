'use strict';

// Read-only reference to the P40 educational manual. Numeric TCS caps below are
// explicitly model values, not approved field setpoints or issued BMC commands.
// OEM throttle/shutdown ranges describe local protection; a temperature reading
// does not prove that the physical protection actually operated.
const SCHEMA='snow.p40-thermal-reference.v1';
const POINTS=Object.freeze(['tcs_supply_c','server_room_c']);
const QUALITY=new Set(['GOOD','SIMULATED','MISSING','UNAVAILABLE','INVALID','STALE','SUSPECT']);
const GOOD=new Set(['GOOD','SIMULATED']);
const SOURCE=Object.freeze({url:'https://power.snowpod.eu/',
  tcsArticle:'p40-04-glycol',roomArticle:'p40-05-air',basis:'PUBLIC_EDUCATIONAL_MANUAL'});
const AUTHORITY=Object.freeze({actuation:false,remoteReset:false,
  controlOwner:'LOCAL_BMS_AND_OEM_PROTECTION',numericCaps:'EDUCATIONAL_MODEL_ONLY',
  measuredHardwareApplication:false,measuredHardwareReadback:false,
  oneFeedRule:'P40_HAS_NO_ONE_FEED_CAP'});
const time=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e9;
function reading(point,value,now,maxAgeS){
  const result={point,unit:'Cel',value:null,quality:'MISSING',known:false,
    observedAt:null,receivedAt:null,ageS:null,reason:'NO_OBSERVATION'};
  if(value===undefined||value===null)return result;
  if(typeof value!=='object'||Array.isArray(value))return {...result,quality:'INVALID',reason:'READING_SHAPE'};
  if(!QUALITY.has(value.quality))return {...result,quality:'INVALID',reason:'QUALITY'};
  if(!time(value.observedAt)||value.observedAt>now||value.receivedAt!==undefined&&
    (!time(value.receivedAt)||value.receivedAt<value.observedAt||value.receivedAt>now)){
    return {...result,quality:'INVALID',reason:'CAPTURE_TIME'};
  }
  Object.assign(result,{quality:value.quality,observedAt:value.observedAt,
    receivedAt:value.receivedAt??null,ageS:now-value.observedAt,reason:null});
  if(!GOOD.has(value.quality))return {...result,reason:'UNUSABLE_SOURCE_QUALITY'};
  if(value.unit!=='Cel'||typeof value.value!=='number'||!Number.isFinite(value.value)||value.value< -273.15){
    return {...result,quality:'INVALID',reason:'TYPE_RANGE_OR_UNIT'};
  }
  if(now-value.observedAt>maxAgeS)return {...result,quality:'STALE',reason:'OBSERVATION_AGE'};
  return {...result,value:value.value,known:true};
}
function evaluate(profile,observations,now,{maxAgeS=60}={}){
  if(profile!=='P40')throw Error('THERMAL_PROFILE');
  if(!time(now))throw Error('THERMAL_TIME');
  if(!Number.isSafeInteger(maxAgeS)||maxAgeS<1||maxAgeS>86400)throw Error('THERMAL_MAX_AGE');
  if(!observations||typeof observations!=='object'||Array.isArray(observations))throw Error('THERMAL_OBSERVATIONS');
  const tcs=reading(POINTS[0],observations[POINTS[0]],now,maxAgeS);
  const room=reading(POINTS[1],observations[POINTS[1]],now,maxAgeS);
  const tcsCapW=tcs.known?(tcs.value>53?7000:tcs.value>50?9000:null):null;
  const tcsThrottle=tcs.known?tcs.value>55:null;
  const tcsShutdown=tcs.known?tcs.value>=60:null;
  const roomCap=room.known?room.value>29:null;
  const roomFaster=room.known?room.value>32:null;
  const roomThrottle=room.known?room.value>40:null;
  const roomShutdown=room.known?room.value>45:null;
  const unknownPoints=[tcs,room].filter(p=>!p.known).map(p=>p.point);
  const localProtectionRange=[tcsThrottle,tcsShutdown,roomThrottle,roomShutdown].some(v=>v===true);
  // The cited manual article gives no numeric room cap. Its separate executable
  // editor uses a time-dependent law in plant-observer.observeEditorCaps.
  // Preserve this versioned manual-only field for wire compatibility. Do not combine a known
  // TCS number with that missing parameter and claim a complete operating cap.
  const envelopeStatus=unknownPoints.length?'UNKNOWN':localProtectionRange?'LOCAL_PROTECTION_RANGE':
    roomCap?'ROOM_CAP_UNSPECIFIED':tcsCapW!==null?'TCS_MODEL_CAP_ONLY':'BASELINE_REFERENCE';
  return {schema:SCHEMA,profile,at:now,quality:unknownPoints.length?'UNKNOWN':'SIMULATED_REFERENCE',
    observations:{tcs,room},unknownPoints,envelopeStatus,localProtectionRange,
    tcs:{modelCapW:tcsCapW,capStatus:!tcs.known?'UNKNOWN':tcsCapW===null?'NOT_REQUESTED':'EDUCATIONAL_MODEL_ONLY',
      modelCapRules:[{aboveC:50,perServerW:9000},{aboveC:53,perServerW:7000}],
      localThrottleRange:tcsThrottle,localShutdownRange:tcsShutdown,
      localProtectionRules:{throttleAboveC:55,shutdownAtOrAboveC:60},
      protectionEvidence:'TEMPERATURE_RANGE_ONLY_NOT_CONFIRMED_DEVICE_ACTION'},
    room:{capRequired:roomCap,fasterCapStepRequired:roomFaster,modelCapW:null,
      numericCapStatus:'NOT_PUBLISHED_IN_PUBLIC_SOURCE',
      capRules:{requiredAboveC:29,fasterAboveC:32},
      localThrottleRange:roomThrottle,localShutdownRange:roomShutdown,
      localProtectionRules:{throttleAboveC:40,shutdownAboveC:45},
      protectionEvidence:'TEMPERATURE_RANGE_ONLY_NOT_CONFIRMED_DEVICE_ACTION'},
    authority:{...AUTHORITY},source:{...SOURCE},
    freshnessPolicy:{maxAgeS,basis:'FIXTURE_POLICY_NOT_SNOW_REQUIREMENT'},
    units:'NORMALIZED_CEL_FIXTURE_CONVENTION_NOT_VENDOR_REGISTER_MAP'};
}
module.exports={evaluate,SCHEMA,POINTS,SOURCE,AUTHORITY};
