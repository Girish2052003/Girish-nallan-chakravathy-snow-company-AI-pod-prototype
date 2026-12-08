'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {randomUUID}=require('node:crypto');
const {once}=require('node:events');
const {setTimeout:sleep}=require('node:timers/promises');
const {create,step,snapshot,config}=require('../runtime/snow-v6/model');
const {applyFixture,acceptPage,checkpoint,projectionQuality,start,SCHEMA}=require('../runtime/snow-v6/recovery');
const {energyIntervals}=require('../runtime/snow-v6/validation');
const {fixtureSnapshot}=require('../runtime/hazards');
const {view}=require('../runtime/snow-v6/advisories');
function mainRecords(dir){
  let state=create('P40','L1');const first=state.config;
  const second=step(state,{kind:'config',at:10,version:2,settings:{samplePeriodS:10}}).config;
  const reading=(id,sampleId,observedAt,value,cfg=first,at=20,quantity='energy')=>({kind:'meter',id,sampleId,observedAt,value,
    configVersion:cfg.version,configHash:cfg.hash,at,quantity});
  let edge=checkpoint(path.join(dir,'edge.sqlite'),'capture',{index:0,model:state});
  edge.write(applyFixture(edge.read(),{kind:'config',at:10,version:2,settings:{samplePeriodS:10}}));
  // Captured before reconfiguration, delivered out of order after it.
  const a=reading('PM-01','e-2',5,110),b=reading('PM-01','e-1',0,100),c=reading('PM-01','e-3',15,130,second);
  const heat=reading('HM-FARM','h-1',0,500);
  for(const event of [a,b,c,heat])edge.write(applyFixture(edge.read(),event));
  edge.close();edge=checkpoint(path.join(dir,'edge.sqlite'),'capture',{});
  edge.write(applyFixture(edge.read(),{...a,at:21,unit:'kWh'}));
  assert.throws(()=>applyFixture(edge.read(),{...a,at:22,value:111}),/SAMPLE_CONFLICT/);
  assert.throws(()=>applyFixture(edge.read(),{...a,at:22,unit:'kW'}),/METER/);
  assert.throws(()=>applyFixture(edge.read(),{...a,at:22,configHash:second.hash}),/METER_CONFIGURATION/);
  state=edge.read().model;edge.close();
  const rows=state.noc.receipts.filter(r=>r.kind==='meter');
  assert.equal(rows.length,4);assert.deepEqual(rows.map(r=>r.value.unit),['kWh','kWh','kWh','kWhth']);
  assert.equal(rows[0].value.configuration.hash,first.hash);
  assert.equal(rows[2].value.configuration.hash,second.hash);
  const intervals=energyIntervals(rows);
  assert.deepEqual(intervals.map(x=>[x.from,x.to,x.delta,x.allocation]),
    [[0,5,10,'SINGLE_CONFIGURATION'],[5,15,20,'CROSSES_CONFIGURATION_NO_SPLIT_ESTIMATED']]);
  assert.throws(()=>energyIntervals([rows[1],{...rows[0],value:{...rows[0].value,value:99}}]),/COUNTER_ROLLBACK/);
  assert.equal(energyIntervals([rows[1],{...rows[0],value:{...rows[0].value,counterEpoch:'replacement-meter',value:1}}]).length,0);
  const stream=randomUUID(),empty={stream:null,cursor:0,head:0,latest:null,gaps:0,saved:[]};
  const frame=(row)=>({schema:SCHEMA,mode:'SIMULATION_ONLY',stream,pod:'L1',head:row.seq,events:[row]});
  const validState={pod:'L1',seq:1,at:state.now,kind:'state',value:snapshot(state)};
  const accepted=acceptPage(empty,frame(validState),'L1',{receivedAt:100});
  assert.equal(accepted.latest.running,21);
  const differentDefinition=structuredClone(validState);differentDefinition.seq=2;
  differentDefinition.value.configuration=config('P40',2,{samplePeriodS:11});
  differentDefinition.value.configHash=differentDefinition.value.configuration.hash;
  assert.throws(()=>acceptPage(accepted,frame(differentDefinition),'L1'),/CONFIGURATION_HISTORY_CONFLICT/);
  for(const mutation of [v=>{v.running=999;},v=>{v.trip=true;},v=>{v.servers[0].on=false;},v=>{v.configuration.settings.samplePeriodS=59;},v=>{v.jobs=[{id:'pinned',owner:'RELEASED_TO_NOC',portable:false,checkpoint:true,watts:1000,server:null}];}]){
    const bad=structuredClone(validState);mutation(bad.value);
    assert.throws(()=>acceptPage(empty,frame(bad),'L1'),/SNAPSHOT/);
  }
  const validMeter={...rows[0],seq:2,at:state.now};
  const invalidInterval=structuredClone(validMeter);invalidInterval.value.observedAt=15;invalidInterval.value.configurationSupersededAt=null;
  assert.throws(()=>acceptPage(accepted,frame(invalidInterval),'L1'),/METER_CONFIGURATION_HISTORY/);
  for(const mutation of [v=>{v.id='unregistered';},v=>{v.value=-99;},v=>{v.value=NaN;},v=>{v.unit='bananas';},v=>{v.profile='XS';},v=>{v.configHash='f'.repeat(64);},v=>{v.observedAt=999;},v=>{v.configurationActiveAt=6;}]){
    const bad=structuredClone(validMeter);mutation(bad.value);
    assert.throws(()=>acceptPage(accepted,frame(bad),'L1'),/METER_PROVENANCE/);
  }
  let noc=checkpoint(path.join(dir,'noc.sqlite'),'ingestion',accepted);
  noc.write(acceptPage(noc.read(),frame(validMeter),'L1',{receivedAt:101}));noc.close();
  noc=checkpoint(path.join(dir,'noc.sqlite'),'ingestion',{});
  noc.write(acceptPage(noc.read(),frame({...validMeter,seq:3}),'L1',{receivedAt:102}));
  assert.equal(noc.read().saved.filter(x=>x.kind==='meter').length,1);
  assert.throws(()=>acceptPage(noc.read(),frame({...validMeter,seq:4,value:{...validMeter.value,value:999}}),'L1'),/SAMPLE_CONFLICT/);
  noc.close();
  // Deduplicated content still advances the stream clock. Its timestamp must
  // survive a checkpoint restart even though the retained meter appears once.
  let clockNoc=checkpoint(path.join(dir,'clock-noc.sqlite'),'receipt-clock',empty);
  const firstMeter={...validMeter,seq:1,at:20};
  clockNoc.write(acceptPage(clockNoc.read(),frame(firstMeter),'L1',{receivedAt:100}));
  clockNoc.write(acceptPage(clockNoc.read(),frame({...firstMeter,seq:2,at:30}),'L1',{receivedAt:101}));
  clockNoc.close();clockNoc=checkpoint(path.join(dir,'clock-noc.sqlite'),'receipt-clock',{});
  assert.equal(clockNoc.read().saved.length,1);assert.equal(clockNoc.read().lastReceiptAt,30);
  assert.throws(()=>acceptPage(clockNoc.read(),frame({...firstMeter,seq:3,at:25}),'L1',{receivedAt:102}),/CLOCK_REGRESSION/);
  clockNoc.close();
  // Learning a transition after a late sample cannot retroactively make an
  // inconsistent capture look legitimate; the stream is rejected on conflict.
  const oldSnapshot={pod:'L1',seq:1,at:15,kind:'state',value:snapshot(step(create('P40','L1'),{kind:'clock',at:15}))};
  const oldAccepted=acceptPage(empty,frame(oldSnapshot),'L1',{receivedAt:100});
  const late=acceptPage(oldAccepted,frame(invalidInterval),'L1',{receivedAt:101});
  const changed={...validState,seq:3};
  assert.throws(()=>acceptPage(late,frame(changed),'L1'),/METER_CONFIGURATION_HISTORY/);
  const options={connected:true,now:101,staleAfterMs:30};
  assert.equal(projectionQuality(accepted,options),'FIXTURE');
  const catchup={...accepted,head:5};
  assert.equal(projectionQuality(catchup,options),'CATCHING_UP');
  assert.equal(view(fixtureSnapshot(),{snapshot:catchup.latest,fresh:projectionQuality(catchup,options)==='FIXTURE'}).local.state,'LAST_KNOWN_SIMULATED');
  assert.equal(projectionQuality({...accepted,gaps:1},options),'HISTORY_GAP');
  assert.equal(projectionQuality(accepted,{...options,now:131}),'STALE_OBSERVATION');
  assert.equal(projectionQuality(accepted,{...options,now:99}),'CLOCK_UNCERTAIN');
  assert.equal(projectionQuality(accepted,{...options,connected:false}),'STALE_OR_UNAVAILABLE');
  console.log('PASS T07 electrical/thermal cumulative energy; exact full configuration; late order, duplicate/conflict, restart, reset epochs and no guessed cross-version energy split');
  console.log('PASS T01/T07/T08 impossible snapshot and meter rejection; NOC durable de-duplication; catchup/gap/age/clock uncertainty never presents fresh local ash');
}
function configurationHistoryBindings(dir){
  const pod='CAPTURE-FIRST',stream=randomUUID();
  const empty=()=>({stream:null,cursor:0,head:0,latest:null,gaps:0,saved:[]});
  const page=row=>({schema:SCHEMA,mode:'SIMULATION_ONLY',stream,pod,head:row.seq,events:[row]});
  const stateRow=(state,seq)=>({pod,seq,at:state.now,kind:'state',value:snapshot(state)});
  function capture(state,sampleId,observedAt,at,seq){
    const captured=step(state,{kind:'meter',id:'PM-01',quantity:'energy',sampleId,observedAt,at,value:100,
      configVersion:state.config.version,configHash:state.config.hash});
    return {...captured.noc.receipts.findLast(r=>r.kind==='meter'),seq};
  }
  const first=create('XS',pod);
  const foreign=step(create('P40',pod),{kind:'config',at:10,version:2,settings:{samplePeriodS:10}});
  const filename=path.join(dir,'meter-first-noc.sqlite');
  let db=checkpoint(filename,'meter-first',empty());
  db.write(acceptPage(db.read(),page(capture(first,'first',0,0,1)),pod,{receivedAt:1000}));
  db.close();db=checkpoint(filename,'meter-first',{});
  assert.equal(db.read().latest,null);
  assert.throws(()=>acceptPage(db.read(),page(capture(foreign,'foreign',15,20,2)),pod,{receivedAt:1001}),/SOURCE_PROFILE_CONFLICT/);
  assert.throws(()=>acceptPage(db.read(),page(stateRow(step(foreign,{kind:'clock',at:20}),2)),pod,{receivedAt:1001}),/SOURCE_PROFILE_CONFLICT/);
  assert.equal(db.read().cursor,1);assert.equal(db.read().configurations[1].definition.profile,'XS');
  db.close();
  const second=step(first,{kind:'config',at:10,version:2,settings:{samplePeriodS:10}});
  const third=step(second,{kind:'config',at:20,version:3,settings:{samplePeriodS:15}});
  let projection=acceptPage(empty(),page(stateRow(second,1)),pod,{profile:'XS',receivedAt:1000});
  projection=acceptPage(projection,page(capture(third,'new-definition',25,30,2)),pod,{profile:'XS',receivedAt:1001});
  const historyFile=path.join(dir,'meter-definition-noc.sqlite');
  db=checkpoint(historyFile,'known-definition',projection);db.close();db=checkpoint(historyFile,'known-definition',{});
  projection=db.read();
  assert.equal(projection.latest.configuration.version,2);assert.equal(projection.configurations[3].activeAt,20);
  assert.throws(()=>acceptPage(projection,page(stateRow(step(second,{kind:'clock',at:30}),3)),pod,{profile:'XS',receivedAt:1002}),/SNAPSHOT_PROFILE_OR_CONFIG_ROLLBACK/);
  const current=acceptPage(projection,page(stateRow(step(third,{kind:'clock',at:30}),3)),pod,{profile:'XS',receivedAt:1002});
  const late=acceptPage(current,page(capture(second,'legitimate-late',15,31,4)),pod,{profile:'XS',receivedAt:1003});
  assert.equal(late.latest.configuration.version,3);
  assert.equal(late.saved.at(-1).value.configHash,second.config.hash);
  assert.equal(late.saved.at(-1).value.observedAt,15);
  db.close();
  console.log('PASS T07 first meter binds pod profile across NOC restart; meter-learned configuration prevents current snapshot rollback; legitimately late old-configuration readings remain accepted');
}
async function stalledSource(dir){
  const edge=start({role:'edge',filename:path.join(dir,'live-edge.sqlite'),interval:10,scenario:[{kind:'clock',at:0}]});
  await once(edge,'listening');
  const noc=start({role:'noc',filename:path.join(dir,'live-noc.sqlite'),interval:10,staleAfterMs:50,
    edgeUrl:'http://127.0.0.1:'+edge.address().port+'/sync'});
  await once(noc,'listening');
  try{
    let result;
    for(let i=0;i<100;i++){
      result=await (await fetch('http://127.0.0.1:'+noc.address().port+'/state')).json();
      if(result.quality==='STALE_OBSERVATION')break;await sleep(10);
    }
    assert.equal(result.quality,'STALE_OBSERVATION');assert.equal(result.transportConnected,true);
    const advisory=await (await fetch('http://127.0.0.1:'+noc.address().port+'/advisories')).json();
    assert.equal(advisory.local.state,'LAST_KNOWN_SIMULATED');
    console.log('PASS reachable loopback edge with no new observation ages stale; successful HTTP polling does not refresh plant observation');
  }finally{await Promise.all([edge,noc].map(s=>new Promise(r=>s.close(r))));}
}
async function main(){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-v62-provenance-'));try{mainRecords(dir);configurationHistoryBindings(dir);await stalledSource(dir);}finally{fs.rmSync(dir,{recursive:true,force:true});}}
main().catch(e=>{console.error(e);process.exitCode=1;});
