'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {validate,validateTimeline,replayBoard} = require('../scripts/snow-v64-editor-replay');
const {loadSources,pins} = require('../scripts/snow-v64-editor-reference');
const example = require('../evidence/snow-v64/native-example.json');
const actions = require('../evidence/snow-v64/native-example-actions.json');
const receiptPath = path.join(__dirname,'../evidence/snow-v64/native-replay.json');
const hash = bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const modified = edit=>{const b = structuredClone(example); edit(b); return b;};
const variants = {
  baseline:example,
  differentPhase:modified(b=>{b.placed[3].s.ph=2;}),
  longThin:modified(b=>{Object.assign(b.placed[1].s,{m:180,mm2:16});}),
  short:modified(b=>{b.placed[5].s.mode='lll';}),
  unearthedLeak:modified(b=>{b.placed[4].s.tool=2;}),
  timed:example
};
function negatives() {
  assert.equal(validate(example,1).parts,6);
  const bad = (edit,code)=>assert.throws(()=>validate(modified(edit),10),code);
  bad(b=>{b.version=4;}, /SNOW_POWER_VERSION/);
  bad(b=>{b.placed[0].id=b.placed[1].id;}, /SNOW_POWER_PART_ID/);
  bad(b=>{b.placed[2].kind='UNREVIEWED';}, /SNOW_POWER_KIND/);
  bad(b=>{b.wires[1].to.pin='wrong';}, /SNOW_POWER_PIN/);
  bad(b=>{b.wires[0].id=b.wires[1].id;}, /SNOW_POWER_WIRE_ID/);
  bad(b=>{b.wires[0].from.comp='missing';}, /SNOW_POWER_ENDPOINT/);
  bad(b=>{b.meta.pod='UNKNOWN';}, /REPLAY_PROFILE/);
  bad(b=>{b.placed[0].s.tag='x'.repeat(121);}, /REPLAY_TAG/);
  bad(b=>{b.placed[0].s=[];}, /REPLAY_STATE/);
  bad(b=>{b.placed[0].s.z=Infinity;}, /REPLAY_NUMBER/);
  bad(b=>{b.meta.deep=Array.from({length:26}).reduce(a=>[a],0);}, /REPLAY_DEPTH/);
  bad(b=>{Object.defineProperty(b.meta,'__proto__',{enumerable:true,value:'x'});}, /REPLAY_RESERVED_KEY/);
  bad(b=>{b.meta.note='x'.repeat(2*1024*1024);},/SNOW_POWER_SIZE/);
  assert.throws(()=>validate(example,0), /REPLAY_SECONDS/);
  assert.throws(()=>validate(example,1201), /REPLAY_SECONDS/);
  assert.throws(()=>validate(example,1,33), /REPLAY_TIMESTEP/);
  bad(b=>{for(let i=0;i<507;i++)b.placed.push({...b.placed[0],id:'new'+i});}, /REPLAY_BUDGET/);
  const expanded=modified(b=>{for(let i=0;i<30;i++)b.placed.push({...b.placed[0],id:'new'+i});});
  assert.throws(()=>validate(expanded,1200,50),/REPLAY_BUDGET/);
  assert.doesNotThrow(()=>validateTimeline(actions,example,3,250));
  for(const list of [[{atMs:-1,action:'click',id:'F1'}],[{atMs:2000,action:'click',id:'F1'},{atMs:0,action:'click',id:'F1'}],
    [{atMs:250,action:'click',id:'F1'}],[{atMs:3000,action:'click',id:'F1'}],[{atMs:0,action:'unknown'}],
    [{atMs:0,action:'click',id:'NO-DEVICE'}],[{atMs:0,action:'click',id:'F1',url:'x'}],Array(129).fill(null)]) {
    assert.throws(()=>validateTimeline(list,example,3,1000),/REPLAY_ACTION|REPLAY_TIMELINE/);
  }
}
function canonical(value) {
  if (typeof value === 'number' && Number.isFinite(value) && !Number.isInteger(value)) return Number(value.toPrecision(9));
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort()
    .map(key=>[key,canonical(value[key])]));
  return value;
}
function summarize(r) {
  const bytes = value=>hash(JSON.stringify(value));
  return {profile:r.frame.profile,parts:r.frame.parts.length,wires:r.connections.length,seconds:r.seconds,stepMs:r.stepMs,
    steps:r.steps,browser:r.browser,browserExternalRequests:r.browserExternalRequests,physicalWrites:r.physicalWrites,
    fieldAccepted:r.fieldAccepted,frameSha256:bytes(r.frame),connectionsSha256:bytes(r.connections),
    canonicalFrameSha256:bytes(canonical(r.frame)),canonicalConnectionsSha256:bytes(canonical(r.connections)),
    meter:r.meter,
    omitted:r.omitted.length,wireOmissions:r.wireOmissions.length};
}
async function capture(dir,rawBoards) {
  const sources = dir instanceof Map ? dir : await loadSources(dir);
  const receipt = {schema:'snow.native-replay-evidence/1',approvedModuleHashes:pins,custom:{},editorDownloads:{}};
  for(const [key,board] of Object.entries(variants)) {
    const result = key === 'timed' ? await replayBoard(sources,board,3,250,actions) : await replayBoard(sources,board,10);
    receipt.custom[key] = {...summarize(result),cableDropPercent:result.frame.parts.find(p=>p.id==='C1').readings.dUpct,
      socketLive:result.frame.parts.find(p=>p.id==='S1').readings.live,breakers:result.breakers,events:result.events,
      activeAlarms:result.activeAlarms,weather:result.weather,applied:result.applied,afterActions:result.afterActions};
  }
  async function rejectBoard(edit,reason) {
    await assert.rejects(()=>replayBoard(sources,modified(edit),1),reason);
  }
  await rejectBoard(b=>{b.placed[1].s.m=501;},/REPLAY_INSPECTOR_RANGE/);
  await rejectBoard(b=>{b.placed[1].s.mm2=999;},/REPLAY_INSPECTOR_OPTION/);
  await rejectBoard(b=>{b.meta.weather='unknown';},/REPLAY_WEATHER/);
  await rejectBoard(b=>{b.wires[0].to={comp:'S1',pin:'in'};},/REPLAY_TERMINAL_FAMILY/);
  await assert.rejects(()=>replayBoard(sources,example,1,1000,[{atMs:0,action:'click',id:'F1',region:'absent'}]),/REPLAY_CLICK/);
  receipt.browserRejections=['inspector numeric range','inspector discrete option','unknown weather preset','incompatible terminal families','unknown component click region'];
  for (const file of rawBoards) {
    const data = typeof file === 'string' ? await fs.readFile(file) : null;
    const board = data ? JSON.parse(data) : file.board;
    const inputSha256 = data ? hash(data) : file.inputSha256;
    assert.match(inputSha256,/^[a-f0-9]{64}$/);
    const native = await replayBoard(sources, board,10);
    receipt.editorDownloads[native.frame.profile]={...summarize(native),inputSha256};
  }
  return receipt;
}
function verify(d) {
  assert.deepEqual(d.approvedModuleHashes,pins);
  assert.deepEqual(Object.keys(d.custom),Object.keys(variants));
  const {baseline:b,differentPhase:p,longThin:l,short:s,unearthedLeak:u,timed:t} = d.custom;
  for (const r of Object.values(d.custom)) {
    assert.equal(r.browserExternalRequests,0);assert.equal(r.physicalWrites,0);assert.equal(r.fieldAccepted,false);
    assert.equal(r.parts,6);assert.equal(r.wires,5);assert.match(r.frameSha256,/^[a-f0-9]{64}$/);
    for(const field of [r.connectionsSha256,r.canonicalFrameSha256,r.canonicalConnectionsSha256]) assert.match(field,/^[a-f0-9]{64}$/);
  }
  assert.equal(b.meter.suppliedKW,2);assert.equal(b.meter.phaseA[0],b.meter.neutralA);
  assert.equal(p.meter.phaseA[1],p.meter.neutralA);assert.equal(p.meter.phaseA[0],0);
  assert.equal(p.meter.neutralA,b.meter.neutralA);assert(Math.abs(b.meter.neutralA-8.453)<0.001);
  assert(b.socketLive && p.socketLive && l.socketLive);
  assert(l.cableDropPercent>b.cableDropPercent*200);assert.equal(s.meter.neutralA,0);
  assert(s.breakers.find(x=>x.id==='F1').closed);assert(!s.breakers.find(x=>x.id==='B1').closed);
  assert(!s.socketLive);assert(s.events.some(e=>e.tag==='B1'&&/3.02 kA/.test(e.message)));
  assert(u.activeAlarms.some(a=>a.priority===1 && a.tag==='S1'));assert(u.socketLive);
  assert.equal(t.steps,12);assert.deepEqual(t.applied,actions);assert.equal(t.weather,'ash');
  assert.deepEqual(t.afterActions.map(a=>a.meterKW),[0,2,2]);assert.equal(d.browserRejections.length,5);
  for(const [profile,parts,wires] of [['XS',111,181],['P40',142,299]]) {
    const item=d.editorDownloads[profile];
    assert.equal(item.parts,parts);assert.equal(item.wires,wires);assert.equal(item.browserExternalRequests,0);
    assert.equal(item.physicalWrites,0);assert.match(item.inputSha256,/^[a-f0-9]{64}$/);assert(item.meter.suppliedKW>0);
  }
}
async function main() {
  negatives();
  const [flag,dir,target,...raw] = process.argv.slice(2);
  let result;
  if(flag===undefined) result=JSON.parse(await fs.readFile(receiptPath));
  else if(flag==='--capture' && dir && target && raw.length===2) result=await capture(dir,raw);
  else throw Error('Use no arguments, or --capture PINNED_DIR NEW_RECEIPT NATIVE_XS.json NATIVE_40.json');
  verify(result);
  if(flag) await fs.writeFile(target,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
  console.log('PASS native replay input bounds, '+(flag?'fresh':'recorded')+' editor results for two native exports, six custom cases and five browser rejections');
}
module.exports={capture,verify,negatives,canonical};
if(require.main===module) main().catch(e=>{console.error(e);process.exitCode=1;});
