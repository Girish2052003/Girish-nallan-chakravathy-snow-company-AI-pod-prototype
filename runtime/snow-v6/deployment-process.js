'use strict';
// Edge/NOC process entrypoints for a disposable fixture only. Status and local
// exercise input use the mounted filesystem or test IPC, never a remote admin
// route. A restarted CPU edge gets a NEW boot and cannot release an old owner.
const fs=require('node:fs'),path=require('node:path');
const {createHash,createPrivateKey,randomUUID}=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const {load}=require('./deployment-config');
const {startNoc,openEdge}=require('./push-sync');
const {openCoordinator,createLocalEdge}=require('./workload-bridge');
const {startNocAdapter,startEdgeAdapter}=require('./fixture-network');
const MAX_COMMAND=32768;
function atomic(file,value){const tmp=file+'.tmp';fs.writeFileSync(tmp,JSON.stringify(value)+'\n',{mode:0o600});fs.renameSync(tmp,file);}
function ownerLock(directory,config){
  const db=new DatabaseSync(path.join(directory,'owner.sqlite'));
  try{
    db.exec('PRAGMA busy_timeout=100; CREATE TABLE IF NOT EXISTS owner(id INTEGER PRIMARY KEY CHECK(id=1), identity TEXT NOT NULL);');
    const identity=createHash('sha256').update(JSON.stringify({role:config.role,pod:config.site?.pod,
      key:config.report.publicKey,sites:config.sites,origin:config.origin})).digest('hex');
    db.prepare('INSERT OR IGNORE INTO owner VALUES(1,?)').run(identity);
    if(db.prepare('SELECT identity FROM owner WHERE id=1').get().identity!==identity)throw Error('FIXTURE_STATE_IDENTITY_CHANGED');
    db.exec('BEGIN EXCLUSIVE');return db;
  }catch(e){db.close();throw e;}
}
async function start({configFile,stateDir}){
  if(!path.isAbsolute(stateDir)||!path.isAbsolute(configFile))throw Error('ABSOLUTE_FIXTURE_PATHS_REQUIRED');
  const config=load(configFile);fs.mkdirSync(stateDir,{recursive:true,mode:0o700});
  const lock=ownerLock(stateDir,config),role=config.role;
  const processBoot=randomUUID();
  let reporter,coordinator,worker,adapter,closed=false,timer,tail=Promise.resolve(),healthy=true;
  let lastReport=null,lastWorkloadError=null,lastCommand=null;
  const serial=fn=>{const task=tail.then(fn);tail=task.catch(()=>{});return task;};
  function snapshot(){
    return {schema:'snow-v62-deployment-state-1',scope:'ISOLATED_FIXTURE_REAL_LOCAL_CPU_NOT_GPU_OR_HARDWARE',
      role,pod:config.site?.pod??null,updatedAt:Date.now(),healthy,
      processBoot,processId:process.pid,transportMode:config.transport.mode,adapter:{...adapter?.metrics},
      ...(role==='noc'?{sources:Object.fromEntries(config.sites.map(s=>[s.pod,reporter.snapshot(s.pod)])),
        workload:coordinator.snapshot(),tlsPort:adapter.port}:
        {reporting:reporter.snapshot(),workload:worker.snapshot(),lastReport,lastWorkloadError,
          ownershipRecovery:'NEW_BOOT_NEVER_RELEASES_PREVIOUS_OWNER; TELEMETRY_RECOVERS_INDEPENDENTLY',
          modelJobScope:'SIMULATED_LOCAL_READINESS; ACTUAL_CPU_EXECUTION_IS_IN_WORKLOAD.WORKER.EXECUTION'}),
      lastCommand};
  }
  function save(){const value=snapshot();atomic(path.join(stateDir,'status.json'),value);return value;}
  async function action(value){
    if(!value||typeof value.action!=='string')throw Error('FIXTURE_COMMAND');
    if(value.action==='snapshot')return save();
    if(role==='noc'&&value.action==='move'){
      coordinator.requestMove(value.job,value.pod);return save();
    }
    if(role==='edge'&&value.action==='network-block'){
      adapter.setBlocked(value.blocked);return save();
    }
    if(role==='edge'&&value.action==='event'){
      if(!['clock','wan','ash','ash-review','grid','feeds','fan','cap-link','trip'].includes(value.event?.kind))throw Error('LOCAL_EXERCISE_EVENT_ONLY');
      const current=reporter.modelState(),at=value.event.at??current.now+1;
      if(!Number.isSafeInteger(at)||at<current.now||at>current.now+1000)throw Error('BOUNDED_EXERCISE_TIME');
      reporter.apply({...value.event,at});await worker.observe(reporter.modelState());return save();
    }
    throw Error('NO_REMOTE_SAFETY_OR_ADMIN_ACTION');
  }
  async function localFileCommand(){
    const file=path.join(stateDir,'command.json');if(!fs.existsSync(file))return;
    let id=null;
    try{
      if(fs.statSync(file).size>MAX_COMMAND)throw Error('COMMAND_LIMIT');
      const value=JSON.parse(fs.readFileSync(file,'utf8'));id=value.id;
      fs.unlinkSync(file);await action(value);lastCommand={id,ok:true};
    }catch(e){if(fs.existsSync(file))fs.unlinkSync(file);lastCommand={id,ok:false,error:e.message};}
  }
  async function cycle(){
    if(closed)return;
    await localFileCommand();
    if(role==='edge'){
      const state=reporter.modelState();reporter.apply({kind:'clock',at:state.now+1});
      await worker.observe(reporter.modelState());
      try{
        for(let i=0;i<16;i++){lastReport=await reporter.sync();if(!lastReport.acknowledged||lastReport.remaining===0)break;}
      }catch(e){lastReport={acknowledged:false,error:e.message};}
      try{await worker.sync();lastWorkloadError=null;}catch(e){lastWorkloadError=e.message;}
    }
    save();
  }
  function schedule(){if(!closed)timer=setTimeout(()=>serial(cycle).catch(async e=>{
    healthy=false;lastWorkloadError='FATAL_LOCAL_STATE:'+e.message;
    if(worker)await worker.close();try{save();}catch{};process.exitCode=1;
  }).finally(()=>{if(healthy)schedule();}),config.intervalMs);}
  try{
    if(role==='noc'){
      reporter=await startNoc({filename:path.join(stateDir,'reporting.sqlite'),privateKey:config.report.privateKey,staleAfterMs:config.staleAfterMs});
      for(const identity of config.identities)reporter.addSource({pod:identity.pod,profile:identity.profile,origin:identity.origin,publicKey:identity.reportPublicKey});
      coordinator=await openCoordinator({filename:path.join(stateDir,'workloads.sqlite'),sites:config.sites,
        identities:config.identities.map(i=>({pod:i.pod,publicKey:i.bridgePublicKey,token:i.token}))});
      for(const job of config.jobs)coordinator.registerJob(job);
      adapter=await startNocAdapter({config,reportUrl:reporter.url,bridgeUrl:coordinator.url});
    }else{
      adapter=await startEdgeAdapter({config});
      reporter=openEdge({filename:path.join(stateDir,'reporting.sqlite'),pod:config.site.pod,profile:config.site.profile,
        privateKey:config.report.privateKey,nocPublicKey:config.nocReportPublicKey,nocUrl:adapter.url+'/report',origin:config.origin});
      for(const job of config.jobs)if(!reporter.modelState().jobs.some(j=>j.id===job.id))reporter.apply({kind:'job',
        id:job.id,watts:job.watts,portable:job.portable,checkpoint:job.checkpoint,at:reporter.modelState().now});
      worker=createLocalEdge({site:config.site,identity:{...config.bridge,privateKey:createPrivateKey(config.bridge.privateKey)},model:reporter.modelState()});
      worker.connect(adapter.url);
    }
    save();schedule();
  }catch(e){await worker?.close();await adapter?.close();await coordinator?.close();await reporter?.close();lock.close();throw e;}
  return {role,port:adapter.port,
    snapshot:()=>serial(async()=>save()),command:value=>serial(()=>action(value)),
    async close(){if(closed)return;closed=true;clearTimeout(timer);await tail;
      await worker?.close();try{save();}catch{};await adapter.close();await coordinator?.close();await reporter.close();lock.close();}
  };
}
function queueCommand(directory,value){
  const file=path.join(directory,'command.json'),body=JSON.stringify({...value,id:randomUUID()});
  if(Buffer.byteLength(body)>MAX_COMMAND)throw Error('COMMAND_LIMIT');
  const temp=path.join(directory,'command-'+randomUUID()+'.tmp');
  try{
    fs.writeFileSync(temp,body,{mode:0o600,flag:'wx'});
    // Same-directory hard link publishes complete bytes atomically and refuses
    // to overwrite a pending command. The reader never sees a partial write.
    fs.linkSync(temp,file);
  }finally{if(fs.existsSync(temp))fs.unlinkSync(temp);}
  return JSON.parse(body).id;
}
async function cli(){
  const [command,...args]=process.argv.slice(2);
  if(command==='status'||command==='health'){
    const value=JSON.parse(fs.readFileSync(path.join(args[0],'status.json'),'utf8'));
    if(command==='status')console.log(JSON.stringify(value));
    else if(!value.healthy||Date.now()<value.updatedAt||Date.now()-value.updatedAt>15000)throw Error('LOCAL_RUNTIME_UNHEALTHY');
    return;
  }
  if(command==='command'){console.log(queueCommand(args[0],JSON.parse(args[1])));return;}
  if(command!=='start'||args.length!==2)throw Error('Usage: deployment-process.js start <absolute-config.json> <absolute-state-directory>');
  const component=await start({configFile:args[0],stateDir:args[1]});
  console.log(JSON.stringify({ready:true,role:component.role,scope:'ISOLATED_FIXTURE_ONLY',port:component.port??null}));
  process.send?.({ready:true,role:component.role,port:component.port});
  if(process.send)process.on('message',async msg=>{
    try{const result=msg.action==='close'?await component.close():await component.command(msg);
      process.send?.({id:msg.id,result:result??null});if(msg.action==='close')process.disconnect();
    }catch(e){process.send?.({id:msg.id,error:e.message});}
  });
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>component.close().then(()=>process.exit(0)).catch(e=>{console.error(e.message);process.exit(1);}));
}
if(require.main===module)cli().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={start,queueCommand};
