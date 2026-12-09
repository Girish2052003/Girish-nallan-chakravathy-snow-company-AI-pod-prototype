'use strict';
// Run after the complete baseline on the same clean checkout. Both raw runs
// stay independently inspectable. The projection preserves every source row.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {spawnSync,execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
const relative=file=>path.relative(root,file);
const map=read(path.join(root,'docs/snow-v64-evidence-map.json'));
const baselineSuites=require('./verify-snow-v62').SUITES;
const {BUNDLED}=require('./render-snow-v62-evidence');
function verify(out,baselineFile){
  const commit=git('rev-parse','HEAD'),tree=git('rev-parse','HEAD^{tree}');
  assert.equal(git('status','--porcelain'),'','Clean checkout required');
  const files=git('ls-files','-z').split('\0').filter(Boolean);
  const old=read(baselineFile);
  assert(old.commit===commit&&old.tree===tree&&old.cleanCheckout&&old.sourceUnchanged&&old.completedAt,'Baseline checkout differs');
  assert.deepEqual(old.counts,{PASSED:baselineSuites.length+5,FAILED:0,BLOCKED:0});
  assert.equal(old.results.length,old.counts.PASSED);
  for(const file of files)assert.equal(hash(path.join(root,file)),old.sourceHashes[file],file);
  assert.equal(Object.keys(old.sourceHashes).length,files.length);
  const covered=new Map();
  for(const row of old.results){
    assert(row.status==='PASSED'&&row.exitCode===0&&!row.timedOut&&path.basename(row.log)===row.log);
    assert.equal(hash(path.join(path.dirname(baselineFile),row.log)),row.sha256);
    for(const test of row.command.filter(c=>c.startsWith('tests/')))covered.set(test,{run:'baseline',log:row.log,sha256:row.sha256});
  }
  for(const test of BUNDLED)covered.set(test,covered.get('tests/all.js'));
  assert(path.isAbsolute(out)&&!fs.existsSync(out)&&relative(out).startsWith('..'+path.sep),'Use a new absolute directory outside the checkout');
  fs.mkdirSync(out,{recursive:true});
  const tests=fs.readdirSync(path.join(root,'tests')).filter(f=>/^snow-v64-.+\.js$/.test(f)).sort().map(f=>'tests/'+f);
  for(const g of map.groups)for(const test of g.tests)assert(tests.includes(test)||covered.has(test),test);
  const demo = ['runtime/snow-v6/review-demo.js','--protected'];
  const reportFile = path.join(out,'report.json');
  const commands=[...tests.map(t=>[t]),demo];
  const manifest={schema:'snow.v64-acceptance/1',commit,tree,startedAt:new Date().toISOString(),sourceFiles:files.length,
    baselineManifestSha256:hash(baselineFile),baselineCount:old.results.length,results:[],fieldAccepted:false};
  for(const args of commands){
    const log=path.basename(args[0],'.js')+'.log',start=Date.now();
    const fd=fs.openSync(path.join(out,log),'wx');
    let run;
    try{
      fs.writeSync(fd,JSON.stringify({command:['node','--no-warnings',...args],commit,tree})+'\n');
      // The demo writes JSON to stdout and progress to stderr. Keep exactly
      // this run's report for the reader, and preserve both in the raw log.
      const stdout = args===demo ? fs.openSync(reportFile,'wx',0o600) : fd;
      try {
        run=spawnSync(process.execPath,['--no-warnings',...args],{cwd:root,timeout:180000,env:process.env,stdio:['ignore',stdout,fd]});
      } finally {
        if(stdout!==fd) fs.closeSync(stdout);
      }
      if(args===demo) fs.writeFileSync(fd,fs.readFileSync(reportFile));
    }finally{fs.closeSync(fd);}
    const ok=run.status===0&&!run.signal&&!run.error;
    const record={command:args,log,sha256:hash(path.join(out,log)),passed:ok,exitCode:run.status,signal:run.signal,elapsedMs:Date.now()-start};
    manifest.results.push(record);
    if(ok)covered.set(args[0],{run:'v64',log,sha256:record.sha256});
    console.log((ok?'PASS ':'FAIL ')+args.join(' '));
  }
  manifest.sourceUnchanged=git('status','--porcelain')===''&&files.every(f=>hash(path.join(root,f))===old.sourceHashes[f]);
  manifest.completedAt=new Date().toISOString();
  manifest.passed=manifest.results.every(r=>r.passed)&&manifest.sourceUnchanged;
  fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  assert(manifest.passed,'See raw logs and manifest');
  assert.equal(fs.readFileSync(path.join(root,'docs/snow-v64-requirement-index.md'),'utf8'),require('./render-snow-v64-index').render(),'Stale requirement index');
  const rows=read(path.join(root,map.baseline)).requirements;
  const ids=new Set(rows.map(r=>r.id));assert.equal(ids.size,172);assert.equal(ids.size,rows.length);
  for(const group of map.groups)for(const id of group.extends)assert(ids.has(id),id);
  const traced=rows.map(({actualResult,...r})=>{
    const groups=map.groups.filter(g=>g.extends.includes(r.id));
    const named=[...new Set([...r.tests,...groups.flatMap(g=>g.tests)])];
    const checks=named.map(t=>{assert(covered.has(t),'No passing result for '+t);return {entrypoint:t,...covered.get(t)};});
    return {...r,additionalObligations:groups.map(g=>g.id),checks,fieldAccepted:false};
  });
  fs.writeFileSync(path.join(out,'coverage.json'),JSON.stringify({commit,tree,rows:traced,groups:map.groups,
    scope:'Component tests and named simulation observations. The independent cluster and network jobs publish their own raw results.'},null,2)+'\n');
  const html=require('../runtime/snow-v6/report-viewer').renderReport(read(reportFile));
  fs.writeFileSync(path.join(out,'report.html'),html,{flag:'wx',mode:0o600});
  console.log(manifest.results.length+' current commands and '+manifest.baselineCount+' preserved commands passed; '+traced.length+' mapped requirements');
}
try{
  if(process.argv.length!==4)throw Error('Use: node scripts/verify-snow-v64.js /absolute/new-results /absolute/baseline/manifest.json');
  verify(process.argv[2],path.resolve(process.argv[3]));
}catch(e){console.error(e.message);process.exitCode=1;}
