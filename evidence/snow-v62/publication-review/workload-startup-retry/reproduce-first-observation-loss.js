'use strict';
// Regression witness only: local loopback services and disposable SQLite.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const net=require('node:net');
const repo=path.resolve(__dirname,'../../snow-nexus');
const {create,step}=require(path.join(repo,'runtime/snow-v6/model'));
const {openCoordinator,createLocalEdge,fixtureIdentity}=require(path.join(repo,'runtime/snow-v6/workload-bridge'));
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-first-observation-'));
 const site={pod:'XS-01',profile:'XS',tenant:'tenant-a',country:'IS'};
 const identity=fixtureIdentity(site.pod);
 const model=step(create('XS',site.pod),{kind:'job',at:0,id:'J-START',watts:9000,portable:false,checkpoint:true});
 let edge,noc;
 try {
  const listener=net.createServer();await new Promise(r=>listener.listen(0,'127.0.0.1',r));
  const port=listener.address().port;await new Promise(r=>listener.close(r));
  edge=createLocalEdge({site,identity,model});edge.connect('http://127.0.0.1:'+port);
  await assert.rejects(()=>edge.sync(),/fetch failed/);
  console.log('OBSERVED first observation transport failure before coordinator exists');
  noc=await openCoordinator({filename:path.join(dir,'noc.sqlite'),sites:[site],identities:[identity],port});
  noc.registerJob({id:'J-START',originPod:site.pod,watts:9000,portable:false,checkpoint:true,tenant:site.tenant,allowedPods:[site.pod],allowedCountries:['IS']});
  for(let n=0;n<3;n++){
   await assert.rejects(()=>edge.sync(),/OBSERVATION_REJECTED_409/);
   console.log('OBSERVED coordinator available, subsequent observation rejected409, attempt '+(n+2));
  }
  assert.equal(edge.snapshot().worker.execution.completedJobs,0);
  assert.equal(noc.snapshot().events.filter(e=>e.kind==='OBSERVATION_ACCEPTED').length,0);
  console.log('REPRODUCED initial observation loss leaves valid same-boot worker permanently rejected without any ownership reservation or process restart');
 }finally{await edge?.close();await noc?.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
