'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {mkdtemp,rm} = require('node:fs/promises');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const {setTimeout:delay} = require('node:timers/promises');
const {startFleet} = require('../runtime/server');
const {launch} = require('../runtime/demo');

async function until(read, accept) {
  for(let attempt=0;attempt<120;attempt++) {
    const data = await read();
    if (accept(data)) return data;
    await delay(25);
  }
  throw Error('Timed out waiting for expected evidence');
}
async function get(url) {
  const response=await fetch(url);
  assert.equal(response.status,200);
  return response.json();
}
function post(url,path,body,origin=url) {
  return fetch(url+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)});
}
async function scenario(url,id) {
  const response=await post(url,'/api/scenario',{id});
  assert.equal(response.status,200);
  return response.json();
}
function demoPublisher() {
  let version=1, failure='';
  const calls = {vals:0,vona:0};
  async function fetchImpl(url) {
    const stream = url.split('/').at(-1);
    calls[stream]++;
    if (failure===stream) return new Response(null,{status:503});
    const row={id:version,volcano_code:'SYNA',published_at:version===1?'2026-01-01T00:00:00Z':'2026-01-02T00:00:00Z'};
    if(stream==='vals') row.alert_level_info={level:version};
    else {row.notice_number=version;row.aviation_color={code:'GREEN'};}
    return Response.json([row]);
  }
  return {fetchImpl,calls,unavailable:stream=>{failure=stream;},revise:()=>{version++;}};
}

test('autonomous monitoring records source changes once, deduplicates notices and preserves acknowledgement on restart', async t=>{
  const stateDir=await mkdtemp(join(tmpdir(),'snow-warning-store-'));
  const source=demoPublisher();
  source.unavailable('vona');
  const options={port:0,stateDir,liveHazards:true,hazardPollMs:35,
    hazardOptions:{fetchImpl:source.fetchImpl,cooldownMs:0}};
  let svc=await startFleet(options);
  t.after(async()=>{await svc.close();await rm(stateDir,{recursive:true,force:true});});
  const fleet=()=>get(svc.url+'/api/fleet');
  const first=await until(fleet,s=>s.warnings.some(w=>w.kind==='SOURCE_STATUS'&&w.summary.includes('unavailable')));
  const advisory=first.warnings.find(w=>w.kind==='VALS');
  assert(advisory);
  const invalid=await post(svc.url,'/api/warnings/ack',{id:advisory.id},'https://invalid.example');
  assert.equal(invalid.status,403);
  const ack1=(await(await post(svc.url,'/api/warnings/ack',{id:advisory.id})).json()).warnings.find(w=>w.id===advisory.id);
  assert(ack1.acknowledged_at_utc);
  assert.equal((await post(svc.url,'/api/warnings/ack',{id:999999})).status,404);
  assert.equal((await post(svc.url,'/api/warnings/ack',{id:'1'})).status,422);
  source.unavailable('');
  await until(fleet,s=>s.warnings.some(w=>w.kind==='SOURCE_BASELINE'&&w.scope==='VONA'));
  source.revise();
  const revised=await until(fleet,s=>s.warnings.filter(w=>w.kind==='VALS').length===2);
  assert(revised.pods.every(p=>!p.trip));
  assert(revised.warnings.every(w=>w.audience==='OPERATOR'));
  assert.equal(revised.warnings.filter(w=>w.kind==='SOURCE_STATUS'&&w.scope==='VONA').length,2);
  source.unavailable('vals');
  const stale=await until(fleet,s=>s.warnings.some(w=>w.kind==='SOURCE_STATUS'&&w.scope==='VALS'&&w.summary.includes('stale')));
  const staleCount=stale.warnings.length;
  const polls=source.calls.vals;
  await until(fleet,()=>source.calls.vals>polls+1);
  assert.equal((await fleet()).warnings.length,staleCount);
  assert.equal((await get(svc.url+'/api/warnings?before='+advisory.id)).warnings.some(w=>w.id>=advisory.id),false);
  await svc.close();
  source.unavailable('');
  svc=await startFleet(options);
  await until(fleet,s=>s.advisories.status==='ok');
  const after=(await(await post(svc.url,'/api/warnings/ack',{id:advisory.id})).json()).warnings;
  assert.equal(after.find(w=>w.id===advisory.id).acknowledged_at_utc,ack1.acknowledged_at_utc);
  assert.equal(after.filter(w=>w.kind==='VALS').length,2);
});

