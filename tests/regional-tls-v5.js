'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),http=require('node:http');
const {issueRegional,startRegionalEndpoint,requestRegional}=require('../runtime/regional-tls');
const {createController,createVerifier}=require('../runtime/regional-protocol'),{startInvestor}=require('../runtime/investor');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function run(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-regional-v5-'));let endpoint,service,fixture;
 try{
  const pki=issueRegional([{id:'IS-FLEET'},{id:'FI-FIXTURE'}]),region=path.join(dir,'region');fs.mkdirSync(region);
  const controller=createController(dir),verifier=createVerifier(region,'IS-FLEET',controller.publicKey);let accepted=0;
  endpoint=await startRegionalEndpoint(pki['IS-FLEET'].server,msg=>{try{const body=verifier.verify(msg);accepted++;return {sequence:body.sequence};}catch(e){return {error:e.message};}});
  const command=()=>controller.sign('IS-FLEET',crypto.randomUUID(),'train',{id:crypto.randomUUID(),site:'IS-FLEET',tenant:'fish-co',profile:'fish-sort',seed:1},{});
  const one=command();assert.equal((await requestRegional(endpoint.url,pki['IS-FLEET'].client,one)).sequence,1);
  assert.equal((await requestRegional(endpoint.url,pki['IS-FLEET'].client,one)).error,'REGIONAL_REPLAY');
  const other=command(),tampered=structuredClone(other);tampered.body.job.seed=2;assert.equal((await requestRegional(endpoint.url,pki['IS-FLEET'].client,tampered)).error,'REGIONAL_SIGNATURE');
  await assert.rejects(()=>requestRegional(endpoint.url,{...pki['FI-FIXTURE'].client,peerFingerprint:pki['IS-FLEET'].client.peerFingerprint},other),/REGIONAL_CERTIFICATE_SCOPE/);
  await assert.rejects(()=>requestRegional(endpoint.url,{...pki['IS-FLEET'].client,peerFingerprint:pki['FI-FIXTURE'].client.peerFingerprint},other),/REGIONAL_SERVER_PIN/);
  await assert.rejects(()=>requestRegional(endpoint.url,{ca:pki['IS-FLEET'].client.ca,peerFingerprint:pki['IS-FLEET'].client.peerFingerprint},other));
  assert.equal(accepted,1);assert.equal((await requestRegional(endpoint.url,pki['IS-FLEET'].client,other)).sequence,2);
  await endpoint.close();endpoint=null;console.log('PASS TLS 1.3 per-site leaf pinning both directions, missing certificate denial, signed tamper and replay rejection');
  fixture=http.createServer((req,res)=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify({mode:'distributed-simulation',central:true,step:1,pods:[{id:'P',trip:false,hazard:'CLEAR',links:[true,true],edgeHealth:'HEALTHY',power:10,heat:{need:10,direct:8}}],gateways:[{pod_id:'P',received_at_utc:new Date().toISOString()}]}));});
  await new Promise(r=>fixture.listen(0,'127.0.0.1',r));service=await startInvestor({stateDir:path.join(dir,'company'),fleetUrl:'http://127.0.0.1:'+fixture.address().port,regionalTls:true,intervalMs:100});const keys=JSON.parse(fs.readFileSync(service.accessFile,'utf8'));
  async function api(actor,route,body){const response=await fetch(service.url+'/api/v2/'+route,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+keys[actor].token,...(body===undefined?{}:{Origin:service.url,'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});const data=await response.json();assert.equal(response.status,200,JSON.stringify(data));return data;}
  async function wait(fn){for(let i=0;i<250;i++){const v=await fn();if(v)return v;await sleep(60);}throw Error('WAIT_TIMEOUT');}
  await wait(async()=>{const v=await api('operator','overview');return v.fleet.anchor&&v.workers.length===7&&v.workers.every(w=>w.ready&&w.transport==='MTLS_1_3_LOOPBACK');});
  const j=await api('fish-co:owner','jobs',{profile:'fish-sort',site:'IS-FLEET',deadlineSeconds:120,synthetic:true});
  await wait(async()=>{const x=(await api('fish-co:owner','overview')).jobs.find(x=>x.id===j.id);return x.state==='CANDIDATE';});
  await api('fish-co:reviewer','jobs/'+j.id+'/validate',{accept:true});await api('fish-co:approver','jobs/'+j.id+'/deploy',{});
  const r=await api('fish-co:owner','jobs/'+j.id+'/infer',{features:[.6,-.2]});assert.equal(r.class,1);assert.ok(r.receipt.requestDigest&&r.signature);
  console.log('PASS seven actual regional TLS worker listeners and signed authenticated training, review, delivery and inference');
 }finally{if(service)await service.close();if(endpoint)await endpoint.close();if(fixture)await new Promise(r=>fixture.close(r));fs.rmSync(dir,{recursive:true,force:true});}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
