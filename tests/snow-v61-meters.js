'use strict';
const fs=require('node:fs');
const os=require('node:os');
const {join}=require('node:path');
const assert=require('node:assert/strict');
const {create,step}=require('../runtime/snow-v6/model');
const {applyFixture,checkpoint}=require('../runtime/snow-v6/recovery');
const {bench}=require('../runtime/snow-v6/bench');
async function main(){
  const dir=fs.mkdtempSync(join(os.tmpdir(),'snow-v61-meter-'));
  let p;
  try{
    const b=await bench();
    const meter=b.pm01Power;
    assert.equal(meter.quality,'SIMULATED');
    const p0=create('P40','L1'), cfg=p0.config;
    const event={kind:'meter',id:'PM-01',sampleId:'source-a.1',at:4,observedAt:0,
      configVersion:cfg.version,configHash:cfg.hash,value:meter.value};
    const cfg2=step(p0,{kind:'config',at:1,version:2,settings:{samplePeriodS:10}}).config;
    const heat={kind:'meter',id:'HM-FARM',sampleId:'source-b.2',at:5,observedAt:1,
      configVersion:cfg2.version,configHash:cfg2.hash,value:110};
    const f=join(dir,'meter.sqlite');
    p=checkpoint(f,'energy-test',{model:p0,index:0});
    for(const ev of [
      {kind:'config',at:1,version:2,settings:{samplePeriodS:10}},
      {kind:'wan',at:2,fibre:false,cellular:false},
      event,heat])p.write(applyFixture(p.read(),ev));
    p.close();p=checkpoint(f,'energy-test',{model:p0,index:0});
    p.write(applyFixture(p.read(),{...event,at:6}));
    assert.throws(()=>applyFixture(p.read(),{...event,at:6,value:event.value+1}),/SAMPLE_CONFLICT/);
    const v=applyFixture(p.read(),{kind:'wan',at:7,fibre:true,cellular:true});
    const rows=v.model.noc.receipts.filter(r=>r.kind==='meter');
    assert.equal(rows.length,2);
    assert.deepEqual(rows.map(r=>r.value.sampleId),['source-a.1','source-b.2']);
    assert.deepEqual(rows.map(r=>[r.value.id,r.value.unit,r.value.observedAt,r.value.configHash]),
      [['PM-01','kW',0,cfg.hash],['HM-FARM','kWth',1,cfg2.hash]]);
    console.log('PASS Modbus loopback capture + heat fixture: configuration provenance after WAN loss and restart, replay de-duplication, conflicting sample rejection');
  }finally{p?.close();fs.rmSync(dir,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
