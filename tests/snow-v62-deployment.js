'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {fork}=require('node:child_process'),{once}=require('node:events'),{setTimeout:sleep}=require('node:timers/promises');
const https=require('node:https'),{randomUUID}=require('node:crypto');
const net=require('node:net');
const {generate,SERVICE}=require('../runtime/snow-v6/deployment-config');
const {startEdgeAdapter}=require('../runtime/snow-v6/fixture-network');
const {openEdge}=require('../runtime/snow-v6/push-sync');
const {queueCommand}=require('../runtime/snow-v6/deployment-process');
const ROOT=path.resolve(__dirname,'..'),entry=path.join(ROOT,'runtime/snow-v6/deployment-process.js');
const children=new Set();let serial=0;
async function launch(config,state){
  const child=fork(entry,['start',config,state],{stdio:['ignore','pipe','pipe','ipc'],env:{...process.env,NODE_NO_WARNINGS:'1'}});
  children.add(child);let output='';child.stdout.on('data',c=>{output+=c;});child.stderr.on('data',c=>{output+=c;});
  const pending=new Map();let readyResolve,readyReject;
  const ready=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject;});
  const timer=setTimeout(()=>readyReject(Error('PROCESS_READY_TIMEOUT:'+output)),10000);
  child.on('message',m=>{if(m.ready){clearTimeout(timer);readyResolve(m);}else if(pending.has(m.id)){
    const p=pending.get(m.id);pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Error(m.error)):p.resolve(m.result);
  }});
  child.on('exit',(code,signal)=>{children.delete(child);clearTimeout(timer);readyReject(Error('PROCESS_EXIT:'+code+':'+signal+':'+output));
    for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error('PROCESS_EXIT:'+output));}pending.clear();
  });
  const info=await ready;
  return {child,info,request(value){return new Promise((resolve,reject)=>{
    const id=++serial,timer=setTimeout(()=>{pending.delete(id);reject(Error('IPC_TIMEOUT:'+output));},10000);
    pending.set(id,{resolve,reject,timer});child.send({...value,id});
  });},async kill(){const done=once(child,'exit');child.kill('SIGKILL');await done;},
    async close(){if(child.exitCode!==null||child.signalCode)return;await this.request({action:'close'});await once(child,'exit');}};
}
async function until(get,predicate,label,timeout=15000){
  const end=Date.now()+timeout;let last;
  while(Date.now()<end){last=await get();if(predicate(last))return last;await sleep(100);}
  throw Error('WAIT_'+label+':'+JSON.stringify(last));
}
const state=p=>p.request({action:'snapshot'});
const active=v=>v.workload.worker.execution.activeLease;
async function requestTls(port,tls,route,headers={}){
  return new Promise((resolve,reject)=>{
    const req=https.request({hostname:'127.0.0.1',port,path:route,method:'POST',...tls,minVersion:'TLSv1.3',maxVersion:'TLSv1.3',
      rejectUnauthorized:true,headers:{'Content-Type':'application/json',...headers}},res=>{
      let raw='';res.on('data',c=>raw+=c);res.on('end',()=>resolve({status:res.statusCode,body:JSON.parse(raw)}));
    });req.on('error',reject);req.end('{}');
  });
}
function manifest(){
  const document=JSON.parse(fs.readFileSync(path.join(ROOT,'deploy/snow-v62/fixture.json'),'utf8'));
  const sets=document.items.filter(x=>x.kind==='StatefulSet');assert.equal(sets.length,3);
  assert.deepEqual(sets.map(x=>x.spec.replicas),[1,1,0]);
  for(const s of sets){
    const p=s.spec.template.spec,c=p.containers[0];assert.equal(p.automountServiceAccountToken,false);
    assert.equal(p.securityContext.runAsNonRoot,true);assert.equal(c.imagePullPolicy,'Never');
    assert.equal(c.securityContext.readOnlyRootFilesystem,true);assert.equal(c.securityContext.allowPrivilegeEscalation,false);
    assert.deepEqual(c.securityContext.capabilities.drop,['ALL']);assert.equal(s.spec.volumeClaimTemplates.length,1);
    assert(c.args.includes('/state'));assert(c.readinessProbe.exec.command.includes('health'));
  }
  const policies=document.items.filter(x=>x.kind==='NetworkPolicy');
  assert(policies.some(x=>x.metadata.name==='default-deny'&&x.spec.ingress===undefined&&x.spec.egress===undefined));
  assert(!policies.some(x=>x.spec.podSelector.matchLabels?.role==='edge'&&x.spec.ingress));
  assert(policies.some(x=>x.spec.podSelector.matchLabels?.role==='edge'&&x.spec.egress));
  assert(!document.items.some(x=>x.kind==='Secret'));assert(!JSON.stringify(document).includes('PRIVATE KEY'));
  console.log('PASS T09 packaging source: separate durable edge/NOC StatefulSets; XS starts first, P40 initially zero; no edge ingress; default-deny policies, exec probes, read-only non-root image and separate Secrets');
}
async function main(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-v62-deployment-'));
  let noc,xs,p40;
  try{
    assert.throws(()=>generate(path.join(ROOT,'private-fixture-must-not-exist')),/PRIVATE_OUTPUT_OUTSIDE_CHECKOUT/);
    const listener=net.createServer();await new Promise(resolve=>listener.listen(0,'127.0.0.1',resolve));
    const port=listener.address().port;await new Promise(resolve=>listener.close(resolve));
    const provision=generate(path.join(dir,'private'),{mode:'LOOPBACK_TEST',port,intervalMs:100});
    const configs=provision.configs,configFile=name=>path.join(dir,'private',name+'.json');
    const nocDir=path.join(dir,'noc'),xsDir=path.join(dir,'xs'),p40Dir=path.join(dir,'p40');
    const commandDir=path.join(dir,'command-publication');fs.mkdirSync(commandDir);
    const commandId=queueCommand(commandDir,{action:'event',event:{kind:'ash',active:true}});
    assert.equal(JSON.parse(fs.readFileSync(path.join(commandDir,'command.json'),'utf8')).id,commandId);
    assert.throws(()=>queueCommand(commandDir,{action:'snapshot'}),/EEXIST/);
    // Narrow API additions: invalid/mismatched pinned source UUID rejects and
    // a returned model clone cannot alter the reporting authority or defaults.
    const opts={filename:path.join(dir,'origin.sqlite'),privateKey:configs.xs.report.privateKey,
      nocPublicKey:configs.xs.nocReportPublicKey,nocUrl:'http://127.0.0.1:12345/report'};
    assert.throws(()=>openEdge({...opts,origin:'invalid'}),/SOURCE_ORIGIN/);
    let e=openEdge({...opts,origin:configs.xs.origin});const clone=e.modelState();clone.ash=true;
    assert.equal(e.modelState().ash,false);e.close();
    assert.throws(()=>openEdge({...opts,origin:randomUUID()}),/SOURCE_ORIGIN_MISMATCH/);
    e=openEdge({...opts,origin:configs.xs.origin});assert.equal(e.origin,configs.xs.origin);e.close();
    e=openEdge({...opts,filename:path.join(dir,'random-origin.sqlite')});assert.match(e.origin,/^[0-9a-f-]{36}$/);e.close();
    console.log('PASS T09 source-origin provisioning, durable mismatch denial, unchanged random default and cloned model accessor isolation');
    xs=await launch(configFile('xs'),xsDir);
    const early=await until(()=>state(xs),s=>s.lastWorkloadError&&s.adapter.failed>0,'EDGE_BEFORE_NOC');
    assert.equal(active(early),null);assert.equal(early.workload.worker.execution.completedJobs,0);
    assert(early.reporting.queued>0);assert.equal(early.healthy,true);
    noc=await launch(configFile('noc'),nocDir);assert.equal(noc.info.port,port);
    await until(()=>state(xs),s=>s.workload.worker.execution.completedJobs>=2&&active(s)?.jobs.length===2,'XS_REAL_CPU');
    console.log('PASS T09 real edge process starts before NOC listener: failed initial observation stays pending, signed reporting backlog and same-boot CPU work recover when NOC starts');
    await assert.rejects(launch(configFile('xs'),xsDir),/locked/);
    let n=await until(()=>state(noc),s=>s.sources['XS-01'].cursor>0&&s.sources['XS-01'].quality==='FIXTURE','SIGNED_OUTBOUND');
    assert.equal(n.sources['XS-01'].origin,configs.xs.origin);
    assert.equal((await requestTls(port,configs.xs.tls,'/reset')).status,404);
    assert.notEqual((await requestTls(port,configs.p40.tls,'/api/result',{Authorization:'Bearer '+configs.xs.bridge.token})).status,200);
    const bad=await startEdgeAdapter({config:{...configs.xs,nocTlsFingerprint:'00:'.repeat(31)+'00'}});
    const wrongPin=await fetch(bad.url+'/report',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
    assert.equal(wrongPin.status,503);assert.match((await wrongPin.json()).error,/PINNED_NOC/);await bad.close();
    await assert.rejects(startEdgeAdapter({config:{...configs.xs,transport:{mode:'CLUSTER_FIXTURE',host:'example.com',port:8443}}}),/PINNED_FIXTURE/);
    console.log('PASS T09 one actual XS process and NOC: signed outbound reporting plus actual V5 CPU/readback across pinned TLS1.3 adapter; no reset route, cross-site certificate/bearer and wrong NOC pin denied');
    await xs.request({action:'event',event:{kind:'feeds',count:1}});
    const held=await xs.request({action:'event',event:{kind:'cap-link',available:false}});
    assert.equal(held.reporting.local.powerHold,true);assert.equal(active(held),null);
    assert(held.workload.history.some(h=>h.kind==='LOCAL_CPU_STOP_CONFIRMED'&&!h.execution.terminationPending));
    await xs.request({action:'event',event:{kind:'cap-link',available:true}});
    await until(()=>state(xs),s=>active(s)?.jobs.length===2,'CPU_RECOVERY');
    await xs.request({action:'network-block',blocked:true});
    await until(()=>state(xs),s=>active(s)===null&&s.lastWorkloadError,'TRANSPORT_CUT_STOPS_CPU');
    const ashCommand=queueCommand(xsDir,{action:'event',event:{kind:'ash',active:true}});
    await until(()=>state(xs),s=>s.lastCommand?.id===ashCommand&&s.lastCommand.ok&&s.reporting.local.localAsh,'ATOMIC_LOCAL_COMMAND');
    const before=await until(()=>state(noc),s=>s.sources['XS-01'].quality==='STALE_OBSERVATION','NOC_OBSERVATION_AGES_STALE');
    assert.equal(before.sources['XS-01'].snapshot.localAsh,false);
    assert(before.workload.reservations.find(r=>r.pod==='XS-01').jobs.includes('J-KUBE-PIN'));
    await noc.kill();noc=await launch(configFile('noc'),nocDir);
    const retained=await state(noc);
    assert.equal(retained.sources['XS-01'].cursor,before.sources['XS-01'].cursor);
    assert.deepEqual(retained.sources['XS-01'].snapshot,before.sources['XS-01'].snapshot);
    assert.deepEqual(retained.sources['XS-01'].saved,before.sources['XS-01'].saved);
    assert.deepEqual(retained.workload.reservations,before.workload.reservations);
    await xs.request({action:'network-block',blocked:false});
    await until(()=>state(noc),s=>s.sources['XS-01'].snapshot.localAsh&&s.sources['XS-01'].snapshot.running===0,'DURABLE_ASH_DELIVERY');
    const ashHeld=await state(xs);
    assert.equal(active(ashHeld),null);assert.equal(ashHeld.reporting.local.running,0);
    const clearReading=await xs.request({action:'event',event:{kind:'ash',active:false}});
    assert.equal(clearReading.reporting.local.running,0);assert.equal(active(clearReading),null);
    const reviewed=await xs.request({action:'event',event:{kind:'ash-review'}});
    assert.equal(reviewed.reporting.local.running,0);assert.equal(active(reviewed),null);
    const reviewedAt=reviewed.reporting.local.at;
    const earlyStart=await xs.request({action:'event',event:{kind:'clock',at:reviewedAt+119}});
    assert.equal(earlyStart.reporting.local.running,0);assert.equal(active(earlyStart),null);
    // Each autonomous cycle also advances model time. Use separate reads
    // beyond the 120/150 boundaries and verify the exact counts in the model tests.
    const firstStart=await xs.request({action:'event',event:{kind:'clock',at:reviewedAt+125}});
    assert.equal(firstStart.reporting.local.running,1);
    const secondStart=await xs.request({action:'event',event:{kind:'clock',at:reviewedAt+155}});
    assert.equal(secondStart.reporting.local.running,2);
    await until(()=>state(xs),s=>active(s)?.jobs.length===2,'CURRENT_BOOT_AFTER_LOCAL_REVIEW_AND_STAGED_RESTART');
    console.log('PASS T09 WAN reconnect reports ash and keeps actual CPU stopped. Local clear plus review precede the staged 120/30-second return and real lease recovery.');
    p40=await launch(configFile('p40'),p40Dir);
    const second=await until(()=>state(noc),s=>s.sources['P40-02'].cursor>0,'SECOND_P40');
    assert.equal(second.sources['P40-02'].snapshot.running,21);assert(second.sources['P40-02'].snapshot.servers.every(s=>s.capW===null));
    await assert.rejects(noc.request({action:'move',job:'J-KUBE-PIN',pod:'P40-02'}),/MOVE_POLICY/);
    await noc.request({action:'move',job:'J-KUBE-MOVE',pod:'P40-02'});
    await until(()=>state(p40),s=>s.workload.worker.execution.latest?.results.some(r=>r.job==='J-KUBE-MOVE'),'DESTINATION_CPU');
    const moved=await state(noc);
    assert(!moved.workload.reservations.find(r=>r.pod==='XS-01').jobs.includes('J-KUBE-MOVE'));
    assert(moved.workload.reservations.find(r=>r.pod==='P40-02').jobs.includes('J-KUBE-MOVE'));
    assert(moved.workload.events.some(e=>e.kind==='STOP_OR_WORK_READBACK_ACCEPTED'&&e.body.pod==='XS-01'&&!e.body.applied.includes('J-KUBE-MOVE')));
    console.log('PASS T09 second P40 process with21 servers; pinned move denied; destination CPU starts only after actual source stop/current authenticated readback releases portable ownership');
    // Introduce another local ash signal while partitioned. The old CPU
    // cannot acknowledge a release to the NOC before its cold replacement.
    await xs.request({action:'network-block',blocked:true});
    const oldEdge=await xs.request({action:'event',event:{kind:'ash',active:true}});
    assert.equal(oldEdge.reporting.local.running,0);assert.equal(active(oldEdge),null);
    await xs.kill();xs=await launch(configFile('xs'),xsDir);
    const restarted=await until(()=>state(xs),s=>s.lastWorkloadError==='OBSERVATION_REJECTED_409'&&s.reporting.cursor>oldEdge.reporting.cursor,'OLD_OWNER_FENCE');
    assert.equal(restarted.reporting.origin,oldEdge.reporting.origin);assert.equal(restarted.reporting.local.localAsh,true);
    assert.equal(active(restarted),null);assert.equal(restarted.workload.worker.execution.completedJobs,0);
    n=await state(noc);assert(n.workload.reservations.find(r=>r.pod==='XS-01').jobs.includes('J-KUBE-PIN'));
    console.log('PASS T09 SIGKILL edge: durable telemetry/source/ash reconnect; NEW CPU boot cannot inherit or release old pinned reservation; authenticated previous-owner recovery remains explicitly open');
    manifest();
    console.log('VERIFIED IN SIMULATION: actual OS processes, TLS, signed HTTP, SQLite and CPU threads. Manifests read only; no image build, Kubernetes execution, production connection or physical write.');
  }finally{
    for(const p of [xs,p40,noc])if(p)try{await p.close();}catch{}
    for(const child of children)child.kill('SIGKILL');
    fs.rmSync(dir,{recursive:true,force:true});
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
