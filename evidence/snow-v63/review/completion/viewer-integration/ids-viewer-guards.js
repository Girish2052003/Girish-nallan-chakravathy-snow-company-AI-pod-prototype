'use strict';
// Independent synthetic renderer guards only. These inputs are not product,
// browser, cluster, IDS, or hardware execution evidence.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const repo=path.resolve(process.argv[2]);
const {renderReport,escape}=require(path.join(repo,'runtime/snow-v6/report-viewer'));
const prior=JSON.parse(fs.readFileSync(path.join(repo,'evidence/snow-v62/accepted-20261208/demo/demo.json'),'utf8'));
assert(!prior.checks.some(c=>c.id==='intrusion'));
assert(!renderReport(prior).includes('Independent intrusion reporting — W35'));
const flags=['independentPathDuringBmsLoss','bmsDuringNocLoss','bmsPredicateAndHold','bothLostQueued',
  'restartDeduplicated','queuedClearNotCurrent','captureAgeChecked','clockRollbackChecked','noActuation'];
const evidence={schema:'snow.ids-demo/1',mode:'SIMULATION_ONLY',...Object.fromEntries(flags.map(f=>[f,true])),
  captures:3,finalCursors:{NOC_DIRECT:3,BMS_LOCAL:3},scope:'SYNTHETIC RENDERER GUARD INPUT',remaining:'No acceptance is implied'};
const report=structuredClone(prior);
report.checks.push({id:'intrusion',title:'Synthetic guard input',status:'VERIFIED_IN_SIMULATION',evidence});
assert(renderReport(report).includes('Independent intrusion reporting — W35'));
const attack='</p><img src="https://invalid.example/x" onerror="alert(1)"><script>alert(2)</script>&\'"';
for(const field of ['scope','remaining']){
  const copy=structuredClone(report);copy.checks.at(-1).evidence[field]=attack;
  const html=renderReport(copy);
  assert(html.includes(escape(attack)));
  assert(!html.includes(attack));
  assert(!/<(?:script|img)\b/i.test(html));
  for(const tag of html.match(/<[^>]+>/g)||[])assert(!/\son[a-z]+\s*=|\b(?:src|href|action)\s*=/i.test(tag));
}
let rejections=0;
const deny=mutate=>{const copy=structuredClone(report);mutate(copy.checks.at(-1).evidence);
  assert.throws(()=>renderReport(copy),/VIEWER_IDS_SCOPE/);rejections++;};
for(const flag of flags){deny(e=>{e[flag]=false;});deny(e=>{delete e[flag];});}
deny(e=>{e.mode='PRODUCTION';});deny(e=>{e.schema='unrecognized';});
deny(e=>{e.captures=2;});deny(e=>{e.finalCursors.NOC_DIRECT='3';});
deny(e=>{e.finalCursors.BMS_LOCAL=2;});deny(e=>{e.finalCursors=null;});
console.log('PASS independent synthetic IDS renderer guards: both new free-text fields escaped, '+rejections+' missing/false/scope/cursor inputs rejected, and original historical report remains supported without an IDS claim.');
console.log('SCOPE: rendering validation only; no new product, browser, cluster or hardware acceptance.');
