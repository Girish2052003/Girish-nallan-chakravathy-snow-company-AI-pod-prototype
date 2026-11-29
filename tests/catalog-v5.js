'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const N=require('../model/company'),D=require('../runtime/domain-data'),{startInvestor}=require('../runtime/investor'),{showcase}=require('../runtime/investor-showcase');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function run(){
 const enabled=N.catalog.filter(p=>!['future','excluded-control'].includes(p.cadence)).map(p=>p.id);
 assert.equal(enabled.length,35);assert.deepEqual([...D.enabled].sort(),[...enabled,'compute-benchmark'].sort());assert.throws(()=>D.adapter('mine-charge'),/DISABLED/);
 const fingerprints=new Set(D.enabled.map(p=>JSON.stringify(D.generator(p,99,8))));assert.equal(fingerprints.size,36);
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-catalog-v5-'));let service,fixture;
 try{
  fixture=http.createServer((req,res)=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify({mode:'distributed-simulation',central:true,step:1,pods:[{id:'P',trip:false,hazard:'CLEAR',links:[true,true],edgeHealth:'HEALTHY',power:10,heat:{need:10,direct:8}}],gateways:[{pod_id:'P',received_at_utc:new Date().toISOString()}]}));});
  await new Promise(r=>fixture.listen(0,'127.0.0.1',r));
  service=await startInvestor({stateDir:dir,fleetUrl:'http://127.0.0.1:'+fixture.address().port,intervalMs:80,regionalTls:true});
  const rows=await showcase({url:service.url,accessFile:service.accessFile,allProfiles:true,log:s=>console.log('CATALOG '+s)});
  assert.equal(rows.length,36);assert.equal(new Set(rows.map(r=>r.profile)).size,36);
  assert.ok(rows.every(r=>r.state==='DEPLOYED'&&r.accuracy>=.9&&r.adapter==='synthetic-domain-numeric-v1:'+r.profile&&/^[a-f0-9]{64}$/.test(r.manifestHash)));
  console.log('PASS all 35 enabled application profiles and CPU benchmark trained, validated, deployed and inferred over mTLS with distinct synthetic dataset adapters; four disabled profiles excluded');
  const keys=JSON.parse(fs.readFileSync(service.accessFile,'utf8'));
  const api=async(actor,route,body,status=200)=>{const r=await fetch(service.url+'/api/v2/'+route,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+keys[actor].token,...(body===undefined?{}:{Origin:service.url,'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});const v=await r.json();assert.equal(r.status,status,JSON.stringify(v));return v;};
  const v=await api('vet-fr:owner','overview'),active=v.jobs.find(j=>j.profile==='vet-pack'&&j.state==='DEPLOYED');assert.ok(active);
  await api('vet-fr:owner','purge-request',{id:active.id},409);
  const candidate=await api('vet-fr:owner','jobs',{profile:'vet-pack',site:'FR-CLINIC',synthetic:true,deadlineSeconds:120});
  for(let i=0;i<200;i++){const j=(await api('vet-fr:owner','overview')).jobs.find(j=>j.id===candidate.id);if(j.state==='CANDIDATE')break;if(i===199)throw Error('CANDIDATE_TIMEOUT');await sleep(60);}
  await api('vet-fr:reviewer','jobs/'+candidate.id+'/validate',{accept:false});
  await api('vet-fr:owner','jobs/'+candidate.id+'/purge',{},403);
  await api('vet-fr:owner','purge-request',{id:candidate.id});await api('fish-co:approver','jobs/'+candidate.id+'/purge',{},404);
  const purged=await api('vet-fr:approver','jobs/'+candidate.id+'/purge',{});assert.equal(purged.state,'PURGED');assert.ok(purged.purgeReceipt.signature);
  assert.equal(fs.existsSync(path.join(dir,'regions','FR-CLINIC',candidate.id+'.json')),false);
  assert.equal(fs.existsSync(path.join(dir,'regions','FR-CLINIC','dataset-'+candidate.id+'.json')),false);
  const retained=await api('vet-fr:owner','jobs/'+active.id+'/infer',{features:[.6,-.2]});assert.equal(retained.class,1);
  console.log('PASS separate owner/approver purge, cross-tenant and active-model denial, actual local file removal and retained approved inference');
 }finally{if(service)await service.close();if(fixture)await new Promise(r=>fixture.close(r));fs.rmSync(dir,{recursive:true,force:true});}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
