'use strict';

const {test} = require('node:test');
const http = require('node:http');
const assert = require('node:assert/strict');
const {mkdtemp, rm} = require('node:fs/promises');
const {join} = require('node:path');
const {tmpdir} = require('node:os');
const {startFleet} = require('../runtime/server');
const {PODS, devicesFor} = require('../runtime/devices');

async function setup(t, options = {}) {
  const dir = await mkdtemp(join(tmpdir(),'nexus-wire-'));
  let now = Date.UTC(2026,10,29,0,0,0);
  const config = {stateDir:dir, clock:() => now, ...options};
  let service = await startFleet(config);
  t.after(async () => { await service.close(); await rm(dir,{recursive:true,force:true}); });
  const request = async (path, init = {}) => {
    const res = await fetch(service.url+path, init);
    return {status:res.status, data:await res.json()};
  };
  const post = (path,data,headers = {}) => request(path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(data)});
  const token = pod => ({Authorization:'Bearer '+service.tokens[pod]});
  function frame(pod = 'XS-01', seq = 1, boot = 'boot-one') {
    const ts = new Date(now).toISOString();
    return {schema_version:'1.0',message_type:'TELEMETRY',message_id:boot+'-'+seq,site_id:PODS.find(p => p.id === pod).siteId,
      pod_id:pod,boot_id:boot,sequence:seq,observed_at_utc:ts,sent_at_utc:ts,trace_id:'test',policy_version:'sim-1',
      payload:{source:'digital-twin',local_hold:false,readings:devicesFor(pod).map(d => ({quantity:d.quantity,unit:d.unit,value:d.quantity.startsWith('regulator_')?100:d.fixtureValue,quality:'SIMULATED'}))}};
  }
  return {frame, request, post, token, get url(){return service.url;}, dir,
    send:(f,authPod = f.pod_id) => post('/api/telemetry',f,token(authPod)),
    scenario:id => post('/api/scenario',{id},{Origin:service.url}),
    fleet:async () => (await request('/api/fleet')).data,
    advance:ms => { now += ms; },
    restart:async () => { await service.close(); service = await startFleet(config); }};
}

test('a saved report survives a wrong receipt, a lost reply and restarts of both ends', async t => {
  const centre = await setup(t);
  const {Gateway} = require('../runtime/edge');
  const other = (await centre.send(centre.frame('L-02'))).data;
  let reply = 'other', workPolls = 0, acceptedReceipt;
  const makeEdge = () => new Gateway({
    podId:'XS-01', stateDir:join(centre.dir,'edge'), url:centre.url,
    now:() => Date.parse(centre.frame().observed_at_utc),
    worker:{protect(){}, async sync(){workPolls++;}, snapshot(){return {};}},
    post:async frame => {
      const result = await centre.send(frame);
      assert.equal(result.status,200);
      if (result.data.status === 'ACCEPTED') acceptedReceipt = result.data;
      if (reply === 'other') return other;
      if (reply === 'wrong-id') return {...result.data,message_id:other.message_id};
      if (reply === 'wrong-content') return {...result.data,frame_sha256:other.frame_sha256};
      if (reply === 'old-format') return {status:result.data.status,sequence:frame.sequence};
      if (reply === 'bad-mailbox') return {...result.data,cabinet_warnings:[
        {id:123,pod_id:'XS-01',summary:'Test notice'}, {id:124,pod_id:'L-02',summary:'Wrong pod'}
      ]};
      if (reply === 'lost') throw Error('Reply lost after the centre saved the report');
      return result.data;
    }
  });
  const first = makeEdge();
  const saved = first.capture();
  for (reply of ['other','wrong-id','wrong-content','old-format','bad-mailbox','lost']) {
    await first.drain();
    assert.equal(first.snapshot().pending,1,reply);
    assert.deepEqual(first.state.pending[0],saved,reply);
    assert.deepEqual(first.snapshot().cabinetWarnings,[],reply);
    assert.equal(workPolls,0);
  }
  assert.equal(acceptedReceipt.sequence,other.sequence);
  assert.notEqual(acceptedReceipt.message_id,other.message_id);
  await centre.restart();
  const restarted = makeEdge();
  assert.deepEqual(restarted.state.pending,[saved]);
  reply = 'correct';
  await restarted.drain();
  assert.equal(restarted.snapshot().pending,0);
  assert.equal(restarted.lastReceipt.status,'DUPLICATE');
  assert.equal(restarted.lastReceipt.received_at_utc,acceptedReceipt.received_at_utc);
  assert.equal(workPolls,1);
  const receipts = (await centre.fleet()).receipts.filter(row=>row.pod_id==='XS-01');
  assert.deepEqual(receipts.map(row=>row.message_id),[saved.message_id]);
});

