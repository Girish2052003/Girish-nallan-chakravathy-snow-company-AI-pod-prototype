'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const http=require('node:http'),vm=require('node:vm');
const {createRequire}=require('node:module');
const {generateKeyPairSync,sign}=require('node:crypto');
const api=require('../runtime/snow-v6/intrusion-reporting');

async function independentPaths(implementation=api){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-ids-test-'));
  const sourceKey=generateKeyPairSync('ed25519'),keys=Object.fromEntries(implementation.ROLES.map(r=>[r,generateKeyPairSync('ed25519')]));
  let now=1000,source,receivers={};
  const identity={pod:'XS-01',profile:'XS',origin:'00000000-0000-4000-8000-000000000001'};
  const receiverOptions=role=>({filename:path.join(dir,role+'.db'),role,...identity,sourcePublicKey:sourceKey.publicKey,privateKey:keys[role].privateKey,clock:()=>now,staleAfterMs:50});
  const openSource=()=>implementation.openIntrusionSource({filename:path.join(dir,'source.db'),...identity,privateKey:sourceKey.privateKey,clock:()=>now,
    destinations:Object.fromEntries(implementation.ROLES.map(r=>[r,{url:receivers[r].url,publicKey:keys[r].publicKey}]))});
  try{
    for(const role of implementation.ROLES)receivers[role]=await implementation.startIntrusionReceiver(receiverOptions(role));
    source=openSource();source.observe({sampleId:'capture-1',observedAtMs:now,quality:'SIMULATED',armed:true,triggered:true});
    await receivers.BMS_LOCAL.close();
    await assert.rejects(source.deliver('BMS_LOCAL'));
    await source.deliver('NOC_DIRECT');
    assert.equal(source.snapshot().routes.NOC_DIRECT.cursor,1,'IDS-I1 direct NOC ACK advances its own cursor');
    assert.equal(source.snapshot().routes.BMS_LOCAL.cursor,0,'IDS-I1 NOC ACK must not advance BMS');
    assert.equal(receivers.NOC_DIRECT.snapshot().alarm.status,'ACTIVE');
    now=1010;receivers.BMS_LOCAL=await implementation.startIntrusionReceiver(receiverOptions('BMS_LOCAL'));
    source.close();source=openSource();
    await source.deliver('BMS_LOCAL');
    assert.equal(receivers.BMS_LOCAL.snapshot().alarm.status,'ACTIVE','IDS-I1 queued BMS capture survives restart');
    now=1100;
    assert.equal(receivers.NOC_DIRECT.snapshot().quality,'STALE','IDS-I3 immutable capture age');
    assert.notEqual(receivers.NOC_DIRECT.snapshot().alarm.status,'INACTIVE');
    now=1050;
    assert.equal(receivers.NOC_DIRECT.snapshot().quality,'CLOCK_UNCERTAIN','IDS-I4 rollback cannot restore fresh');
    return {independentPathDuringBmsLoss:true,restartQueued:true,staleNotClear:true,clockRollbackDenied:true};
  }finally{
    source?.close();for(const receiver of Object.values(receivers))await receiver.close();
    fs.rmSync(dir,{recursive:true,force:true});
  }
}
async function rig(implementation=api,profile='XS'){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-ids-rig-'));
  const sourceKey=generateKeyPairSync('ed25519'),keys=Object.fromEntries(api.ROLES.map(r=>[r,generateKeyPairSync('ed25519')]));
  const r={dir,sourceKey,keys,receivers:{},urls:{},now:1000,identity:{pod:profile==='XS'?'XS-01':'L-01',profile,origin:'00000000-0000-4000-8000-000000000002'}};
  r.receiverOptions=role=>({filename:path.join(dir,role+'.db'),role,...r.identity,sourcePublicKey:sourceKey.publicKey,privateKey:keys[role].privateKey,clock:()=>r.now,staleAfterMs:50});
  r.sourceOptions=()=>({filename:path.join(dir,'source.db'),...r.identity,privateKey:sourceKey.privateKey,clock:()=>r.now,
    destinations:Object.fromEntries(api.ROLES.map(role=>[role,{url:r.urls[role]??r.receivers[role].url,publicKey:keys[role].publicKey}]))});
  r.openSource=()=>{r.source=implementation.openIntrusionSource(r.sourceOptions());};
  r.restartSource=()=>{r.source.close();r.openSource();};
  r.restart=async role=>{await r.receivers[role].close();r.receivers[role]=await implementation.startIntrusionReceiver(r.receiverOptions(role));r.restartSource();};
  r.observe=(sampleId,triggered,quality='SIMULATED')=>r.source.observe({sampleId,observedAtMs:r.now,quality,armed:true,triggered});
  r.close=async()=>{r.source?.close();for(const receiver of Object.values(r.receivers))await receiver.close();fs.rmSync(dir,{recursive:true,force:true});};
  try{for(const role of api.ROLES)r.receivers[role]=await implementation.startIntrusionReceiver(r.receiverOptions(role));r.openSource();return r;}
  catch(e){await r.close();throw e;}
}
function packet(value,key){const payload=JSON.stringify(value);return {payload,signature:sign(null,Buffer.from(payload),key).toString('base64')};}
function report(r,role='NOC_DIRECT',deliverySequence=1,capture=r.source.snapshot().latest){
  const head=r.source.snapshot().latest;
  return {schema:api.SCHEMA,kind:'IDS_REPORT',mode:'SIMULATION_ONLY',...r.source.identity(),role,deliverySequence,sentAtMs:r.now,
    head:head.sequence,headObservedAtMs:head.observedAtMs,headProducedAtMs:head.producedAtMs,capture};
}
function request(url,value,{method='POST',contentType='application/json'}={}){
  return new Promise((resolve,reject)=>{
    const body=JSON.stringify(value),req=http.request(url,{method,agent:false,headers:{'content-type':contentType,'content-length':Buffer.byteLength(body)}},res=>{
      let raw='';res.on('data',p=>raw+=p);res.on('end',()=>{try{resolve({status:res.statusCode,body:JSON.parse(raw)});}catch(e){reject(e);}});
    });req.on('error',reject);req.end(body);
  });
}
async function proxy(r,{dropFirst=false,tamper=null}={}){
  const seen=[];let calls=0;
  const server=http.createServer((req,res)=>{
    let raw='';req.on('data',p=>raw+=p);req.on('end',async()=>{try{
      const value=JSON.parse(raw);seen.push(value);
      const reply=await request(r.receivers.NOC_DIRECT.url,value);calls++;
      if(dropFirst&&calls===1){res.destroy();return;}
      const response=tamper?tamper(reply.body):reply.body;
      res.writeHead(reply.status,{'content-type':'application/json','connection':'close'});res.end(JSON.stringify(response));
    }catch{res.destroy();}});
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  r.urls.NOC_DIRECT='http://127.0.0.1:'+server.address().port+'/intrusion-report';r.restartSource();
  return {seen,close:()=>new Promise(resolve=>server.close(resolve))};
}
async function destinationBinding(implementation=api){
  const r=await rig(implementation);
  try{r.observe('capture-1',true);const p=packet(report(r),r.sourceKey.privateKey);
    const reply=await request(r.receivers.BMS_LOCAL.url,p);
    assert.equal(reply.status,409,'IDS-I2 cross-target envelope must be rejected');
    assert.equal(r.receivers.BMS_LOCAL.snapshot().cursor,0);
  }finally{await r.close();}
}
async function retriesAndFreshness(implementation=api){
  const r=await rig(implementation);let relay;
  try{
    relay=await proxy(r,{dropFirst:true});r.observe('alarm',true);
    const original=r.source.snapshot().latest;
    await assert.rejects(r.source.deliver('NOC_DIRECT'));
    assert.equal(r.source.snapshot().routes.NOC_DIRECT.cursor,0);
    assert.equal(r.receivers.NOC_DIRECT.snapshot().cursor,1);
    r.now=1100;await r.source.deliver('NOC_DIRECT');
    let v=r.receivers.NOC_DIRECT.snapshot();
    assert.equal(v.quality,'STALE','IDS-I3 replay must retain capture age instead of recent receipt age');
    assert.equal(v.firstReceivedAtMs,1000);assert.equal(v.lastDeliveryAtMs,1100);
    assert.deepEqual(v.observation,original,'IDS-I3 accepted capture remains immutable');
    assert.equal(v.alarm.status,'UNKNOWN');assert.equal(v.alarm.lastKnownStatus,'ACTIVE');
    const replay=relay.seen.at(-1),first=await request(r.receivers.NOC_DIRECT.url,replay);
    r.now=1200;const second=await request(r.receivers.NOC_DIRECT.url,replay);
    assert.deepEqual(second,first,'IDS-I5 exact signed envelope replay returns original immutable ACK');
    assert.equal(r.receivers.NOC_DIRECT.snapshot().lastDeliveryAtMs,1100);
    assert.deepEqual(r.source.observe({sampleId:'alarm',observedAtMs:1000,quality:'SIMULATED',armed:true,triggered:true}),{sequence:1,duplicate:true});
    assert.deepEqual(r.source.snapshot().latest,original);
    await r.restart('NOC_DIRECT');
    assert.equal(r.receivers.NOC_DIRECT.snapshot().quality,'STALE');
    assert.equal(r.receivers.NOC_DIRECT.snapshot().firstReceivedAtMs,1000);
    r.now=1300;r.receivers.NOC_DIRECT.snapshot();r.now=1250;
    assert.equal(r.receivers.NOC_DIRECT.snapshot().quality,'CLOCK_UNCERTAIN','IDS-I4 durable receiver read-clock fence');
    await r.restart('NOC_DIRECT');
    assert.equal(r.receivers.NOC_DIRECT.snapshot().quality,'CLOCK_UNCERTAIN');
    r.now=1400;r.source.snapshot();r.now=1300;assert.throws(()=>r.observe('backward',false),/IDS_CLOCK/);
    r.now=1500;r.observe('clear',false);r.now=1600;r.observe('new-alarm',true);
    delete r.urls.NOC_DIRECT;r.restartSource();await r.source.deliver('NOC_DIRECT');
    v=r.receivers.NOC_DIRECT.snapshot();assert.equal(v.backlog,1);
    assert.equal(v.quality,'BACKLOG','IDS-I3 historical clear with newer source head is not current all-clear');
    assert.equal(v.alarm.status,'UNKNOWN');
    await r.source.deliver('NOC_DIRECT');assert.equal(r.receivers.NOC_DIRECT.snapshot().alarm.status,'ACTIVE');
    r.now=1601;r.observe('unavailable',false,'MISSING');await r.source.deliver('NOC_DIRECT');
    assert.equal(r.receivers.NOC_DIRECT.snapshot().alarm.status,'UNKNOWN');
    assert.equal(r.receivers.NOC_DIRECT.snapshot().alarm.lastKnownStatus,'ACTIVE');
  }finally{await relay?.close();await r.close();}
}
async function authenticationAndShape(){
  const r=await rig();let relay;
  try{
    r.observe('first',true);const base=report(r),valid=packet(base,r.sourceKey.privateKey),other=generateKeyPairSync('ed25519');
    const mutations=[
      ['role',{...base,role:'BMS_LOCAL'}],['pod',{...base,pod:'OTHER'}],['profile',{...base,profile:'P40'}],
      ['origin',{...base,origin:'00000000-0000-4000-8000-000000000009'}],['device',{...base,device:'IDS-02'}],
      ['control',{...base,kind:'UNSET'}],['unknown field',{...base,reset:true}],['future',{...base,sentAtMs:1001}],
      ['frontier',{...base,head:0}],['capture scope',{...base,capture:{...base.capture,pod:'OTHER'}}],
      ['value type',{...base,capture:{...base.capture,armed:'true'}}],['negative clock',{...base,capture:{...base.capture,observedAtMs:-1}}],
      ['quality',{...base,capture:{...base.capture,quality:'ASSUMED_GOOD'}}],['sequence gap',{...base,head:2,capture:{...base.capture,sequence:2}}]
    ];
    for(const [label,msg] of mutations){const reply=await request(r.receivers.NOC_DIRECT.url,packet(msg,r.sourceKey.privateKey));
      assert.equal(reply.status,409,'IDS-I2 rejects '+label);assert.equal(r.receivers.NOC_DIRECT.snapshot().cursor,0);}
    assert.equal((await request(r.receivers.NOC_DIRECT.url,packet(base,other.privateKey))).status,409);
    assert.equal((await request(r.receivers.NOC_DIRECT.url,{...valid,signature:'invalid'})).status,409);
    assert.equal((await request(r.receivers.NOC_DIRECT.url,{payload:'x'.repeat(api.LIMITS.bodyBytes),signature:'x'})).status,413);
    assert.equal((await request(r.receivers.NOC_DIRECT.url,valid,{method:'GET'})).status,404,'IDS-I7 report-only endpoint');
    assert.equal((await request(r.receivers.NOC_DIRECT.url.replace('/intrusion-report','/reset'),valid)).status,404);
    assert.equal((await request(r.receivers.NOC_DIRECT.url,valid,{contentType:'text/plain'})).status,415);
    assert.equal((await request(r.receivers.NOC_DIRECT.url,valid)).status,200);
    const conflict={...base,capture:{...base.capture,triggered:false}};
    assert.equal((await request(r.receivers.NOC_DIRECT.url,packet(conflict,r.sourceKey.privateKey))).status,409,'IDS-I5 delivery ID cannot change capture');
    assert.equal((await request(r.receivers.NOC_DIRECT.url,packet({...conflict,deliverySequence:2},r.sourceKey.privateKey))).status,409,'IDS-I5 capture ID cannot change status');
    // Signed by the correct recipient, but for the other recipient's scope.
    relay=await proxy(r,{tamper:p=>packet({...JSON.parse(p.payload),role:'BMS_LOCAL'},r.keys.NOC_DIRECT.privateKey)});
    await assert.rejects(r.source.deliver('NOC_DIRECT'),/IDS_RECEIPT/);
    assert.equal(r.source.snapshot().routes.NOC_DIRECT.cursor,0,'IDS-I2 scoped ACK only');
    await relay.close();relay=null;
    delete r.urls.NOC_DIRECT;r.restartSource();await r.source.deliver('NOC_DIRECT');
    assert.equal(r.source.snapshot().routes.NOC_DIRECT.cursor,1);
    const options=r.sourceOptions();r.source.close();
    assert.throws(()=>api.openIntrusionSource({...options,destinations:{...options.destinations,
      NOC_DIRECT:{...options.destinations.NOC_DIRECT,url:'https://example.com/intrusion-report'}}}),/IDS_LOOPBACK_ONLY/);
    assert.throws(()=>api.openIntrusionSource({...options,destinations:{...options.destinations,
      BMS_LOCAL:{...options.destinations.BMS_LOCAL,publicKey:r.keys.NOC_DIRECT.publicKey}}}),/IDS_DISTINCT_RECIPIENT_KEYS/);
    r.openSource();await assert.rejects(r.source.deliver('CONTROL'),/IDS_ROLE/);
  }finally{await relay?.close();await r.close();}
}
async function retention(){
  const r=await rig();
  try{
    for(let i=1;i<=128;i++){r.now=1000+i;r.observe('q'+i,true);}
    const before=r.source.snapshot();r.now++;
    assert.throws(()=>r.observe('q129',true),/IDS_BACKPRESSURE/,'IDS-I6 full outbox refuses rather than drops');
    assert.equal(r.source.snapshot().head,before.head);
    await r.source.deliver('NOC_DIRECT');assert.throws(()=>r.observe('q129',true),/IDS_BACKPRESSURE/);
    await r.source.deliver('BMS_LOCAL');r.observe('q129',true);
    assert.deepEqual(api.ROLES.map(role=>r.source.snapshot().routes[role].pending),[128,128]);
    for(const role of api.ROLES)while((await r.source.deliver(role)).delivered){}
    for(let i=130;i<=256;i++){r.now++;r.observe('q'+i,true);await r.source.deliver('NOC_DIRECT');await r.source.deliver('BMS_LOCAL');}
    r.now++;assert.throws(()=>r.observe('q257',true),/IDS_CAPTURE_LIMIT/);
    assert.equal(r.source.snapshot().head,256);assert.equal(r.receivers.NOC_DIRECT.snapshot().cursor,256);
    r.restartSource();assert.equal(r.source.snapshot().head,256);
    assert.throws(()=>r.source.observe({sampleId:'q1',observedAtMs:1001,quality:'SIMULATED',armed:true,triggered:false}),/IDS_CAPTURE_CONFLICT/);
  }finally{await r.close();}
}
async function boundedDeliveryContracts(implementation=api){
  let traces=0,steps=0;
  for(const restart of [false,true])for(const profile of ['XS','P40'])for(let schedule=0;schedule<16;schedule++){
    const r=await rig(implementation,profile),expected={NOC_DIRECT:0,BMS_LOCAL:0};
    try{
      for(let event=0;event<2;event++){
        r.now=1000+event*10;r.observe('capture-'+event,event===1);
        for(let lane=0;lane<2;lane++){
          const role=api.ROLES[lane];if(schedule&(1<<(event*2+lane))){await r.source.deliver(role);expected[role]++;steps++;}
          const v=r.receivers[role].snapshot();
          assert.equal(r.source.snapshot().routes[role].cursor,expected[role],'IDS-I1 independent destination cursor oracle');
          assert.equal(v.cursor,expected[role],'IDS-I5 durable receipt matches admitted delivery count');
          if(v.backlog)assert.equal(v.alarm.status,'UNKNOWN','IDS-I3 advertised backlog cannot be all-clear');
        }
        if(restart&&event===0){await r.restart('NOC_DIRECT');await r.restart('BMS_LOCAL');}
      }
      for(const role of api.ROLES){while((await r.source.deliver(role)).delivered)steps++;
        assert.equal(r.receivers[role].snapshot().cursor,2);assert.equal(r.receivers[role].snapshot().alarm.status,'ACTIVE');}
      traces++;
    }finally{await r.close();}
  }
  return {traces,deliveries:steps,bounds:'two captures, two independent routes, all16 delivery/no-delivery schedules, restart/no restart, XS/P40; signed real loopback HTTP and SQLite'};
}
async function main(){
  console.log('PASS '+JSON.stringify(await independentPaths()));
  await destinationBinding();console.log('PASS IDS-I2 recipient binding');
  await retriesAndFreshness();console.log('PASS IDS-I3/4/5 ACK loss, capture age, backlog, missing evidence and restart clock fences');
  await authenticationAndShape();console.log('PASS IDS-I2/5/7 strict authentication, schema, conflict and report-only transport');
  await retention();console.log('PASS IDS-I6 bounded backpressure, no unacknowledged overwrite and episode limit');
  console.log('PASS bounded actual implementation '+JSON.stringify(await boundedDeliveryContracts()));
  const filename=require.resolve('../runtime/snow-v6/intrusion-reporting'),source=fs.readFileSync(filename,'utf8');
  function mutant(from,to){assert.equal(source.split(from).length,2);const m={exports:{}};
    vm.runInThisContext('(function(require,module,exports){\n'+source.replace(from,to)+'\n})',{filename:filename+'.mutant'})(createRequire(filename),m,m.exports);return m.exports;}
  const controls=[
    ['shared ACK cursor','const cursor=state.routes[role].cursor;','const cursor=Math.max(...ROLES.map(r=>state.routes[r].cursor));',independentPaths,/IDS-I1/],
    ['receipt-age freshness','now-latest.observedAtMs>staleAfterMs','now-state.frontier.receivedAtMs>staleAfterMs',retriesAndFreshness,/IDS-I3/],
    ['missing destination guard','msg.role!==role','false',destinationBinding,/IDS-I2/]
  ];
  for(const [name,from,to,check,error] of controls){await assert.rejects(check(mutant(from,to)),error);console.log('PASS actual-code negative control rejected: '+name);}
  const demo=await require('../runtime/snow-v6/intrusion-demo').runIntrusionDemo();
  assert(demo.bmsPredicateAndHold&&demo.bmsDuringNocLoss&&demo.bothLostQueued&&demo.restartDeduplicated&&demo.noActuation);
  console.log('PASS integrated IDS demo '+JSON.stringify(demo));
  console.log('LIMIT: bounded fixture verification, not unbounded formal refinement, actual IDS hardware, physical carrier diversity or operational alarm delivery');
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={independentPaths,destinationBinding,retriesAndFreshness,boundedDeliveryContracts};
