'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {launch}=require('../runtime/demo'),{exportFleet,verifyFleet,restoreFleet}=require('../runtime/fleet-backup'),{startFleet}=require('../runtime/server');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function run(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-fleet-v5-')),source=path.join(dir,'fleet'),backup=path.join(dir,'backup'),restored=path.join(dir,'restored');let fleet;
 try{
  fleet=await launch({port:0,stateDir:source,intervalMs:200,liveHazards:false,mtls:false});
  const get=async()=>{const r=await fetch(fleet.url+'/api/fleet');assert.equal(r.status,200);return r.json();};
  const scenario=async id=>{const r=await fetch(fleet.url+'/api/scenario',{method:'POST',headers:{Origin:fleet.url,'Content-Type':'application/json'},body:JSON.stringify({id})});assert.equal(r.status,200);return r.json();};
  const wait=async fn=>{for(let i=0;i<200;i++){const v=await fn();if(v)return v;await sleep(60);}throw Error('WAIT_TIMEOUT');};
  await wait(async()=>{const s=await get();return s.gateways.every(g=>g.health==='HEALTHY');});
  assert.throws(()=>exportFleet(source,backup),/STATE_DIR_LOCKED/);
  await assert.rejects(()=>startFleet({stateDir:source}),/locked/i);
  const initial=await get();assert.equal(initial.energy.intervals,0);
  const a=await scenario('tick');assert.equal(a.energy.intervals,1);assert.equal(a.energy.exerciseHours,.25);assert.ok(a.energy.totals.inputKWh>0);
  const again=await get();assert.deepEqual(again.energy,a.energy);const b=await scenario('advance');assert.equal(b.energy.intervals,13);assert.equal(b.energy.exerciseHours,3.25);
  const e=b.energy.totals;assert.ok(Math.abs(e.generatedKWh-e.directKWh-e.storeChargeKWh-e.rejectedKWh)<1e-6);
  assert.ok(Math.abs(e.demandKWh-e.directKWh-e.storeDischargeKWh-e.backupKWh-e.unmetKWh)<1e-6);
  assert.equal((await scenario('reset')).energy.intervals,13);
  console.log('PASS transactional per-tick modeled energy, 13 committed ticks, conservation, no poll double count and reset retains history');
  await fleet.sendCommand('XS-01','fault');await wait(async()=>(await get()).pods.find(p=>p.id==='XS-01').trip);
  await fleet.close();fleet=null;
  assert.equal(exportFleet(source,backup).files,6);assert.equal(verifyFleet(backup).files.length,6);
  restoreFleet(backup,restored);assert.throws(()=>restoreFleet(backup,restored),/DESTINATION_EXISTS/);
  fleet=await launch({port:0,stateDir:restored,intervalMs:200,liveHazards:false,mtls:false});
  await wait(async()=>{const s=await get();return s.gateways.some(g=>g.pod_id==='XS-01'&&g.health==='FAULT');});
  assert.equal((await get()).energy.intervals,13);assert.ok((await get()).pods.find(p=>p.id==='XS-01').trip);
  const status=await fleet.sendCommand('XS-01','status');assert.equal(status.localHold,true);
  await fleet.close();fleet=null;fs.appendFileSync(path.join(backup,'data','gateways','XS-01.json'),' ');
  assert.throws(()=>verifyFleet(backup),/FLEET_BACKUP_CONTENT/);assert.throws(()=>restoreFleet(backup,path.join(dir,'damaged')),/FLEET_BACKUP_CONTENT/);
  console.log('PASS offline complete fleet DB + five gateway backup, fresh restore with protective latch and energy history retained, tampered backup rejected');
 }finally{if(fleet)await fleet.close();fs.rmSync(dir,{recursive:true,force:true});}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