test('unknown startup, authenticated profile frames and distinct observed/received timestamps', async t => {
  const c = await setup(t);
  const initial = await c.fleet();
  assert(initial.gateways.every(g => g.health === 'UNKNOWN'));
  assert.equal(initial.held,0);
  assert(initial.jobs.every(j => j.state === 'QUEUED'));
  assert(initial.devices.every(d => d.value === null && d.quality === 'UNAVAILABLE'));
  const f = c.frame('L-03');
  c.advance(1500);
  const ack = await c.send(f);
  assert.equal(ack.data.status,'ACCEPTED');
  assert.equal(ack.data.model.id,'L-03');
  const fleet = await c.fleet();
  assert.equal(fleet.gateways.find(g => g.pod_id === 'L-03').health,'HEALTHY');
  const d = fleet.devices.find(d => d.pod_id === 'L-03' && d.quantity === 'coolant_supply');
  assert.equal(d.value,53);
  assert.equal(d.unit,'Cel');
  assert.notEqual(d.observed_at_utc,d.received_at_utc);
  assert(!fleet.devices.some(d => d.pod_id === 'XS-01' && d.quantity === 'coolant_supply'));
  assert.equal(fleet.receipts.length,1);
  assert.equal(fleet.advisories.actionability,'advisory-only');
});
test('identity, cross-site, version, shape, unit, finite/type, quality and skew rejection have no side effects', async t => {
  const c = await setup(t);
  const f = c.frame();
  assert.equal((await c.post('/api/telemetry',f)).status,401);
  assert.equal((await c.send(f,'L-02')).status,403);
  for (const mutate of [
    f => { f.schema_version = '2'; }, f => { f.payload.readings.pop(); },
    f => { f.payload.readings[1] = f.payload.readings[0]; }, f => { f.payload.readings[0].quantity = 'coolant_flow'; },
    f => { f.payload.readings[0].unit = 'kWh'; }, f => { f.payload.readings[0].value = null; },
    f => { f.payload.readings[0].value = '10'; }, f => { f.payload.readings[0].quality = 'GOOD'; },
    f => { f.payload.readings[0].quality = 'INVALID'; }, f => { f.payload.local_hold = 'false'; },
    f => { f.sent_at_utc = '2026-11-29T00:05:00Z'; }, f => { f.observed_at_utc='2026-02-31T00:00:00Z'; }
  ]) {
    const invalid = c.frame();
    mutate(invalid);
    assert.equal((await c.send(invalid)).status,422);
  }
  assert.equal((await c.fleet()).receipts.length,0);
});
test('retry convergence, concurrent duplicates, gap reporting, boot fencing and readback scope', async t => {
  const c = await setup(t);
  const a = c.frame();
  const results = await Promise.all(Array.from({length:5},() => c.send(a)));
  assert.equal(results.filter(r => r.data.status === 'ACCEPTED').length,1);
  assert.equal(results.filter(r => r.data.status === 'DUPLICATE').length,4);
  const conflict = structuredClone(a);
  conflict.payload.local_hold = true;
  assert.equal((await c.send(conflict)).status,409);
  assert.equal((await c.send(c.frame('XS-01',4))).data.gap,2);
  assert.equal((await c.send(c.frame('XS-01',3))).status,409);
  const next = c.frame('XS-01',1,'boot-two');
  assert.equal((await c.send(next)).status,200);
  assert.equal((await c.send(c.frame('XS-01',5))).status,409);
  assert.equal((await c.request('/api/dispatch',{headers:{...c.token('XS-01'),'X-Nexus-Boot':'boot-one'}})).status,409);
  assert.equal((await c.request('/api/dispatch',{headers:{...c.token('XS-01'),'X-Nexus-Boot':'boot-two'}})).status,200);
  const dup = await c.send(a);
  assert.equal(dup.data.status,'DUPLICATE');
  assert.equal((await c.fleet()).receipts.length,3);
});
test('critical point failure, repair, reset and simulated review enforce independent holds', async t => {
  const c = await setup(t);
  const f = c.frame();
  const broken = f.payload.readings.find(r => r.quantity === 'fan_rpm');
  broken.quality = 'INVALID'; broken.value = null;
  const held = await c.send(f);
  assert.equal(held.data.model.trip,true);
  assert.equal(held.data.model.power,0);
  assert.equal((await c.scenario('review')).data.pods.find(p => p.id === 'XS-01').trip,true);
  const good = await c.send(c.frame('XS-01',2));
  assert.equal(good.data.model.trip,true);
  assert.equal((await c.scenario('reset')).data.pods.find(p => p.id === 'XS-01').trip,true);
  assert.equal((await c.scenario('review')).data.pods.find(p => p.id === 'XS-01').trip,false);
  assert((await c.fleet()).incidents.some(e => e.type === 'LOCAL_HOLD'));
});
test('age is tied to observation; a replayed or old delayed packet cannot restore work', async t => {
  const c = await setup(t,{staleMs:2500});
  const first = c.frame();
  assert.equal((await c.send(first)).data.model.edgeHealth,'HEALTHY');
  const late = c.frame('XS-01',2);
  c.advance(3000);
  assert.equal((await c.send(first)).data.status,'DUPLICATE');
  assert.equal((await c.send(late)).data.model.edgeHealth,'UNKNOWN');
  const s = await c.fleet();
  assert(s.devices.filter(d => d.pod_id === 'XS-01').every(d => d.quality === 'STALE'));
  assert(s.incidents.some(e => e.type === 'TELEMETRY_STALE'));
  assert.equal((await c.send(c.frame('XS-01',3))).data.model.edgeHealth,'HEALTHY');
});
test('restart replays journal, keeps audit, rotates secrets and requires current session evidence', async t => {
  const c = await setup(t);
  const f = c.frame('L-05');
  assert.equal((await c.send(f)).status,200);
  assert.equal((await c.scenario('volcano')).data.pods.find(p => p.id === 'L-05').trip,true);
  const old = c.token('L-05');
  await c.restart();
  const s = await c.fleet();
  assert.equal(s.pods.find(p => p.id === 'L-05').trip,true);
  assert.equal(s.receipts.length,1);
  assert.equal(s.gateways.find(g => g.pod_id === 'L-05').health,'UNKNOWN');
  assert.equal((await c.post('/api/telemetry',f,old)).status,401);
  assert.equal((await c.send(f)).data.status,'DUPLICATE');
  assert.equal((await c.request('/api/dispatch',{headers:{...c.token('L-05'),'X-Nexus-Boot':f.boot_id}})).status,409);
  assert.equal((await c.send(c.frame('L-05',2))).data.model.edgeHealth,'HEALTHY');
});
test('loopback operator boundary, command allowlist and exclusive central storage', async t => {
  const c = await setup(t);
  assert.equal((await c.post('/api/scenario',{id:'tick'})).status,403);
  assert.equal((await c.post('/api/scenario',{id:'tick'},{Origin:'https://other.example'})).status,403);
  const rebound = await new Promise((resolve,reject) => {
    http.get(c.url+'/api/fleet',{headers:{Host:'external.invalid'}},res => {res.resume(); resolve(res.statusCode);}).on('error',reject);
  });
  assert.equal(rebound,403);
  assert.equal((await c.scenario('open_valve')).status,422);
  assert.equal((await c.post('/api/gateway',{pod_id:'XS-01',action:'review'},{Origin:c.url})).status,409);
  assert.equal((await c.scenario('tick')).status,200);
  assert.equal((await fetch(c.url+'/runtime/store.js')).status,404);
  await assert.rejects(startFleet({stateDir:c.dir}),/locked|busy/i);
});


