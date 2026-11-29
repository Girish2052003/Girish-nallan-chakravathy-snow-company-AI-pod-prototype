'use strict';
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const suites=['run.js','scheduling.js','integration-model.js','network.js','exposure.js','hazards.test.js','warnings.test.js','points.test.js','modbus.js',
  'dispatch.js','edge.test.js','service.test.js','mtls.js','edge-process.test.js','../verification/ownership.js','traceability.js','company.js','company-ui.js'];
let failed=0;
for(const name of suites){
  console.log('\n--- '+name+' ---');
  const r=spawnSync(process.execPath,[path.join(__dirname,name)],{stdio:'inherit',timeout:120000});
  if(r.status!==0){failed++;console.error(name+': '+(r.error?.message||r.signal||'exit '+r.status));}
}
console.log('\n'+(suites.length-failed)+' / '+suites.length+' offline verification suites passed. Browser acceptance is a separate run.');
process.exitCode=failed?1:0;
