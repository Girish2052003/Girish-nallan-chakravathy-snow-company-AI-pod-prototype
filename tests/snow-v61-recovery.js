'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const {join,resolve}=require('node:path');
const {once}=require('node:events');
const {spawn}=require('node:child_process');
const readline=require('node:readline');
const {setTimeout:sleep}=require('node:timers/promises');
const {randomUUID}=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const {start,acceptPage,checkpoint,SCHEMA}=require('../runtime/snow-v6/recovery');
const program=resolve(__dirname,'../runtime/snow-v6/recovery.js');
const local=(port,path='/state')=>'http://127.0.0.1:'+port+path;
async function get(port,path){const r=await fetch(local(port,path),{signal:AbortSignal.timeout(1000)});return [r.status,await r.json()];}
async function until(fn){
  for(let i=0;i<140;i++){const value=await fn();if(value)return value;await sleep(25);}
  throw Error('DEADLINE');
}
async function child(role,file,port,interval,url){
  const ps=spawn(process.execPath,[program,role],{env:{PATH:process.env.PATH,SNOW_FIXTURE_DB:file,
    SNOW_FIXTURE_PORT:String(port),SNOW_FIXTURE_INTERVAL:String(interval),...(url?{SNOW_EDGE_URL:url}:{})},
    stdio:['ignore','pipe','pipe']});
  let err='';
  ps.stderr.on('data',d=>{err+=d;});
  let timer;
  const rl=readline.createInterface({input:ps.stdout});
  try{
    const line=await Promise.race([
      once(rl,'line').then(([l])=>l),once(ps,'exit').then(()=>{throw Error('CHILD_EXIT '+err);}),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('BOOT_TIMEOUT '+err)),2000);})
    ]);
    return {ps,port:JSON.parse(line).port};
  }catch(e){if(ps.exitCode===null&&ps.signalCode===null)ps.kill('SIGKILL');throw e;}
  finally{clearTimeout(timer);rl.close();}
}
async function stop(c,signal='SIGKILL'){
  if(c?.ps.exitCode===null&&c.ps.signalCode===null){const p=once(c.ps,'exit');c.ps.kill(signal);await p;}
}
function badInputs(dir){
  const file=join(dir,'cas.sqlite');
  const a=checkpoint(file,'role',{x:0}), b=checkpoint(file,'role',{x:0});
  a.write({x:1});assert.throws(()=>b.write({x:2}),/WRITER_CONFLICT/);
  a.close();b.close();
  assert.throws(()=>checkpoint(file,'wrong',{x:0}),/IDENTITY_OR_INTEGRITY/);
  const tamper=new DatabaseSync(file);tamper.exec("UPDATE fixture_checkpoint SET body='{}'");tamper.close();
  assert.throws(()=>checkpoint(file,'role',{x:0}),/IDENTITY_OR_INTEGRITY/);
  const stream=randomUUID(), pod='X', base={stream,cursor:2,head:2,latest:null,gaps:0,saved:[]};
  const page={mode:'SIMULATION_ONLY',schema:SCHEMA,pod,stream,head:3,events:[]};
  assert.throws(()=>acceptPage(base,page,pod),/EMPTY_PAGE/);
  assert.throws(()=>acceptPage(base,{...page,head:1},pod),/SOURCE_ROLLBACK/);
  assert.throws(()=>acceptPage(base,{...page,head:0,stream:randomUUID()},pod),/STREAM_REPLACED/);
  assert.throws(()=>acceptPage(base,{...page,events:[{pod,seq:2,at:0,kind:'state',value:{}}]},pod),/RECEIPT/);
  assert.throws(()=>acceptPage(base,{...page,events:[{pod,seq:3,at:2,kind:'meter',value:{observedAt:3}}]},pod),/METER_PROVENANCE/);
}
async function gapCase(dir){
  const scenario=[{at:0,kind:'wan',fibre:false,cellular:false},
    ...Array.from({length:132},(_,i)=>({at:i+1,kind:'clock'})),{at:133,kind:'wan',fibre:true,cellular:true}];
  const edge=start({role:'edge',filename:join(dir,'gap-edge.sqlite'),interval:10,scenario});
  await once(edge,'listening');
  const port=edge.address().port;
  const noc=start({role:'noc',filename:join(dir,'gap-noc.sqlite'),interval:10,edgeUrl:local(port,'/sync')});
  await once(noc,'listening');
  try{
    const state=await until(async()=>{
      const [,r]=await get(noc.address().port);
      return r.quality==='HISTORY_GAP'&&r.cursor===134?r:null;
    });
    assert.equal(state.gaps,6);
    assert.equal(state.saved.length,64);
    assert.equal(new Set(state.saved.map(e=>e.seq)).size,64);
  }finally{await Promise.all([edge,noc].map(s=>new Promise(r=>s.close(r))));}
}
async function main(){
  const dir=fs.mkdtempSync(join(os.tmpdir(),'snow-v61-ci-'));
  let edge,noc;
  try{
    badInputs(dir);
    const edgeFile=join(dir,'edge.sqlite'), nocFile=join(dir,'noc.sqlite');
    edge=await child('edge',edgeFile,0,350);
    const url=local(edge.port,'/sync');
    noc=await child('noc',nocFile,0,30,url);
    const [edgePort,nocPort]=[edge.port,noc.port];
    const fibre=await until(async()=>{const [,r]=await get(nocPort);return r.snapshot?.transport==='FIBRE'?r:null;});
    const cellular=await until(async()=>{const [,r]=await get(nocPort);return r.snapshot?.transport==='4G'?r:null;});
    assert.equal(cellular.stream,fibre.stream);
    const offline=await until(async()=>{const [,r]=await get(nocPort);return r.quality==='STALE_OR_UNAVAILABLE'&&r.cursor===cellular.cursor?r:null;});
    assert.equal(offline.snapshot.localAsh,false);
    const [advisoryStatus, advisory]=await get(nocPort,'/advisories');
    assert.equal(advisoryStatus,200);assert.equal(advisory.local.state,'LAST_KNOWN_SIMULATED');
    assert(advisory.notices.every(n=>n.exercise&&n.siteCoverage==='UNASSESSED'));
    await until(async()=>{const [,r]=await get(edgePort);return r.snapshot?.localAsh;});
    assert.equal((await get(edgePort,'/sync?after='+offline.cursor))[0],503);
    await stop(edge);await stop(noc);
    edge=await child('edge',edgeFile,edgePort,350);
    noc=await child('noc',nocFile,nocPort,30,url);
    const persisted=(await get(nocPort))[1];
    assert.equal(persisted.cursor,offline.cursor);
    assert.equal(persisted.snapshot.localAsh,false);
    const recovered=await until(async()=>{const [,r]=await get(nocPort);return r.quality==='FIXTURE'&&r.snapshot?.localAsh?r:null;});
    assert.equal(recovered.stream,cellular.stream);
    assert.equal(recovered.gaps,0);
    assert.deepEqual(recovered.saved.slice(0,6).map(r=>r.seq),[1,2,3,4,5,6]);
    assert(recovered.saved.some(x=>x.value.localAsh&&x.value.transport==='DOWN'));
    assert.equal((await fetch(local(edgePort),{method:'POST'})).status,404);
    await stop(edge);edge=await child('edge',join(dir,'replacement.sqlite'),edgePort,30);
    const replaced=await until(async()=>{const [,r]=await get(nocPort);return r.quality==='SOURCE_REPLACED'?r:null;});
    assert.equal(replaced.stream,cellular.stream);
    await stop(edge);await stop(noc);
    await gapCase(dir);
    console.log('PASS independent edge/NOC processes: fibre, 4G, WAN down, SIGKILL of both processes, retained ash history, reconnect and exactly-once receipt ingestion');
    console.log('PASS explicit retained-history gap, replacement/rollback detection, checkpoint corruption and competing writer fencing');
  }finally{await stop(edge);await stop(noc);fs.rmSync(dir,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