test('authenticated adverse values and greenhouse observations influence scheduling without advancing time', async t => {
  const c = await setup(t);
  for (const pod of PODS) await c.send(c.frame(pod.id));
  const observation = c.frame('L-03',2);
  const indoor = observation.payload.readings.find(r => r.quantity === 'greenhouse_temperature');
  indoor.value = 12;
  const before = await c.fleet();
  const cold = await c.send(observation);
  assert.equal(cold.data.model.greenhouseTemperatureC,12);
  assert(cold.data.model.heat.need > before.pods.find(p => p.id === 'L-03').heat.need);
  assert.equal((await c.fleet()).step,before.step);
  const leak = c.frame('L-03',3);
  leak.payload.readings.find(r => r.quantity === 'leak_detected').value = true;
  const adverse = (await c.send(leak)).data.model;
  assert.equal(adverse.trip,true);
  assert.equal(adverse.power,0);
  assert.equal(adverse.greenhouseTemperatureC,null);
});
test('replacement boot cannot inherit possible outstanding work from earlier process', async t => {
  const c = await setup(t);
  for (const pod of PODS) await c.send(c.frame(pod.id));
  const owner = (await c.fleet()).pods.find(p => p.alloc.length > 0).id;
  const offer = await c.request('/api/dispatch',{headers:{...c.token(owner),'X-Nexus-Boot':'boot-one'}});
  assert(offer.data.work.length > 0);
  const replacement = c.frame(owner,1,'replacement');
  assert.equal((await c.send(replacement)).status,409);
  await c.scenario('central');
  const drain = await c.request('/api/dispatch',{headers:{...c.token(owner),'X-Nexus-Boot':'boot-one'}});
  assert.deepEqual(drain.data.work,[]);
  assert.equal((await c.send(replacement)).status,409);
  const ack = {version:1,pod_id:owner,generation:drain.data.generation,revision:drain.data.revision,outcome:'APPLIED',applied:[]};
  assert.equal((await c.post('/api/result',ack,{...c.token(owner),'X-Nexus-Boot':'boot-one'})).status,200);
  assert.equal((await c.send(replacement)).status,200);
});

