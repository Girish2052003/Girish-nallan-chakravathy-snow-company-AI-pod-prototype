'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {launch}=require('../runtime/demo'),{startFleet}=require('../runtime/server');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function run(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-ha-v5-'));let fleet;
 try{
  fleet=await launch({port:0,stateDir:dir,intervalMs:250,liveHazards:false,mtls:true,executeCpu:true,ha:true});
  async function get(){try{const r=await fetch(fleet.url+'/api/fleet',{signal:AbortSignal.timeout(1000)});return r.ok?await r.json():null;}catch{return null;}}
  async function wait(fn){for(let i=0;i<300;i++){const r=await fn();if(r)return r;await sleep(80);}throw Error('HA_WAIT_TIMEOUT');}
  await wait(async()=>{const s=await get();return s&&s.gateways.every(g=>g.health==='HEALTHY');});
  const before=fleet.centralStatus();assert.equal(before.mode,'SUPERVISED_LOCAL_PROCESS');assert.ok(before.pid&&before.available);
  await assert.rejects(()=>startFleet({stateDir:dir}),/locked/i);
  await fleet.sendCommand('XS-01','fault');await wait(async()=>{const s=await get();return s?.pods.find(p=>p.id==='XS-01')?.trip;});
  const tick=await fetch(fleet.url+'/api/scenario',{method:'POST',headers:{Origin:fleet.url,'Content-Type':'application/json'},body:JSON.stringify({id:'tick'})});assert.equal(tick.status,200);assert.equal((await tick.json()).energy.intervals,1);
  await fleet.crashCentral();
  const after=await wait(async()=>{const st=fleet.centralStatus();return st.available&&st.generation===before.generation+1&&st.pid!==before.pid?st:null;});assert.equal(after.restarts,1);
  const observed=await wait(async()=>{const s=await get();return s&&s.gateways.every(g=>g.health!=='UNKNOWN')?s:null;});
  assert.ok(observed.pods.find(p=>p.id==='XS-01').trip);assert.equal(observed.energy.intervals,1);
  const local=await fleet.sendCommand('XS-01','status');assert.equal(local.localHold,true);
  const jobs=observed.dispatch.flatMap(d=>d.applied||[]);assert.equal(new Set(jobs).size,jobs.length);
  console.log('PASS forced SIGKILL of actual central child, exact owner-fenced local restart on same port, five mTLS gateways reconnect, prior protective hold and energy history preserved');
  await fleet.stopCentral();assert.equal(fleet.centralStatus().available,false);await sleep(350);assert.equal(fleet.centralStatus().restarts,1);
  await fleet.startCentral();await wait(async()=>{const s=await get();return s&&s.gateways.every(g=>g.health!=='UNKNOWN');});assert.ok(fleet.centralStatus().available);
  console.log('PASS intentional central stop is not auto-restarted; explicit restart still works');
 }finally{if(fleet)await fleet.close();fs.rmSync(dir,{recursive:true,force:true});}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
