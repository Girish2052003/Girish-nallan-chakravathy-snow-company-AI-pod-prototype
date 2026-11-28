'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const {requirements: rows, request_clauses: clauses}=require('../docs/coverage.json');
const schema=require('../schemas/telemetry-1.0.json');
const {PODS,devicesFor}=require('../runtime/devices');
assert.deepEqual(rows.map(row=>row.id),Array.from({length:20},(_,i)=>'R'+String(i+1).padStart(2,'0')));
for(const row of rows){
  for(const key of ['owner','evidence_scope','open_obligation','gate','status','requirement']) assert.ok(row[key],row.id+' lacks '+key);
  for(const file of [...row.implementation,...row.checks]) assert.ok(fs.statSync(path.join(root,file)).isFile(),file);
  assert.ok(row.sources.length && (row.id==='R20'||row.checks.length));
}
const sourceText=fs.readFileSync(path.join(root,'docs/source-register.md'),'utf8');
const reviewedSources=new Set([...sourceText.matchAll(/^\| ([SH]\d+) \|/gm)].map(match=>match[1]));
for(const row of rows){
  for(const id of row.sources) assert.ok(reviewedSources.has(id),row.id+' has unknown source '+id);
  assert.match(row.owner,/^A(?:[0-9]|10|11)$/);
}
assert.deepEqual(clauses.map(c=>c.id),Array.from({length:12},(_,i)=>'U'+String(i+1).padStart(2,'0')));
const requirements=new Set(rows.map(row=>row.id));
for(const c of clauses){
  for(const field of ['wording','acceptance','boundary']) assert.ok(c[field]?.trim(),c.id+' lacks '+field);
  assert.ok(c.requirements.length>0,c.id+' has no requirement');
  for(const id of c.requirements) assert.ok(requirements.has(id),c.id+' links to unknown '+id);
}
assert.deepEqual(new Set(clauses.flatMap(c=>c.requirements)),requirements);
// Dependencies refer to completed ticket deliverables, not other agents' continuing roles.
const handoff=fs.readFileSync(path.join(root,'docs/progress.md'),'utf8');
const tickets=new Map();
for(const line of handoff.split('\n').filter(line=>/^\| T\d/.test(line))){
  const [ticket,,owner,prerequisites,scope,reviewer]=line.slice(1,-1).split('|').map(cell=>cell.trim());
  assert.ok(!tickets.has(ticket) && owner && scope && reviewer,'Incomplete or duplicate ticket '+ticket);
  tickets.set(ticket,prerequisites==='—'?[]:prerequisites.split(', '));
}
assert.ok(tickets.size>0,'Agent work queue is empty');
const completed=new Set();
function visit(ticket,path){
  if(completed.has(ticket)) return;
  assert.ok(tickets.has(ticket),'Unknown dependency '+ticket);
  assert.ok(!path.includes(ticket),'Cyclic agent dependencies: '+[...path,ticket].join(' -> '));
  for(const dependency of tickets.get(ticket)) visit(dependency,[...path,ticket]);
  completed.add(ticket);
}
for(const ticket of tickets.keys()) visit(ticket,[]);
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
console.log('PASS All 12 original request clauses resolve to the 20 requirements. Each requirement names owners, evidence scopes, files and open field obligations; links and 134 profile bindings verified.');
