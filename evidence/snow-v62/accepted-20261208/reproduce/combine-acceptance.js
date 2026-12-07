'use strict';
// Reporting only. This does not execute tests, inspect hardware or authenticate
// GitHub downloads. The caller supplies already downloaded/reviewed CI artifacts;
// their completed outcomes, immutable source identities and file hashes must agree.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const REPO='https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype';
const SUITES=['all','investor','architecture-v4','architecture-coverage-v4','device-bench-v5',
  'regional-tls-v5','compute-provider-v5','catalog-v5','energy-fleet-backup-v5','commissioning-v5',
  'governance-v5','fleet-load-v5','architecture-coverage-v5','fleet-ha-v5','workset-compute',
  'investor-fleet','investor-launcher','snow-v6','snow-v6-placement','snow-v61-recovery',
  'snow-v61-meters','snow-v61-advisories','snow-v62-identity','snow-v62-telemetry','snow-v62-alarms',
  'snow-v62-power','snow-v62-provenance','snow-v62-alarm-integration','snow-v62-workloads','snow-v62-sync',
  'snow-v62-meter-quantities','snow-v62-sensors','snow-v62-thermal','snow-v62-reporting','snow-v62-demo',
  'snow-v62-viewer','snow-v62-deployment','snow-v62-traceability'];
const BUNDLED=['run.js','scheduling.js','integration-model.js','network.js','exposure.js',
  'hazards.test.js','warnings.test.js','points.test.js','modbus.js','dispatch.js','edge.test.js',
  'service.test.js','mtls.js','edge-process.test.js','../verification/ownership.js',
  'traceability.js','company.js','company-ui.js'].map(x=>path.posix.normalize('tests/'+x));
const EXPECTED=[...SUITES.map(s=>({log:s+'.log',command:['node','tests/'+s+'.js']})),
  {log:'cluster-script-syntax.log',command:['bash','-n','deploy/snow-v61/check-cluster.sh']},
  {log:'v62-cluster-script-syntax.log',command:['bash','-n','deploy/snow-v62/check-cluster.sh']},
  {log:'browser.log',command:['node','tests/browser.js']},
  {log:'investor-browser.log',command:['python3','tests/investor-browser.py']},
  {log:'viewer-browser.log',command:['node','tests/snow-v62-viewer-browser.js']}];
const COLUMNS=['id','source','exactRequirement','applicableProfile','classification','implementation',
  'positiveTest','negativeTest','tests','actualResult','verificationLevel','verifiedScope','remainingGap','fieldAccepted'];
const REQUIRED_CLUSTER_EVIDENCE=['source.json','cluster-resources.json','fixture-image.json','base-image.json',
  'kind-node-image.json','kind.yaml','calico.yaml','downloads.sha256','setup-commands.log','setup.log',
  ...['result.json','run.log','commands.log','check-cluster.sh','check-cluster.sha256','fixture-manifest.json',
    'kubectl-client-version.json','kubectl-server-version.json','operator-node-version.txt','noc-runtime-versions.json',
    'xs.json','noc.json','cut-xs.json','local-ash.json','before-noc.json','after-noc.json','restored-noc.json',
    'restored-xs.json','second-site.json','destination.json','moved.json','old-xs.json','new-xs.json',
    'final-resources.json','final-resources.txt'].map(name=>'acceptance/'+name)];
const PLACEHOLDER={status:'RESOLVE_FROM_RAW_VERIFICATION_MANIFEST',
  rule:'A named test passes only if its current recorded command exits zero. Structural mapping is not behavioral proof.'};