test('reported sink, backup and regulator states gate heat credit independently of pod protection', async t => {
  const c = await setup(t,{staleMs:10000});
  let seq=0;
  async function observe(pod, changes) {
    const sample=c.frame(pod,++seq);
    for (const entry of sample.payload.readings) {
      if (!Object.hasOwn(changes,entry.quantity)) continue;
      entry.value=changes[entry.quantity];
      if (entry.value===null) entry.quality='UNAVAILABLE';
    }
    return (await c.send(sample)).data.model;
  }
  const first=await observe('L-03',{});
  assert(first.heat.direct>0);
  const pump=await observe('L-03',{farm_pump_running:false});
  assert.equal(pump.trip,false); assert(pump.power>0);
  assert.equal(pump.heat.direct+pump.heat.charge+pump.heat.discharge+pump.heat.backup,0);
  assert.equal(pump.heat.unmet,pump.heat.need);
  assert.equal(pump.heat.rejected,pump.heat.generated);
  const closed=await observe('L-03',{regulator_request:0,regulator_feedback:0});
  assert.equal(closed.heat.need,0); assert.equal(closed.heat.direct,0); assert(closed.heat.estimatedLoss>0);
  const delayed=await observe('L-03',{regulator_feedback:0});
  assert.equal(delayed.heat.direct,0); assert.equal(delayed.heat.unmet,delayed.heat.need);
  const unknown=await observe('L-03',{farm_pump_running:null});
  assert.equal(unknown.farm.transfer,null); assert.equal(unknown.heat.direct,0);
  const noReject=await observe('L-03',{dry_cooler_available:false});
  assert.equal(noReject.trip,true); assert.equal(noReject.power,0); assert.equal(noReject.heat.rejected,0);
  seq=0;
  const airLoss=await observe('XS-01',{extractor_running:false});
  assert.equal(airLoss.trip,false); assert.equal(airLoss.heat.direct,0); assert(airLoss.heat.backup>0);
  const noBackup=await observe('XS-01',{extractor_running:false,farm_backup_available:false});
  assert.equal(noBackup.heat.backup,0); assert(noBackup.heat.unmet>0);
  c.advance(11000);
  const stale=(await c.fleet()).pods.find(p=>p.id==='XS-01');
  assert.equal(stale.farm.transfer,null); assert.equal(stale.farm.backup,null);
});

test('fresh zero and negative required coolant-flow and fan-speed readings trigger a protective hold', async t => {
  for(const [pod,point] of [['L-03','coolant_flow'],['XS-01','fan_rpm']]) {
    for(const value of [-1,0]) {
      const c=await setup(t); const sample=c.frame(pod);
      sample.payload.readings.find(r=>r.quantity===point).value=value;
      const result=await c.send(sample);
      assert.equal(result.status,200); assert.equal(result.data.model.trip,true);
      assert.equal(result.data.model.power,0);
    }
  }
});
