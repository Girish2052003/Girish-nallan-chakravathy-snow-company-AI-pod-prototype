'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {generateKeyPairSync,sign}=require('node:crypto');
const {spawnSync}=require('node:child_process');
const {controller,validatePendingState,restorePendingState}=require('../runtime/snow-v6/identity');
const key=()=>generateKeyPairSync('ed25519'),sig=(p,k)=>sign(null,Buffer.from(p),k.privateKey);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-v62-identity-')),stateFile=path.join(dir,'identity.sqlite');
let at=1000,c;const clock=()=>at;
const opts={clock,stateFile,keyTtlMs:100000};
const enrolled={};
function open(){c=controller(opts);}
function join(pod,id,role,k){
  const token=c.issue(pod,id,role),p=c.beginEnrollment(token,pod,id,role,k.publicKey);
  const result=c.completeEnrollment(pod,id,p,sig(p,k));return {token,p,result};
}
function authenticate(pod,id,k,scope='identity:prove'){
  const p=c.challenge(pod,id,scope);return c.authenticate(pod,id,p,sig(p,k),scope);
}
try{
  open();assert(c.durable);c.approvePod('XS-01','XS');c.approvePod('L-01','P40');
  assert.throws(()=>controller(opts),/locked/);
  assert.throws(()=>c.issue('unapproved','router-1','router'),/DEVICE_SCOPE/);
  assert.throws(()=>c.issue('XS-01','router-1','router',['telemetry:compute']),/DEVICE_SCOPE/);
  const foreign=key();
  for(const role of ['router','switch','bmc']){
    const id=role+'-1',k=key(),token=c.issue('XS-01',id,role);
    assert.throws(()=>c.enroll(token,'XS-01',id,role,k.publicKey),/SIGNED_ENROLLMENT_REQUIRED/);
    assert.throws(()=>c.beginEnrollment(token,'L-01',id,role,k.publicKey),/PERMIT/);
    assert.throws(()=>c.beginEnrollment(token,'XS-01',id,role==='bmc'?'router':'bmc',k.publicKey),/PERMIT/);
    assert.throws(()=>c.beginEnrollment(token,'XS-01',id,role,k.privateKey),/PUBLIC_KEY_REQUIRED/);
    assert.throws(()=>c.beginEnrollment(token,'XS-01',id,role,k.privateKey.export({type:'pkcs8',format:'pem'})),/PUBLIC_KEY_REQUIRED/);
    assert.throws(()=>c.beginEnrollment(token,'XS-01',id,role,{key:k.privateKey}),/PUBLIC_KEY_REQUIRED/);
    const p=c.beginEnrollment(token,'XS-01',id,role,k.publicKey);
    assert.throws(()=>c.completeEnrollment('XS-01',id,p,sig(p,foreign)),/ENROLL_PROOF/);
    assert.throws(()=>c.completeEnrollment('XS-01',id,p+' ',sig(p,k)),/ENROLL_PROOF/);
    c.completeEnrollment('XS-01',id,p,sig(p,k));
    assert.throws(()=>c.completeEnrollment('XS-01',id,p,sig(p,k)),/ENROLL_PROOF/);
    assert.throws(()=>c.beginEnrollment(token,'XS-01',id,role,k.publicKey),/PERMIT/);
    enrolled[role]=k;assert(authenticate('XS-01',id,k));
  }
  assert.equal(new Set(Object.keys(enrolled).map(r=>c.inspect('XS-01',r+'-1').fingerprint)).size,3);
  assert.throws(()=>join('L-01','bmc-1','bmc',enrolled.bmc),/KEY_REUSE/);
  console.log('PASS T03 approved pod/profile; distinct router/switch/BMC keys; signed single-use enrollment; cross-pod, cross-role, bad-proof and reuse denied');
  const p=c.challenge('XS-01','router-1','telemetry:network'),s=sig(p,enrolled.router);
  assert(!c.authenticate('XS-01','switch-1',p,s,'telemetry:network'));
  assert(!c.authenticate('L-01','router-1',p,s,'telemetry:network'));
  assert(!c.authenticate('XS-01','router-1',p,s,'telemetry:health'));
  assert.throws(()=>c.challenge('XS-01','router-1','telemetry:compute'),/DEVICE_SCOPE/);
  assert.throws(()=>c.challenge('XS-01','bmc-1','write:power'),/DEVICE_SCOPE/);
  c.close();open();assert(c.authenticate('XS-01','router-1',p,s,'telemetry:network'));
  c.close();open();assert(!c.authenticate('XS-01','router-1',p,s,'telemetry:network'));
  const replaced=c.challenge('XS-01','router-1');c.challenge('XS-01','router-1');
  assert(!c.authenticate('XS-01','router-1',replaced,sig(replaced,enrolled.router)));
  console.log('PASS T03 challenge scope and identity bound; pending challenge survives restart, consumed challenge cannot replay after restart');
  for(const role of ['router','switch','bmc']){
    const id=role+'-1',old=enrolled[role],next=key(),request=c.rotationChallenge('XS-01',id,next.publicKey);
    assert.throws(()=>c.rotate('XS-01',id,next.publicKey),/SIGNED_ROTATION_REQUIRED/);
    assert.throws(()=>c.rotateSigned('XS-01',id,request,sig(request,foreign),sig(request,next)),/ROTATE_PROOF/);
    assert.throws(()=>c.rotateSigned('XS-01',id,request,sig(request,old),sig(request,foreign)),/ROTATE_PROOF/);
    assert(!c.authenticate('XS-01',id,request,sig(request,old)));
    c.rotateSigned('XS-01',id,request,sig(request,old),sig(request,next));
    assert.throws(()=>c.rotateSigned('XS-01',id,request,sig(request,old),sig(request,next)),/ROTATE_PROOF/);
    c.close();open();assert.equal(c.inspect('XS-01',id).version,2);
    assert(!authenticate('XS-01',id,old));assert(authenticate('XS-01',id,next));
    assert.throws(()=>c.rotationChallenge('XS-01',id,old.publicKey),/KEY_REUSE/);
    enrolled[role]=next;
  }
  console.log('PASS T03 all three device roles rotate with old/new key proof; version fencing and retired-key denial persist across restart');
  const pending=c.challenge('XS-01','bmc-1'),pendingSig=sig(pending,enrolled.bmc);
  const revoke=c.revocationChallenge('XS-01','bmc-1');
  assert.throws(()=>c.revokeSigned('XS-01','bmc-1',revoke,sig(revoke,foreign)),/REVOKE_PROOF/);
  c.revokeSigned('XS-01','bmc-1',revoke,sig(revoke,enrolled.bmc));
  c.revoke('XS-01','router-1');c.revoke('XS-01','switch-1');
  c.close();open();
  for(const role of ['router','switch','bmc']){assert(c.inspect('XS-01',role+'-1').revoked);assert.throws(()=>c.challenge('XS-01',role+'-1'),/DEVICE/);}
  assert(!c.authenticate('XS-01','bmc-1',pending,pendingSig));
  assert.throws(()=>join('L-01','router-2','router',enrolled.router),/KEY_REUSE/);
  console.log('PASS T03 signed self-revocation and local administrator revocation persist; revoked challenges and historical key reuse denied');
  const pendingKey=key(),token=c.issue('L-01','bmc-2','bmc',['identity:prove']);
  c.close();open();
  const ep=c.beginEnrollment(token,'L-01','bmc-2','bmc',pendingKey.publicKey);
  c.close();
  // Read a legitimate checkpoint, then test the restore validator on detached
  // in-memory copies only. No inconsistent copy is installed or authenticated.
  const {DatabaseSync}=require('node:sqlite');
  const checkpointDb=new DatabaseSync(stateFile,{readOnly:true});
  let pendingState;
  try{pendingState=JSON.parse(checkpointDb.prepare('SELECT body FROM device_identity WHERE id=1').get().body);}
  finally{checkpointDb.close();}
  assert(validatePendingState(pendingState));
  const challengeId='enroll/L-01/bmc-2',tokenHash=pendingState.challenges[challengeId].tokenHash;
  const corruptions=[
    s=>s.permits[tokenHash].scopes.push('telemetry:compute'),
    s=>{s.permits[tokenHash].pod='XS-01';},
    s=>{s.permits[tokenHash].id='another-device';},
    s=>{s.permits[tokenHash].role='router';},
    s=>{s.permits[tokenHash].exp=s.challenges[challengeId].exp-1;},
    s=>{s.challenges[challengeId].payload+=' ';},
    s=>{s.challenges[challengeId].scopes=['identity:prove','telemetry:health'];},
    s=>{s.pods['L-01']='UNRECOGNIZED';}
  ];
  for(const corrupt of corruptions){const detached=structuredClone(pendingState);corrupt(detached);assert.throws(()=>validatePendingState(detached),/IDENTITY_STATE/);}
  assert(validatePendingState(pendingState));
  const legacyPending=structuredClone(pendingState),orphan=legacyPending.challenges[challengeId];
  orphan.tokenHash='f'.repeat(64);const {payload:discardedPayload,...oldFields}=orphan;orphan.payload=JSON.stringify(oldFields);
  assert.throws(()=>validatePendingState(legacyPending),/IDENTITY_STATE/);
  const migrated=restorePendingState(legacyPending);
  assert.equal(migrated.challenges[challengeId],undefined);assert.deepEqual(migrated.permits,pendingState.permits);
  assert(legacyPending.challenges[challengeId]); // pure migration leaves its input intact
  assert.deepEqual(restorePendingState(pendingState),pendingState);
  open();c.completeEnrollment('L-01','bmc-2',ep,sig(ep,pendingKey));
  console.log('PASS T03 restored pending enrollment preserves exact pod, device, role, approved scope, expiry and payload bindings; 8 inconsistent detached records rejected');
  console.log('PASS T03 legacy superseded enrollment challenge is discarded without discarding its valid replacement permit or changing any approved scope');
  assert(authenticate('L-01','bmc-2',pendingKey));
  const timeoutChallenge=c.challenge('L-01','bmc-2');
  at=JSON.parse(timeoutChallenge).exp;
  assert(!c.authenticate('L-01','bmc-2',timeoutChallenge,sig(timeoutChallenge,pendingKey)));
  const last=c.challenge('L-01','bmc-2');
  at=c.inspect('L-01','bmc-2').expiresAt;
  assert(!c.authenticate('L-01','bmc-2',last,sig(last,pendingKey)));
  assert.throws(()=>c.challenge('L-01','bmc-2'),/DEVICE/);
  const expiredToken=c.issue('L-01','router-3','router');at+=60000;
  assert.throws(()=>c.beginEnrollment(expiredToken,'L-01','router-3','router',key().publicKey),/PERMIT/);
  c.close();at--;assert.throws(()=>controller(opts),/CLOCK_ROLLBACK/);at++;open();
  assert.throws(()=>c.challenge('L-01','bmc-2'),/DEVICE/);
  at--;assert.throws(()=>c.issue('L-01','router-4','router'),/CLOCK_ROLLBACK/);at++;
  console.log('PASS T03 permit/challenge/key expiry exact boundaries; backwards clock denied within process and after restart');
  const replacement=key(),first=c.issue('L-01','router-5','router'),firstChallenge=c.beginEnrollment(first,'L-01','router-5','router',replacement.publicKey);
  c.issue('L-01','router-5','router');
  assert.throws(()=>c.completeEnrollment('L-01','router-5',firstChallenge,sig(firstChallenge,replacement)),/ENROLL_PROOF/);
  const lateKey=key(),lateToken=c.issue('L-01','router-6','router'),late=c.beginEnrollment(lateToken,'L-01','router-6','router',lateKey.publicKey);
  at=JSON.parse(late).exp;c.close();open();
  assert.throws(()=>c.completeEnrollment('L-01','router-6',late,sig(late,lateKey)),/ENROLL_PROOF/);
  for(const [pod,profile,count] of [['XS-full','XS',9],['P40-full','P40',21]]){
    c.approvePod(pod,profile);
    for(const role of ['router','switch']){const k=key();join(pod,role,role,k);assert(authenticate(pod,role,k));}
    const keys=[];
    for(let i=1;i<=count;i++){const k=key();join(pod,'bmc-'+i,'bmc',k);keys.push(k);assert(authenticate(pod,'bmc-'+i,k,'telemetry:compute'));}
    const other=c.challenge(pod,'bmc-2','telemetry:compute');
    assert(!c.authenticate(pod,'bmc-2',other,sig(other,keys[0]),'telemetry:compute'));
  }
  console.log('PASS T03 both profile inventories: 9 XS and 21 P40 BMCs plus separate routers/switches; every key proves possession, BMC impersonation denied');
  assert.throws(()=>controller({clock:()=>NaN}),/CLOCK_INVALID/);
  assert.throws(()=>controller({clock:()=>Number.MAX_SAFE_INTEGER}),/CLOCK_INVALID/);
  c.close();
  const child=spawnSync(process.execPath,['-e',[
    "const {controller}=require('./runtime/snow-v6/identity');",
    "const c=controller({stateFile:process.argv[1],clock:()=>Number(process.argv[2])});",
    "for(const role of ['router','switch','bmc']) { if(!c.inspect('XS-01',role+'-1').revoked)process.exit(2);",
    "try{c.challenge('XS-01',role+'-1');process.exit(3);}catch(e){if(e.message!=='DEVICE')throw e;} }",
    "c.close();console.log('PASS actual fresh process loads revoked router/switch/BMC state');"
  ].join(''),stateFile,String(at)],{cwd:path.join(__dirname,'..'),encoding:'utf8'});
  assert.equal(child.status,0,child.stderr);process.stdout.write(child.stdout);
  const stored=fs.readFileSync(stateFile);
  assert(!stored.includes(Buffer.from('PRIVATE KEY')));assert(!stored.includes(Buffer.from(token)));assert(!stored.includes(Buffer.from(first)));
  console.log('PASS T03 SQLite stores public keys/token digests only; concurrent authority denied; no private key or runtime state retained in repository');
  const override=controller({clock,stateFile:path.join(dir,'strict-override.sqlite'),requireSignedEnrollment:false});
  try{
    override.approvePod('STRICT','XS');const k=key(),permit=override.issue('STRICT','router','router');
    assert.throws(()=>override.enroll(permit,'STRICT','router','router',k.publicKey),/SIGNED_ENROLLMENT_REQUIRED/);
    const challenge=override.beginEnrollment(permit,'STRICT','router','router',k.publicKey);
    override.completeEnrollment('STRICT','router',challenge,sig(challenge,k));
    assert.throws(()=>override.rotate('STRICT','router',key().publicKey),/SIGNED_ROTATION_REQUIRED/);
  }finally{override.close();}
  console.log('PASS T03 durable authority cannot opt out of signed enrollment or rotation, including an explicit false compatibility flag');
  const capacity=controller({clock,requireSignedEnrollment:true});
  try{
    capacity.approvePod('BOUND','XS');
    for(let i=0;i<1023;i++){
      const k=key(),permit=capacity.issue('BOUND','bmc-'+i,'bmc');
      const challenge=capacity.beginEnrollment(permit,'BOUND','bmc-'+i,'bmc',k.publicKey);
      capacity.completeEnrollment('BOUND','bmc-'+i,challenge,sig(challenge,k));
    }
    const pending=[];
    for(const id of ['penultimate','overflow']){
      const k=key(),permit=capacity.issue('BOUND',id,'bmc');
      const challenge=capacity.beginEnrollment(permit,'BOUND',id,'bmc',k.publicKey);
      pending.push({id,k,challenge});
    }
    const last=pending[0],overflow=pending[1];
    capacity.completeEnrollment('BOUND',last.id,last.challenge,sig(last.challenge,last.k));
    assert.throws(()=>capacity.completeEnrollment('BOUND',overflow.id,overflow.challenge,sig(overflow.challenge,overflow.k)),/DEVICE_LIMIT/);
    assert.equal(capacity.inspect('BOUND',overflow.id),null);
    assert.throws(()=>capacity.issue('BOUND','another','bmc'),/DEVICE_LIMIT/);
  }finally{capacity.close();}
  console.log('PASS T03 commit rechecks the 1024-device bound after concurrently prepared enrollment challenges');
  console.log('VERIFIED IN SIMULATION: durable local authority and actual Ed25519 signatures. Field keystores, PKI/transport, hardware attestation and operational IAM remain open.');
}finally{c?.close();fs.rmSync(dir,{recursive:true,force:true});}
