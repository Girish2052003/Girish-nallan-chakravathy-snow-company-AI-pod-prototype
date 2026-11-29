'use strict';
// Signed, expiring and monotonically fenced local regional IPC. No public network listener.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const OPS=new Set(['train','validate','deploy','infer','purge']);
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const label=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(v);
const hash=v=>crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex');
const need=(c,m)=>{if(!c)throw Error(m);};
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
function atomic(file,value){
  const temp=file+'.'+crypto.randomUUID()+'.tmp';let fd;
  try{fd=fs.openSync(temp,'wx',0o600);fs.writeFileSync(fd,JSON.stringify(value));fs.fsyncSync(fd);fs.closeSync(fd);fd=undefined;fs.renameSync(temp,file);}
  catch(e){if(fd!==undefined)fs.closeSync(fd);try{fs.unlinkSync(temp);}catch{}throw e;}
}
function read(file){return JSON.parse(fs.readFileSync(file,'utf8'));}
function validate(body,site,now){
  need(object(body)&&Object.keys(body).length===9&&body.version===1&&body.site===site&&label(site)&&UUID.test(body.nonce)&&OPS.has(body.op),'REGIONAL_ENVELOPE');
  need(Number.isSafeInteger(body.sequence)&&body.sequence>0&&Number.isSafeInteger(body.issuedAt)&&Number.isSafeInteger(body.expiresAt)&&body.expiresAt>body.issuedAt&&body.expiresAt-body.issuedAt<=10000&&body.issuedAt<=now+1000&&body.expiresAt>now,'REGIONAL_EXPIRY_OR_SEQUENCE');
  const j=body.job;need(object(j)&&Object.keys(j).length===5&&UUID.test(j.id)&&j.site===site&&label(j.tenant)&&label(j.profile)&&Number.isSafeInteger(j.seed)&&j.seed>=0&&j.seed<=0xffffffff,'REGIONAL_JOB');
  need(object(body.args),'REGIONAL_ARGS');
}
function createController(dir,{clock=Date.now}={}){
  const file=path.join(dir,'controller-state.json');let state;
  if(fs.existsSync(file))state=read(file);else{
    const kp=crypto.generateKeyPairSync('ed25519');
    state={version:1,privateKey:kp.privateKey.export({type:'pkcs8',format:'pem'}),publicKey:kp.publicKey.export({type:'spki',format:'pem'}),sequences:{}};
    atomic(file,state);
  }
  need(state.version===1&&object(state.sequences)&&Object.entries(state.sequences).every(([k,v])=>label(k)&&Number.isSafeInteger(v)&&v>=0),'CONTROLLER_STATE');
  const key=crypto.createPrivateKey(state.privateKey),publicKey=crypto.createPublicKey(key).export({type:'spki',format:'pem'});
  need(key.asymmetricKeyType==='ed25519'&&publicKey===state.publicKey,'CONTROLLER_KEY_STATE');
  return {publicKey,fingerprint:hash(publicKey),sign(site,nonce,op,job,args={}){
    const issuedAt=clock(),sequence=(Object.hasOwn(state.sequences,site)?state.sequences[site]:0)+1;
    const body={version:1,site,sequence,nonce,issuedAt,expiresAt:issuedAt+10000,op,job,args};
    validate(body,site,issuedAt);
    const next={...state,sequences:{...state.sequences,[site]:sequence}};
    atomic(file,next);state=next; // persist fence before sending; gaps are valid, reuse is not
    return {type:'request',body,signature:crypto.sign(null,Buffer.from(JSON.stringify(body)),key).toString('base64')};
  }};
}
function createVerifier(dir,site,controllerPublicKey,{clock=Date.now}={}){
  const file=path.join(dir,'controller-trust.json'),key=crypto.createPublicKey(controllerPublicKey),fingerprint=hash(key.export({type:'spki',format:'pem'}));
  need(key.asymmetricKeyType==='ed25519','CONTROLLER_KEY_TYPE');
  let state;
  if(fs.existsSync(file)){state=read(file);need(state.version===1&&state.fingerprint===fingerprint&&Number.isSafeInteger(state.lastSequence)&&state.lastSequence>=0,'CONTROLLER_TRUST_MISMATCH');}
  else{state={version:1,fingerprint,lastSequence:0};atomic(file,state);}
  return {verify(message){
    const body=message?.body;validate(body,site,clock());
    need(message.type==='request'&&typeof message.signature==='string'&&message.signature.length===88&&crypto.verify(null,Buffer.from(JSON.stringify(body)),key,Buffer.from(message.signature,'base64')),'REGIONAL_SIGNATURE');
    need(body.sequence>state.lastSequence,'REGIONAL_REPLAY');
    const next={...state,lastSequence:body.sequence};atomic(file,next);state=next;
    return body;
  }};
}
module.exports={createController,createVerifier,hash};