test('exercise notices survive disconnect, reach only affected cabinets, and never clear a hold on acknowledgement',async t=>{
  const demo=await launch({port:0,intervalMs:130,liveHazards:false});
  t.after(()=>demo.close());
  const fleet=()=>get(demo.url+'/api/fleet');
  await until(fleet,s=>s.gateways.every(g=>g.health==='HEALTHY'));
  await demo.sendCommand('XS-04','offline');
  const start=await scenario(demo.url,'volcano');
  assert.deepEqual(start.warnings.filter(w=>w.audience==='FARM_CABINET').map(w=>w.pod_id).sort(),['L-05','XS-04']);
  const notice=start.warnings.find(w=>w.pod_id==='XS-04');
  assert.equal(notice.delivered_at_utc,null);
  const ack=await post(demo.url,'/api/warnings/ack',{id:notice.id});
  assert.equal(ack.status,200);
  assert.equal((await ack.json()).pods.find(p=>p.id==='XS-04').trip,true);
  assert.equal((await scenario(demo.url,'volcano')).warnings.length,3);
  await until(fleet,s=>s.warnings.some(w=>w.pod_id==='L-05'&&w.delivered_at_utc));
  assert.equal((await fleet()).warnings.find(w=>w.id===notice.id).delivered_at_utc,null);
  await demo.stopCentral();
  await demo.startCentral();
  assert.equal((await fleet()).warnings.filter(w=>w.kind==='EXERCISE_VOLCANO').length,3);
  await demo.sendCommand('XS-04','online');
  await until(fleet,s=>s.warnings.some(w=>w.id===notice.id&&w.delivered_at_utc));
  const local=await demo.sendCommand('XS-04','status');
  assert.equal(local.cabinetWarnings.find(w=>w.id===notice.id).summary,notice.summary);
  assert.equal((await demo.sendCommand('XS-01','status')).cabinetWarnings.length,0);
  await scenario(demo.url,'restore');
  assert.equal((await scenario(demo.url,'volcano')).warnings.length,6);
});

test('cabinet receipts can only confirm messages from the matching pod mailbox',async t=>{
  const stateDir=await mkdtemp(join(tmpdir(),'snow-warning-ack-'));
  const svc=await startFleet({stateDir,port:0});
  t.after(async()=>{await svc.close();await rm(stateDir,{recursive:true,force:true});});
  const exposed=await scenario(svc.url,'road');
  const message=exposed.warnings.find(w=>w.pod_id==='XS-04');
  const {devicesFor}=require('../runtime/devices');
  const timestamp=new Date().toISOString();
  const frame={schema_version:'1.0',message_type:'TELEMETRY',message_id:'boot-1',trace_id:'run-1',sequence:1,
    observed_at_utc:timestamp,sent_at_utc:timestamp,boot_id:'boot',pod_id:'XS-01',site_id:'NORTH',policy_version:'sim-1',
    payload:{source:'digital-twin',local_hold:false,cabinet_warning_receipts:[message.id],
      readings:devicesFor('XS-01').map(d=>({quantity:d.quantity,unit:d.unit,value:d.fixtureValue,quality:'SIMULATED'}))}};
  const response=await fetch(svc.url+'/api/telemetry',{method:'POST',headers:{Authorization:'Bearer '+svc.tokens['XS-01'],'Content-Type':'application/json'},body:JSON.stringify(frame)});
  assert.equal(response.status,403);
  const snapshot=await get(svc.url+'/api/fleet');
  assert.equal(snapshot.receipts.length,0);
  assert.equal(snapshot.warnings.find(w=>w.id===message.id).delivered_at_utc,null);
});

test('initial neutral notices are grouped per product; elevated notices and later returns to background are individual',()=>{
  const {DatabaseSync}=require('node:sqlite');
  const {createWarnings}=require('../runtime/warnings');
  const db=new DatabaseSync(':memory:');
  try {
    let journal=createWarnings(db,Date.now);
    const report={mode:'live',streams:{vals:{state:'ok',checkedAt:'2026-01-01T00:00:00Z'},vona:{state:'ok',checkedAt:'2026-01-01T00:00:00Z'}},notices:[]};
    for(const kind of ['VALS','VONA']) for(let i=0;i<33;i++) {
      report.notices.push({kind,id:i,volcanoCode:'DEMO-'+i,publishedAt:'2026-01-01T00:00:00Z',exercise:false,
        ...(kind==='VALS'?{level:i===32?2:0}:{aviationColor:i===32?'ORANGE':'GREEN',noticeNumber:1})});
    }
    journal.observe(report);
    assert.deepEqual(journal.snapshot().map(w=>w.kind).sort(),['SOURCE_BASELINE','SOURCE_BASELINE','VALS','VONA']);
    assert(journal.snapshot().filter(w=>w.kind==='SOURCE_BASELINE').every(w=>w.summary.includes('32 background')));
    journal=createWarnings(db,Date.now);
    journal.observe(report);
    assert.equal(journal.snapshot().length,4);
    for(const notice of report.notices.filter(n=>n.volcanoCode==='DEMO-32')){
      notice.id=88;notice.publishedAt='2026-01-02T00:00:00Z';
      if(notice.kind==='VALS')notice.level=0;
      else {notice.aviationColor='GREEN';notice.noticeNumber=2;}
    }
    journal.observe(report);
    journal.observe(report);
    const rows=journal.snapshot();
    assert.equal(rows.length,6);
    assert(rows[0].summary.includes('GREEN'));
    assert(rows[1].summary.includes('ground level 0'));
  } finally {db.close();}
});
