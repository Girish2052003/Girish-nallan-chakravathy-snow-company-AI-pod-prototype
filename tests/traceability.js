'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const rows=require('../docs/coverage.json').requirements;
const schema=require('../schemas/telemetry-1.0.json');
const {PODS,devicesFor}=require('../runtime/devices');
assert.deepEqual(rows.map(row=>row.id),Array.from({length:20},(_,i)=>'R'+String(i+1).padStart(2,'0')));
for(const row of rows){
  for(const key of ['owner','evidence_scope','open_obligation','gate','status','requirement']) assert.ok(row[key],row.id+' lacks '+key);
  for(const file of [...row.implementation,...row.checks]) assert.ok(fs.statSync(path.join(root,file)).isFile(),file);
  assert.ok(row.sources.length && (row.id==='R20'||row.checks.length));
}
assert.deepEqual(schema.properties.pod_id.enum,PODS.map(p=>p.id));
assert.equal(PODS.reduce((sum,p)=>sum+devicesFor(p.id).length,0),134);
for(const filename of ['README.md','PLAN.md','AGENTS.md','docs/progress.md',...fs.readdirSync(path.join(root,'docs')).filter(s=>s.endsWith('.md')).map(s=>'docs/'+s)]) {
  const location=path.join(root,filename);
  const content=fs.readFileSync(location,'utf8');
  for(const match of content.matchAll(/\[[^\]]*\]\(([^ )]+)\)/g)){
    const link=match[1].split('#')[0];
    if(link && !/^[a-z]+:/i.test(link)) assert.ok(fs.existsSync(path.resolve(path.dirname(location),link)),filename+' links to '+link);
  }
}
console.log('PASS All 20 requirement records name owners, evidence scopes, files and open field obligations; links and 134 profile bindings verified.');
