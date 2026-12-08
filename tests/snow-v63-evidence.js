'use strict';
// Clearly synthetic, short-lived fixtures for the reporting guard only. No test
// here is Snow acceptance, a browser run, a cluster run or a field result.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {combine,validate,EXPECTED,BUNDLED,PLACEHOLDER,REQUIRED_CLUSTER_EVIDENCE,sha,pretty}=require('../scripts/snow-v63-combine-acceptance');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'snow-combine-SYNTHETIC-'));
let serial=0;
function fixture(){
  const dir=path.join(root,String(++serial)),software=path.join(dir,'software'),cluster=path.join(dir,'cluster');
  fs.mkdirSync(software,{recursive:true});fs.mkdirSync(cluster,{recursive:true});
  const write=(where,name,value)=>{const file=path.join(where,name);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,typeof value==='string'?value:pretty(value));};
  const commit='a'.repeat(40),tree='b'.repeat(40),when='2000-01-01T00:00:00.000Z',sourceHashes={};
  const results=EXPECTED.map(e=>{
    const raw=JSON.stringify({command:e.command,cwd:'/SYNTHETIC-NOT-EXECUTED',startedAt:when})+'\nSYNTHETIC GUARD TEST ONLY — NO COMMAND WAS EXECUTED\n';
    write(software,e.log,raw);
    const test=e.command.find(s=>s.startsWith('tests/'));if(test)sourceHashes[test]=sha('synthetic source '+test);
    return {...e,status:'PASSED',exitCode:0,signal:null,timedOut:false,spawnError:null,blockedReason:null,sha256:sha(raw)};
  });
  for(const test of BUNDLED)sourceHashes[test]=sha('synthetic source '+test);
  const rows=Array.from({length:172},(_,i)=>({id:i<9?'T'+String(i+1).padStart(2,'0'):i===11?'W35':'SYNTHETIC-'+i,
    source:['SYNTHETIC_NOT_AN_ACTUAL_REQUIREMENT'],exactRequirement:'Synthetic guard input '+i,applicableProfile:'TEST ONLY',
    classification:i<9?'EXPLICIT_TIM_CHECK':'TEST_FIXTURE',implementation:['synthetic.js'],positiveTest:'Synthetic only',negativeTest:'Synthetic only',
    tests:i>=168?[]:i===8?['tests/snow-v62-deployment.js']:i===9?['tests/snow-v62-viewer-browser.js']:i===10?[BUNDLED[0]]:i===11?['tests/snow-v63-intrusion.js']:['tests/all.js'],
    verificationLevel:i===8?'still open':'verified in simulation',verifiedScope:'SYNTHETIC GUARD TEST ONLY',remainingGap:'No actual acceptance',
    fieldAccepted:false,actualResult:structuredClone(PLACEHOLDER)}));
  const base={schema:'SYNTHETIC_GUARD_INPUT',sourceRegister:'docs/sources.json',wordingPolicy:'Synthetic only',evidenceRule:'Synthetic only',counts:{totalRows:172},requirements:rows};
  sourceHashes['docs/snow-v62-requirements.json']=sha(pretty(base));
  const census=pretty({syntheticOnly:true});write(software,'source-census.json',census);sourceHashes[base.sourceRegister]=sha(census);
  const byTest=new Map(results.map(r=>[r.command.find(s=>s.startsWith('tests/')),r]));
  for(const row of rows){row.actualResult={status:row.tests.length?'LOCAL_CHECKS_PASSED':'NO_EXECUTABLE_CHECK_APPLICABLE',checks:row.tests.map(test=>{
    const direct=byTest.get(test),r=direct||byTest.get('tests/all.js');return {test,sourceSha256:sourceHashes[test],status:'PASSED',command:r.command,exitCode:0,log:r.log,logSha256:r.sha256,scope:direct?'DIRECT_ENTRYPOINT':'NAMED_SUITE_IN_TESTS_ALL_JS'};
  }),sourceCommit:commit,sourceTree:tree,cleanCheckout:true,completedAt:when,scope:'SYNTHETIC GUARD TEST ONLY'};}
  const counts={PASSED:EXPECTED.length,FAILED:0,BLOCKED:0};
  base.verification={commit,tree,cleanCheckout:true,completedAt:when,rawManifest:'manifest.json',sourceMappingSha256:sourceHashes['docs/snow-v62-requirements.json'],counts};
  write(software,'source-to-test-matrix.json',base);
  const manifest={schema:'snow-v62-verification-1',commit,tree,cwd:'/SYNTHETIC-NOT-EXECUTED',completedAt:when,
    cleanCheckout:true,gitStatus:'',gitStatusAfter:'',sourceUnchanged:true,sourceChanges:[],sourceHashes,counts,results};
  const ci={schema:'snow-v62-isolated-ci-1',status:'PASSED',exitCode:0,commandExitCode:0,clusterAcceptance:'PASSED',
    sourceUnchanged:true,sourceChanges:[],completedAt:when,commit,tree,context:'kind-snow-v62-ci',githubRunId:'1',githubRunAttempt:'1',
    hardware:'NOT_ATTEMPTED',production:'NOT_AUTHORIZED',files:{}};
  const clusterWrite=(name,value)=>{write(cluster,name,value);ci.files[name]=sha(fs.readFileSync(path.join(cluster,name)));};
  const script='SYNTHETIC_SCRIPT_NOT_EXECUTED\n',fixture='SYNTHETIC_MANIFEST_NOT_EXECUTED\n';
  sourceHashes['deploy/snow-v62/check-cluster.sh']=sha(script);sourceHashes['deploy/snow-v62/fixture.json']=sha(fixture);
  clusterWrite('acceptance/check-cluster.sh',script);clusterWrite('acceptance/fixture-manifest.json',fixture);
  clusterWrite('source.json',{commit,tree,cleanCheckout:true,sourceHashes});
  clusterWrite('acceptance/result.json',{scope:'ISOLATED_CLUSTER_FIXTURE',status:'PASSED',exitCode:0,context:ci.context,secretFilesCopied:false,hardware:'NOT_ATTEMPTED',production:'NOT_AUTHORIZED'});
  clusterWrite('cluster-resources.json',{items:[{kind:'Node',metadata:{name:'SYNTHETIC-NODE-NOT-EXECUTED'}}]});
  clusterWrite('fixture-image.json',{syntheticOnly:true});
  clusterWrite('acceptance/run.log',[
    'SYNTHETIC GUARD TEST ONLY — NONE OF THESE CHECKPOINTS WAS EXECUTED',
    'PASS one XS and one NOC: actual signed reporting and actual synthetic CPU work',
    'PASS replacement NOC retained exact projection and owner reservations while the source remained unreachable',
    'PASS second P40 CPU execution after exclusive source release; pinned ownership remains at XS',
    'PASS replaced edge preserves telemetry origin/ash; new CPU boot remains fenced from old ownership'].join('\n')+'\n');
  for(const name of REQUIRED_CLUSTER_EVIDENCE)if(!ci.files[name])
    clusterWrite(name,'SYNTHETIC REPORTING-GUARD FILE ONLY — NO COMMAND WAS EXECUTED\n');
  write(software,'manifest.json',manifest);write(cluster,'ci-result.json',ci);
  return {options:{softwareDirectory:software,clusterDirectory:cluster,outputDirectory:path.join(dir,'output'),softwareJobId:'2',clusterJobId:'3',softwareArtifactId:'4',clusterArtifactId:'5'},
    manifest,base,ci,write,software,cluster};
}
try{
  const f=fixture(),result=combine(f.options),out=JSON.parse(fs.readFileSync(path.join(f.options.outputDirectory,'source-to-test-matrix.json')));
  assert.equal(result.rows,172);assert.equal(out.requirements.length,172);
  assert(out.requirements.every(r=>r.fieldAccepted===false));assert.equal(out.requirements.find(r=>r.id==='T09').verificationLevel,'verified in an isolated cluster');
  for(let i=0;i<172;i++)for(const key of ['source','exactRequirement','applicableProfile','classification','implementation','positiveTest','negativeTest','tests'])assert.deepEqual(out.requirements[i][key],f.base.requirements[i][key]);
  assert.equal(out.softwareVerification.rawManifest,'software/manifest.json');
  assert.deepEqual(fs.readFileSync(path.join(f.options.outputDirectory,out.softwareVerification.rawManifest)),fs.readFileSync(path.join(f.software,'manifest.json')));
  assert.deepEqual(fs.readFileSync(path.join(f.options.outputDirectory,'software/source-to-test-matrix.json')),fs.readFileSync(path.join(f.software,'source-to-test-matrix.json')));
  console.log('PASS synthetic reporting fixture preserves all172 mappings and every fieldAccepted=false; this is not Snow acceptance');
  console.log('PASS embedded software-manifest pointer resolves; original software matrix is copied byte-for-byte');
  const cases=[
    ['failed command',f=>{f.manifest.counts={PASSED:EXPECTED.length-1,FAILED:1,BLOCKED:0};f.write(f.software,'manifest.json',f.manifest);}],
    ['blocked browser',f=>{f.manifest.counts={PASSED:EXPECTED.length-1,FAILED:0,BLOCKED:1};f.write(f.software,'manifest.json',f.manifest);}],
    ['missing browser',f=>{f.manifest.results.pop();f.write(f.software,'manifest.json',f.manifest);}],
    ['software log hash',f=>fs.appendFileSync(path.join(f.software,'all.log'),'tampered')],
    ['dirty source',f=>{f.manifest.sourceUnchanged=false;f.write(f.software,'manifest.json',f.manifest);}],
    ['different commit',f=>{f.ci.commit='c'.repeat(40);f.write(f.cluster,'ci-result.json',f.ci);}],
    ['different tree',f=>{f.ci.tree='c'.repeat(40);f.write(f.cluster,'ci-result.json',f.ci);}],
    ['failed cluster',f=>{f.ci.status='FAILED';f.write(f.cluster,'ci-result.json',f.ci);}],
    ['cluster file hash',f=>fs.appendFileSync(path.join(f.cluster,'acceptance/run.log'),'tampered')],
    ['missing cluster readback census',f=>{delete f.ci.files['acceptance/after-noc.json'];fs.unlinkSync(path.join(f.cluster,'acceptance/after-noc.json'));f.write(f.cluster,'ci-result.json',f.ci);}],
    ['missing output parent',f=>{f.options.outputDirectory=path.join(path.dirname(f.software),'absent-parent','output');}],
    ['symlink output inside input',f=>{const alias=path.join(path.dirname(f.software),'input-alias');fs.symlinkSync(f.software,alias,'dir');f.options.outputDirectory=path.join(alias,'new-report');}],
    ['field accepted',f=>{f.base.requirements[0].fieldAccepted=true;f.write(f.software,'source-to-test-matrix.json',f.base);}],
    ['missing requirement',f=>{f.base.requirements.pop();f.write(f.software,'source-to-test-matrix.json',f.base);}],
    ['missing independent IDS path check',f=>{f.base.requirements.find(r=>r.id==='W35').id='REMOVED-IDS';f.write(f.software,'source-to-test-matrix.json',f.base);}],
    ['wrong test mapping',f=>{f.base.requirements[0].actualResult.checks[0].test='tests/invented.js';f.write(f.software,'source-to-test-matrix.json',f.base);}],
    ['altered requirement wording',f=>{f.base.requirements[0].exactRequirement='tampered';f.write(f.software,'source-to-test-matrix.json',f.base);}]
  ];
  for(const [name,mutate] of cases){const f=fixture();mutate(f);assert.throws(()=>combine(f.options),undefined,name);assert(!fs.existsSync(f.options.outputDirectory));console.log('PASS refusal: '+name);}
  console.log('SYNTHETIC REPORTING-GUARD TESTS ONLY. All temporary input/output fixtures removed; no product acceptance result generated.');
}finally{fs.rmSync(root,{recursive:true,force:true});}
