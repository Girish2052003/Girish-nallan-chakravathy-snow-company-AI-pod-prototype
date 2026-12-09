'use strict';

// End-to-end local CPU bridge, not a physical GPU/Redfish/cluster test.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const http = require('node:http');
const net = require('node:net');
const {DatabaseSync} = require('node:sqlite');
const {setTimeout:sleep} = require('node:timers/promises');
const {create,step,snapshot} = require('../runtime/snow-v6/model');
const {openCoordinator,createLocalEdge,fixtureIdentity,signedBytes} = require('../runtime/snow-v6/workload-bridge');

const site = (pod,profile,tenant='tenant-a')=>({pod,profile,tenant,country:'IS'});
const go = (s,at,kind,fields={})=>step(s,{at,kind,...fields});
async function signedRequest(url,identity,boot,route,body,signer=identity.privateKey,token=identity.token) {
  const raw=JSON.stringify(body);
  const signature=crypto.sign(null,signedBytes('POST',route,identity.pod,boot,raw),signer).toString('base64');
  const response=await fetch(url+route,{method:'POST',signal:AbortSignal.timeout(1500),
    headers:{'Content-Type':'application/json',Connection:'close',Authorization:'Bearer '+token,'X-Nexus-Boot':boot,
      'X-Snow-Bridge-Signature':signature},body:raw});
  return {status:response.status,body:await response.json()};
}
async function until(fn) {
  for(let n=0;n<100;n++) {const value=fn();if(value)return value;await sleep(20);}
  throw Error('CPU_RECEIPT_TIMEOUT');
}
async function unusedPort() {
  const listener=net.createServer();await new Promise(resolve=>listener.listen(0,'127.0.0.1',resolve));
  const port=listener.address().port;await new Promise(resolve=>listener.close(resolve));return port;
}
async function signedGet(url,identity,boot,route) {
  const signature=crypto.sign(null,signedBytes('GET',route,identity.pod,boot,''),identity.privateKey).toString('base64');
  const response=await fetch(url+route,{signal:AbortSignal.timeout(1500),headers:{
    Connection:'close',Authorization:'Bearer '+identity.token,'X-Nexus-Boot':boot,'X-Snow-Bridge-Signature':signature}});
  return {status:response.status,body:await response.json()};
}
async function acknowledgmentLossProxy(target) {
  const observations=[];
  const server=http.createServer(async(req,res)=>{
    let body='';for await(const chunk of req)body+=chunk;
    if(req.url==='/bridge/observation')observations.push(body);
    const number=observations.length;
    const upstream=http.request(target+req.url,{method:req.method,agent:false,
      headers:{...req.headers,host:new URL(target).host,connection:'close'}},reply=>{
      const chunks=[];reply.on('data',chunk=>chunks.push(chunk));reply.on('end',()=>{
        // The second observation commits at the real coordinator, but its
        // acknowledgment cannot reach the edge. All later replies pass intact.
        if(req.url==='/bridge/observation' && number===2){res.destroy();return;}
        res.writeHead(reply.statusCode,reply.headers);res.end(Buffer.concat(chunks));
      });
    });
    upstream.on('error',()=>{res.destroy();});upstream.end(body);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  return {url:'http://127.0.0.1:'+server.address().port,observations,
    close:()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();})};
}
async function observationRetryChecks() {
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'snow-workload-observation-retry-'));
  const s=site('XS-START','XS'),identity=fixtureIdentity(s.pod),port=await unusedPort();
  const job={id:'J-START',originPod:s.pod,watts:9000,portable:false,checkpoint:true,
    tenant:s.tenant,allowedPods:[s.pod],allowedCountries:['IS']};
  const initial=go(create('XS',s.pod),0,'job',job);
  let source,coordinator,proxy;
  try {
    source=createLocalEdge({site:s,identity,model:initial});source.connect('http://127.0.0.1:'+port);
    await assert.rejects(()=>source.sync(),/fetch failed/);
    coordinator=await openCoordinator({filename:path.join(directory,'startup.sqlite'),sites:[s],identities:[identity],port});
    coordinator.registerJob(job);
    await source.sync();await until(()=>source.snapshot().worker.execution.completedJobs===1);
    assert.deepEqual(coordinator.snapshot().events.filter(e=>e.kind==='OBSERVATION_ACCEPTED').map(e=>e.body.sequence),[1,2]);
    console.log('PASS initial observation lost before coordinator startup retries exact sequence1, publishes current sequence2 and completes real CPU work without resetting ownership');
    await source.close();source=null;await coordinator.close();coordinator=null;

    let now=Date.now();
    const options={filename:path.join(directory,'lost-ack.sqlite'),sites:[s],identities:[identity],port,clock:()=>now};
    coordinator=await openCoordinator(options);coordinator.registerJob(job);
    proxy=await acknowledgmentLossProxy(coordinator.url);
    source=createLocalEdge({site:s,identity,model:initial});source.connect(proxy.url);
    await source.sync();await until(()=>source.snapshot().worker.execution.completedJobs===1);
    let changed=go(initial,1,'clock');await source.observe(changed);
    await assert.rejects(()=>source.sync(),/fetch failed/);
    assert.equal(source.snapshot().worker.execution.activeLease,null);
    assert.equal(source.snapshot().worker.execution.terminationPending,false);
    const committed=JSON.parse(proxy.observations[1]);
    assert.equal(committed.sequence,2);
    assert.equal(coordinator.snapshot().events.filter(e=>e.kind==='OBSERVATION_ACCEPTED').length,2);
    const retained=coordinator.snapshot().reservations;
    assert.deepEqual(retained,[{pod:s.pod,jobs:['J-START']}]);

    now+=6000;
    const duplicate=await signedRequest(coordinator.url,identity,source.boot,'/bridge/observation',committed);
    assert.deepEqual(duplicate,{status:200,body:{accepted:true,duplicate:true}});
    assert.equal((await signedGet(coordinator.url,identity,source.boot,'/api/dispatch')).status,409,
      'an identical replay must not refresh stale observation age');
    changed=go(changed,2,'grid',{up:false});
    const conflict=await signedRequest(coordinator.url,identity,source.boot,'/bridge/observation',
      {...committed,snapshot:snapshot(changed)});
    assert.equal(conflict.status,409);assert.equal(conflict.body.error,'OBSERVATION_REPLAY_CONFLICT');

    await coordinator.close();coordinator=null;coordinator=await openCoordinator(options);
    assert.deepEqual(coordinator.snapshot().reservations,retained);
    assert.deepEqual(await signedRequest(coordinator.url,identity,source.boot,'/bridge/observation',committed),
      {status:200,body:{accepted:true,duplicate:true}});
    assert.equal((await signedGet(coordinator.url,identity,source.boot,'/api/dispatch')).status,409,
      'an identical replay after durable reopen must not reconnect an old observation');
    assert.equal((await signedRequest(coordinator.url,identity,crypto.randomUUID(),'/bridge/observation',
      {mode:'SIMULATION_ONLY',pod:s.pod,sequence:1,snapshot:snapshot(changed)})).status,409,
      'a new boot cannot inherit or release the retained previous owner');

    await source.observe(changed);await source.sync();
    assert.equal(proxy.observations[2],proxy.observations[1],'lost ACK retries exact bytes, not a rebuilt snapshot');
    const current=JSON.parse(proxy.observations[3]);
    assert.equal(current.sequence,3);assert.equal(current.snapshot.at,2);assert.equal(current.snapshot.running,0);
    const events=coordinator.snapshot().events;
    const observed=events.find(e=>e.kind==='OBSERVATION_ACCEPTED'&&e.body.sequence===3);
    const offer=events.filter(e=>e.kind==='WORKSET_OFFER').at(-1);
    assert(observed.seq<offer.seq);assert.deepEqual(offer.body.work,[]);
    assert.deepEqual(coordinator.snapshot().reservations,[{pod:s.pod,jobs:[]}]);
    assert.equal(source.snapshot().worker.execution.activeLease,null);
    assert.equal(source.snapshot().worker.execution.completedJobs,1,'stale healthy replay cannot restart CPU');
    const readback=source.snapshot().history.filter(e=>e.kind==='ACK_AFTER_CPU_STOP').at(-1);
    assert.deepEqual(readback.body.applied,[]);assert.equal(readback.execution.terminationPending,false);
    console.log('PASS accepted observation with lost ACK survives coordinator restart: exact duplicate neither refreshes stale authority nor changes owner; changed-payload replay and new-boot release denied; current grid-loss observation precedes dispatch and actual stopped-worker release');
  }finally{
    await source?.close();await proxy?.close();await coordinator?.close();
    fs.rmSync(directory,{recursive:true,force:true});
  }
}
async function coordinatorClockChecks() {
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'snow-workload-clock-'));
  const sites=[site('XS-CLOCK','XS'),site('XS-PEER','XS')],identities=sites.map(s=>fixtureIdentity(s.pod));
  const boots=sites.map(()=>crypto.randomUUID()),filename=path.join(directory,'coordinator.sqlite');
  let now=1000,coordinator;
  const options={filename,sites,identities,clock:()=>now};
  const job={id:'J-CLOCK',originPod:sites[0].pod,watts:9000,portable:false,checkpoint:true,
    tenant:sites[0].tenant,allowedPods:[sites[0].pod],allowedCountries:['IS']};
  const model=go(create('XS',sites[0].pod),0,'job',job),peer=create('XS',sites[1].pod);
  const observation=(i,sequence,state)=>({mode:'SIMULATION_ONLY',pod:sites[i].pod,sequence,snapshot:snapshot(state)});
  const post=(i,body)=>signedRequest(coordinator.url,identities[i],boots[i],'/bridge/observation',body);
  const get=i=>signedGet(coordinator.url,identities[i],boots[i],'/api/dispatch');
  try {
    coordinator=await openCoordinator(options);coordinator.registerJob(job);
    const original=observation(0,1,model);assert.equal((await post(0,original)).status,200);
    const first=await get(0);assert.equal(first.status,200);assert.deepEqual(first.body.work,['J-CLOCK']);
    now=6000;assert.equal((await get(0)).status,200,'5000 ms age boundary remains usable');
    now=6001;assert.deepEqual(await get(0),{status:409,body:{error:'FRESH_EDGE_SESSION_REQUIRED'}});
    const retained=coordinator.snapshot(),next=observation(0,2,go(model,1,'clock'));
    now=2000;
    assert.deepEqual(await get(0),{status:409,body:{error:'BRIDGE_CLOCK'}},'aged observation cannot become fresh after rollback');
    assert.deepEqual(await post(0,next),{status:409,body:{error:'BRIDGE_CLOCK'}});
    assert.deepEqual(await post(1,observation(1,1,peer)),{status:409,body:{error:'BRIDGE_CLOCK'}},'clock guard is global even before another pod first connects');
    assert.deepEqual(await post(0,original),{status:200,body:{accepted:true,duplicate:true}},'exact duplicate retains its historical ACK under reversed time');
    assert.deepEqual(coordinator.snapshot(),retained,'denied requests and exact duplicate do not refresh sessions, audit or reservations');
    const attemptedStop={version:1,pod_id:sites[0].pod,generation:first.body.generation,
      revision:first.body.revision,outcome:'LOCAL_HOLD',applied:[]};
    assert.deepEqual(await signedRequest(coordinator.url,identities[0],boots[0],'/api/result',attemptedStop),
      {status:409,body:{error:'BRIDGE_CLOCK'}});
    assert.deepEqual(coordinator.snapshot().reservations,retained.reservations,'uncertain time never releases ownership');
    await coordinator.close();coordinator=await openCoordinator(options);
    assert.deepEqual(coordinator.snapshot().reservations,retained.reservations);
    assert.deepEqual(await post(0,next),{status:409,body:{error:'BRIDGE_CLOCK'}},'clock high water survives coordinator restart');
    assert.deepEqual(await post(0,original),{status:200,body:{accepted:true,duplicate:true}});
    assert.deepEqual(await get(0),{status:409,body:{error:'BRIDGE_CLOCK'}});
    now=6001;assert.equal((await post(0,next)).status,200);assert.equal((await get(0)).status,200);
    now=8000;assert.equal((await post(1,observation(1,1,peer))).status,200);
    now=7000;const third=observation(0,3,go(model,2,'clock'));
    assert.deepEqual(await post(0,third),{status:409,body:{error:'BRIDGE_CLOCK'}},'another pod receipt advances the same receiver clock');
    await coordinator.close();coordinator=null;
    // Emulate the existing checkpoint format without the new clock table. Do
    // not delete sessions, jobs, dispatch reservations or previous-boot fences.
    const legacy=new DatabaseSync(filename);try{legacy.exec('DROP TABLE bridge_clock');}finally{legacy.close();}
    coordinator=await openCoordinator(options);
    assert.deepEqual(coordinator.snapshot().reservations,retained.reservations);
    assert.deepEqual(await post(0,third),{status:409,body:{error:'BRIDGE_CLOCK'}},'legacy reopen inherits maximum session receipt across pods');
    assert.deepEqual(await post(1,observation(1,1,peer)),{status:200,body:{accepted:true,duplicate:true}});
    now=8000;assert.equal((await post(0,third)).status,200);assert.equal((await get(0)).status,200);
    for(const invalid of [NaN,Infinity,-1]){
      now=invalid;assert.deepEqual(await get(0),{status:409,body:{error:'BRIDGE_CLOCK'}});
      assert.deepEqual(coordinator.snapshot().reservations,retained.reservations);
    }
    console.log('PASS coordinator clock: exact 5s boundary, expired-session rollback denial, durable/global high water, legacy cross-pod receipt fallback, duplicate ACK without reconnect, and no reservation release under uncertain time');
  } finally {
    await coordinator?.close();fs.rmSync(directory,{recursive:true,force:true});
  }
}
async function main() {
  await coordinatorClockChecks();
  await observationRetryChecks();
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'snow-workload-bridge-'));
  const sites=[site('XS-01','XS'),site('L-02','P40'),site('XS-OTHER','XS','tenant-b'),
    {...site('US-OTHER','XS'),country:'US'}];
  const identities=sites.map(s=>fixtureIdentity(s.pod));
  const filename=path.join(directory,'coordinator.sqlite');
  const settings={filename,sites,identities};
  let coordinator,source,target;
  try {
    let xs=go(create('XS','XS-01'),0,'clock');
    for (const [id,watts,portable] of [['J-CAP',13000,false],['J-PORTABLE',9000,true],['J-PINNED',9000,false]])
      xs=go(xs,0,'job',{id,watts,portable,checkpoint:true});
    let liquid=go(create('P40','L-02'),0,'job',{id:'J-PORTABLE',watts:9000,portable:true,checkpoint:true});
    source=createLocalEdge({site:sites[0],identity:identities[0],model:xs});
    target=createLocalEdge({site:sites[1],identity:identities[1],model:liquid});
    coordinator=await openCoordinator(settings);
    source.connect(coordinator.url);target.connect(coordinator.url);
    for (const j of xs.jobs) coordinator.registerJob({...j,originPod:'XS-01',tenant:'tenant-a',
      allowedPods:j.id==='J-CAP'?['XS-01']:sites.map(s=>s.pod),allowedCountries:['IS','US']});
    assert.throws(()=>coordinator.registerJob({id:'J-WRONG-COUNTRY',originPod:'XS-01',tenant:'tenant-a',
      portable:true,checkpoint:true,watts:9000,allowedPods:['XS-01'],allowedCountries:['FI']}),/BRIDGE_JOB_POLICY/);
    await source.sync();
    await target.sync();
    assert.deepEqual(source.snapshot().worker.work,['J-CAP','J-PINNED','J-PORTABLE']);
    assert.deepEqual(target.snapshot().worker.work,[]);
    assert.equal(source.snapshot().worker.execution.mode,'LOCAL_CPU_SYNTHETIC_WORKSET');
    for (const hold of ['powerHold','observationHold','observationHoldLatched']) {
      const corrupt=snapshot(xs);corrupt[hold]=true;
      const rejected=await signedRequest(coordinator.url,identities[0],source.boot,'/bridge/observation',
        {mode:'SIMULATION_ONLY',pod:'XS-01',sequence:100,snapshot:corrupt});
      assert.equal(rejected.status,409,'signed but inconsistent local authority must be rejected');
      assert.match(rejected.body.error,/MODEL_SNAPSHOT|MODEL_LOCAL_AUTHORITY/);
    }

    // V6 per-server cap removes the oversized job. Source V5 reservation remains
    // until the original worker has stopped its old thread and acknowledged revision.
    xs=go(xs,1,'feeds',{count:1});
    assert.equal(xs.jobs.find(j=>j.id==='J-CAP').owner,'THROTTLED');
    await source.observe(xs);
    assert.equal(source.snapshot().worker.execution.activeLease,null);
    assert.equal(source.snapshot().worker.execution.terminationPending,false);
    assert(coordinator.snapshot().reservations.find(r=>r.pod==='XS-01').jobs.includes('J-CAP'));
    await source.sync();
    assert.deepEqual(source.snapshot().worker.work,['J-PINNED','J-PORTABLE']);
    assert(!coordinator.snapshot().reservations.find(r=>r.pod==='XS-01').jobs.includes('J-CAP'));
    const capAck=source.snapshot().history.filter(e=>e.kind==='ACK_AFTER_CPU_STOP').at(-1);
    assert.equal(capAck.execution.activeLease,null);
    assert.equal(capAck.execution.terminationPending,false);

    // Simulated cap-application failures require all affected compute to stop.
    for (let server=1;server<=9;server++) xs=go(xs,2,'cap-fixture',{server,fails:true});
    assert.equal(snapshot(xs).running,0);
    await source.observe(xs);await source.sync();
    assert.deepEqual(source.snapshot().worker.work,[]);
    assert.equal(source.snapshot().worker.execution.activeLease,null);
    for (let server=1;server<=9;server++) xs=go(xs,3,'cap-fixture',{server,fails:false});
    xs=go(xs,4,'feeds',{count:2});xs=go(xs,304,'clock');
    await source.observe(xs);await source.sync();
    assert.deepEqual(source.snapshot().worker.work,['J-CAP','J-PINNED','J-PORTABLE']);
    console.log('PASS V6 XS cap, simulated cap failure and recovery gate actual V5 CPU worksets; actual thread termination precedes accepted readback');

    const oldSource=coordinator.snapshot().dispatch.find(d=>d.pod_id==='XS-01');
    source.setOnline(false);
    xs=go(xs,305,'grid',{up:false});
    await source.observe(xs);
    assert.equal(source.snapshot().worker.execution.activeLease,null);
    assert.equal(source.snapshot().worker.execution.terminationPending,false);
    await assert.rejects(()=>source.sync(),/EDGE_LINK_DOWN/);
    assert.throws(()=>coordinator.requestMove('J-PINNED','L-02'),/MOVE_POLICY/);
    assert.throws(()=>coordinator.requestMove('J-PORTABLE','XS-OTHER'),/MOVE_POLICY/);
    assert.throws(()=>coordinator.requestMove('J-PORTABLE','US-OTHER'),/MOVE_POLICY/);
    coordinator.requestMove('J-PORTABLE','L-02');
    await target.sync();
    assert.deepEqual(target.snapshot().worker.work,[]);
    assert(coordinator.snapshot().reservations.find(r=>r.pod==='XS-01').jobs.includes('J-PORTABLE'));

    const forgedBody={version:1,pod_id:'XS-01',generation:'invented',revision:oldSource.revision,
      outcome:'LOCAL_HOLD',applied:[]};
    const attacker=crypto.generateKeyPairSync('ed25519');
    assert.equal((await signedRequest(coordinator.url,identities[0],source.boot,'/api/result',forgedBody,
      attacker.privateKey)).status,403);
    assert.equal((await signedRequest(coordinator.url,identities[0],source.boot,'/api/result',forgedBody,
      identities[0].privateKey,'0'.repeat(64))).status,401);
    assert.equal((await signedRequest(coordinator.url,identities[0],source.boot,'/api/result',
      {...forgedBody,pod_id:'L-02'})).status,403);
    assert.equal((await signedRequest(coordinator.url,identities[0],source.boot,'/bridge/release',
      {id:'J-PORTABLE',fixtureStopReceipt:true})).status,404);
    const newBoot=crypto.randomUUID();
    assert.equal((await signedRequest(coordinator.url,identities[0],newBoot,'/bridge/observation',
      {mode:'SIMULATION_ONLY',pod:'XS-01',sequence:1,snapshot:snapshot(xs)})).status,409);
    await target.sync();assert.deepEqual(target.snapshot().worker.work,[]);
    console.log('PASS disconnected source, forged signature/token, wrong-site receipt, new-boot replacement and stop-receipt flag cannot release portable work; pinned, cross-tenant and US/EEA-policy moves denied');

    // Restart the actual coordinator on its same SQLite file, while source has
    // genuinely stopped locally but has not delivered a stop acknowledgment.
    const priorReservations=coordinator.snapshot().reservations;
    await coordinator.close();coordinator=null;
    coordinator=await openCoordinator(settings);
    source.connect(coordinator.url);target.connect(coordinator.url);
    assert.deepEqual(coordinator.snapshot().reservations,priorReservations);
    await target.sync();assert.deepEqual(target.snapshot().worker.work,[]);
    source.setOnline(true);
    await source.sync();
    assert.deepEqual(source.snapshot().worker.work,[]);
    assert.deepEqual(coordinator.snapshot().reservations.find(r=>r.pod==='XS-01').jobs,[]);
    const release=source.snapshot().history.filter(e=>e.kind==='ACK_AFTER_CPU_STOP').at(-1);
    assert.equal(release.execution.activeLease,null);
    assert.equal(release.execution.terminationPending,false);
    assert.deepEqual(release.body.applied,[]);
    const stale={...release.body,revision:oldSource.revision};
    assert.equal((await signedRequest(coordinator.url,identities[0],source.boot,'/api/result',stale)).status,409);
    await target.sync();
    assert.deepEqual(target.snapshot().worker.work,['J-PORTABLE']);
    assert.deepEqual(source.snapshot().worker.work,[]);
    assert.equal(coordinator.snapshot().jobs.find(j=>j.id==='J-PINNED').desired,'XS-01');
    const targetReceipt=await until(()=>target.snapshot().worker.execution.latest);
    assert.equal(targetReceipt.jobs,1);assert.equal(targetReceipt.results[0].job,'J-PORTABLE');
    assert.equal(targetReceipt.multiplyAccumulates,32768);
    assert(/^[a-f0-9]{64}$/.test(targetReceipt.digest));
    const allReserved=coordinator.snapshot().reservations.flatMap(r=>r.jobs);
    assert.equal(new Set(allReserved).size,allReserved.length);
    assert(coordinator.snapshot().events.some(e=>e.kind==='DESIRED_MOVE_ONLY'));
    assert(coordinator.snapshot().events.some(e=>e.kind==='STOP_OR_WORK_READBACK_ACCEPTED' &&
      e.body.pod==='XS-01' && e.body.applied.length===0));
    // A genuinely released edge may start a new boot; a retired boot remains
    // fenced even after all its old reservations were reconciled.
    assert.equal((await signedRequest(coordinator.url,identities[0],newBoot,'/bridge/observation',
      {mode:'SIMULATION_ONLY',pod:'XS-01',sequence:1,snapshot:snapshot(xs)})).status,200);
    assert.equal((await signedRequest(coordinator.url,identities[0],source.boot,'/bridge/observation',
      {mode:'SIMULATION_ONLY',pod:'XS-01',sequence:100,snapshot:snapshot(xs)})).status,409);
    console.log('PASS actual coordinator restart preserves ownership; destination runs only after authenticated current-revision stop acknowledgment; replayed old revision denied');
    console.log('PASS actual destination CPU receipt: one synthetic matrix job, 32768 multiply-accumulates, digest checked; physical GPU, thermal and Redfish timing remain outside this test');
  } finally {
    await source?.close();await target?.close();await coordinator?.close();
    fs.rmSync(directory,{recursive:true,force:true});
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
