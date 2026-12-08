'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {createRequire}=require('node:module');
const contract=require('../verification/snow-v63-contracts');
const result=contract.run();
console.log('PASS actual transition implementation: '+JSON.stringify(result));
// Compile a single explicit mutation of the actual tracked model in memory.
// This never edits the checkout and never opens a device/cluster connection.
const filename=require.resolve('../runtime/snow-v6/model'),source=fs.readFileSync(filename,'utf8');
function mutant(from,to){
  assert.equal(source.split(from).length,2,'Each negative control changes exactly one runtime expression');
  const module={exports:{}};
  const compile=vm.runInThisContext('(function(require,module,exports){\n'+source.replace(from,to)+'\n})',
    {filename:filename+'.contract-mutant'});
  compile(createRequire(filename),module,module.exports);return module.exports;
}
const controls=[
  ['reversed priority','a.priority-b.priority||a.id-b.id','b.priority-a.priority||b.id-a.id',
    m=>contract.shedding(m,{profile:'XS',fault:'feed',available:false,quality:'SIMULATED',current:25.61,priorities:[3,2,1],mask:7,age:10}),/C-SHED-ORDER/],
  ['unrelated recovery','const recoverable=new Set(s.feedShed||[]);','const recoverable=new Set(s.shed);',
    m=>contract.recovery(m,{priorCycles:0,futureCycles:1}),/C-NO-UNRELATED-RECOVERY/],
  ['missing server stop','!s.intakeBlockedHold&&','',
    m=>contract.intake(m,{pressure:150,quality:'SIMULATED'}),/C-D33-STOP/],
  ['missing energized stability','if(s.profile===\'XS\'&&s.feeds===2&&s.feedLostAt!==null)s.bothAt=s.now;',
    'if(false)s.bothAt=s.now;',m=>contract.gridRecovery(m,{lossAt:2,returnAt:302}),/C-ENERGIZED-RETURN/]
];
for(const [name,from,to,check,error] of controls){
  assert.throws(()=>check(mutant(from,to)),error);console.log('PASS negative control rejects actual implementation mutation: '+name);
}
console.log('LIMIT: bounded executable source contracts, not an unbounded formal refinement proof or authorized hardware acceptance');
