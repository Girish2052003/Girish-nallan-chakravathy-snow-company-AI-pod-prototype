'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {startFleet}=require('../runtime/server');
const {buildOperatorTrends,instantRatio}=require('../runtime/snow-v6/operator-trend');
const {renderReport}=require('../runtime/snow-v6/report-viewer');
const {pue}=require('../runtime/snow-v6/reporting');

async function main(){
  const history=buildOperatorTrends();
  assert.equal(history.mode,'SIMULATED_HISTORICAL_REPLAY');
  assert.equal(instantRatio(1,0).value,null);assert.equal(instantRatio(2,1).value,null);
  assert.equal(instantRatio(2,3).value,null);assert.equal(instantRatio(2,null).value,null);
  assert.equal(instantRatio(20,10).value,2);
  let boundaries=0,comparisons=0;
  for(const p of history.profiles){
    assert.equal(p.frames.length,p.profile==='XS'?137:121);
    if(p.profile==='XS'){
      const burst=p.frames.filter(f=>f.loadMode==='Synchronized training');
      assert.equal(burst.length,16);
      for(const f of burst)assert(f.servers.every(s=>s.kW===(f.at%2?7.15:14.3)));
      for(const [at,kW] of [[2340,0],[2400,1.1],[2580,2.2],[2760,3.3],[3000,0]]){
        const f=p.frames.find(s=>s.at===at);
        assert.ok(Math.abs(f.louvreHeaterKW-kW)<1e-9);
        assert.equal(f.power.cooling,7+kW);
      }
    }
    for(const frame of p.frames){
      const c={P1:0,P2:0,P3:0};
      for(const row of frame.alarm.active)c['P'+row.priority]++;
      assert.deepEqual(frame.alarm.counts,c);
      const priorities=frame.alarm.active.map(a=>a.priority);
      assert.deepEqual(priorities,[...priorities].sort());
      for(const flagged of Object.values(frame.temperatureAlarms))for(const item of flagged){
        assert(frame.alarm.active.some(a=>a.id===item.id&&a.priority===item.priority));
      }
      if(p.profile==='P40'&&frame.at===3000){
        assert(frame.temperatureAlarms.tcs_supply_c.some(a=>a.id==='thermal-warning'));
        assert.deepEqual(frame.temperatureAlarms.server_room_c,[]);
      }
      if(c.P1)assert.equal(frame.alarm.status,'Fault');
      if(c.P2)assert.notEqual(frame.alarm.status,'Normal');
      if(frame.powerFactor===null)assert.equal(frame.transformerLimitKW,null);
      else assert.equal(frame.transformerLimitKW,p.transformerKVA*frame.powerFactor);
      if(frame.at>=1800&&frame.at<1980)assert.equal(frame.pue.value,null);
      assert.equal(frame.servers.length,p.profile==='XS'?9:21);
      comparisons++;
    }
    for(const w of p.windows){
      for(const [key,d] of Object.entries(history.channels)){
        // Independent, second-by-second interval oracle. The production helper
        // integrates a sorted set of change points and expiry boundaries.
        let sum=0,seconds=0,min=Infinity,max=-Infinity,i=0;
        for(let t=w.from;t<w.to;t++){
          while(p.frames[i+1]?.at<=t)i++;
          const frame=p.frames[i],value=frame.power[key];
          if(value!==null&&t-frame.at<history.holdSeconds){sum+=value;seconds++;min=Math.min(min,value);max=Math.max(max,value);}
        }
        const s=w.stats[key];assert.equal(s.coveredSeconds,seconds);assert.equal(s.min,min);assert.equal(s.max,max);
        assert.equal(s.complete,seconds===w.span);assert.equal(s.energyUnit,d.unit==='kW'?'kWh':'kWhth');
        assert(Math.abs(s.partialEnergy-sum/3600)<1e-8);
        if(s.complete){assert(Math.abs(s.mean-sum/w.span)<1e-8);assert(Math.abs(s.energy-sum/3600)<1e-8);}
        else {assert.equal(s.mean,null);assert.equal(s.energy,null);assert(s.gaps.length>0);}
        boundaries++;
      }
      if(w.span===3600){assert.equal(w.pue.value,null);assert.equal(w.pue.reason,'INCOMPLETE_WINDOW');}
      else {assert.equal(w.pue.value,w.stats.facility.energy/w.stats.it.energy);}
    }
    const alarm=p.profile==='XS'?'inlet-hot':'coolant-hot';
    assert(p.events.some(e=>e.id===alarm&&e.at===2700&&e.kind==='RAISED'&&e.priority===1));
    assert(p.events.some(e=>e.id===alarm&&e.at===2940&&e.kind==='CLEARED'));
  }
  const old=JSON.parse(fs.readFileSync(path.join(__dirname,'../evidence/snow-v62/accepted-20261208/demo/demo.json'),'utf8'));
  assert(!renderReport(old).includes('Farm heat and local plant observations'));
  old.plantExercise=require('../runtime/snow-v6/plant-observer').runPlantExercise();
  old.protectionExercise=require('../runtime/snow-v6/protection-observer').protectionDemo();
  const cap=old.checks.find(c=>c.id==='cap').evidence;
  const {exerciseRackCap}=require('../runtime/snow-v6/rack-cap-fixture');
  cap.wireCaps=[await exerciseRackCap({at:2}),await exerciseRackCap({at:8,switchUp:false})];
  let extended=renderReport(old);for(const section of ['Farm heat and local plant observations','Standby power and local protection','XS server cap readbacks','9 / 9','0 / 9','TIMELY_CLOSURE_OBSERVED'])assert(extended.includes(section));
  cap.wireCaps[1].status='CONFIRMED';assert.throws(()=>renderReport(old),/VIEWER_RACK_CAP_COUNTS/);cap.wireCaps[1].status='HOLD';
  const removed=await exerciseRackCap({at:12,limit:null});
  cap.wireCaps.push(removed);
  assert(renderReport(old).includes('<td>Remove limit</td><td>9</td><td>9 / 9</td>'));
  const first=removed.receipts[0];
  for(const [key,badValue] of [['accepted',false],['readAt',null],['elapsedSocketMs',null],['appliedW',11700]]){
    const saved=first[key];first[key]=badValue;
    assert.throws(()=>renderReport(old),/VIEWER_RACK_CAP_RECEIPT/);
    first[key]=saved;
  }
  cap.wireCaps.push(await exerciseRackCap({at:24,limit:null,switchUp:false}));
  assert(renderReport(old).includes('<td>Remove limit</td><td>0</td><td>0 / 9</td>'));
  old.protectionExercise.commissioning.energisationAuthorized=true;assert.throws(()=>renderReport(old),/VIEWER_PROTECTION_SCOPE/);old.protectionExercise.commissioning.energisationAuthorized=false;
  old.plantExercise.fieldAccepted=true;assert.throws(()=>renderReport(old),/VIEWER_PLANT_SCOPE/);old.plantExercise.fieldAccepted=false;
  const r=old.checks.find(c=>c.id==='reporting').evidence;
  assert(renderReport(old).includes('PUE — unavailable'));
  const it=structuredClone(r.facility);
  it.boundary.kind='IT_NETWORK';it.boundary.device='IT-NET-FIXTURE';
  for(const key of ['windowEndKW','minimumKW','maximumKW','meanKW','meanCoveredKW','energyKWh','partialEnergyKWh'])it[key]/=2;
  for(const seg of it.segments)seg.powerKW/=2;
  r.itNetwork=it;r.pue=pue({facility:r.facility,itNetwork:it,minimumItKW:1});
  assert.equal(r.pue.value,2);assert(renderReport(old).includes('PUE — 2'));
  const oldMin=r.facility.minimumKW;r.facility.minimumKW=1e15;
  assert.throws(()=>renderReport(old),/VIEWER_WINDOW_EXTREMA/);r.facility.minimumKW=oldMin;
  r.pue.value=3;assert.throws(()=>renderReport(old),/VIEWER_PUE_SCOPE/);
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-readout-'));let server;
  try{
    server=await startFleet({port:0,stateDir:dir});
    const response=await fetch(server.url+'/api/operator-trends');assert.equal(response.status,200);
    assert.deepEqual(await response.json(),history);
    assert.equal((await fetch(server.url+'/api/operator-trends',{method:'PUT'})).status,404);
    assert.equal((await fetch(server.url+'/api/operator-trends',{headers:{Origin:'https://example.invalid'}})).status,403);
    for(const url of ['/operator.html','/operator.css','/operator.js'])assert.equal((await fetch(server.url+url)).status,200);
    assert((await (await fetch(server.url+'/')).text()).includes('href="operator.html"'));
  }finally{if(server)await server.close();fs.rmSync(dir,{recursive:true,force:true});}
  console.log('PASS operator replay: '+comparisons+' alarm-to-header and transformer frame checks, '+boundaries+' independent time-integral comparisons, missing/low-load PUE, raised/clear events, both profiles, loopback HTTP and archived report compatibility');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
