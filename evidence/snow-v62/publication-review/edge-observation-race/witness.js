'use strict';
// Scheduling witness only. The actual Gateway, loopback HTTP central and SQLite
// are unchanged. A controlled worker-sync promise exposes the documented tail
// of the sender; it does not claim an actual worker or cluster passed.
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const root=path.resolve(__dirname,'../../../snow-nexus');
const {Gateway}=require(path.join(root,'runtime/edge'));
const {startFleet}=require(path.join(root,'runtime/server'));

(async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-v5-observation-witness-'));
  let service,release;
  try{
    service=await startFleet({port:0,stateDir:path.join(dir,'central'),liveHazards:false});
    let entered;
    const tailEntered=new Promise(resolve=>{entered=resolve;});
    const tailHeld=new Promise(resolve=>{release=resolve;});
    const worker={protect(){},snapshot(){return {work:[]};},async sync(){entered();await tailHeld;}};
    const edge=new Gateway({podId:'L-03',stateDir:path.join(dir,'edge'),url:service.url,
      token:service.tokens['L-03'],worker});
    async function observed(){
      const response=await fetch(service.url+'/api/fleet',{signal:AbortSignal.timeout(2000)});
      assert.equal(response.status,200);
      const s=await response.json(),p=s.pods.find(p=>p.id==='L-03');
      return {sequence:s.gateways.find(g=>g.pod_id==='L-03').sequence,
        pump:s.devices.find(d=>d.pod_id==='L-03'&&d.quantity==='farm_pump_running'),
        trip:p.trip,heat:p.heat.direct+p.heat.charge+p.heat.discharge+p.heat.backup};
    }
    // Two samples establish a requested and reported farm heat transfer.
    edge.capture();edge.capture();
    const priorDrain=edge.drain();
    await tailEntered;
    const before=await observed();
    assert.equal(before.pump.value,true);assert(before.heat>0);
    edge.command('signal','farm_pump_running','false');
    const commandDrain=edge.drain();
    release();
    await Promise.all([priorDrain,commandDrain]);
    const reply=edge.snapshot(),immediate=await observed();
    assert.equal(reply.pending,1);
    assert(immediate.sequence<reply.sequence);
    assert.equal(immediate.pump.value,true);
    assert(immediate.heat>0);
    await edge.drain();
    const delivered=await observed();
    assert.equal(delivered.sequence,reply.sequence);
    assert.equal(delivered.pump.value,false);
    assert.equal(delivered.pump.quality,'SIMULATED');
    assert.equal(delivered.trip,false);
    assert.equal(delivered.heat,0);
    console.log(JSON.stringify({scope:'CONTROLLED_WORKER_SYNC_SCHEDULE_WITH_REAL_GATEWAY_HTTP_SQLITE',
      reply:{sequence:reply.sequence,lastReceipt:reply.lastReceipt,pending:reply.pending},
      before,immediate,delivered,result:'REPRODUCED_COMMAND_REPLY_BEFORE_CENTRAL_OBSERVATION'},null,2));
  }finally{
    release?.();
    if(service)await service.close();
    fs.rmSync(dir,{recursive:true,force:true});
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
