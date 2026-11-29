'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),root=path.resolve(__dirname,'..'),old=require('../docs/architecture-status-v4.json'),ledger=require('../docs/architecture-status-v5.json');
assert.equal(ledger.requirements.length,36);assert.deepEqual(ledger.requirements.map(r=>r.id),old.requirements.map(r=>r.id));
const targets=old.requirements.filter(r=>r.status!=='prototype-exercised').map(r=>r.id);
assert.equal(targets.length,18);assert.deepEqual(ledger.requirements.filter(r=>r.v5Increment.status==='local-software-increment-exercised').map(r=>r.id),targets);
for(const r of ledger.requirements){const prior=old.requirements.find(x=>x.id===r.id);assert.equal(r.v4Status,prior.status);assert.equal(r.status,prior.status);assert.equal(r.fieldAccepted,false);assert.ok(r.remaining&&r.owner&&r.v5Increment.observable,r.id);for(const p of [...r.v5Increment.implementation,...r.v5Increment.checks])assert.ok(fs.statSync(path.join(root,p)).isFile(),r.id+' '+p);}
assert.equal(ledger.requirements.find(r=>r.id==='R20').status,'external-blocked');
console.log('PASS V5 ledger maps all 36 original requirements and executable increments for all 18 previous yellow/grey items; preserves residual scope and no field acceptance.');
