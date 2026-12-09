'use strict';
// A single quality contract for the three READ-ONLY loopback protocol fixtures.
// Device protocol data has no universally trustworthy timestamp. Observation
// metadata here is collector-origin or explicitly simulated capture metadata.
const PROTOCOLS=Object.freeze(['modbus','snmp','redfish']);
const idOk=x=>typeof x==='string'&&/^[\w.-]{1,64}$/.test(x);
function createNormalizer({clock=Date.now,staleMs=30000,maxFutureMs=0}={}){
  if(typeof clock!=='function'||!Number.isSafeInteger(staleMs)||staleMs<=0||!Number.isSafeInteger(maxFutureMs)||maxFutureMs<0)throw Error('TELEMETRY_OPTIONS');
  const previous=new Map();
  return {normalize(def,raw,meta={}){
    if(!def||!PROTOCOLS.includes(def.protocol)||!idOk(def.quantity)||typeof def.unit!=='string'||!['number','boolean'].includes(def.type))throw Error('TELEMETRY_DEFINITION');
    const scoped=def.podId!==undefined||def.deviceId!==undefined;
    if(scoped&&(!idOk(def.podId)||!idOk(def.deviceId)))throw Error('TELEMETRY_DEFINITION');
    if([def.min,def.max].some(x=>x!==undefined&&(def.type!=='number'||!Number.isFinite(x)))||def.min!==undefined&&def.max!==undefined&&def.min>def.max)throw Error('TELEMETRY_DEFINITION');
    // An omitted capture may use receipt time. Explicitly unknown timestamps
    // and missing capture-origin evidence must never acquire a FRESH reading.
    const receivedAtMs=Object.hasOwn(meta,'receivedAtMs')?meta.receivedAtMs:clock();
    const observedAtMs=Object.hasOwn(meta,'observedAtMs')?meta.observedAtMs:receivedAtMs;
    const sequence=Object.hasOwn(meta,'sequence')?meta.sequence:1;
    const timestampOrigin=Object.hasOwn(meta,'timestampOrigin')?meta.timestampOrigin:'COLLECTOR_RECEIPT';
    const base={quantity:def.quantity,unit:def.unit,protocol:def.protocol,podId:def.podId??null,deviceId:def.deviceId??null,source:'LOOPBACK_FIXTURE',simulation:true,
      observedAtMs,receivedAtMs,sequence,timestampOrigin,
      value:null,quality:'INVALID',freshness:'INVALID',usable:false,reason:null};
    const fail=(reason,quality='INVALID',freshness='INVALID')=>({...base,reason,quality,freshness});
    if(!['COLLECTOR_RECEIPT','SIMULATED_CAPTURE_TIMESTAMP'].includes(timestampOrigin)||
      timestampOrigin==='SIMULATED_CAPTURE_TIMESTAMP'&&!Object.hasOwn(meta,'observedAtMs'))return fail('INVALID_METADATA');
    if(!Number.isSafeInteger(receivedAtMs)||receivedAtMs<0||!Number.isSafeInteger(observedAtMs)||observedAtMs<0||!Number.isSafeInteger(sequence)||sequence<1)return fail('INVALID_METADATA');
    const matchesIdentity=x=>!x||x.podId===undefined&&x.deviceId===undefined||scoped&&x.podId===def.podId&&x.deviceId===def.deviceId;
    if(!matchesIdentity(meta)||!matchesIdentity(raw)||raw?.protocol!==undefined&&raw.protocol!==def.protocol)return fail('IDENTITY_OR_UNIT');
    if(raw&&(raw.quantity!==undefined&&raw.quantity!==def.quantity||raw.unit!==undefined&&raw.unit!==def.unit))return fail('IDENTITY_OR_UNIT');
    if(raw?.quality==='SIMULATED'&&(raw.quantity!==def.quantity||raw.unit!==def.unit))return fail('IDENTITY_OR_UNIT');
    if((meta.correlation!==undefined||meta.expectedCorrelation!==undefined)&&meta.correlation!==meta.expectedCorrelation)return fail('CORRELATION');
    if(observedAtMs>receivedAtMs+maxFutureMs)return fail('FUTURE_OBSERVATION');
    const key=JSON.stringify([def.podId??null,def.deviceId??null,def.protocol,def.quantity]),last=previous.get(key);
    if(last&&(sequence<=last.sequence||observedAtMs<last.observedAtMs||receivedAtMs<last.receivedAtMs))return fail('OUT_OF_ORDER');
    // Every valid collector envelope advances the fence, including missing or
    // unusable observations. Otherwise an older good reading could resurrect a
    // healthy value after newer loss of knowledge. Malformed binding/time data
    // above never changes this per-device high-water mark.
    previous.set(key,{sequence,observedAtMs,receivedAtMs});
    if(!raw||raw.quality==='UNAVAILABLE')return fail('MISSING_OR_TIMEOUT','UNAVAILABLE','MISSING');
    if(raw.quality!=='SIMULATED')return fail(raw.reason??'INVALID_PROTOCOL_DATA');
    if(typeof raw.value!==def.type||def.type==='number'&&!Number.isFinite(raw.value))return fail('INVALID_VALUE');
    if(def.type==='number'&&(def.min!==undefined&&raw.value<def.min||def.max!==undefined&&raw.value>def.max))return fail('OUT_OF_RANGE');
    const ageMs=receivedAtMs-observedAtMs;
    if(ageMs>staleMs)return {...fail('OBSERVATION_EXPIRED','STALE','STALE'),ageMs,lastObservedValue:raw.value};
    return {...base,value:raw.value,quality:'SIMULATED',freshness:'FRESH',usable:true,reason:null,ageMs};
  }};
}
module.exports={createNormalizer,PROTOCOLS};
