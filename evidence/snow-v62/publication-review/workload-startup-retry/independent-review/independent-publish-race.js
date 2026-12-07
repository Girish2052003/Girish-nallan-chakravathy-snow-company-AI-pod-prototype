'use strict';
// Independent fixture witness. Real loopback coordinator/SQLite; generated
// identities and all runtime state live in an OS temporary directory only.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createHash}=require('node:crypto');
const repository=path.resolve(process.argv[2]);
const {create,step}=require(path.join(repository,'runtime/snow-v6/model'));
const {fixtureIdentity,openCoordinator,createLocalEdge}=require(path.join(repository,'runtime/snow-v6/workload-bridge'));
async function main(){
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'snow-independent-publish-race-'));
  const site={pod:'XS-RACE',profile:'XS',tenant:'tenant-race',country:'IS'};
  const identity=fixtureIdentity(site.pod);
  const job={id:'J-RACE',watts:9000,portable:false,checkpoint:true,originPod:site.pod,
    tenant:site.tenant,allowedPods:[site.pod],allowedCountries:['IS']};
  let state=step(create('XS',site.pod),{at:0,kind:'job',...job});
  let coordinator,edge,dropFirst=true,changeSecond=true,invalidFourth=true;
  const originalFetch=globalThis.fetch,requests=[];
  try{
    coordinator=await openCoordinator({filename:path.join(directory,'coordinator.sqlite'),sites:[site],identities:[identity]});
    coordinator.registerJob(job);
    edge=createLocalEdge({site,identity,model:state});edge.connect(coordinator.url);
    globalThis.fetch=async(input,options={})=>{
      const target=new URL(input),route=target.pathname;
      const observation=route==='/bridge/observation'?JSON.parse(options.body):null;
      requests.push({route,sequence:observation?.sequence??null,body:options.body??''});
      const response=await originalFetch(input,options);
      if(observation?.sequence===1 && dropFirst){
        dropFirst=false;assert.equal(response.status,200);await response.text();
        throw Error('INDEPENDENT_ACK_LOSS_AFTER_COMMIT');
      }
      if(observation?.sequence===2 && changeSecond){
        changeSecond=false;assert.equal(response.status,200);
        state=step(state,{at:1,kind:'grid',up:false});await edge.observe(state);
      }
      if(observation?.sequence===4 && invalidFourth){
        invalidFourth=false;assert.equal(response.status,200);await response.text();
        return new Response(JSON.stringify({accepted:true}),{status:200,headers:{'Content-Type':'application/json'}});
      }
      return response;
    };
    await assert.rejects(()=>edge.sync(),/INDEPENDENT_ACK_LOSS_AFTER_COMMIT/);
    assert.equal(requests.filter(r=>r.route==='/api/dispatch').length,0);
    await assert.rejects(()=>edge.sync(),/LOCAL_OBSERVATION_CHANGED/);
    assert.equal(requests.filter(r=>r.route==='/api/dispatch').length,0,
      'protection changing during the second acknowledged publish must prevent dispatch');
    assert.equal(edge.snapshot().local.gridAvailable,false);
    assert.equal(edge.snapshot().worker.execution.activeLease,null);
    assert.equal(edge.snapshot().worker.execution.completedJobs,0);
    assert.deepEqual(coordinator.snapshot().events.filter(e=>e.kind==='OBSERVATION_ACCEPTED').map(e=>e.body.sequence),[1,2]);
    assert.deepEqual(coordinator.snapshot().events.filter(e=>e.kind==='WORKSET_OFFER'),[]);
    await edge.sync();
    const observed3=coordinator.snapshot().events.find(e=>e.kind==='OBSERVATION_ACCEPTED'&&e.body.sequence===3);
    const offered=coordinator.snapshot().events.filter(e=>e.kind==='WORKSET_OFFER').at(-1);
    assert(observed3.seq<offered.seq);assert.deepEqual(offered.body.work,[]);
    assert.equal(edge.snapshot().worker.execution.activeLease,null);
    const dispatchBeforeInvalid=requests.filter(r=>r.route==='/api/dispatch').length;
    await assert.rejects(()=>edge.sync(),/OBSERVATION_ACK/);
    assert.equal(requests.filter(r=>r.route==='/api/dispatch').length,dispatchBeforeInvalid,
      'a malformed acknowledgment cannot clear pending state or authorize dispatch');
    await edge.sync();
    const observations=requests.filter(r=>r.route==='/bridge/observation');
    assert.deepEqual(observations.map(r=>r.sequence),[1,1,2,3,4,4,5]);
    assert.equal(observations[0].body,observations[1].body);
    assert.equal(observations[4].body,observations[5].body);
    assert.deepEqual(coordinator.snapshot().events.filter(e=>e.kind==='OBSERVATION_ACCEPTED').map(e=>e.body.sequence),[1,2,3,4,5]);
    assert.equal(edge.snapshot().worker.execution.completedJobs,0);
    console.log(JSON.stringify({scope:'INDEPENDENT_LOOPBACK_OBSERVATION_RETRY_WITNESS',
      sequences:observations.map(r=>r.sequence),requestBodies:observations.map(r=>({sequence:r.sequence,
        sha256:createHash('sha256').update(r.body).digest('hex')})),
      dispatchBeforeCurrentProtection:0,actualCpuJobs:0,privateStatePersisted:false}));
    console.log('PASS exact lost-ACK retry; protection change during second publish fails closed before dispatch; next cycle publishes current held state before empty offer');
    console.log('PASS malformed accepted acknowledgment retains identical pending bytes; no dispatch until a valid receipt and fresh current sequence');
  }finally{
    globalThis.fetch=originalFetch;
    await edge?.close();await coordinator?.close();fs.rmSync(directory,{recursive:true,force:true});
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
