'use strict';
// Actual HTTP/SQLite benchmark: five authorized simulated gateways and concurrent readers, not 1,000 real pods.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),{performance}=require('node:perf_hooks');
const {startFleet}=require('../runtime/server'),{PODS,devicesFor}=require('../runtime/devices'),{readFixture}=require('../runtime/connectors');
async function run(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-load-v5-'));let service;
 const reads=1024,writesPerPod=100,concurrency=32,latencies=[];
 try{
  service=await startFleet({stateDir:dir,port:0});
  async function sender(pod){
    const boot=crypto.randomUUID(),readings=devicesFor(pod.id).map(d=>readFixture(d,d.fixtureValue,false));let observed=0;
    for(let seq=1;seq<=writesPerPod;seq++){
      observed=Math.max(Date.now(),observed);const stamp=new Date(observed).toISOString(),message=pod.id+'.'+boot+'.'+seq;
      const body={schema_version:'1.0',message_type:'TELEMETRY',message_id:message,site_id:pod.siteId,pod_id:pod.id,boot_id:boot,sequence:seq,observed_at_utc:stamp,sent_at_utc:stamp,trace_id:message,policy_version:'sim-1',payload:{source:'digital-twin',readings,local_hold:false}};
      const r=await fetch(service.url+'/api/telemetry',{method:'POST',headers:{Authorization:'Bearer '+service.tokens[pod.id],'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});const v=await r.json();assert.equal(r.status,200,JSON.stringify(v));assert.equal(v.sequence,seq);assert.equal(v.status,'ACCEPTED');
    }
  }
  async function readers(index){for(let i=index;i<reads;i+=concurrency){const t=performance.now();const r=await fetch(service.url+'/api/fleet',{signal:AbortSignal.timeout(15000)});assert.equal(r.status,200);const s=await r.json();assert.equal(s.pods.length,5);assert.equal(s.energy.scope,'MODELED_EXERCISE_ENERGY_NOT_METERED');latencies.push(performance.now()-t);}}
  const begin=performance.now();await Promise.all([...PODS.map(sender),...Array.from({length:concurrency},(_,i)=>readers(i))]);const elapsedMs=performance.now()-begin;
  assert.equal(latencies.length,reads);const end=await (await fetch(service.url+'/api/fleet')).json();assert.ok(end.gateways.every(g=>g.sequence===writesPerPod));assert.equal(end.energy.intervals,0);
  latencies.sort((a,b)=>a-b);const percentile=q=>latencies[Math.min(latencies.length-1,Math.floor(q*latencies.length))];
  console.log('PASS '+JSON.stringify({scope:'LOCAL_REAL_HTTP_SQLITE_LOAD_NOT_FLEET_SCALE',gatewayIdentities:PODS.length,authenticatedTelemetryWrites:PODS.length*writesPerPod,readRequests:reads,concurrentReaderLoops:concurrency,elapsedMs:Math.round(elapsedMs),p50ReadMs:Math.round(percentile(.5)),p95ReadMs:Math.round(percentile(.95)),p99ReadMs:Math.round(percentile(.99)),errors:0}));
 }finally{if(service)await service.close();fs.rmSync(dir,{recursive:true,force:true});}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
