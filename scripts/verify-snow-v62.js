'use strict';
// Reproduce the local acceptance run without fetching packages or contacting a
// cluster. Output must be a new directory outside the source checkout.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn,spawnSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const ROOT=path.resolve(__dirname,'..');
const SUITES=[
  'all','investor','architecture-v4','architecture-coverage-v4','device-bench-v5',
  'regional-tls-v5','compute-provider-v5','catalog-v5','energy-fleet-backup-v5',
  'commissioning-v5','governance-v5','fleet-load-v5','architecture-coverage-v5',
  'fleet-ha-v5','workset-compute','investor-fleet','investor-launcher',
  'snow-v6','snow-v6-placement','snow-v61-recovery','snow-v61-meters','snow-v61-advisories',
  'snow-v62-identity','snow-v62-telemetry','snow-v62-alarms','snow-v62-power',
  'snow-v62-provenance','snow-v62-alarm-integration','snow-v62-workloads','snow-v62-sync',
  'snow-v62-meter-quantities','snow-v62-sensors','snow-v62-thermal','snow-v62-reporting','snow-v62-demo',
  'snow-v62-viewer','snow-v62-deployment','snow-v63-contracts','snow-v63-freshness','snow-v63-intrusion','snow-v63-evidence','snow-v62-traceability'
];
function command(file,args){const r=spawnSync(file,args,{cwd:ROOT,encoding:'utf8'});return r.error||r.status!==0?null:(r.stdout||r.stderr||'').trim();}
function sha(file){return createHash('sha256').update(fs.readFileSync(file)).digest('hex');}
async function main(){
  if(process.argv.length!==3)throw Error('Usage: node scripts/verify-snow-v62.js /absolute/new-evidence-directory');
  const out=path.resolve(process.argv[2]);
  if(out===ROOT||out.startsWith(ROOT+path.sep)||fs.existsSync(out))throw Error('NEW_EXTERNAL_OUTPUT_DIRECTORY_REQUIRED');
  fs.mkdirSync(out,{recursive:true});
  const status=command('git',['status','--porcelain']);
  const manifest={schema:'snow-v62-verification-1',startedAt:new Date().toISOString(),cwd:ROOT,
    commit:command('git',['rev-parse','HEAD']),tree:command('git',['rev-parse','HEAD^{tree}']),
    cleanCheckout:status==='',gitStatus:status,node:process.version,platform:os.platform(),arch:os.arch(),
    openssl:command('openssl',['version']),environment:{NODE_NO_WARNINGS:'1',NODE_PATH:process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES?'<runtime-managed>':'inherited-or-empty'},
    limits:{perCommandTimeoutMs:180000,network:'loopback fixtures only; no package download',hardware:'not attempted',cluster:'not attempted'},
    tools:Object.fromEntries(['kubectl','docker','podman','kind','k3d','k3s'].map(t=>
      [t,command(t,t==='kubectl'?['version','--client','-o','json']:['--version'])])),results:[]};
  const files=command('git',['ls-files']);
  const inventory=files?files.split('\n').filter(Boolean):fs.readdirSync(ROOT,{recursive:true,withFileTypes:true})
    .filter(f=>f.isFile()&&!path.relative(ROOT,f.parentPath).split(path.sep).includes('.git'))
    .map(f=>path.relative(ROOT,path.join(f.parentPath,f.name)));
  manifest.sourceHashes=Object.fromEntries(inventory.map(f=>[f,sha(path.join(ROOT,f))]));
  const env={...process.env,NODE_NO_WARNINGS:'1'};
  if(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES)env.NODE_PATH=process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
  async function run(executable,args,name,browser=false){
    const start=Date.now(),log=name+'.log',fd=fs.openSync(path.join(out,log),'wx');
    fs.writeSync(fd,JSON.stringify({command:[executable,...args],cwd:ROOT,startedAt:new Date(start).toISOString()})+'\n');
    const child=spawn(executable,args,{cwd:ROOT,env,stdio:['ignore',fd,fd]});
    let timedOut=false,spawnError=null;
    const timer=setTimeout(()=>{timedOut=true;child.kill('SIGKILL');},180000);
    const result=await new Promise(resolve=>{child.once('error',e=>{spawnError=String(e);resolve({exitCode:null,signal:null});});child.once('close',(exitCode,signal)=>resolve({exitCode,signal}));});
    clearTimeout(timer);fs.closeSync(fd);
    const raw=fs.readFileSync(path.join(out,log),'utf8');
    const blocked=browser&&result.exitCode!==0&&/Executable doesn't exist|Cannot find module 'playwright'|No module named ['"]?playwright|ERR_BLOCKED_BY_ADMINISTRATOR/.test(raw);
    const blockedReason=blocked?(/ERR_BLOCKED_BY_ADMINISTRATOR/.test(raw)?'Browser execution was denied by environment policy.':'Required local browser dependency is unavailable.'):null;
    const row={command:[executable,...args],...result,status:result.exitCode===0?'PASSED':blocked?'BLOCKED':'FAILED',
      elapsedSeconds:(Date.now()-start)/1000,log,sha256:sha(path.join(out,log)),timedOut,spawnError,blockedReason};
    manifest.results.push(row);fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
    console.log(row.status+' '+name+' '+row.elapsedSeconds.toFixed(3)+'s');
  }
  for(const name of SUITES)await run(process.execPath,['tests/'+name+'.js'],name);
  await run('bash',['-n','deploy/snow-v61/check-cluster.sh'],'cluster-script-syntax');
  await run('bash',['-n','deploy/snow-v62/check-cluster.sh'],'v62-cluster-script-syntax');
  await run(process.execPath,['tests/browser.js'],'browser',true);
  await run('python3',['tests/investor-browser.py'],'investor-browser',true);
  await run(process.execPath,['tests/snow-v62-viewer-browser.js'],'viewer-browser',true);
  manifest.gitStatusAfter=command('git',['status','--porcelain']);
  manifest.sourceChanges=Object.entries(manifest.sourceHashes).filter(([f,hash])=>
    !fs.existsSync(path.join(ROOT,f))||sha(path.join(ROOT,f))!==hash).map(([f])=>f);
  manifest.sourceUnchanged=manifest.sourceChanges.length===0&&manifest.gitStatusAfter===manifest.gitStatus;
  manifest.completedAt=new Date().toISOString();
  manifest.counts=Object.fromEntries(['PASSED','FAILED','BLOCKED'].map(s=>[s,manifest.results.filter(r=>r.status===s).length]));
  manifest.cluster={status:'STILL_OPEN',reason:'No dedicated authorized cluster was used. YAML or loopback success is not a cluster result.'};
  manifest.hardware={status:'STILL_OPEN',reason:'No authorized device or physical write was used.'};
  fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  console.log(JSON.stringify({commit:manifest.commit,cleanCheckout:manifest.cleanCheckout,sourceUnchanged:manifest.sourceUnchanged,...manifest.counts}));
  process.exitCode=manifest.counts.FAILED||!manifest.sourceUnchanged?1:manifest.counts.BLOCKED?2:0;
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={SUITES};
