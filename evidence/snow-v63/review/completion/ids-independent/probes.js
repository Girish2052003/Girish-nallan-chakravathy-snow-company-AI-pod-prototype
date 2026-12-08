'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const http=require('node:http'),crypto=require('node:crypto'),{DatabaseSync}=require('node:sqlite');
const root=path.resolve(process.argv[2]||process.cwd());
const api=require(path.join(root,'runtime/snow-v6/intrusion-reporting'));
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-ids-independent-'));
const pair=()=>crypto.generateKeyPairSync('ed25519'),hash=x=>crypto.createHash('sha256').update(x).digest('hex');
const signed=(value,key)=>{const payload=JSON.stringify(value);return{payload,signature:crypto.sign(null,Buffer.from(payload),key).toString('base64')};};
function disk(file){const db=new DatabaseSync(file,{readOnly:true});try{return db.prepare('SELECT owner,rev,hash,body FROM fixture_checkpoint WHERE id=1').get();}finally{db.close();}}
async function post(url,body){const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json','connection':'close'},body:JSON.stringify(body),signal:AbortSignal.timeout(2000)});return{status:r.status,text:await r.text()};}
let assertions=0;function check(actual,expected,label){assert.deepEqual(actual,expected,label);assertions++;}
async function receiverProbes(){
 const sk=pair(),rk=pair(),other=pair(),identity={pod:'XS-INDEPENDENT',profile:'XS',origin:crypto.randomUUID()},file=path.join(dir,'receiver.db');
 let now=1000,receiver=await api.startIntrusionReceiver({filename:file,role:'NOC_DIRECT',...identity,sourcePublicKey:sk.publicKey,privateKey:rk.privateKey,clock:()=>now,staleAfterMs:30});
 const capture={schema:api.CAPTURE_SCHEMA,mode:'SIMULATION_ONLY',...identity,device:'IDS-01',sequence:1,sampleId:'old-clear',observedAtMs:1000,producedAtMs:1000,quality:'SIMULATED',armed:true,triggered:false};
 const base={schema:api.SCHEMA,kind:'IDS_REPORT',mode:'SIMULATION_ONLY',...identity,device:'IDS-01',role:'NOC_DIRECT',deliverySequence:1,sentAtMs:1000,head:1,headObservedAtMs:1000,headProducedAtMs:1000,capture};
 let denied=0;
 async function reject(msg,key=sk.privateKey){const before=disk(file),r=await post(receiver.url,signed(msg,key));check(r.status,409,'invalid signed IDS report denied');check(disk(file),before,'denied report cannot mutate persisted state');denied++;}
 try{
  await reject(base,other.privateKey);
  for(const delta of [{role:'BMS_LOCAL'},{pod:'XS-OTHER'},{profile:'P40'},{origin:crypto.randomUUID()},{device:'BMS-01'},{mode:'LIVE'},{kind:'RESET'},{deliverySequence:0},{sentAtMs:1001},{head:0},{head:257},{headObservedAtMs:1001},{headProducedAtMs:999}])await reject({...base,...delta});
  for(const delta of [{pod:'XS-OTHER'},{profile:'P40'},{origin:crypto.randomUUID()},{device:'BMS-01'},{mode:'LIVE'},{sequence:0},{sequence:2},{quality:'UNAVAILABLE'},{observedAtMs:1001},{producedAtMs:1001},{armed:'true'}])await reject({...base,capture:{...capture,...delta}});
  const first=await post(receiver.url,signed(base,sk.privateKey));check(first.status,200,'fresh control');check(receiver.snapshot().alarm.status,'INACTIVE','complete fresh clear control');
  const firstCapture=JSON.parse(disk(file).body).captures[0];
  const old=disk(file);now=1010;const same=await post(receiver.url,signed(base,sk.privateKey));check(same.text,first.text,'exact replay returns original ACK');check(disk(file),old,'exact replay no durable mutation');
  // New delivery frontier announces a queued alarm. The clear capture stays
  // historical until that sequence is ingested; a new arrival cannot clear it.
  const queued={...base,deliverySequence:2,sentAtMs:1010,head:2,headObservedAtMs:1010,headProducedAtMs:1010};
  check((await post(receiver.url,signed(queued,sk.privateKey))).status,200,'new signed current frontier');
  const catching=receiver.snapshot();check(catching.quality,'BACKLOG','old clear with newer source event is backlog');check(catching.alarm.status,'UNKNOWN','backlog does not imply all-clear');check(JSON.parse(disk(file).body).captures[0],firstCapture,'capture immutable across new delivery');
  const alarm={...capture,sequence:2,sampleId:'new-alarm',observedAtMs:1010,producedAtMs:1010,triggered:true};
  const next={...queued,deliverySequence:3,capture:alarm};
  check((await post(receiver.url,signed(next,sk.privateKey))).status,200,'catchup accepted');check(receiver.snapshot().alarm.status,'ACTIVE','latest alarm available');
  await reject({...next,deliverySequence:4,capture:{...alarm,triggered:false}});
  await reject({...next,deliverySequence:4,headObservedAtMs:1000});
  now=1041;check(receiver.snapshot().quality,'STALE','capture age independent of receipt age');check(receiver.snapshot().alarm.status,'UNKNOWN','stale alarm never clears');check(receiver.snapshot().alarm.lastKnownStatus,'ACTIVE','prior positive retained');
  const port=Number(new URL(receiver.url).port);await receiver.close();now=1020;
  receiver=await api.startIntrusionReceiver({filename:file,role:'NOC_DIRECT',...identity,sourcePublicKey:sk.publicKey,privateKey:rk.privateKey,clock:()=>now,staleAfterMs:30,port});
  check(receiver.snapshot().quality,'CLOCK_UNCERTAIN','read clock persists across restart');await reject({...next,deliverySequence:4,sentAtMs:1020});
  // Historical exact retry remains historical; it does not refresh clock/state.
  const before=disk(file);check((await post(receiver.url,signed(next,sk.privateKey))).status,200,'original delivery ACK retrievable after clock rollback');check(disk(file),before,'retrieval read-only');check(receiver.snapshot().quality,'CLOCK_UNCERTAIN','historical ACK cannot revive freshness');
  now=1042;for(const route of ['/reset','/clear','/set','/unset']){const before=disk(file);check((await post(receiver.url.replace('/intrusion-report',route),{})).status,404,'control route unavailable');check(disk(file),before,'control does not mutate receiver');}
  console.log('PASS independent receiver probes: '+denied+' authenticated rejection cases; fresh/backlog/active/stale/clock controls and exact immutable replay');
 }finally{await receiver.close();}
}
async function ackProbes(){
 const sk=pair(),rk=pair(),bk=pair(),identity={pod:'XS-ACK',profile:'XS',origin:crypto.randomUUID()},file=path.join(dir,'ack-source.db');
 let now=2000,patch={},useWrongKey=false,source;
 const fake=http.createServer(async(req,res)=>{let raw='';for await(const c of req)raw+=c;const msg=JSON.parse(JSON.parse(raw).payload),ack={schema:api.SCHEMA,kind:'IDS_RECEIPT',mode:'SIMULATION_ONLY',...identity,device:'IDS-01',role:'NOC_DIRECT',deliverySequence:msg.deliverySequence,sequence:msg.capture.sequence,captureHash:hash(JSON.stringify(msg.capture)),requestHash:hash(JSON.parse(raw).payload),head:msg.head,receivedAtMs:now,...patch};res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify(signed(ack,useWrongKey?bk.privateKey:rk.privateKey)));});
 await new Promise(resolve=>fake.listen(0,'127.0.0.1',resolve));const url='http://127.0.0.1:'+fake.address().port+'/intrusion-report';
 try{
  source=api.openIntrusionSource({filename:file,...identity,privateKey:sk.privateKey,clock:()=>now,destinations:{NOC_DIRECT:{url,publicKey:rk.publicKey},BMS_LOCAL:{url,publicKey:bk.publicKey}}});
  source.observe({sampleId:'ack-alarm',observedAtMs:now,quality:'SIMULATED',armed:true,triggered:true});
  const original=JSON.parse(disk(file).body).captures;
  for(const p of [{role:'BMS_LOCAL'},{pod:'XS-OTHER'},{sequence:2},{captureHash:'0'.repeat(64)},{requestHash:'0'.repeat(64)},{receivedAtMs:now-1},{receivedAtMs:now+1},{head:2}]){
   patch=p;await assert.rejects(source.deliver('NOC_DIRECT'));check(source.snapshot().routes.NOC_DIRECT.cursor,0,'incorrect ACK cannot advance source');check(source.snapshot().routes.BMS_LOCAL.cursor,0,'incorrect ACK cannot affect other destination');check(JSON.parse(disk(file).body).captures,original,'incorrect ACK cannot alter captures');
  }
  patch={};useWrongKey=true;await assert.rejects(source.deliver('NOC_DIRECT'));check(source.snapshot().routes.NOC_DIRECT.cursor,0,'wrong recipient key denied');useWrongKey=false;
  await source.deliver('NOC_DIRECT');check(source.snapshot().routes.NOC_DIRECT.cursor,1,'proper ACK positive control');check(source.snapshot().routes.BMS_LOCAL.cursor,0,'valid NOC ACK leaves BMS queued');
  console.log('PASS independent source probes: 9 malicious ACK variants rejected; correct pinned ACK advances only intended route');
 }finally{source?.close();await new Promise(resolve=>fake.close(resolve));}
}
(async()=>{try{await receiverProbes();await ackProbes();console.log(JSON.stringify({result:'PASS',independentAssertions:assertions,scope:'Local signed HTTP and SQLite only; no physical IDS, carrier diversity or real alert'},null,2));}finally{fs.rmSync(dir,{recursive:true,force:true});}})().catch(e=>{console.error(e);process.exitCode=1;});
