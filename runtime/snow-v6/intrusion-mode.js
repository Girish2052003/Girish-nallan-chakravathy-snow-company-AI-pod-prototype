'use strict';

// Isolated software panel. A mode receipt changes only this private synthetic
// projection. The reporting recipients keep their separate identities and APIs.
const {createHash, createPublicKey, sign, verify} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {checkpoint} = require('./recovery');

const VERSION='snow.ids-operator-mode/1';
const MAX_TTL_MS=60_000;
const PANEL_STATUS_MAX_AGE_MS=5000;
const digest=value=>createHash('sha256').update(value).digest('hex');
const time=value=>Number.isSafeInteger(value) && value>=0;
const fields=(value,keys)=>value && typeof value==='object' && !Array.isArray(value) &&
  Object.keys(value).length===keys.length && keys.every(key=>Object.hasOwn(value,key));
function demand(ok,error) {if(!ok) throw Error('IDS_MODE_'+error);}
function fingerprint(key) {
  const pub=key.type==='private'?createPublicKey(key):key;
  demand(pub.type==='public' && pub.asymmetricKeyType==='ed25519','KEY');
  return digest(pub.export({type:'spki',format:'der'}));
}
function seal(body,privateKey) {
  demand(privateKey?.asymmetricKeyType==='ed25519' && privateKey.type==='private','SIGNER');
  const payload=JSON.stringify(body);
  return {payload,signature:sign(null,Buffer.from(payload),privateKey).toString('base64')};
}
function authenticate(packet,pub) {
  demand(fields(packet,['payload','signature']) && typeof packet.payload==='string' &&
    Buffer.byteLength(packet.payload)<=2048 && typeof packet.signature==='string' &&
    /^[A-Za-z0-9+/]{86}==$/.test(packet.signature),'ENVELOPE');
  demand(verify(null,Buffer.from(packet.payload),pub,Buffer.from(packet.signature,'base64')),'SIGNATURE');
  return JSON.parse(packet.payload);
}
function commandBody(identity, sequence, set, issuedAtMs, expiresAtMs) {
  return {schema:VERSION,kind:'MODE_INTENT',scope:'SIMULATION_ONLY',role:'SNOW_OPERATOR',
    pod:identity.pod,profile:identity.profile,origin:identity.origin,device:'IDS-01',
    sequence,set,issuedAtMs,expiresAtMs};
}
function signModeIntent(identity,sequence,set,issuedAtMs,expiresAtMs,privateKey) {
  return seal(commandBody(identity,sequence,set,issuedAtMs,expiresAtMs),privateKey);
}
function verifyModeReceipt(packet,pub,intent,identity) {
  const r=authenticate(packet,pub);
  demand(fields(r,['schema','kind','scope','device','pod','profile','origin','sequence','armed','acceptedAtMs','intentHash']) &&
    r.schema===VERSION && r.kind==='MODE_READBACK' && r.scope==='SIMULATION_ONLY' && r.device==='IDS-01' &&
    r.pod===identity.pod && r.profile===identity.profile && r.origin===identity.origin &&
    time(r.acceptedAtMs) && r.intentHash===digest(intent.payload),'RECEIPT');
  const wanted=JSON.parse(intent.payload);
  demand(r.sequence===wanted.sequence && r.armed===wanted.set && r.acceptedAtMs>=wanted.issuedAtMs &&
    r.acceptedAtMs<wanted.expiresAtMs,'RECEIPT_BINDING');
  return r;
}
function openModePanel({filename,identity,operatorPublicKey,panelPrivateKey,clock=Date.now}) {
  demand(typeof filename==='string' && path.isAbsolute(filename) && typeof clock==='function','OPTIONS');
  demand(identity && typeof identity.pod==='string' && /^[A-Z0-9-]{1,32}$/.test(identity.pod) &&
    ['XS','P40'].includes(identity.profile) && typeof identity.origin==='string' &&
    /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(identity.origin),'IDENTITY');
  identity={pod:identity.pod,profile:identity.profile,origin:identity.origin};
  demand(operatorPublicKey.type==='public' && panelPrivateKey.type==='private' &&
    fingerprint(operatorPublicKey)!==fingerprint(panelPrivateKey),'KEY_SEPARATION');
  fs.mkdirSync(path.dirname(filename),{recursive:true,mode:0o700});
  const owner=JSON.stringify({schema:VERSION,...identity,operator:fingerprint(operatorPublicKey),panel:fingerprint(panelPrivateKey)});
  const db=checkpoint(filename,owner,{armed:true,latched:false,sequence:0,highWaterMs:0,receipt:null,requestHash:null,
    powered:null,lastPowerAtMs:null});
  try {
    fs.chmodSync(filename,0o600);
    const s=db.read();
    demand(fields(s,['armed','latched','sequence','highWaterMs','receipt','requestHash','powered','lastPowerAtMs']) &&
      [s.armed,s.latched].every(v=>typeof v==='boolean') && (!s.latched || s.armed) && time(s.sequence) && time(s.highWaterMs) &&
      [true,false,null].includes(s.powered) && (s.lastPowerAtMs===null ? s.powered===null :
      time(s.lastPowerAtMs) && s.lastPowerAtMs<=s.highWaterMs),'CHECKPOINT');
    if(s.sequence===0) demand(s.receipt===null && s.requestHash===null && s.armed,'INITIAL_CHECKPOINT');
    else {
      const r=authenticate(s.receipt,createPublicKey(panelPrivateKey));
      demand(r.kind==='MODE_READBACK' && r.schema===VERSION && r.scope==='SIMULATION_ONLY' && r.device==='IDS-01' &&
        r.armed===s.armed && r.sequence===s.sequence && r.pod===identity.pod && r.profile===identity.profile &&
        r.origin===identity.origin && time(r.acceptedAtMs) && r.acceptedAtMs<=s.highWaterMs &&
        /^[a-f0-9]{64}$/.test(s.requestHash) && r.intentHash===s.requestHash,'CHECKPOINT_RECEIPT');
    }
  } catch(e) {db.close();throw e;}
  // updated wall time is durable even if a correctly signed request is rejected
  // as expired. A rollback must not revive the original authorization window.
  function readAtClock() {
    const s=db.read(),now=clock();
    demand(time(now) && now>=s.highWaterMs,'CLOCK_ROLLBACK');
    // Compare-and-swap on every read so a concurrent stale process cannot issue
    // a new observation using an obsolete cached panel mode.
    db.write({...s,highWaterMs:now});
    return db.read();
  }
  return {
    apply(packet) {
      const body=authenticate(packet,operatorPublicKey);
      demand(body && fields(body,Object.keys(commandBody(identity,0,true,0,1))) &&
        body.schema===VERSION && body.kind==='MODE_INTENT' && body.role==='SNOW_OPERATOR' &&
        body.scope==='SIMULATION_ONLY' && body.device==='IDS-01' && body.pod===identity.pod &&
        body.profile===identity.profile && body.origin===identity.origin && typeof body.set==='boolean' &&
        Number.isSafeInteger(body.sequence) && body.sequence>0 && time(body.issuedAtMs) && time(body.expiresAtMs) &&
        body.expiresAtMs>body.issuedAtMs && body.expiresAtMs-body.issuedAtMs<=MAX_TTL_MS,'CONTRACT');
      const s=readAtClock(), hash=digest(packet.payload),now=s.highWaterMs;
      if(body.sequence===s.sequence && hash===s.requestHash)return {duplicate:true,receipt:structuredClone(s.receipt)};
      demand(body.sequence===s.sequence+1,'SEQUENCE');
      demand(body.issuedAtMs<=now && now<body.expiresAtMs,'EXPIRED_OR_FUTURE');
      demand(s.powered===true && s.lastPowerAtMs!==null && now-s.lastPowerAtMs<=PANEL_STATUS_MAX_AGE_MS,'PANEL_UNAVAILABLE');
      const receipt=seal({schema:VERSION,kind:'MODE_READBACK',scope:'SIMULATION_ONLY',device:'IDS-01',...identity,
        sequence:body.sequence,armed:body.set,acceptedAtMs:now,intentHash:hash},panelPrivateKey);
      db.write({...s,sequence:body.sequence,armed:body.set,latched:body.set && s.latched,requestHash:hash,receipt});
      return {duplicate:false,receipt:structuredClone(receipt)};
    },
    observeContacts({sampleId,doorOpen,motion,powered}) {
      demand(typeof sampleId==='string' && /^[A-Za-z0-9._-]{1,48}$/.test(sampleId) &&
        [doorOpen,motion,powered].every(x=>x===true||x===false||x===null),'CONTACTS');
      const s=readAtClock(),visible=powered===true;
      const latched=s.latched || (s.armed && visible && (doorOpen===true || motion===true));
      db.write({...s,latched,powered,lastPowerAtMs:s.highWaterMs});
      const known=visible && (latched || !s.armed || (doorOpen!==null && motion!==null));
      return {sampleId,observedAtMs:s.highWaterMs,quality:known?'SIMULATED':'UNAVAILABLE',
        armed:known?s.armed:null,triggered:known?latched:null};
    },
    close(){db.close();}
  };
}
module.exports={openModePanel,signModeIntent,verifyModeReceipt,MAX_TTL_MS};
