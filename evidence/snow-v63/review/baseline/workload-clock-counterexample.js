'use strict';
// Read-only protocol witness; no CPU worker, external endpoint or device is used.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const repo=path.resolve(__dirname,'../../../snow-nexus'),file=path.join(repo,'runtime/snow-v6/workload-bridge.js');
const {openCoordinator,fixtureIdentity,signedBytes}=require(file),{create,step,snapshot}=require(path.join(repo,'runtime/snow-v6/model'));
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-work-clock-')),pod='XS-CLOCK',site={pod,profile:'XS',tenant:'tenant-a',country:'FI'},identity=fixtureIdentity(pod),boot=crypto.randomUUID();
 let now=1000,coordinator;
 try{
  coordinator=await openCoordinator({filename:path.join(dir,'coordinator.sqlite'),sites:[site],identities:[identity],clock:()=>now});
  coordinator.registerJob({id:'J-CLOCK',originPod:pod,portable:true,checkpoint:true,tenant:site.tenant,watts:9000,allowedPods:[pod],allowedCountries:['FI']});
  const state=step(create('XS',pod),{kind:'job',at:0,id:'J-CLOCK',watts:9000,portable:true,checkpoint:true});
  async function call(method,route,value){
   const body=value?JSON.stringify(value):'',signature=crypto.sign(null,signedBytes(method,route,pod,boot,body),identity.privateKey).toString('base64');
   const response=await fetch(coordinator.url+route,{method,headers:{Authorization:'Bearer '+identity.token,'X-Nexus-Boot':boot,'X-Snow-Bridge-Signature':signature,'Content-Type':'application/json',Connection:'close'},...(method==='POST'?{body}:{}),signal:AbortSignal.timeout(2000)});
   return {status:response.status,body:await response.json()};
  }
  assert.equal((await call('POST','/bridge/observation',{mode:'SIMULATION_ONLY',pod,sequence:1,snapshot:snapshot(state)})).status,200);
  const first=await call('GET','/api/dispatch');assert.equal(first.status,200);assert.deepEqual(first.body.work,['J-CLOCK']);
  now=10000;const aged=await call('GET','/api/dispatch');assert.equal(aged.status,409);assert.equal(aged.body.error,'FRESH_EDGE_SESSION_REQUIRED');
  now=2000;const reversed=await call('GET','/api/dispatch');assert.equal(reversed.status,200);assert.deepEqual(reversed.body.work,['J-CLOCK']);
  console.log(JSON.stringify({counterexample:'COORDINATOR_CLOCK_ROLLBACK_REVIVES_OLD_OBSERVATION',sourceSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),
   receivedAt:1000,freshWindowMs:5000,agedRequestAt:10000,agedStatus:aged.status,reversedRequestAt:2000,reversedStatus:reversed.status,work:reversed.body.work,
   scope:'Coordinator freshness check accepts the same old signed observation after clock reversal. No new observation, owner release, second-site transfer or actual CPU execution occurred.'},null,2));
 }finally{await coordinator?.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1;});
