'use strict';
// Local simulation-only authority. The device owns its Ed25519 private key.
// Durable mode requires signed enrollment/rotation. Legacy in-memory administrator
// methods remain for V6 compatibility. No privileged method is exposed on a network.
const {randomBytes,createHash,createPublicKey,verify,KeyObject}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path');
const ROLES=Object.freeze({
  router:Object.freeze(['identity:prove','telemetry:network','telemetry:health']),
  switch:Object.freeze(['identity:prove','telemetry:switch','telemetry:health']),
  bmc:Object.freeze(['identity:prove','telemetry:compute','telemetry:health'])
});
const SCHEMA='snow-device-identity/2.0', DAY=86400000;
const idOk=x=>typeof x==='string'&&/^[\w.-]{1,48}$/.test(x);
const nonce=()=>randomBytes(32).toString('base64url');
const digest=x=>createHash('sha256').update(x).digest('hex');
const boundedMs=(x,max)=>Number.isSafeInteger(x)&&x>0&&x<=max;
function publicRecord(key){
  let k;
  if(key instanceof KeyObject){if(key.type!=='public')throw Error('PUBLIC_KEY_REQUIRED');k=key;}
  else if(typeof key==='string'&&key.trimStart().startsWith('-----BEGIN PUBLIC KEY-----'))k=createPublicKey(key);
  else if(Buffer.isBuffer(key)){try{k=createPublicKey({key,type:'spki',format:'der'});}catch{throw Error('PUBLIC_KEY_REQUIRED');}}
  else throw Error('PUBLIC_KEY_REQUIRED');
  if(k.asymmetricKeyType!=='ed25519')throw Error('KEY_TYPE');
  const der=k.export({type:'spki',format:'der'});
  return {key:der.toString('base64'),fingerprint:digest(der)};
}
const publicKey=der=>createPublicKey({key:Buffer.from(der,'base64'),type:'spki',format:'der'});
function proof(payload,key,signature){
  if(typeof payload!=='string'||payload.length>4096||!Buffer.isBuffer(signature)||signature.length!==64)return false;
  try{return verify(null,Buffer.from(payload),publicKey(key),signature);}catch{return false;}
}
// Restoring a parseable record is not enough: pending records must still agree
// with the payload that a device was asked to sign. This validates local data
// consistency; it is not protection against an administrator rewriting all state.
function validatePendingState(state){
  const map=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  const scopes=(role,v)=>Object.hasOwn(ROLES,role)&&Array.isArray(v)&&v.length>0&&
    new Set(v).size===v.length&&v.every(s=>ROLES[role].includes(s));
  const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
  const tick=v=>Number.isSafeInteger(v)&&v>=0;
  if(!map(state)||!map(state.pods)||!map(state.devices)||!map(state.permits)||!map(state.challenges)||
    Object.keys(state.pods).length>64||Object.keys(state.permits).length>1024||Object.keys(state.challenges).length>2048)throw Error('IDENTITY_STATE');
  for(const [pod,profile] of Object.entries(state.pods))
    if(!idOk(pod)||!['XS','P40'].includes(profile))throw Error('IDENTITY_STATE');
  const pending=new Set();
  for(const [hash,p] of Object.entries(state.permits)){
    if(!/^[a-f0-9]{64}$/.test(hash)||!map(p)||!idOk(p.pod)||!idOk(p.id)||!Object.hasOwn(state.pods,p.pod)||
      !scopes(p.role,p.scopes)||!tick(p.exp)||p.exp===0||state.devices[p.pod+'/'+p.id]||pending.has(p.pod+'/'+p.id))throw Error('IDENTITY_STATE');
    pending.add(p.pod+'/'+p.id);
  }
  for(const [identity,c] of Object.entries(state.challenges)){
    if(!map(c)||c.schema!==SCHEMA||!idOk(c.pod)||!idOk(c.id)||!Object.hasOwn(state.pods,c.pod)||
      !Object.hasOwn(ROLES,c.role)||!tick(c.issuedAt)||c.issuedAt>state.lastClock||!tick(c.exp)||c.exp<=c.issuedAt||
      c.exp-c.issuedAt>30000||typeof c.nonce!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(c.nonce)||
      typeof c.payload!=='string'||c.payload.length>4096)throw Error('IDENTITY_STATE');
    const {payload,...fields}=c;
    if(JSON.stringify(fields)!==payload)throw Error('IDENTITY_STATE');
    if(c.purpose==='enroll'){
      const p=state.permits[c.tokenHash];
      if(identity!=='enroll/'+c.pod+'/'+c.id||!p||p.pod!==c.pod||p.id!==c.id||p.role!==c.role||
        !same(p.scopes,c.scopes)||c.exp>p.exp||state.devices[c.pod+'/'+c.id]||
        publicRecord(publicKey(c.key)).fingerprint!==c.fingerprint)throw Error('IDENTITY_STATE');
    }else{
      const d=state.devices[identity];
      if(identity!==c.pod+'/'+c.id||!d||d.revoked||c.role!==d.role||c.version!==d.version||
        c.issuedAt<d.issuedAt||c.exp>d.expiresAt||!['authenticate','rotate','revoke'].includes(c.purpose))throw Error('IDENTITY_STATE');
      if(c.purpose==='authenticate'&&!d.scopes.includes(c.scope))throw Error('IDENTITY_STATE');
      if(c.purpose==='rotate'&&publicRecord(publicKey(c.nextKey)).fingerprint!==c.nextFingerprint)throw Error('IDENTITY_STATE');
    }
  }
  return true;
}
function restorePendingState(saved){
  const state=structuredClone(saved);
  if(!state||!state.permits||!state.challenges)throw Error('IDENTITY_STATE');
  // Older versions left the old challenge behind when replacing its permit.
  // That orphan can never complete. Discarding it reduces pending authority and
  // preserves the valid replacement permit; it does not repair or widen scope.
  for(const [identity,c] of Object.entries(state.challenges))
    if(c?.purpose==='enroll'&&identity==='enroll/'+c.pod+'/'+c.id&&
      typeof c.tokenHash==='string'&&/^[a-f0-9]{64}$/.test(c.tokenHash)&&!Object.hasOwn(state.permits,c.tokenHash))
      delete state.challenges[identity];
  validatePendingState(state);return state;
}
function controller(clock=Date.now,options={}){
  if(typeof clock==='object'&&clock!==null){options=clock;clock=options.clock??Date.now;}
  const {stateFile}=options,strict=stateFile!==undefined||options.requireSignedEnrollment===true;
  const keyTtlMs=options.keyTtlMs??DAY,permitTtlMs=options.permitTtlMs??60000,challengeTtlMs=options.challengeTtlMs??30000;
  if(typeof clock!=='function'||options.requireSignedEnrollment!==undefined&&typeof options.requireSignedEnrollment!=='boolean'||!boundedMs(keyTtlMs,365*DAY)||!boundedMs(permitTtlMs,60000)||!boundedMs(challengeTtlMs,30000))throw Error('IDENTITY_OPTIONS');
  let state={schema:SCHEMA,lastClock:0,pods:{},devices:{},permits:{},challenges:{}},db,closed=false;
  if(stateFile!==undefined){
    if(typeof stateFile!=='string'||!path.isAbsolute(stateFile))throw Error('STATE_PATH');
    fs.mkdirSync(path.dirname(stateFile),{recursive:true,mode:0o700});
    if(fs.existsSync(stateFile)&&!fs.lstatSync(stateFile).isFile())throw Error('STATE_FILE');
    const {DatabaseSync}=require('node:sqlite');db=new DatabaseSync(stateFile);
    try{
      fs.chmodSync(stateFile,0o600);
      db.exec('PRAGMA locking_mode=EXCLUSIVE; PRAGMA synchronous=FULL; BEGIN EXCLUSIVE; CREATE TABLE IF NOT EXISTS device_identity (id INTEGER PRIMARY KEY CHECK(id=1), body TEXT NOT NULL); COMMIT;');
      const old=db.prepare('SELECT body FROM device_identity WHERE id=1').get();if(old)state=JSON.parse(old.body);
      if(state.schema!==SCHEMA||!Number.isSafeInteger(state.lastClock)||state.lastClock<0||!state.pods||!state.devices||!state.permits||!state.challenges||Object.keys(state.devices).length>1024)throw Error('IDENTITY_STATE');
      const seen=new Set();
      for(const [identity,d] of Object.entries(state.devices)){
        const [pod,id,...extra]=identity.split('/');
        if(extra.length||!idOk(pod)||!idOk(id)||!Object.hasOwn(state.pods,pod)||!Object.hasOwn(ROLES,d.role)||!Array.isArray(d.history)||d.history.length>64||!d.history.includes(d.fingerprint)||!Array.isArray(d.scopes)||!d.scopes.length||d.scopes.some(s=>!ROLES[d.role].includes(s))||!Number.isSafeInteger(d.version)||d.version<1||!Number.isSafeInteger(d.expiresAt)||!Number.isSafeInteger(d.issuedAt)||d.expiresAt<=d.issuedAt||typeof d.revoked!=='boolean'||publicRecord(publicKey(d.key)).fingerprint!==d.fingerprint)throw Error('IDENTITY_STATE');
        for(const fp of d.history){if(seen.has(fp))throw Error('IDENTITY_STATE');seen.add(fp);}
      }
      state=restorePendingState(state);
    }catch(e){db.close();throw e;}
  }
  function persist(){if(db)db.prepare('INSERT INTO device_identity(id,body) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body').run(JSON.stringify(state));}
  // Persisted clock high-water mark prevents backward time from reviving keys.
  // This is a conservative software assumption, not a trusted hardware clock.
  function time(){
    if(closed)throw Error('IDENTITY_CLOSED');
    const t=clock();if(!Number.isSafeInteger(t)||t<0||!Number.isSafeInteger(t+365*DAY))throw Error('CLOCK_INVALID');
    if(t<state.lastClock)throw Error('CLOCK_ROLLBACK');
    if(t>state.lastClock){state.lastClock=t;persist();}return t;
  }
  function change(fn){const at=time(),before=structuredClone(state);try{const answer=fn(at);persist();return answer;}catch(e){state=before;throw e;}}
  function live(pod,id,at,requireCurrent=true){
    const d=state.devices[pod+'/'+id];
    if(!d||d.revoked||requireCurrent&&(at<d.issuedAt||at>=d.expiresAt))throw Error('DEVICE');return d;
  }
  function unique(fp){if(Object.values(state.devices).some(d=>d.history.includes(fp)))throw Error('KEY_REUSE_OR_LIMIT');}
  function validScopes(role,scopes){
    const result=scopes??ROLES[role];
    if(!Array.isArray(result)||!result.length||new Set(result).size!==result.length||result.some(s=>!ROLES[role]?.includes(s)))throw Error('DEVICE_SCOPE');
    return [...result];
  }
  function permit(token,pod,id,role,at){
    if(typeof token!=='string'||token.length>128)throw Error('PERMIT');
    const p=state.permits[digest(token)];
    if(!p||at>=p.exp||p.pod!==pod||p.id!==id||p.role!==role||state.devices[pod+'/'+id]||Object.keys(state.devices).length>=1024)throw Error('PERMIT');return p;
  }
  function describe(pod,id){
    const d=state.devices[pod+'/'+id];if(!d)return null;
    return {pod,id,role:d.role,scopes:[...d.scopes],version:d.version,revoked:d.revoked,issuedAt:d.issuedAt,expiresAt:d.expiresAt,fingerprint:d.fingerprint};
  }
  function register(tokenHash,p,key,at){
    // Prepared proofs do not reserve capacity. Recheck at the mutation point so
    // multiple valid pending enrollments cannot overrun the device bound.
    if(state.devices[p.pod+'/'+p.id]||Object.keys(state.devices).length>=1024)throw Error('DEVICE_LIMIT');
    unique(key.fingerprint);
    state.devices[p.pod+'/'+p.id]={...key,role:p.role,scopes:p.scopes,version:1,revoked:false,history:[key.fingerprint],issuedAt:at,expiresAt:at+keyTtlMs};
    delete state.permits[tokenHash];delete state.challenges['enroll/'+p.pod+'/'+p.id];return describe(p.pod,p.id);
  }
  function makeChallenge(pod,id,purpose,fields,at){
    const d=live(pod,id,at),c={schema:SCHEMA,purpose,pod,id,role:d.role,version:d.version,...fields,nonce:nonce(),issuedAt:at,exp:Math.min(at+challengeTtlMs,d.expiresAt)};
    const payload=JSON.stringify(c);state.challenges[pod+'/'+id]={...c,payload};return payload;
  }
  function challengeMatches(pod,id,payload,purpose,at){
    const d=state.devices[pod+'/'+id],c=state.challenges[pod+'/'+id];
    return d&&!d.revoked&&at>=d.issuedAt&&at<d.expiresAt&&c&&c.version===d.version&&c.purpose===purpose&&at>=c.issuedAt&&at<c.exp&&c.payload===payload?{d,c}:null;
  }
  function rotateRecord(pod,id,key,at){
    const d=live(pod,id,at,false);unique(key.fingerprint);if(d.history.length>=64)throw Error('KEY_REUSE_OR_LIMIT');
    Object.assign(d,key,{version:d.version+1,issuedAt:at,expiresAt:at+keyTtlMs});d.history.push(key.fingerprint);delete state.challenges[pod+'/'+id];return describe(pod,id);
  }
  try{time();persist();}catch(e){db?.close();throw e;}
  return {
    mode:'SIMULATION_ONLY',durable:Boolean(db),
    approvePod(pod,profile){return change(()=>{
      if(!idOk(pod)||!['XS','P40'].includes(profile)||Object.hasOwn(state.pods,pod)||Object.keys(state.pods).length>=64)throw Error('POD');
      Object.defineProperty(state.pods,pod,{value:profile,writable:true,enumerable:true,configurable:true});
    });},
    issue(pod,id,role,scopes){return change(at=>{
      if(!Object.hasOwn(state.pods,pod)||!idOk(id)||!Object.hasOwn(ROLES,role)||state.devices[pod+'/'+id])throw Error('DEVICE_SCOPE');
      const allowed=validScopes(role,scopes);
      for(const [t,p] of Object.entries(state.permits))if(at>=p.exp)delete state.permits[t];
      for(const [id,c] of Object.entries(state.challenges))if(at>=c.exp)delete state.challenges[id];
      if(Object.keys(state.permits).length>=1024||Object.keys(state.devices).length>=1024)throw Error('DEVICE_LIMIT');
      for(const [t,p] of Object.entries(state.permits))if(p.pod===pod&&p.id===id)delete state.permits[t];
      delete state.challenges['enroll/'+pod+'/'+id];
      const token=nonce();state.permits[digest(token)]={pod,id,role,scopes:allowed,exp:at+permitTtlMs};return token;
    });},
    enroll(token,pod,id,role,key){return change(at=>{
      if(strict)throw Error('SIGNED_ENROLLMENT_REQUIRED');
      const p=permit(token,pod,id,role,at);return register(digest(token),p,publicRecord(key),at);
    });},
    beginEnrollment(token,pod,id,role,key){return change(at=>{
      const p=permit(token,pod,id,role,at),k=publicRecord(key);unique(k.fingerprint);
      const c={schema:SCHEMA,purpose:'enroll',pod,id,role,scopes:p.scopes,key:k.key,fingerprint:k.fingerprint,tokenHash:digest(token),nonce:nonce(),issuedAt:at,exp:Math.min(p.exp,at+challengeTtlMs)};
      const payload=JSON.stringify(c);state.challenges['enroll/'+pod+'/'+id]={...c,payload};return payload;
    });},
    completeEnrollment(pod,id,payload,signature){return change(at=>{
      const c=state.challenges['enroll/'+pod+'/'+id],p=c&&state.permits[c.tokenHash];
      if(!c||!p||at<c.issuedAt||at>=c.exp||at>=p.exp||c.payload!==payload||state.devices[pod+'/'+id]||!proof(payload,c.key,signature))throw Error('ENROLL_PROOF');
      return register(c.tokenHash,p,{key:c.key,fingerprint:c.fingerprint},at);
    });},
    challenge(pod,id,scope='identity:prove'){return change(at=>{
      if(!live(pod,id,at).scopes.includes(scope))throw Error('DEVICE_SCOPE');
      return makeChallenge(pod,id,'authenticate',{scope},at);
    });},
    authenticate(pod,id,payload,signature,scope='identity:prove'){return change(at=>{
      const m=challengeMatches(pod,id,payload,'authenticate',at);
      if(!m||m.c.scope!==scope||!m.d.scopes.includes(scope)||!proof(payload,m.d.key,signature))return false;
      delete state.challenges[pod+'/'+id];return true;
    });},
    rotationChallenge(pod,id,newKey){return change(at=>{
      const k=publicRecord(newKey);unique(k.fingerprint);
      return makeChallenge(pod,id,'rotate',{nextKey:k.key,nextFingerprint:k.fingerprint},at);
    });},
    rotateSigned(pod,id,payload,currentSignature,nextSignature){return change(at=>{
      const m=challengeMatches(pod,id,payload,'rotate',at);
      if(!m||!proof(payload,m.d.key,currentSignature)||!proof(payload,m.c.nextKey,nextSignature))throw Error('ROTATE_PROOF');
      return rotateRecord(pod,id,{key:m.c.nextKey,fingerprint:m.c.nextFingerprint},at);
    });},
    rotate(pod,id,key){return change(at=>{
      if(strict)throw Error('SIGNED_ROTATION_REQUIRED');
      if(!key)throw Error('KEY_REQUIRED');return rotateRecord(pod,id,publicRecord(key),at);
    });},
    // Trusted local authority can emergency-revoke an expired/compromised key.
    revoke(pod,id){return change(at=>{const d=live(pod,id,at,false);d.revoked=true;delete state.challenges[pod+'/'+id];});},
    revocationChallenge(pod,id){return change(at=>makeChallenge(pod,id,'revoke',{},at));},
    revokeSigned(pod,id,payload,signature){return change(at=>{
      const m=challengeMatches(pod,id,payload,'revoke',at);
      if(!m||!proof(payload,m.d.key,signature))throw Error('REVOKE_PROOF');
      m.d.revoked=true;delete state.challenges[pod+'/'+id];return describe(pod,id);
    });},
    // The TLS handshake provides proof of possession. Check its actual public
    // key against the issued, unexpired, unrevoked identity on every read.
    acceptsPeer(pod,id,role,scope,key){
      const at=time(),d=state.devices[pod+'/'+id];
      return Boolean(d&&!d.revoked&&d.role===role&&at>=d.issuedAt&&at<d.expiresAt&&
        d.scopes.includes(scope)&&d.fingerprint===publicRecord(key).fingerprint);
    },
    inspect(pod,id){time();return describe(pod,id);},
    close(){if(!closed){db?.close();closed=true;}}
  };
}
module.exports={controller,ROLES,validatePendingState,restorePendingState};
