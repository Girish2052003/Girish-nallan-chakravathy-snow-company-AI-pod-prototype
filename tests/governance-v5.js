'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {startInvestor}=require('../runtime/investor'),access=require('../runtime/local-access'),evidence=require('../runtime/evidence-signing');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function run(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-governance-v5-'));let service,keys;
 const boot=async()=>{service=await startInvestor({stateDir:dir,intervalMs:80});keys=JSON.parse(fs.readFileSync(service.accessFile,'utf8'));};
 const api=async(actor,route,body,expected=200,token)=>{const r=await fetch(service.url+'/api/v2/'+route,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+(token||keys[actor].token),...(body===undefined?{}:{Origin:service.url,'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});const v=await r.json();assert.equal(r.status,expected,JSON.stringify(v));return v;};
 const wait=async fn=>{for(let i=0;i<200;i++){const r=await fn();if(r)return r;await sleep(60);}throw Error('WAIT_TIMEOUT');};
 try{
  await boot();await wait(async()=>(await api('operator','overview')).workers.every(w=>w.ready));
  assert.throws(()=>access.manage(dir,'rotate','viewer'),/STATE_DIR_LOCKED/);
  const payload={site:'FI-FIXTURE',kind:'PARTNER',partner:'fixture-partner'};
  await api('compute-eea:owner','contracts',payload,403);
  const partner={id:'fixture-partner',agreementRef:'DEMO-ONLY',synthetic:true,tenants:['compute-eea'],sites:['FI-FIXTURE'],validForSeconds:120};
  await api('viewer','partners/register',partner,403);await api('operator','partners/register',partner);
  const c=await api('compute-eea:owner','contracts',payload);await api('compute-eea:contract','contracts/approve',{id:c.id,reference:'DEMO-PARTNER'});
  await api('operator','partners/revoke',{id:partner.id});await api('compute-eea:owner','contracts',payload,403);
  const j=await api('compute-eea:owner','jobs',{profile:'compute-benchmark',site:'FI-FIXTURE',synthetic:true,deadlineSeconds:120});await sleep(350);
  assert.equal((await api('compute-eea:owner','overview')).jobs.find(x=>x.id===j.id).state,'QUEUED');
  // Hold this entitlement-denial probe before removing its contract. Otherwise
  // the scheduler can correctly start it in the gap before the metering
  // contract is approved, making this fixture race the INVENTORY_BUSY guard.
  await api('compute-eea:owner','consent',{grant:false});
  assert.equal((await api('compute-eea:owner','overview')).jobs.find(x=>x.id===j.id).state,'HELD');
  await api('compute-eea:contract','contracts/release',{id:c.id});
  await api('compute-eea:owner','consent',{grant:true});
  console.log('PASS scoped partner approval, viewer denial, revocation blocks new reservations and active entitlement');
  const met=await api('compute-eea:owner','contracts',{site:'FI-FIXTURE',kind:'ON_DEMAND'});await api('compute-eea:contract','contracts/approve',{id:met.id,reference:'DEMO-METER',rate:1000,budget:50000});
  const meteredJob=await api('compute-eea:owner','jobs',{profile:'compute-benchmark',site:'FI-FIXTURE',synthetic:true,deadlineSeconds:120});
  await wait(async()=>{const jv=(await api('compute-eea:owner','overview')).jobs.find(x=>x.id===meteredJob.id);return jv.state==='CANDIDATE';});
  assert.equal((await api('compute-eea:owner','overview')).jobs.find(x=>x.id===j.id).state,'HELD');
  const statement=await api('compute-eea:owner','usage-statement');assert.equal(statement.envelope.body.actualPayment,false);assert.equal(statement.envelope.body.total,1000);assert.ok(evidence.verify(statement,statement.envelope.signerFingerprint));
  const tampered=structuredClone(statement);tampered.envelope.body.total++;assert.equal(evidence.verify(tampered,statement.envelope.signerFingerprint),false);
  const other=await api('vet-fr:owner','usage-statement');assert.equal(other.envelope.body.total,0);assert.equal(other.envelope.body.usage.length,0);
  await api('viewer','usage-statement',undefined,403);await api('vet-fr:owner','audit-checkpoint',undefined,403);
  const checkpoint=await api('operator','audit-checkpoint');assert.ok(evidence.verify(checkpoint,statement.envelope.signerFingerprint));assert.equal(checkpoint.envelope.body.externallyAnchored,false);
  console.log('PASS actual metered signed tenant statement, cross-scope isolation, tamper rejection and signed local audit checkpoint');
  const oldViewer=keys.viewer.token,oldOwner=keys['vet-fr:owner'].token;await service.close();service=null;
  const rotation=access.manage(dir,'rotate','viewer');assert.equal(rotation.tokenPrinted,false);assert.equal(rotation.revision,2);access.manage(dir,'revoke','vet-fr:owner');
  await boot();await wait(async()=>(await api('operator','overview')).workers.every(w=>w.ready));
  await api('viewer','overview',undefined,401,oldViewer);assert.equal((await api('viewer','overview')).scope.role,'VIEWER');
  await api('vet-fr:owner','overview',undefined,401,oldOwner);await api('vet-fr:owner','overview',undefined,401);
  assert.equal((await api('operator','audit-checkpoint')).envelope.signerFingerprint,checkpoint.envelope.signerFingerprint);
  assert.ok(access.expectedActors(require('../model/company').tenants).viewer);
  console.log('PASS offline token rotation and revocation survive restart; old credentials denied and signing identity retained');
 }finally{if(service)await service.close();fs.rmSync(dir,{recursive:true,force:true});}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
