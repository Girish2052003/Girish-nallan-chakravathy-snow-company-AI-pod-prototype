'use strict';
// Mapping consistency only. This test never proves runtime behavior or field acceptance.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const matrix=require('../docs/snow-v62-requirements.json');
const sources=require('../docs/snow-v62-source-register.json');
const catalog=require('../runtime/snow-v6/alarm-source-catalog.json');
const {SUITES}=require('../scripts/verify-snow-v62');
const {BUNDLED}=require('../scripts/render-snow-v62-evidence');
const ids=new Set(matrix.requirements.map(r=>r.id));
assert.equal(ids.size,matrix.requirements.length);assert.equal(ids.size,172);
assert.equal(matrix.counts.timChecks,9);assert.equal(matrix.counts.alarmPredicates,43);
assert.equal(matrix.counts.additionalPublicItems,55);
assert(matrix.requirements.find(r=>r.id==='W35').tests.includes('tests/snow-v63-intrusion.js'));
assert.deepEqual(matrix.requirements.slice(0,9).map(r=>r.id),Array.from({length:9},(_,i)=>'T0'+(i+1)));
assert.equal(sources.manual.articles.length,121);assert.equal(sources.blogCensus.length,10);
assert.equal(new Set(sources.manual.articles.map(r=>r.id)).size,121);
for(const a of sources.manual.articles){assert.equal(a.read,true);assert(a.classification);for(const id of a.requirementIds)assert(ids.has(id));}
for(const row of sources.requirements)assert(ids.has(row.id));
for(const row of [...catalog.rules,...catalog.supplemental]){
  const mapped=matrix.requirements.find(r=>r.id==='ALARM-'+row.id);assert(mapped);
  assert.deepEqual(JSON.parse(mapped.exactRequirement),row.clauses);
  assert.equal(mapped.applicableProfile,row.profiles.join(','));
}
const allowedTests=new Set([...SUITES.map(s=>'tests/'+s+'.js'),...BUNDLED,'tests/browser.js','tests/investor-browser.py','tests/snow-v62-viewer-browser.js']);
for(const r of matrix.requirements){
  for(const field of ['exactRequirement','applicableProfile','classification','positiveTest','negativeTest','verificationLevel','verifiedScope','remainingGap'])assert(typeof r[field]==='string'&&r[field].length>0,r.id+' '+field);
  assert(Array.isArray(r.source)&&r.source.length);assert(Array.isArray(r.implementation)&&r.implementation.length);
  assert.equal(r.fieldAccepted,false,r.id+' field acceptance cannot come from a fixture');
  assert(!['verified in an isolated cluster','verified on authorized hardware'].includes(r.verificationLevel));
  for(const f of [...r.implementation,...r.tests])assert(fs.statSync(path.join(root,f)).isFile(),r.id+' missing '+f);
  for(const f of r.tests)assert(allowedTests.has(f),r.id+' test missing from verifier '+f);
  assert.equal(r.actualResult.status,'RESOLVE_FROM_RAW_VERIFICATION_MANIFEST');
}
assert.equal(require('../docs/architecture-status-v5.json').requirements.filter(r=>r.fieldAccepted).length,0);
for(const f of ['docs/snow-v62.md','docs/snow-v62-field-gates.md','docs/snow-v62-work-log.md'])assert(fs.statSync(path.join(root,f)).isFile());
assert.equal(SUITES.length,42);
console.log('PASS mapping consistency only: 172 rows, 9 Tim checks, 55 additional public items, 43 alarm predicates, 36 preserved V5 rows, 121 manual articles, 10 Harvest articles; no field flags promoted');
