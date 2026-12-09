'use strict';
const assert=require('node:assert/strict');
const {generateKeyPairSync,sign}=require('node:crypto');
const {create,step,snapshot,LIMITS,PROFILES,MAX_OUTBOX}=require('../runtime/snow-v6/model');
const {catalog,derived}=require('../runtime/snow-v6/alarms');
const {controller}=require('../runtime/snow-v6/identity');
const {bench}=require('../runtime/snow-v6/bench');
const {demo}=require('../runtime/snow-v6/demo');
const {fleetView}=require('../runtime/snow-v6/fleet');
const {openJournal}=require('../runtime/snow-v6/journal');
const fs=require('node:fs'), os=require('node:os'), path=require('node:path');
const go=(s,at,kind,fields={})=>step(s,{at,kind,...fields});
const cap=s=>s.servers[0].capW;
const count=s=>snapshot(s).running;
const priority=(s,id)=>snapshot(s).alarms.find(a=>a.id===id)?.priority;
function testTiming(){
  for(const p of ['XS','P40']){
    let s=create(p);
    s=go(s,0,'clock');s=go(s,1,'wan',{fibre:false,cellular:true});
    assert.equal(s.transport,'4G');assert.equal(priority(s,'cellular'),3);
    s=go(s,2,'wan',{fibre:false,cellular:false});
    assert.equal(s.noc.last.at,1);
    s=go(s,3,'ash',{active:true});
    assert.equal(s.intake,'CLOSED_SIMULATED');assert.equal(s.noc.last.localAsh,false);
    assert.throws(()=>go(s,3,'config',{version:2,settings:{samplePeriodS:10}}),/CONFIG_AUTHORITY_OR_ORDER/);
    s=go(s,4,'wan',{fibre:true,cellular:true});
    assert.equal(s.outbox.length,0);assert.equal(s.noc.last.localAsh,true);
    assert.deepEqual(s.noc.receipts.map(e=>e.seq),[1,2,3,4,5]);
    if(p==='XS'){assert.equal(count(s),0);s=go(s,4,'ash',{active:false});s=go(s,4,'ash-review');}
    s=go(s,5,'grid',{up:false});
    assert.equal(count(s),0);assert.equal(s.management,true);
    assert.equal(s.fabric,p==='XS');assert.equal(s.bmsPower,'BATTERY');
    assert.equal(priority(s,'ups-initial'),2);
    s=go(s,124,'clock');assert.equal(priority(s,'ups-prolonged'),undefined);
    s=go(s,125,'clock');assert.equal(priority(s,'ups-prolonged'),1);
    s=go(s,484,'clock');assert.equal(s.management,true);
    s=go(s,485,'clock');assert.equal(s.management,false);assert.equal(s.bmsPower,'BATTERY');
    s=go(s,490,'grid',{up:true});assert.equal(s.management,true);assert.equal(count(s),0);
    s=go(s,609,'clock');assert.equal(count(s),0);
    s=go(s,610,'clock');assert.equal(count(s),1);
    s=go(s,639,'clock');assert.equal(count(s),1);
    s=go(s,640,'clock');assert.equal(count(s),2);
    s=go(s,1300,'clock');assert.equal(count(s),PROFILES[p].servers);
    assert.equal(s.noc.receipts.filter(e=>e.kind==='state'&&e.value.running===3).at(0).at,670);
    s=go(s,1301,'trip');s=go(s,1700,'grid',{up:true});
    assert.equal(count(s),0);assert.equal(s.transport,'DOWN');
  }
}
function testCapAndJobs(){
  let s=create();
  s=go(s,0,'job',{id:'large',portable:true,checkpoint:true,watts:13000});
  s=go(s,0,'job',{id:'small',portable:false,checkpoint:true,watts:9000});
  s=go(s,1,'cap-fixture',{server:2,fails:true});
  s=go(s,2,'feeds',{count:1});
  assert.equal(priority(s,'feed-lost'),1);
  assert.equal(s.servers[1].on,false);
  assert(s.servers.filter(x=>x.id!==2).every(x=>x.on&&x.capW===11700));
  assert(s.now-s.feedLostAt<=LIMITS.capDeadlineS);
  assert.equal(s.jobs[0].owner,'THROTTLED');assert.equal(s.jobs[1].owner,'LOCAL');
  s=go(s,3,'feeds',{count:2});s=go(s,302,'clock');
  assert.equal(s.servers[0].capW,11700);
  s=go(s,303,'clock');assert.equal(s.servers[0].capW,null);assert.equal(s.jobs[0].owner,'LOCAL');
  s=go(s,304,'fan',{failed:true});assert.equal(s.servers[0].capW,12200);
  s=go(s,305,'fan',{failed:false});
  s=go(s,306,'grid',{up:false});
  assert(s.jobs.every(j=>j.owner==='UNCERTAIN'));
  assert.throws(()=>go(s,307,'release',{id:'large'}),/OWNERSHIP/);
  s=go(s,307,'release',{id:'large',fixtureStopReceipt:true});
  s=go(s,308,'release',{id:'small',fixtureStopReceipt:true});
  assert.deepEqual(s.jobs.map(j=>j.owner),['RELEASED_TO_NOC','HELD']);
  s=go(s,310,'grid',{up:true});s=go(s,1000,'clock');
  assert.deepEqual(s.jobs.map(j=>j.owner),['RELEASED_TO_NOC','LOCAL']);
  let l=go(create('P40'),0,'feeds',{count:1});
  assert.equal(cap(l),null);assert.equal(count(l),21);
  assert.equal(priority(l,'feed-lost'),1);
}
function testMeterAlarmFleet(){
  let s=create('P40','L1');
  const old=s.config;
  s=go(s,1,'config',{version:2,settings:{samplePeriodS:12}});
  s=go(s,1,'wan',{fibre:false,cellular:false});
  const sample={id:'HM-FARM',value:125,observedAt:0,configVersion:1,configHash:old.hash};
  s=go(s,2,'meter',sample);
  assert(s.outbox.some(r=>r.kind==='meter'&&r.value.configHash===old.hash));
  assert.throws(()=>go(s,2,'meter',{...sample,configHash:s.config.hash}),/METER_CONFIGURATION/);
  assert.throws(()=>go(s,2,'meter',{...sample,observedAt:2}),/METER_CONFIGURATION/);
  s=go(s,3,'wan',{fibre:true,cellular:true});
  assert(s.noc.receipts.some(r=>r.kind==='meter'&&r.value.unit==='kWth'&&r.value.observedAt===0));
  assert.throws(()=>go(create(),1,'meter',sample),/METER/);
  const c=Object.values(catalog);
  assert.deepEqual([1,2,3].map(p=>c.filter(a=>a.priority===p).length),[21,18,3]);
  for(const {id,priority:p,profile} of c.filter(a=>!derived.has(a.id))){
    let x=create(profile==='both'?'XS':profile);
    x=go(x,0,'alarm',{id,active:true});assert.equal(priority(x,id),p,id);
    x=go(x,0,'alarm',{id,active:false});assert.equal(priority(x,id),undefined,id);
  }
  assert.throws(()=>go(create(),0,'alarm',{id:'coolant-hot',active:true}),/ALARM/);
  assert.throws(()=>go(create(),0,'alarm',{id:'ups-prolonged',active:true}),/ALARM/);
  const view=fleetView([{id:'A',dependencies:['fibre'],ash:true,receivedAt:0},{id:'B',dependencies:['fibre'],ash:false,receivedAt:5}],
    [{id:'exercise',source:'EXERCISE',siteIds:['A'],affectedDependencies:['fibre'],issuedAt:0,expiresAt:60}],40);
  assert.equal(view[0].warnings[0].direct,true);
  assert.deepEqual(view[1].warnings[0].shared,['fibre']);
  assert.equal(view[1].warnings[0].direct,false);
  assert.equal(view[0].local.state,'STALE');assert.equal(view[1].local.ash,false);
  const notice={id:'road',source:'EXERCISE',siteIds:['B'],affectedDependencies:['access'],issuedAt:0,expiresAt:60};
  const sites=[{id:'A',dependencies:['access'],ash:null,receivedAt:null},
    {id:'B',dependencies:['access'],ash:true,receivedAt:35}];
  const partial=fleetView(sites,[notice],40);
  assert.deepEqual(partial[0].local,{state:'UNKNOWN',ash:null,observedAt:null});
  assert.deepEqual(partial[0].warnings,[{notice:'road',source:'EXERCISE',direct:false,shared:['access'],state:'ACTIVE'}]);
  assert.deepEqual(partial[1].local,{state:'OBSERVED',ash:true,observedAt:35});
  assert.equal(partial[1].warnings[0].direct,true);
  assert.equal(fleetView(sites,[notice],60)[1].local.ash,true);
  assert.throws(()=>fleetView([{...sites[0],ash:false}],[notice],40),/SITE/);
  s=go(s,4,'wan',{fibre:false,cellular:false});
  for(let i=0;i<MAX_OUTBOX+3;i++)s=go(s,5+i,'clock');
  assert.equal(s.outbox.length,MAX_OUTBOX);assert.equal(s.dropped,4);
}
function testIdentity(){
  const time={now:0}, c=controller(()=>time.now);
  const a=generateKeyPairSync('ed25519'), b=generateKeyPairSync('ed25519');
  c.approvePod('S','XS');
  const t=c.issue('S','1','bmc');
  assert.throws(()=>c.enroll(t,'S','1','router',a.publicKey),/PERMIT/);
  c.enroll(t,'S','1','bmc',a.publicKey);
  assert.throws(()=>c.enroll(t,'S','1','bmc',a.publicKey),/PERMIT/);
  const q=c.challenge('S','1');
  const sig=sign(null,Buffer.from(q),a.privateKey);
  assert(c.authenticate('S','1',q,sig));assert(!c.authenticate('S','1',q,sig));
  c.rotate('S','1',b.publicKey);
  assert.throws(()=>c.rotate('S','1',a.publicKey),/KEY_REUSE/);
  const r=c.challenge('S','1');
  assert(!c.authenticate('S','1',r,sign(null,Buffer.from(r),a.privateKey)));
  time.now=30001;assert(!c.authenticate('S','1',r,sign(null,Buffer.from(r),b.privateKey)));
  c.revoke('S','1');assert.throws(()=>c.challenge('S','1'),/DEVICE/);
}
function testJournal(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-v6-journal-'));
  let j;
  try{
    j=openJournal(dir,'P40','L1');
    assert.throws(()=>openJournal(dir,'P40','L1'),/EEXIST/);
    const cfg=j.state().config;
    j.apply({at:0,kind:'wan',fibre:false,cellular:false});
    j.apply({at:1,kind:'meter',id:'HM-FARM',value:125,observedAt:0,configVersion:cfg.version,configHash:cfg.hash});
    j.close();j=openJournal(dir,'P40','L1');
    assert(j.state().outbox.some(x=>x.kind==='meter'&&x.value.configHash===cfg.hash));
    const s=j.apply({at:2,kind:'wan',fibre:true,cellular:true});
    assert.equal(s.outbox.length,0);assert(s.noc.receipts.some(x=>x.kind==='meter'));
    j.close();assert.throws(()=>openJournal(dir,'XS','L1'),/JOURNAL_CHAIN/);
    fs.appendFileSync(path.join(dir,'scenario.ndjson'),'{');
    assert.throws(()=>openJournal(dir,'P40','L1'),/JOURNAL_TORN_WRITE/);
  }finally{j?.close();fs.rmSync(dir,{recursive:true,force:true});}
}
function bounded(){
  let transitions=0;
  const actions=[
    {kind:'wan',fibre:false,cellular:true},{kind:'wan',fibre:false,cellular:false},
    {kind:'wan',fibre:true,cellular:true},{kind:'grid',up:false},{kind:'grid',up:true},
    {kind:'feeds',count:0},{kind:'feeds',count:1},{kind:'feeds',count:2},
    {kind:'trip'},{kind:'ash',active:true},{kind:'clock'}];
  function walk(s,n){
    if(n===0)return;
    for(const action of actions){
      const x=step(s,{...action,at:s.now+160});
      transitions++;
      assert(s.trip===false||x.trip===true);
      assert(!(x.trip||x.downAt!==null||x.feeds===0)||count(x)===0);
      assert(x.transport!=='4G'||(!x.fibre&&x.cellular&&x.management));
      assert(x.transport!=='FIBRE'||(x.fibre&&x.management));
      assert.equal(x.intake==='CLOSED_SIMULATED',x.ash);
      if(x.profile==='XS'&&x.feeds===1)assert(x.servers.every(v=>!v.on||v.capW===11700));
      if(x.profile==='P40')assert(x.servers.every(v=>v.capW===null));
      if(x.transport==='DOWN')assert.notEqual(x.noc.last?.at,x.now);
      assert(x.outbox.length<=MAX_OUTBOX);
      const priorities=snapshot(x).alarms.map(a=>a.priority);
      assert(priorities.every((v,i)=>!i||priorities[i-1]<=v));
      walk(x,n-1);
    }
  }
  for(const profile of Object.keys(PROFILES))walk(create(profile),4);
  return transitions;
}
function boundedOwnership(){
  let transitions=0;
  let init=create();
  init=go(init,0,'job',{id:'portable',portable:true,checkpoint:true,watts:13000});
  init=go(init,0,'job',{id:'pinned',portable:false,checkpoint:true,watts:9000});
  const actions=[
    {kind:'grid',up:false},{kind:'grid',up:true},{kind:'wan',fibre:false,cellular:false},
    {kind:'wan',fibre:true,cellular:true},{kind:'release',id:'portable',fixtureStopReceipt:true},
    {kind:'release',id:'pinned',fixtureStopReceipt:true},{kind:'feeds',count:1},{kind:'clock'}];
  function walk(s,n){
    if(n===0)return;
    for(const action of actions){
      let x;
      try{x=step(s,{...action,at:s.now+160});}catch(e){if(e.message==='OWNERSHIP'&&action.kind==='release')continue;throw e;}
      transitions++;
      const occupied=x.jobs.filter(j=>j.owner==='LOCAL');
      assert.equal(new Set(occupied.map(j=>j.server)).size,occupied.length);
      for(const j of occupied){
        const server=x.servers.find(v=>v.id===j.server);
        assert(server.on);assert(server.capW===null||j.watts<=server.capW);
      }
      assert.notEqual(x.jobs.find(j=>j.id==='pinned').owner,'RELEASED_TO_NOC');
      for(const j of s.jobs){
        const next=x.jobs.find(k=>k.id===j.id);
        if(j.owner==='RELEASED_TO_NOC')assert.equal(next.owner,j.owner);
        if(j.owner==='UNCERTAIN'&&!(action.kind==='release'&&j.id===action.id))assert.equal(next.owner,j.owner);
      }
      walk(x,n-1);
    }
  }
  walk(init,4);return transitions;
}
async function main(){
  testTiming();testCapAndJobs();testMeterAlarmFleet();testIdentity();testJournal();
  const states=bounded(), ownership=boundedOwnership(), happy=await bench(), corrupt=await bench('corrupt'), missing=await bench('missing');
  assert.deepEqual(Object.values(happy).map(x=>x.quality),['SIMULATED','SIMULATED','SIMULATED']);
  assert.deepEqual(Object.values(corrupt).map(x=>x.quality),['UNAVAILABLE','UNAVAILABLE','INVALID']);
  assert.deepEqual(Object.values(missing).map(x=>x.quality),['UNAVAILABLE','UNAVAILABLE','UNAVAILABLE']);
  const d=demo();assert.equal(d.mode,'SIMULATION_ONLY');assert.equal(d.meterReadings.length,2);
  assert(d.enrollment.every(x=>x.enrolled&&x.priorKeyRejected&&x.currentKeyAccepted&&x.revoked));
  console.log('PASS Snow V6 boundary, identities, alarms, meters, fleet, three protocol fixtures and demo; '+states+' bounded plant transitions + '+ownership+' bounded ownership transitions (length <=4, 160 s steps)');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
