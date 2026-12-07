'use strict';

// End-to-end local CPU bridge, not a physical GPU/Redfish/cluster test.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const {setTimeout:sleep} = require('node:timers/promises');
const {create,step,snapshot} = require('../runtime/snow-v6/model');
const {openCoordinator,createLocalEdge,fixtureIdentity,signedBytes} = require('../runtime/snow-v6/workload-bridge');

const site = (pod,profile,tenant='tenant-a')=>({pod,profile,tenant,country:'IS'});
const go = (s,at,kind,fields={})=>step(s,{at,kind,...fields});
async function signedRequest(url,identity,boot,route,body,signer=identity.privateKey,token=identity.token) {
  const raw=JSON.stringify(body);
  const signature=crypto.sign(null,signedBytes('POST',route,identity.pod,boot,raw),signer).toString('base64');
  const response=await fetch(url+route,{method:'POST',signal:AbortSignal.timeout(1500),
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+token,'X-Nexus-Boot':boot,
      'X-Snow-Bridge-Signature':signature},body:raw});
  return {status:response.status,body:await response.json()};
}
async function until(fn) {
  for(let n=0;n<100;n++) {const value=fn();if(value)return value;await sleep(20);}
  throw Error('CPU_RECEIPT_TIMEOUT');
}
async function main() {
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
