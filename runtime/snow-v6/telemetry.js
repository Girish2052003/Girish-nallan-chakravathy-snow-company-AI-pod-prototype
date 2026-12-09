'use strict';
// A single quality contract for the three READ-ONLY loopback protocol fixtures.
// Device protocol data has no universally trustworthy timestamp. Observation
// metadata here is collector-origin or explicitly simulated capture metadata.
const PROTOCOLS=Object.freeze(['modbus','snmp','redfish']);
const idOk=x=>typeof x==='string'&&/^[\w.-]{1,64}$/.test(x);
const DEFINITIONS=Object.freeze([
  // Bounds describe this synthetic import-meter/current fixture, not protection
  // settings or commissioned device ranges. SNMP is the bounded 7-bit INTEGER.
  Object.freeze({protocol:'modbus',quantity:'pm01Power',unit:'kW',type:'number',min:0,max:1000}),
  Object.freeze({protocol:'snmp',quantity:'pduPhaseA',unit:'A',type:'number',min:0,max:127}),
  Object.freeze({protocol:'redfish',quantity:'bmcHealth',unit:'bool',type:'boolean'})
]);
const DEVICE_IDS=Object.freeze({modbus:'PM-01',snmp:'READONLY-SNMP-PDU',redfish:'bmc-1'});
const SECURITY={
  modbus:['MODBUS_TCP_LOOPBACK_FIXTURE'],
  snmp:['SNMPv3_AUTHPRIV_SHA256_AES128','SNMPv2c_FIXTURE_NOT_SECURE_FIELD_TRANSPORT'],
  redfish:['REDFISH_MUTUALLY_PINNED_TLS_1_3','HTTP_LOOPBACK_FIXTURE_NOT_FIELD_TLS']
};
const RECEIPT_FIELDS=['podId','deviceId','protocol','quantity','unit','value','usable','quality',
  'observedAtMs','receivedAtMs','sequence','timestampOrigin','reason','transport','transportSecurity','source','simulation'];
// Instrument history has its own record type. It cannot change a meter total,
// alarm or job. Its timestamps come from the collector clock.
function checkInstrumentReading(row,pod,producedAtMs=Infinity){
  const def=DEFINITIONS.find(d=>d.protocol===row?.protocol);
  const time=n=>Number.isSafeInteger(n)&&n>=0;
  if(!def||row.podId!==pod||!idOk(pod)||!idOk(row.deviceId)||
    (row.protocol!=='redfish'&&row.deviceId!==DEVICE_IDS[row.protocol])||
    row.quantity!==def.quantity||row.unit!==def.unit||row.simulation!==true||row.source!=='LOOPBACK_FIXTURE'||
    row.transport!=='REAL_LOOPBACK_SOCKET'||!SECURITY[row.protocol].includes(row.transportSecurity)||
    !time(row.sequence)||row.sequence<1||!time(row.observedAtMs)||!time(row.receivedAtMs)||
    row.observedAtMs>row.receivedAtMs||row.receivedAtMs>producedAtMs||
    !['COLLECTOR_RECEIPT','SIMULATED_CAPTURE_TIMESTAMP'].includes(row.timestampOrigin)||
    (row.timestampOrigin==='COLLECTOR_RECEIPT'&&row.observedAtMs!==row.receivedAtMs)||
    !['SIMULATED','UNAVAILABLE','INVALID','STALE'].includes(row.quality)||row.usable!==(row.quality==='SIMULATED')||
    Object.keys(row).length!==RECEIPT_FIELDS.length||!RECEIPT_FIELDS.every(k=>Object.hasOwn(row,k)))throw Error('INSTRUMENT_RECEIPT');
  if(row.usable){
    if(row.reason!==null||typeof row.value!==def.type||(def.type==='number'&&
      (!Number.isFinite(row.value)||row.value<def.min||row.value>def.max)))throw Error('INSTRUMENT_VALUE');
  }else if(row.value!==null||typeof row.reason!=='string'||!/^[A-Z0-9_]{1,96}$/.test(row.reason)||
    (row.quality==='STALE'&&(row.reason!=='OBSERVATION_EXPIRED'||row.observedAtMs>=row.receivedAtMs))||
    (row.quality==='UNAVAILABLE'&&row.reason!=='MISSING_OR_TIMEOUT'))throw Error('INSTRUMENT_QUALITY');
  return row;
}
function instrumentReading(sample,pod){
  return checkInstrumentReading(Object.fromEntries(RECEIPT_FIELDS.map(key=>[key,sample?.[key]])),pod);
}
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
module.exports={createNormalizer,PROTOCOLS,DEFINITIONS,DEVICE_IDS,instrumentReading,checkInstrumentReading};
