'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const {generateKeyPairSync,sign,randomUUID,createHash}=require('node:crypto');
const {fork}=require('node:child_process');
const {once}=require('node:events');
const {startNoc,openEdge,PUSH_SCHEMA,FRONTIER_SCHEMA,FRONTIER_HEADER,MAX_BODY,MAX_QUEUE}=require('../runtime/snow-v6/push-sync');
const {SCHEMA}=require('../runtime/snow-v6/recovery');
const keys=()=>generateKeyPairSync('ed25519'),pem=k=>k.export({format:'pem',type:'spki'});
const digest=x=>createHash('sha256').update(x).digest('hex');
function signed(body,key){const payload=JSON.stringify(body);return {payload,signature:sign(null,Buffer.from(payload),key).toString('base64')};}
async function post(url,body,frontier){const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',...(frontier?{[FRONTIER_HEADER]:frontier}:{})},body:typeof body==='string'?body:JSON.stringify(body),signal:AbortSignal.timeout(2000)});return {status:r.status,body:await r.json()};}
async function drain(edge){let last;for(let i=0;i<64;i++){last=await edge.sync();if(!last.remaining)return last;}throw Error('DRAIN_BOUND');}
const program=path.resolve(__dirname,'../runtime/snow-v6/push-sync.js');
async function child(role,env){
  const ps=fork(program,[role],{env:{PATH:process.env.PATH,...env},stdio:['ignore','pipe','pipe','ipc']});
  let error='';ps.stderr.on('data',d=>{error+=d;});
  let timer;
  try{
    const ready=await Promise.race([once(ps,'message').then(([x])=>x),once(ps,'exit').then(()=>{throw Error('CHILD_EXIT '+error);}),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('CHILD_BOOT '+error)),3000);})]);
    assert(ready.ready);return {ps,...ready};
  }catch(e){ps.kill('SIGKILL');throw e;}finally{clearTimeout(timer);}
}
let requestId=0;
function ask(child,action,fields={}){
  return new Promise((resolve,reject)=>{
    const id=++requestId;
    const timer=setTimeout(()=>{child.ps.off('message',onMessage);reject(Error('CHILD_TIMEOUT '+action));},3000);
    function onMessage(x){if(x.id!==id)return;clearTimeout(timer);child.ps.off('message',onMessage);x.error?reject(Error(x.error)):resolve(x.result);}
    child.ps.on('message',onMessage);child.ps.send({id,action,...fields});
  });
}
async function kill(child){
  if(child&&child.ps.exitCode===null&&child.ps.signalCode===null){const exited=once(child.ps,'exit');child.ps.kill('SIGKILL');await exited;}
}
async function processes(dir){
  const nok=keys(),edk=keys(),nk=path.join(dir,'noc-private.pem'),ek=path.join(dir,'edge-private.pem'),np=path.join(dir,'noc-public.pem');
  fs.writeFileSync(nk,nok.privateKey.export({format:'pem',type:'pkcs8'}),{mode:0o600});
  fs.writeFileSync(ek,edk.privateKey.export({format:'pem',type:'pkcs8'}),{mode:0o600});fs.writeFileSync(np,pem(nok.publicKey),{mode:0o600});
  const ne={SNOW_PUSH_DB:path.join(dir,'child-noc.sqlite'),SNOW_PUSH_PRIVATE_KEY:nk};
  const ee={SNOW_PUSH_DB:path.join(dir,'child-edge.sqlite'),SNOW_PUSH_PRIVATE_KEY:ek,SNOW_PUSH_NOC_PUBLIC_KEY:np};
  let noc,edge;
  try{
    noc=await child('noc',ne);edge=await child('edge',{...ee,SNOW_PUSH_NOC_URL:noc.url});
    await ask(noc,'addSource',{value:{pod:'XS-01',profile:'XS',origin:edge.origin,publicKey:pem(edk.publicKey)}});
    await ask(edge,'apply',{event:{at:0,kind:'clock'}});await ask(edge,'sync');
    assert.equal((await ask(noc,'snapshot',{pod:'XS-01'})).cursor,1);
    await ask(edge,'apply',{event:{at:1,kind:'wan',fibre:false,cellular:false}});
    await ask(edge,'apply',{event:{at:2,kind:'ash',active:true}});
    assert.equal((await ask(edge,'sync')).reason,'WAN_DOWN');
    const before=await ask(edge,'snapshot'),origin=edge.origin,boot=edge.bootId;
    await kill(edge);await kill(noc);
    noc=await child('noc',ne);edge=await child('edge',{...ee,SNOW_PUSH_NOC_URL:noc.url});
    assert.equal(edge.origin,origin);assert.notEqual(edge.bootId,boot);
    assert.deepEqual((await ask(edge,'snapshot')).local,before.local);
    assert.equal((await ask(noc,'snapshot',{pod:'XS-01'})).cursor,1);
    assert.equal((await ask(noc,'snapshot',{pod:'XS-01'})).snapshot.localAsh,false);
    await ask(edge,'apply',{event:{at:3,kind:'wan',fibre:true,cellular:true}});
    await ask(edge,'sync',{options:{dropAck:true}});
    const committed=await ask(noc,'snapshot',{pod:'XS-01'});
    assert.equal(committed.cursor,4);assert(committed.snapshot.localAsh);
    await kill(edge);edge=await child('edge',{...ee,SNOW_PUSH_NOC_URL:noc.url});
    const result=await ask(edge,'sync');assert(result.acknowledged);assert.equal(result.cursor,4);
    const replayed=await ask(noc,'snapshot',{pod:'XS-01'});
    assert.equal(replayed.acceptedPages,committed.acceptedPages);assert.equal(replayed.snapshotReceivedAt,committed.snapshotReceivedAt);
    assert.deepEqual(replayed.saved.map(r=>r.seq),[1,2,3,4]);
    console.log('PASS T01/T09 independent OS processes: outbound edge POST, SIGKILL of both, stable source/new boot, local ash retained, restart and durable lost-ACK deduplication');
  }finally{await kill(edge);await kill(noc);}
}
async function main(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-v62-sync-'));
  let noc,edge,large,gap,spoofEdge,spoof;
  try{
    let now=100000;
    const nk=keys(),ek=keys(),lk=keys(),foreign=keys();
    const nocFile=path.join(dir,'noc.sqlite'),edgeFile=path.join(dir,'xs.sqlite');
    const nopts={filename:nocFile,privateKey:nk.privateKey,clock:()=>now};
    noc=await startNoc(nopts);
    const eopts={filename:edgeFile,pod:'XS-01',profile:'XS',privateKey:ek.privateKey,nocPublicKey:nk.publicKey,nocUrl:noc.url,clock:()=>now};
    edge=openEdge(eopts);
    assert.equal(noc.snapshot('XS-01'),null);
    noc.addSource({pod:'XS-01',profile:'XS',origin:edge.origin,publicKey:ek.publicKey});
    assert.equal(noc.snapshot('XS-01').quality,'STALE_OR_UNAVAILABLE');
    edge.apply({at:0,kind:'clock'});
    let sent=await edge.sync();assert(sent.sent&&sent.acknowledged);assert.equal(sent.path,'FIBRE');
    assert.equal(noc.snapshot('XS-01').cursor,1);assert.equal(noc.snapshot('XS-01').snapshot.running,9);
    edge.apply({at:1,kind:'wan',fibre:false,cellular:true});sent=await edge.sync();
    assert.equal(sent.path,'4G');assert.equal(sent.trafficClass,'STATUS_ALARM_METER_TELEMETRY');
    assert.equal(noc.snapshot('XS-01').snapshot.alarms.find(a=>a.id==='cellular').priority,3);
    console.log('PASS T01/T09 first site: one XS and one NOC, actual outbound signed fibre/4G telemetry with status/alarm traffic labels');
    edge.apply({at:2,kind:'wan',fibre:false,cellular:false});edge.apply({at:3,kind:'ash',active:true});
    const cursor=noc.snapshot('XS-01').cursor;
    assert.equal((await edge.sync()).reason,'WAN_DOWN');
    assert.equal(noc.snapshot('XS-01').cursor,cursor);assert.equal(noc.snapshot('XS-01').snapshot.localAsh,false);
    assert(edge.snapshot().local.localAsh);now+=30001;
    assert.equal(noc.snapshot('XS-01').quality,'STALE_OBSERVATION');
    const origin=edge.origin,oldBoot=edge.bootId,port=Number(new URL(noc.url).port);
    edge.close();await noc.close();noc=await startNoc({...nopts,port});edge=openEdge({...eopts,nocUrl:noc.url});
    assert.equal(edge.origin,origin);assert.notEqual(edge.bootId,oldBoot);
    assert(edge.snapshot().local.localAsh);assert.equal(noc.snapshot('XS-01').cursor,2);
    edge.apply({at:4,kind:'wan',fibre:true,cellular:true});edge.apply({at:5,kind:'clock'});
    assert.equal((await edge.sync({dropAck:true})).acknowledged,false);
    const committed=noc.snapshot('XS-01');assert.equal(committed.cursor,6);assert.equal(edge.snapshot().cursor,2);
    assert(edge.snapshot().pending);
    edge.close();await noc.close();now+=50000;
    noc=await startNoc({...nopts,port});edge=openEdge({...eopts,nocUrl:noc.url});
    const retry=await edge.sync();assert(retry.acknowledged);assert.equal(retry.cursor,6);
    const after=noc.snapshot('XS-01');
    assert.equal(after.acceptedPages,committed.acceptedPages);assert.equal(after.snapshotReceivedAt,committed.snapshotReceivedAt);
    assert.equal(after.quality,'STALE_OBSERVATION');assert.deepEqual(after.saved.map(r=>r.seq),[1,2,3,4,5,6]);
    assert.equal(edge.snapshot().queued,0);
    console.log('PASS T01/T09 total WAN loss keeps local ash control, NOC last-known state; both restarts preserve origin/outbox; lost ACK retry cannot duplicate or refresh history');
    const messageTime=now;
    const make=overrides=>({schema:PUSH_SCHEMA,kind:'SOURCE_PAGE',pod:'XS-01',profile:'XS',origin:edge.origin,bootId:edge.bootId,from:6,requestId:randomUUID(),
      path:'FIBRE',trafficClass:'FULL_FIXTURE_TELEMETRY',page:{schema:SCHEMA,mode:'SIMULATION_ONLY',stream:edge.origin,head:7,pod:'XS-01',
        events:[{pod:'XS-01',seq:7,at:5,kind:'state',value:edge.snapshot().local,producedAtMs:messageTime}]},...overrides});
    const pristine=noc.snapshot('XS-01');
    const submit=packet=>post(noc.url,packet,Buffer.from(JSON.stringify(signed({schema:FRONTIER_SCHEMA,kind:'SOURCE_FRONTIER',
      pod:'XS-01',profile:'XS',origin:edge.origin,pageHash:digest(packet.payload),
      deliverySequence:pristine.freshness.deliverySequence+1,sentAtMs:messageTime,head:7,stateSequence:7,
      stateProducedAtMs:messageTime,path:'FIBRE',trafficClass:'FULL_FIXTURE_TELEMETRY'},ek.privateKey))).toString('base64'));
    const tamper=signed(make(),ek.privateKey);tamper.payload+=' ';
    assert.equal((await submit(tamper)).status,409);
    assert.equal((await submit(signed(make(),foreign.privateKey))).status,409);
    assert.equal((await submit(signed(make({pod:'OTHER'}),ek.privateKey))).status,409);
    assert.equal((await submit(signed(make({origin:randomUUID()}),ek.privateKey))).status,409);
    assert.equal((await submit(signed(make({from:0}),ek.privateKey))).status,409);
    const rollback=make();rollback.page={...rollback.page,head:0,events:[]};
    assert.equal((await submit(signed(rollback,ek.privateKey))).status,409);
    const malformed=make();malformed.page.events[0].value={};
    assert.equal((await submit(signed(malformed,ek.privateKey))).status,409);
    const oldSchema=make();oldSchema.page.schema='snow-fixture-sync-1';
    assert.equal((await submit(signed(oldSchema,ek.privateKey))).status,409);
    const savedNow=now;now=pristine.snapshotReceivedAt-1;
    assert.equal((await submit(signed(make(),ek.privateKey))).body.error,'CLOCK');now=savedNow;
    assert.equal((await post(noc.url,'x'.repeat(MAX_BODY+1))).status,413);
    assert.deepEqual(noc.snapshot('XS-01'),pristine);
    assert.equal((await fetch(noc.url)).status,404);
    assert.throws(()=>openEdge({...eopts,filename:path.join(dir,'bad.sqlite'),nocUrl:'http://192.0.2.1:8080/report'}),/LOOPBACK_ONLY/);
    await assert.rejects(()=>startNoc({...nopts,filename:path.join(dir,'bad-noc.sqlite'),host:'0.0.0.0'}),/NOC_OPTIONS/);
    console.log('PASS T01/T09 tamper, wrong key/pod/origin, replay cursor, source rollback, malformed snapshot/schema, oversized input and non-loopback target rejection preserve NOC state');
    const replacement=openEdge({...eopts,filename:path.join(dir,'replacement.sqlite')});
    try{
      assert.throws(()=>noc.addSource({pod:'XS-01',profile:'XS',origin:replacement.origin,publicKey:ek.publicKey}),/SOURCE_REPLACED/);
      replacement.apply({at:0,kind:'clock'});await assert.rejects(()=>replacement.sync(),/NOC_REJECTED:SOURCE_IDENTITY/);
      assert.equal(replacement.snapshot().cursor,0);assert.deepEqual(noc.snapshot('XS-01'),pristine);
    }finally{replacement.close();}
    large=openEdge({filename:path.join(dir,'p40.sqlite'),pod:'P40-01',profile:'P40',privateKey:lk.privateKey,nocPublicKey:nk.publicKey,nocUrl:noc.url,clock:()=>now});
    noc.addSource({pod:'P40-01',profile:'P40',origin:large.origin,publicKey:lk.publicKey});
    large.apply({at:0,kind:'clock'});await large.sync();
    assert.equal(noc.snapshot('P40-01').cursor,1);assert.equal(noc.snapshot('P40-01').snapshot.running,21);
    assert.deepEqual(noc.snapshot('XS-01'),pristine);
    console.log('PASS T01/T09 add second P40 site after XS: independently signed identities/streams/cursors and 21-server profile; replacement source denied');
    // A forged receipt signed by a different NOC cannot consume the edge outbox.
    let spoofMode='wrong-key';
    spoof=http.createServer(async(req,res)=>{
      const chunks=[];for await(const c of req)chunks.push(c);
      const packet=JSON.parse(Buffer.concat(chunks).toString()),m=JSON.parse(packet.payload);
      const fp=JSON.parse(Buffer.from(req.headers[FRONTIER_HEADER],'base64').toString()),f=JSON.parse(fp.payload);
      const receipt=signed({schema:PUSH_SCHEMA,kind:'NOC_RECEIPT',pod:m.pod,origin:m.origin,requestId:m.requestId,
        requestHash:digest(packet.payload),from:m.from,cursor:m.page.events.at(-1).seq+(spoofMode==='wrong-cursor'?1:0),head:m.page.head,receivedAt:now},spoofMode==='wrong-key'?foreign.privateKey:nk.privateKey);
      const response=signed({schema:FRONTIER_SCHEMA,kind:'FRONTIER_RECEIPT',pod:m.pod,origin:m.origin,
        deliverySequence:f.deliverySequence,frontierHash:digest(fp.payload),pageHash:digest(packet.payload),receivedAt:now,pageReceipt:receipt},spoofMode==='wrong-key'?foreign.privateKey:nk.privateKey);
      res.setHeader('Content-Type','application/json');res.end(JSON.stringify(response));
    });
    await new Promise(resolve=>spoof.listen(0,'127.0.0.1',resolve));
    spoofEdge=openEdge({...eopts,filename:path.join(dir,'ack.sqlite'),pod:'ACK-XS',nocUrl:'http://127.0.0.1:'+spoof.address().port+'/report'});
    spoofEdge.apply({at:0,kind:'clock'});await assert.rejects(()=>spoofEdge.sync(),/SIGNATURE/);
    spoofMode='wrong-cursor';await assert.rejects(()=>spoofEdge.sync(),/RECEIPT_BINDING/);
    assert.equal(spoofEdge.snapshot().cursor,0);assert.equal(spoofEdge.snapshot().queued,1);assert(spoofEdge.snapshot().pending);
    console.log('PASS T01/T09 signed but untrusted NOC receipt cannot advance edge cursor or remove buffered telemetry');
    const gk=keys();gap=openEdge({...eopts,filename:path.join(dir,'gap.sqlite'),pod:'GAP-XS',privateKey:gk.privateKey});
    noc.addSource({pod:'GAP-XS',profile:'XS',origin:gap.origin,publicKey:gk.publicKey});
    gap.apply({at:0,kind:'wan',fibre:false,cellular:false});
    for(let i=1;i<=MAX_QUEUE+4;i++)gap.apply({at:i,kind:'clock'});
    gap.apply({at:MAX_QUEUE+5,kind:'wan',fibre:true,cellular:true});
    assert.equal(gap.snapshot().queued,MAX_QUEUE);assert.equal(gap.snapshot().local.at,MAX_QUEUE+5);
    await drain(gap);const g=noc.snapshot('GAP-XS');
    assert.equal(g.gaps,6);assert.equal(g.cursor,MAX_QUEUE+6);assert.equal(g.quality,'HISTORY_GAP');
    console.log('PASS T01/T09 bounded durable outbox keeps local model advancing; 6 evictions are exposed as authenticated sequence gaps after reconnect');
    await processes(dir);
    console.log('VERIFIED IN SIMULATION: actual signed loopback HTTP and process/storage recovery. No field VPN/TLS/privacy, real fibre/4G hardware, real workload or Kubernetes claim.');
  }finally{
    edge?.close();large?.close();gap?.close();spoofEdge?.close();
    if(spoof)await new Promise(resolve=>spoof.close(resolve));await noc?.close();
    fs.rmSync(dir,{recursive:true,force:true});
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
