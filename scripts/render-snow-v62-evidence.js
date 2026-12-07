'use strict';
// Join requirement mappings to actual command outcomes. This script performs no
// tests and cannot convert source coverage, a mock, or old CI into field proof.
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const ROOT=path.resolve(__dirname,'..');
const BUNDLED=['run.js','scheduling.js','integration-model.js','network.js','exposure.js',
  'hazards.test.js','warnings.test.js','points.test.js','modbus.js','dispatch.js','edge.test.js',
  'service.test.js','mtls.js','edge-process.test.js','../verification/ownership.js',
  'traceability.js','company.js','company-ui.js'].map(x=>path.posix.normalize('tests/'+x));
const sha=x=>createHash('sha256').update(x).digest('hex');
const csv=v=>'"'+String(typeof v==='string'?v:JSON.stringify(v)).replaceAll('"','""')+'"';
const cell=v=>String(v).replaceAll('|','\\|').replaceAll('\n',' ');
function render(manifestFile,out){
  const manifest=JSON.parse(fs.readFileSync(manifestFile,'utf8'));
  if(manifest.schema!=='snow-v62-verification-1'||!Array.isArray(manifest.results)||!manifest.completedAt)throw Error('COMPLETE_VERIFICATION_MANIFEST_REQUIRED');
  if(manifest.sourceUnchanged!==true)throw Error('SOURCE_CHANGED_DURING_VERIFICATION');
  const matrixBytes=fs.readFileSync(path.join(ROOT,'docs/snow-v62-requirements.json'));
  const matrix=JSON.parse(matrixBytes),sourceBytes=fs.readFileSync(path.join(ROOT,matrix.sourceRegister)),sources=JSON.parse(sourceBytes);
  if(manifest.sourceHashes['docs/snow-v62-requirements.json']!==sha(matrixBytes))throw Error('MATRIX_DIFFERS_FROM_TESTED_SOURCE');
  if(manifest.sourceHashes[matrix.sourceRegister]!==sha(sourceBytes))throw Error('SOURCE_REGISTER_DIFFERS_FROM_TESTED_SOURCE');
  const commands=new Map();
  for(const r of manifest.results){
    if(!Array.isArray(r.command)||typeof r.log!=='string'||path.basename(r.log)!==r.log)throw Error('MANIFEST_COMMAND');
    if(r.status==='PASSED'&&(r.exitCode!==0||r.timedOut||r.spawnError))throw Error('INCONSISTENT_COMMAND_RESULT');
    const raw=fs.readFileSync(path.join(path.dirname(manifestFile),r.log));
    if(sha(raw)!==r.sha256)throw Error('RAW_LOG_HASH_MISMATCH');
    const test=r.command.find(a=>/^tests\/.+\.(js|py)$/.test(a));if(test)commands.set(test,r);
  }
  function resultFor(test){
    const direct=commands.get(test),bundled=BUNDLED.includes(test),result=direct||bundled&&commands.get('tests/all.js');
    if(!result)return {test,status:'NOT_RUN',reason:'No current command result covers this path.'};
    return {test,sourceSha256:manifest.sourceHashes[test]??null,status:result.status,
      command:result.command,exitCode:result.exitCode,log:result.log,logSha256:result.sha256,
      scope:direct?'DIRECT_ENTRYPOINT':'NAMED_SUITE_IN_TESTS_ALL_JS',
      reason:result.status==='BLOCKED'?result.blockedReason:undefined};
  }
  for(const r of matrix.requirements){
    const checks=r.tests.map(resultFor),states=checks.map(c=>c.status);
    const status=!checks.length?'NO_EXECUTABLE_CHECK_APPLICABLE':states.includes('FAILED')?'FAILED':
      states.includes('NOT_RUN')?'NOT_RUN':states.includes('BLOCKED')?'PARTIAL_BLOCKED':
      r.verificationLevel==='documented and traced'?'MAPPING_CHECK_PASSED':'LOCAL_CHECKS_PASSED';
    r.actualResult={status,checks,sourceCommit:manifest.commit,sourceTree:manifest.tree,cleanCheckout:manifest.cleanCheckout,
      completedAt:manifest.completedAt,scope:'Local current-checkout evidence only; original field acceptance remains false.'};
    if(['FAILED','NOT_RUN','PARTIAL_BLOCKED'].includes(status))r.verificationLevel='still open';
  }
  matrix.verification={commit:manifest.commit,tree:manifest.tree,cleanCheckout:manifest.cleanCheckout,
    counts:manifest.counts,completedAt:manifest.completedAt,rawManifest:'manifest.json',
    sourceMappingSha256:sha(matrixBytes),cluster:manifest.cluster,hardware:manifest.hardware};
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'source-to-test-matrix.json'),JSON.stringify(matrix,null,2)+'\n');
  const cols=['id','source','exactRequirement','applicableProfile','classification','implementation','positiveTest','negativeTest','tests','actualResult','verificationLevel','verifiedScope','remainingGap','fieldAccepted'];
  fs.writeFileSync(path.join(out,'source-to-test-matrix.csv'),[cols.map(csv).join(','),...matrix.requirements.map(r=>cols.map(c=>csv(r[c])).join(','))].join('\n')+'\n');
  const lines=['# Snow Nexus V6.2 — resolved source-to-test matrix','',
    'Source commit: `'+manifest.commit+'`; clean checkout: **'+manifest.cleanCheckout+'**. Raw evidence: [manifest.json](manifest.json).',
    '',matrix.wordingPolicy,'','## Tim’s nine results','',
    '| Check | Verification level | Actual local result | Remaining gap |','|---|---|---|---|'];
  for(const r of matrix.requirements.slice(0,9))lines.push('| '+[r.id,r.verificationLevel,r.actualResult.status,r.remainingGap].map(cell).join(' | ')+' |');
  lines.push('','## Complete requirement rows','');
  for(const r of matrix.requirements){
    lines.push('### '+r.id+' — '+r.applicableProfile,'',r.exactRequirement,'',
      '- Source: '+JSON.stringify(r.source),'- Classification: '+r.classification,
      '- Implementation: '+r.implementation.map(p=>'`'+p+'`').join(', '),
      '- Positive check: '+r.positiveTest,'- Negative check: '+r.negativeTest,
      '- Actual result: **'+r.actualResult.status+'**; '+r.verificationLevel+'.',
      '- Evidence: '+(r.actualResult.checks.map(c=>'`'+c.test+'` → '+c.status+(c.log?' ([raw log]('+c.log+'))':'')).join('; ')||'Reviewed background, editor instruction or correspondence; no executable proof implied.'),
      '- Verified scope: '+r.verifiedScope,'- Remaining gap: '+r.remainingGap,'- Field accepted: **false**.','');
  }
  fs.writeFileSync(path.join(out,'source-to-test-matrix.md'),lines.join('\n')+'\n');
  fs.writeFileSync(path.join(out,'source-census.json'),JSON.stringify(sources,null,2)+'\n');
  const articleCols=['id','section','url','retrieval','read','classification','requirementIds'];
  fs.writeFileSync(path.join(out,'manual-article-census.csv'),[articleCols.map(csv).join(','),...sources.manual.articles.map(r=>articleCols.map(c=>csv(r[c]??null)).join(','))].join('\n')+'\n');
  const summary=['# Snow Nexus V6.2 — current verification summary','',
    '## Tim’s nine results','',...lines.slice(lines.indexOf('| Check | Verification level | Actual local result | Remaining gap |'),lines.indexOf('## Complete requirement rows')-1),
    '','## Actual run','',
    '- Commit: `'+manifest.commit+'`; tree: `'+manifest.tree+'`; clean checkout: **'+manifest.cleanCheckout+'**.',
    '- Node: `'+manifest.node+'`; OpenSSL: `'+manifest.openssl+'`.',
    '- Commands: **'+manifest.counts.PASSED+' passed**, **'+manifest.counts.FAILED+' failed**, **'+manifest.counts.BLOCKED+' blocked**.',
    '- The 18 suites inside `tests/all.js` are included in that command and are not another set of 18 commands.',
    '- Cluster: **still open**. '+manifest.cluster.reason,'- Hardware: **still open**. '+manifest.hardware.reason,
    '','## Every command','', '| Command | Outcome | Seconds | Raw log |','|---|---|---:|---|'];
  for(const r of manifest.results)summary.push('| `'+cell(r.command.join(' '))+'` | '+r.status+' | '+r.elapsedSeconds.toFixed(3)+' | ['+r.log+']('+r.log+') |');
  summary.push('','## Source and test mapping','',
    matrix.counts.totalRows+' complete rows are available as [Markdown](source-to-test-matrix.md), [CSV](source-to-test-matrix.csv) and [JSON](source-to-test-matrix.json).',
    '','No physical device, real carrier, Kubernetes cluster, clinical/domain product or production deployment is certified by this run. Sources and blocked access remain explicit in [source-census.json](source-census.json).');
  fs.writeFileSync(path.join(out,'verification-summary.md'),summary.join('\n')+'\n');
  return {rows:matrix.requirements.length,counts:manifest.counts,commit:manifest.commit};
}
if(require.main===module){
  try{
    if(process.argv.length!==4)throw Error('Usage: node scripts/render-snow-v62-evidence.js /absolute/manifest.json /absolute/output-directory');
    console.log(JSON.stringify(render(path.resolve(process.argv[2]),path.resolve(process.argv[3]))));
  }catch(e){console.error(e);process.exitCode=1;}
}
module.exports={render,BUNDLED};