const HASH=/^[a-f0-9]{64}$/,GIT=/^[a-f0-9]{40}$/;
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const json=bytes=>JSON.parse(bytes.toString('utf8'));
const pretty=value=>JSON.stringify(value,null,2)+'\n';
const requireThat=(value,why)=>{if(!value)throw Error(why);};
function file(root,name){
  requireThat(typeof name==='string' && !path.isAbsolute(name) && path.posix.normalize(name)===name &&
    !name.split('/').includes('..') && !name.includes('\\'),'UNSAFE_EVIDENCE_PATH');
  const p=path.join(root,name),stat=fs.lstatSync(p);
  requireThat(stat.isFile()&&!stat.isSymbolicLink(),'REGULAR_EVIDENCE_FILE_REQUIRED');
  requireThat(fs.realpathSync(p).startsWith(fs.realpathSync(root)+path.sep),'EVIDENCE_PATH_ESCAPE');
  return fs.readFileSync(p);
}
function id(value){requireThat(/^[1-9][0-9]*$/.test(String(value)),'GITHUB_EVIDENCE_ID');return String(value);}
function validate(options){
  const software=fs.realpathSync(options.softwareDirectory),cluster=fs.realpathSync(options.clusterDirectory);
  const rawManifest=file(software,'manifest.json'),m=json(rawManifest),rawMatrix=file(software,'source-to-test-matrix.json'),base=json(rawMatrix);
  requireThat(m.schema==='snow-v62-verification-1'&&GIT.test(m.commit)&&GIT.test(m.tree)&&m.completedAt,'SOFTWARE_MANIFEST');
  requireThat(m.cleanCheckout===true&&m.gitStatus===''&&m.gitStatusAfter===''&&m.sourceUnchanged===true&&
    Array.isArray(m.sourceChanges)&&m.sourceChanges.length===0,'SOFTWARE_SOURCE_NOT_CLEAN');
  assert.deepEqual(m.counts,{PASSED:43,FAILED:0,BLOCKED:0},'ALL_43_COMMANDS_MUST_PASS');
  requireThat(Array.isArray(m.results)&&m.results.length===43&&new Set(m.results.map(r=>r.log)).size===43,'EXACT_COMMAND_CENSUS');
  requireThat(m.sourceHashes&&Object.keys(m.sourceHashes).length>0&&Object.values(m.sourceHashes).every(h=>HASH.test(h)),'SOURCE_HASHES');
  const byLog=new Map(m.results.map(r=>[r.log,r])),byTest=new Map();
  for(const expected of EXPECTED){
    const r=byLog.get(expected.log);requireThat(r&&Array.isArray(r.command),'EXPECTED_COMMAND_MISSING');
    assert.deepEqual([path.basename(r.command[0]),...r.command.slice(1)],expected.command,'COMMAND_DOES_NOT_MATCH_ENTRYPOINT');
    requireThat(r.status==='PASSED'&&r.exitCode===0&&r.signal===null&&r.timedOut===false&&r.spawnError===null&&r.blockedReason===null,'COMMAND_NOT_PASSED');
    const raw=file(software,r.log);requireThat(HASH.test(r.sha256)&&sha(raw)===r.sha256,'SOFTWARE_LOG_HASH');
    const header=json(raw.toString('utf8').split('\n')[0]);assert.deepEqual(header.command,r.command,'RAW_LOG_COMMAND_MISMATCH');
    requireThat(header.cwd===m.cwd&&header.startedAt,'RAW_LOG_PROVENANCE');
    const test=r.command.find(a=>/^tests\/.+\.(js|py)$/.test(a));if(test)byTest.set(test,r);
  }
  const rawCi=file(cluster,'ci-result.json'),c=json(rawCi),source=json(file(cluster,'source.json'));
  requireThat(c.schema==='snow-v62-isolated-ci-1'&&c.status==='PASSED'&&c.exitCode===0&&c.commandExitCode===0&&
    c.clusterAcceptance==='PASSED'&&c.sourceUnchanged===true&&Array.isArray(c.sourceChanges)&&c.sourceChanges.length===0&&c.completedAt,'CLUSTER_NOT_PASSED');
  requireThat(source.cleanCheckout===true&&c.commit===m.commit&&c.tree===m.tree&&
    source.commit===m.commit&&source.tree===m.tree,'JOBS_MUST_TEST_SAME_CLEAN_COMMIT_AND_TREE');
  assert.deepEqual(source.sourceHashes,m.sourceHashes,'JOBS_SOURCE_HASHES_DIFFER');
  requireThat(c.files&&Object.keys(c.files).length>0,'CLUSTER_HASH_CENSUS');
  for(const [name,hash] of Object.entries(c.files))requireThat(HASH.test(hash)&&sha(file(cluster,name))===hash,'CLUSTER_FILE_HASH: '+name);
  for(const name of REQUIRED_CLUSTER_EVIDENCE)requireThat(c.files[name],'REQUIRED_CLUSTER_EVIDENCE_MISSING: '+name);
  requireThat(c.files['acceptance/check-cluster.sh']===m.sourceHashes['deploy/snow-v62/check-cluster.sh']&&
    c.files['acceptance/fixture-manifest.json']===m.sourceHashes['deploy/snow-v62/fixture.json'],'CLUSTER_SCRIPT_OR_FIXTURE_DIFFERS_FROM_TESTED_TREE');
  const acceptance=json(file(cluster,'acceptance/result.json'));
  requireThat(acceptance.scope==='ISOLATED_CLUSTER_FIXTURE'&&acceptance.status==='PASSED'&&acceptance.exitCode===0&&
    acceptance.context===c.context&&c.context==='kind-snow-v62-ci'&&acceptance.secretFilesCopied===false,'CLUSTER_ACCEPTANCE');
  requireThat(c.hardware==='NOT_ATTEMPTED'&&acceptance.hardware==='NOT_ATTEMPTED'&&
    c.production==='NOT_AUTHORIZED'&&acceptance.production==='NOT_AUTHORIZED','PHYSICAL_OR_PRODUCTION_SCOPE_CHANGED');
  const nodes=json(file(cluster,'cluster-resources.json')).items.filter(x=>x.kind==='Node');
  requireThat(nodes.length===1,'EXPECTED_ONE_NODE_FIXTURE_SCOPE');
  const runLog=file(cluster,'acceptance/run.log').toString('utf8');
  for(const marker of ['PASS one XS and one NOC: actual signed reporting and actual synthetic CPU work',
    'PASS replacement NOC retained exact projection and owner reservations while the source remained unreachable',
    'PASS second P40 CPU execution after exclusive source release; pinned ownership remains at XS',
    'PASS replaced edge preserves telemetry origin/ash; new CPU boot remains fenced from old ownership'])
    requireThat(runLog.split('\n').includes(marker),'CLUSTER_CHECKPOINT_MISSING');
  requireThat(base.requirements?.length===171&&base.counts.totalRows===171&&new Set(base.requirements.map(r=>r.id)).size===171,'COMPLETE_171_ROW_MATRIX_REQUIRED');
  requireThat(base.verification.commit===m.commit&&base.verification.tree===m.tree&&base.verification.cleanCheckout===true&&
    base.verification.completedAt===m.completedAt&&base.verification.sourceMappingSha256===m.sourceHashes['docs/snow-v62-requirements.json'],'BASE_MATRIX_PROVENANCE');
  assert.deepEqual(base.verification.counts,m.counts,'BASE_MATRIX_COUNTS');
  for(let n=1;n<=9;n++)requireThat(base.requirements.some(r=>r.id==='T'+String(n).padStart(2,'0')),'TIM_CHECK_MISSING');
  for(const row of base.requirements){
    for(const k of COLUMNS)requireThat(Object.hasOwn(row,k),'ROW_FIELD_MISSING: '+row.id+'/'+k);
    requireThat(row.fieldAccepted===false&&Array.isArray(row.tests)&&Array.isArray(row.actualResult.checks)&&
      row.actualResult.checks.length===row.tests.length,'ROW_FIELD_ACCEPTANCE_OR_CENSUS');
    requireThat(row.actualResult.sourceCommit===m.commit&&row.actualResult.sourceTree===m.tree&&
      row.actualResult.cleanCheckout===true&&row.actualResult.completedAt===m.completedAt,'ROW_RESULT_PROVENANCE');
    const expectedStatus=!row.tests.length?'NO_EXECUTABLE_CHECK_APPLICABLE':
      row.verificationLevel==='documented and traced'?'MAPPING_CHECK_PASSED':'LOCAL_CHECKS_PASSED';
    requireThat(row.actualResult.status===expectedStatus,'ROW_RESULT_STATUS');
    row.tests.forEach((test,i)=>{
      const direct=byTest.get(test),r=direct||BUNDLED.includes(test)&&byTest.get('tests/all.js'),check=row.actualResult.checks[i];
      requireThat(r&&check.test===test&&HASH.test(m.sourceHashes[test]),'UNMAPPED_TEST');
      assert.deepEqual(check,{test,sourceSha256:m.sourceHashes[test],status:'PASSED',command:r.command,
        exitCode:0,log:r.log,logSha256:r.sha256,scope:direct?'DIRECT_ENTRYPOINT':'NAMED_SUITE_IN_TESTS_ALL_JS'},'ROW_TEST_DOES_NOT_MATCH_RAW_RESULT');
    });
  }
  // The passing resolver only replaces actualResult and adds verification. Undo
  // those operations and require the precise original source-mapping bytes.
  const reconstructed=structuredClone(base);delete reconstructed.verification;
  for(const row of reconstructed.requirements)row.actualResult=structuredClone(PLACEHOLDER);
  requireThat(sha(pretty(reconstructed))===m.sourceHashes['docs/snow-v62-requirements.json'],'BASE_REQUIREMENTS_DIFFER_FROM_TESTED_MAPPING');
  const census=file(software,'source-census.json');requireThat(sha(census)===m.sourceHashes[base.sourceRegister],'SOURCE_CENSUS_HASH');
  const run=id(c.githubRunId),runAttempt=id(c.githubRunAttempt);
  const links={run:REPO+'/actions/runs/'+run+'/attempts/'+runAttempt,
    softwareJob:REPO+'/actions/runs/'+run+'/job/'+id(options.softwareJobId),
    clusterJob:REPO+'/actions/runs/'+run+'/job/'+id(options.clusterJobId),
    softwareArtifact:REPO+'/actions/runs/'+run+'/artifacts/'+id(options.softwareArtifactId),
    clusterArtifact:REPO+'/actions/runs/'+run+'/artifacts/'+id(options.clusterArtifactId),
    testedCommit:REPO+'/commit/'+m.commit,testedTree:REPO+'/tree/'+m.commit};
  return {software,cluster,m,c,base,links,rawManifest,rawMatrix,rawCi,census};
}
function combine(options){
  const v=validate(options),requested=path.resolve(options.outputDirectory);
  requireThat(path.isAbsolute(options.outputDirectory)&&!fs.existsSync(requested),'NEW_EXTERNAL_OUTPUT_REQUIRED');
  const parent=path.dirname(requested);
  requireThat(fs.existsSync(parent)&&fs.statSync(parent).isDirectory(),'EXISTING_OUTPUT_PARENT_REQUIRED');
  const out=path.join(fs.realpathSync(parent),path.basename(requested));
  requireThat(!fs.existsSync(out)&&
    ![v.software,v.cluster].some(p=>out===p||out.startsWith(p+path.sep)),'NEW_EXTERNAL_OUTPUT_REQUIRED');
  const matrix=structuredClone(v.base),scope='One disposable kind node with Calico NetworkPolicy, separate XS/NOC/P40 pods and durable PVCs; pinned fixture image built and loaded; signed outbound reporting, actual synthetic CPU work, enforced transport cut, NOC replacement while source unreachable, durable reconnect, exclusive portable-job transfer and cold-edge ownership denial. No GPU, physical equipment, real carrier, multi-host failure, tenant checkpoint restoration or previous-owner recovery is certified.';
  const clusterProof={status:'PASSED',verificationLevel:'verified in an isolated cluster',scope,
    commit:v.m.commit,tree:v.m.tree,completedAt:v.c.completedAt,links:v.links,
    result:'cluster/acceptance/result.json',manifest:'cluster/ci-result.json',log:'cluster/acceptance/run.log'};
  for(const row of matrix.requirements){
    for(const check of row.actualResult.checks)check.log='software/'+check.log;
    if(row.actualResult.checks.some(c=>['tests/browser.js','tests/investor-browser.py','tests/snow-v62-viewer-browser.js'].includes(c.test)))
      row.verifiedScope+=' Current Chromium runs verify only the fixture rendering/layout assertions named in their logs; no operator approval, accessibility audit or hardware certification is implied.';
    if(row.id==='T09'){
      row.softwareDisposition={verificationLevel:row.verificationLevel,verifiedScope:row.verifiedScope,actualStatus:row.actualResult.status};
      row.verificationLevel='verified in an isolated cluster';row.verifiedScope=scope;
      row.actualResult.softwareStatus=row.actualResult.status;row.actualResult.status='SOFTWARE_AND_ISOLATED_CLUSTER_FIXTURE_PASSED';
      row.actualResult.cluster=clusterProof;row.actualResult.scope=scope+' Original field acceptance remains false.';
      row.remainingGap+=' Current matched-tree acceptance retains all of those field limitations. Cold-edge telemetry recovery does not release a previous CPU owner; multi-host resilience, production storage/PKI/operations, physical plant and GPU or tenant-checkpoint execution remain open.';
    }
  }
  matrix.softwareVerification={...matrix.verification,rawManifest:'software/manifest.json'};
  matrix.verification={...matrix.verification,rawManifest:'software/manifest.json',cluster:clusterProof,
    links:v.links,combinedAt:new Date().toISOString(),softwareManifestSha256:sha(v.rawManifest),
    clusterManifestSha256:sha(v.rawCi),resolvedBaseMatrixSha256:sha(v.rawMatrix),fieldAccepted:false,
    browserScope:'Actual Chromium fixture rendering/layout checks are simulation/browser evidence only; no operator, accessibility or hardware certification.'};
  fs.mkdirSync(out);
  function copy(root,name,prefix){const dest=path.join(out,prefix,name);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,file(root,name),{flag:'wx'});}
  for(const name of ['manifest.json','source-to-test-matrix.json','source-census.json',...v.m.results.map(r=>r.log)])copy(v.software,name,'software');
  for(const name of ['ci-result.json',...Object.keys(v.c.files)])copy(v.cluster,name,'cluster');
  fs.writeFileSync(path.join(out,'source-to-test-matrix.json'),pretty(matrix));
  const csv=x=>'"'+String(typeof x==='string'?x:JSON.stringify(x)).replaceAll('"','""')+'"';
  fs.writeFileSync(path.join(out,'source-to-test-matrix.csv'),[COLUMNS.map(csv).join(','),...matrix.requirements.map(r=>COLUMNS.map(k=>csv(r[k])).join(','))].join('\n')+'\n');
  const cell=x=>String(x).replaceAll('|','\\|').replaceAll('\n',' '),lines=['# Snow Nexus V6.2 — current combined acceptance matrix','',
    '## Tim’s nine results','', '| Check | Verification level | Actual result | Remaining gap |','|---|---|---|---|'];
  for(const row of matrix.requirements.filter(r=>/^T0[1-9]$/.test(r.id)))lines.push('| '+[row.id,row.verificationLevel,row.actualResult.status,row.remainingGap].map(cell).join(' | ')+' |');
  lines.push('','## Evidence and bounds','',
    'All **43 commands passed; 0 failed; 0 blocked**, from one clean, unchanged tested commit `'+v.m.commit+'`, tree `'+v.m.tree+'`.',
    'The cluster job tested the same commit, tree and complete source hash inventory. '+scope,'',
    '[Software manifest](software/manifest.json) · [Cluster manifest](cluster/ci-result.json) · [Cluster acceptance log](cluster/acceptance/run.log)',
    '[GitHub run]('+v.links.run+') · [Software job]('+v.links.softwareJob+') · [Cluster job]('+v.links.clusterJob+') · [Software artifact]('+v.links.softwareArtifact+') · [Cluster artifact]('+v.links.clusterArtifact+') · [Tested commit]('+v.links.testedCommit+')',
    '',matrix.verification.browserScope,'','Every fieldAccepted value remains false. Requirement, profile, source, implementation and positive/negative check wording is preserved from the tested 171-row mapping. Four background/correspondence rows have no executable proof implied.','', '## Complete requirement rows','');
  for(const r of matrix.requirements){
    lines.push('### '+r.id+' — '+r.applicableProfile,'',r.exactRequirement,'',
      '- Source: '+JSON.stringify(r.source),'- Classification: '+r.classification,
      '- Implementation: '+r.implementation.map(p=>'`'+p+'`').join(', '),'- Positive check: '+r.positiveTest,
      '- Negative check: '+r.negativeTest,'- Actual result: **'+r.actualResult.status+'**; '+r.verificationLevel+'.',
      '- Tests and raw results: '+(r.actualResult.checks.map(c=>'`'+c.test+'` → '+c.status+' ([raw log]('+c.log+'))').join('; ')||'Reviewed background, editorial instruction or correspondence; no executable proof.'),
      ...(r.id==='T09'?['- Cluster evidence: [acceptance log](cluster/acceptance/run.log), [result](cluster/acceptance/result.json), [complete hash manifest](cluster/ci-result.json), [job]('+v.links.clusterJob+').']:[]),
      '- Verified scope: '+r.verifiedScope,'- Remaining gap: '+r.remainingGap,'- Field accepted: **false**.','');
  }
  fs.writeFileSync(path.join(out,'source-to-test-matrix.md'),lines.join('\n')+'\n');
  const result={schema:'snow-v62-combined-acceptance-1',rows:171,counts:v.m.counts,commit:v.m.commit,tree:v.m.tree,
    clusterStatus:'PASSED',fieldAccepted:false,links:v.links,files:Object.fromEntries(['source-to-test-matrix.json','source-to-test-matrix.csv','source-to-test-matrix.md'].map(n=>[n,sha(file(out,n))]))};
  fs.writeFileSync(path.join(out,'combination.json'),pretty(result));return result;
}
if(require.main===module){try{requireThat(process.argv.length===3,'Usage: node combine-acceptance.js /absolute/input.json');console.log(pretty(combine(json(fs.readFileSync(process.argv[2])))));}catch(e){console.error(e.message);process.exitCode=1;}}
module.exports={validate,combine,EXPECTED,BUNDLED,PLACEHOLDER,REQUIRED_CLUSTER_EVIDENCE,sha,pretty};
