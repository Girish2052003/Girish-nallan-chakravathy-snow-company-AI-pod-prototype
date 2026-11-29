'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),ledger=require('../docs/architecture-status-v4.json'),previous=require('../docs/coverage.json');
const expected=[...Array.from({length:20},(_,i)=>'R'+String(i+1).padStart(2,'0')),...Array.from({length:16},(_,i)=>'C'+String(i+1).padStart(2,'0'))];
assert.deepEqual(ledger.requirements.map(r=>r.id),expected);
assert.deepEqual(previous.requirements.map(r=>r.id),expected.slice(0,20));
for(const r of ledger.requirements){
  assert.ok(ledger.definitions[r.status]&&r.remaining&&r.owner&&r.fieldAccepted===false,r.id);
  assert.ok(r.implementation.length&&r.checks.length,r.id);
  for(const file of [...r.implementation,...r.checks])assert.ok(fs.statSync(path.join(root,file)).isFile(),r.id+' '+file);
}
const c=fs.readFileSync(path.join(root,'docs/company-coverage.md'),'utf8');
for(const id of expected.slice(20))assert.ok(c.includes('| '+id+' |'),id);
console.log('PASS V4 audit resolves all 36 established R/C requirements, implementation and check paths, scope, residual obligation and owner; no field acceptance claimed.');
