'use strict';
// Bounded refinement checks of the real signed HTTP/SQLite path. Clock inputs
// share one trusted fixture epoch; this is not a hardware-time attestation.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const http=require('node:http'),{spawnSync}=require('node:child_process'),{DatabaseSync}=require('node:sqlite');
const {generateKeyPairSync,sign,verify,createHash,randomUUID}=require('node:crypto');
const mutation=process.argv.find(x=>x.startsWith('--mutation='))?.split('=')[1];
if(mutation){
  // Change the actual implementation only in this child process's module cache.
  // Disk source and other tests remain untouched. A real HTTP assertion below
  // must kill each mutant; a syntax error or unused abstract oracle is not proof.
  const Module=require('node:module');
  const substitutions={
    'ignore-frontier':['recovery','if(requireFrontier){','if(false){'],
    'receipt-age-only':['recovery','now-v.latestProducedAtMs>staleAfterMs||',''],
    'forget-read-clock':['push-sync','if(!clockUncertain&&state.lastNocClockMs!==now)db.write','if(false)db.write']
  };
  assert(Object.hasOwn(substitutions,mutation),'UNKNOWN_MUTATION');
  const [component,before,after]=substitutions[mutation],file=require.resolve('../runtime/snow-v6/'+component),original=fs.readFileSync(file,'utf8');
  assert.equal(original.split(before).length,2,'MUTATION_TARGET_MUST_BE_UNIQUE');
  const replacement=new Module(file,module);replacement.filename=file;replacement.paths=Module._nodeModulePaths(path.dirname(file));
  require.cache[file]=replacement;replacement._compile(original.replace(before,after),file);
}
const {startNoc,openEdge,PUSH_SCHEMA,FRONTIER_SCHEMA,FRONTIER_HEADER,MAX_FRONTIER}=require('../runtime/snow-v6/push-sync');
const {SCHEMA}=require('../runtime/snow-v6/recovery');
const STALE_AFTER=30000,POD='XS-FRESH',keyPair=()=>generateKeyPairSync('ed25519');
const hash=x=>createHash('sha256').update(x).digest('hex');
function signed(value,key){const payload=JSON.stringify(value);return {payload,signature:sign(null,Buffer.from(payload),key).toString('base64')};}
const header=(value,key)=>Buffer.from(JSON.stringify(signed(value,key))).toString('base64');
function readState(filename){
  const db=new DatabaseSync(filename,{readOnly:true});
  try{return db.prepare('SELECT owner,rev,hash,body FROM fixture_checkpoint WHERE id=1').get();}finally{db.close();}
}
function seedLegacy(filename,transform){
  const db=new DatabaseSync(filename);
  try{
    const row=db.prepare('SELECT owner,body FROM fixture_checkpoint WHERE id=1').get(),value=JSON.parse(row.body);
    transform(value);const body=JSON.stringify(value);
    db.prepare('UPDATE fixture_checkpoint SET hash=?,body=? WHERE id=1').run(hash(body),body);
    assert.equal(db.prepare('SELECT owner FROM fixture_checkpoint WHERE id=1').get().owner,row.owner);
  }finally{db.close();}
}
async function reservePort(){
  const server=http.createServer();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const port=server.address().port;await new Promise(resolve=>server.close(resolve));return port;
}
async function post(url,packet,frontier){
  const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','Connection':'close',
    ...(frontier!==undefined?{[FRONTIER_HEADER]:frontier}:{})},body:JSON.stringify(packet),signal:AbortSignal.timeout(2000)});
  const raw=await response.text();return {status:response.status,raw,body:JSON.parse(raw)};
}
function decoded(packet,key){
  assert(verify(null,Buffer.from(packet.payload),key,Buffer.from(packet.signature,'base64')),'RECEIPT_SIGNATURE');
  return JSON.parse(packet.payload);
}
function expectedQuality({now,producedAt,head,cursor}){
  // Independent oracle: source facts supplied by the scenario, without reading
  // the implementation's quality predicate or its generated freshness fields.
  return cursor<head?'CATCHING_UP':now-producedAt>STALE_AFTER?'STALE_OBSERVATION':'FIXTURE';
}
async function boundedCase(dir,{age,updates,lostAck,restart}){
  const folder=path.join(dir,[age,updates,lostAck,restart].join('-'));fs.mkdirSync(folder);
  const nk=keyPair(),ek=keyPair(),port=await reservePort();let now=1000,noc,edge;
  const nopts={filename:path.join(folder,'noc.sqlite'),privateKey:nk.privateKey,port,clock:()=>now,staleAfterMs:STALE_AFTER};
  const eopts={filename:path.join(folder,'edge.sqlite'),privateKey:ek.privateKey,nocPublicKey:nk.publicKey,
    nocUrl:'http://127.0.0.1:'+port+'/report',pod:POD,clock:()=>now};
  try{
    edge=openEdge(eopts);edge.apply({kind:'clock',at:0});
    await assert.rejects(()=>edge.sync(),/fetch failed/);
    const original=JSON.parse(readState(eopts.filename).body).pending.packet,origin=edge.origin,boot=edge.bootId;
    now+=age;
    for(let i=1;i<=updates;i++)edge.apply(i===1?{kind:'grid',at:i,up:false}:{kind:'clock',at:i});
    noc=await startNoc(nopts);noc.addSource({pod:POD,profile:'XS',origin,publicKey:ek.publicKey});
    if(restart){edge.close();edge=openEdge(eopts);assert.equal(edge.origin,origin);assert.notEqual(edge.bootId,boot);}
    assert.deepEqual(JSON.parse(readState(eopts.filename).body).pending.packet,original,'PENDING_PAGE_IMMUTABLE');
    const result=await edge.sync({dropAck:lostAck}),first=noc.snapshot(POD),head=1+updates;
    assert.equal(first.cursor,1);assert.equal(first.snapshot.gridAvailable,true);
    assert.equal(first.quality,expectedQuality({now,producedAt:1000,head,cursor:1}),'FRESHNESS_ORACLE first delivery');
    assert.equal(first.freshness.head,head);assert.equal(first.saved[0].producedAtMs,1000);
    if(updates)assert.equal(edge.snapshot().local.gridAvailable,false,'new local protection is independent of old NOC page');
    const accepted=JSON.parse(readState(nopts.filename).body).sources[POD];
    if(restart){await noc.close();noc=await startNoc(nopts);assert.equal(noc.snapshot(POD).cursor,1);}
    if(lostAck){
      assert.equal(result.acknowledged,false);assert.equal(edge.snapshot().cursor,0);
      if(restart){edge.close();edge=openEdge(eopts);}
      assert.deepEqual(JSON.parse(readState(eopts.filename).body).pending.packet,original);
      await edge.sync();const retried=noc.snapshot(POD),stored=JSON.parse(readState(nopts.filename).body).sources[POD];
      assert.equal(retried.acceptedPages,first.acceptedPages);assert.equal(retried.snapshotReceivedAt,first.snapshotReceivedAt);
      assert.deepEqual(retried.saved,first.saved);assert.deepEqual(stored.receipts,accepted.receipts,'ORIGINAL_PAGE_ACK_UNCHANGED');
      assert.equal(retried.quality,expectedQuality({now,producedAt:1000,head,cursor:1}),'FRESHNESS_ORACLE lost ACK retry');
    }
    let pages=0;
    while(edge.snapshot().queued){
      assert(++pages<=3,'MULTIPAGE_BOUND');await edge.sync();const p=noc.snapshot(POD);
      assert.equal(p.quality,expectedQuality({now,producedAt:now,head,cursor:p.cursor}),'FRESHNESS_ORACLE catch-up');
    }
    const final=noc.snapshot(POD);assert.equal(final.cursor,head);
    assert.equal(final.quality,expectedQuality({now,producedAt:updates?now:1000,head,cursor:head}),'FRESHNESS_ORACLE final');
    if(updates){assert.equal(final.snapshot.gridAvailable,false);assert.equal(final.snapshot.running,0);}
    if(updates===10)assert.equal(pages,2,'MULTIPAGE_NONVACUITY');
  }finally{edge?.close();await noc?.close();}
}
async function frontierControls(dir){
  const nk=keyPair(),ek=keyPair(),other=keyPair(),port=await reservePort();let now=1000,noc,edge;
  const nf=path.join(dir,'controls-noc.sqlite'),ef=path.join(dir,'controls-edge.sqlite');
  const nopts={filename:nf,privateKey:nk.privateKey,port,clock:()=>now};
  try{
    edge=openEdge({filename:ef,privateKey:ek.privateKey,nocPublicKey:nk.publicKey,pod:POD,
      nocUrl:'http://127.0.0.1:'+port+'/report',clock:()=>now});
    edge.apply({kind:'clock',at:0});await assert.rejects(()=>edge.sync(),/fetch failed/);
    const packet=JSON.parse(readState(ef).body).pending.packet,page=JSON.parse(packet.payload);
    const base={schema:FRONTIER_SCHEMA,kind:'SOURCE_FRONTIER',pod:POD,profile:'XS',origin:edge.origin,
      pageHash:hash(packet.payload),deliverySequence:5,sentAtMs:now,head:1,stateSequence:1,stateProducedAtMs:now,
      path:'FIBRE',trafficClass:'FULL_FIXTURE_TELEMETRY'};
    noc=await startNoc(nopts);noc.addSource({pod:POD,profile:'XS',origin:edge.origin,publicKey:ek.publicKey});
    let denied=0;
    async function reject(frontier,code,body=packet){
      const before=readState(nf),res=await post(noc.url,body,frontier);
      assert.equal(res.status,409);assert.equal(res.body.error,code);assert.deepEqual(readState(nf),before,'REJECTED_REQUEST_CHANGED_STATE');denied++;
    }
    await reject(undefined,'FRONTIER_REQUIRED');await reject('%','FRONTIER_REQUIRED');
    await reject('A'.repeat(MAX_FRONTIER+1),'FRONTIER_REQUIRED');
    await reject(header(base,other.privateKey),'SIGNATURE');
    for(const change of [{schema:'older'},{pod:'OTHER'},{profile:'P40'},{origin:'bad'},
      {pageHash:'0'.repeat(64)},{deliverySequence:0},{stateSequence:0},{stateProducedAtMs:1001},
      {path:'DOWN'},{trafficClass:'FULL_FIXTURE_TELEMETRY',path:'4G'}])
      await reject(header({...base,...change},ek.privateKey),'FRONTIER_BINDING');
    await reject(header({...base,sentAtMs:1001},ek.privateKey),'FRONTIER_FUTURE');
    await reject(header({...base,stateProducedAtMs:999},ek.privateKey),'FRONTIER_CAPTURE_CONFLICT');
    await reject(header({...base,stateProducedAtMs:null},ek.privateKey),'FRONTIER_STATE_BINDING');
    const futurePage=structuredClone(page);futurePage.page.events[0].producedAtMs=1001;
    const futurePacket=signed(futurePage,ek.privateKey);
    await reject(header({...base,head:2,stateSequence:2,pageHash:hash(futurePacket.payload)},ek.privateKey),'PRODUCTION_CLOCK',futurePacket);
    now=1002;
    await reject(header({...base,head:2,stateSequence:2,pageHash:hash(futurePacket.payload)},ek.privateKey),'FRONTIER_CAPTURE_CONFLICT',futurePacket);
    now=1000;
    const originalHeader=header(base,ek.privateKey),accepted=await post(noc.url,packet,originalHeader);
    assert.equal(accepted.status,200);assert.equal(noc.snapshot(POD).quality,'FIXTURE','VALID_FRONTIER_CONTROL');
    const outer=decoded(accepted.body,nk.publicKey),inner=decoded(outer.pageReceipt,nk.publicKey);
    assert.equal(inner.schema,PUSH_SCHEMA);assert.equal(inner.receivedAt,1000);assert.equal(inner.cursor,1);
    const originalProjection=structuredClone(JSON.parse(readState(nf).body).sources[POD].projection);
    now=40002;const beforeReplay=readState(nf);
    assert.equal((await post(noc.url,packet,originalHeader)).raw,accepted.raw);
    assert.deepEqual(readState(nf),beforeReplay);assert.equal(noc.snapshot(POD).quality,'STALE_OBSERVATION');
    await noc.close();noc=await startNoc(nopts);
    const afterRestart=readState(nf);
    assert.equal((await post(noc.url,packet,originalHeader)).raw,accepted.raw);
    assert.deepEqual(readState(nf),afterRestart);assert.equal(noc.snapshot(POD).quality,'STALE_OBSERVATION');
    await reject(header({...base,sentAtMs:now},ek.privateKey),'FRONTIER_REPLAY_CONFLICT');
    await reject(header({...base,deliverySequence:4,sentAtMs:now},ek.privateKey),'FRONTIER_ROLLBACK');
    const current={...base,deliverySequence:6,sentAtMs:now};
    const retry=await post(noc.url,packet,header(current,ek.privateKey));assert.equal(retry.status,200);
    assert.deepEqual(decoded(retry.body,nk.publicKey).pageReceipt,outer.pageReceipt,'RETRY_ACK_NOT_REISSUED');
    assert.deepEqual(JSON.parse(readState(nf).body).sources[POD].projection,originalProjection);
    assert.equal(noc.snapshot(POD).quality,'STALE_OBSERVATION','CURRENT_SEND_DOES_NOT_REFRESH_OLD_PRODUCTION');
    await reject(header({...current,deliverySequence:7,sentAtMs:now-1},ek.privateKey),'FRONTIER_ROLLBACK');
    await reject(header({...current,deliverySequence:7,stateProducedAtMs:999},ek.privateKey),'FRONTIER_CAPTURE_CONFLICT');
    edge.apply({kind:'grid',at:1,up:false});
    const newer={...current,deliverySequence:7,head:2,stateSequence:2,stateProducedAtMs:now};
    assert.equal((await post(noc.url,packet,header(newer,ek.privateKey))).status,200);
    assert.equal(noc.snapshot(POD).quality,'CATCHING_UP');assert.equal(noc.snapshot(POD).snapshot.gridAvailable,true);
    await reject(header({...current,deliverySequence:8},ek.privateKey),'FRONTIER_ROLLBACK');
    await reject(header({...newer,deliverySequence:8,stateProducedAtMs:1000},ek.privateKey),'FRONTIER_CAPTURE_CONFLICT');
    now=500;
    await reject(header({...newer,deliverySequence:8},ek.privateKey),'CLOCK');
    const reversed=readState(nf);assert.equal((await post(noc.url,packet,originalHeader)).raw,accepted.raw);
    assert.deepEqual(readState(nf),reversed,'EXACT_HISTORICAL_REPLAY_IS_READ_ONLY_EVEN_ON_CLOCK_REVERSAL');
    assert.notEqual(noc.snapshot(POD).quality,'FIXTURE');
    console.log('PASS signed frontier controls: '+denied+' malformed/forged/conflicting/future/rollback requests reject without mutation; exact replay and new retry preserve original page ACK/production time across NOC restart');
  }finally{edge?.close();await noc?.close();}
}
async function clockAndLegacy(dir){
  const nk=keyPair(),ek=keyPair();let sourceNow=1000,nocNow=1000,noc,edge,peer;
  const nf=path.join(dir,'clock-noc.sqlite'),ef=path.join(dir,'clock-edge.sqlite');
  const nopts={filename:nf,privateKey:nk.privateKey,clock:()=>nocNow};
  let eopts;
  try{
    noc=await startNoc(nopts);eopts={filename:ef,privateKey:ek.privateKey,nocPublicKey:nk.publicKey,pod:POD,nocUrl:noc.url,clock:()=>sourceNow};
    edge=openEdge(eopts);noc.addSource({pod:POD,profile:'XS',origin:edge.origin,publicKey:ek.publicKey});
    edge.apply({kind:'clock',at:0});await edge.sync();const good=readState(ef);
    sourceNow=999;assert.throws(()=>edge.apply({kind:'clock',at:1}),/SOURCE_CLOCK/);
    await assert.rejects(()=>edge.sync(),/SOURCE_CLOCK/);assert.deepEqual(readState(ef),good);
    edge.close();edge=openEdge(eopts);await assert.rejects(()=>edge.sync(),/SOURCE_CLOCK/);assert.deepEqual(readState(ef),good);
    sourceNow=1001;edge.apply({kind:'clock',at:1});nocNow=999;
    const oldNoc=readState(nf);await assert.rejects(()=>edge.sync(),/NOC_REJECTED:CLOCK/);
    assert.deepEqual(readState(nf),oldNoc);assert(edge.snapshot().pending);assert.equal(edge.snapshot().cursor,1);
    assert.equal(noc.snapshot(POD).quality,'CLOCK_UNCERTAIN');nocNow=1001;
    await edge.sync();assert.equal(noc.snapshot(POD).quality,'FIXTURE');assert.equal(edge.snapshot().cursor,2);
    console.log('PASS durable source/NOC clock reversal rejects state-changing capture/delivery; current valid retry recovers without resetting cursor/origin');
    const retained=structuredClone(JSON.parse(readState(nf).body).sources[POD].projection),port=Number(new URL(noc.url).port);
    nocNow=40002;assert.equal(noc.snapshot(POD).quality,'STALE_OBSERVATION');
    assert.deepEqual(JSON.parse(readState(nf).body).sources[POD].projection,retained,'READ_CLOCK_MUST_NOT_REFRESH_PROJECTION');
    nocNow=sourceNow=2000;
    assert.equal(noc.snapshot(POD).quality,'CLOCK_UNCERTAIN','NOC_READ_CLOCK_ROLLBACK');
    assert.equal(JSON.parse(readState(nf).body).lastNocClockMs,40002,'NOC_READ_CLOCK_PERSISTED');
    await noc.close();noc=await startNoc({...nopts,port});
    assert.equal(noc.snapshot(POD).quality,'CLOCK_UNCERTAIN','NOC_READ_CLOCK_RESTART');
    edge.apply({kind:'clock',at:2});let before=readState(nf);
    await assert.rejects(()=>edge.sync(),/NOC_REJECTED:CLOCK/);assert.deepEqual(readState(nf),before);
    const pk=keyPair();peer=openEdge({...eopts,filename:path.join(dir,'clock-peer.sqlite'),privateKey:pk.privateKey,pod:'XS-PEER'});
    noc.addSource({pod:'XS-PEER',profile:'XS',origin:peer.origin,publicKey:pk.publicKey});peer.apply({kind:'clock',at:0});
    before=readState(nf);await assert.rejects(()=>peer.sync(),/NOC_REJECTED:CLOCK/);assert.deepEqual(readState(nf),before);
    assert.equal(noc.snapshot('XS-PEER').quality,'CLOCK_UNCERTAIN','GLOBAL_CLOCK_APPLIES_TO_FIRST_DELIVERY');
    nocNow=sourceNow=40002;await edge.sync();
    assert.equal(noc.snapshot(POD).quality,'STALE_OBSERVATION','RETRY_DOES_NOT_RECAPTURE_OLD_STATE');
    edge.apply({kind:'clock',at:3});await edge.sync();assert.equal(noc.snapshot(POD).quality,'FIXTURE');
    // Upgrade compatibility: an absent new global field still inherits all
    // durable accepted receipt/frontier times, including those of another pod.
    await noc.close();seedLegacy(nf,v=>{delete v.lastNocClockMs;});noc=await startNoc({...nopts,port});
    nocNow=sourceNow=2000;before=readState(nf);
    await assert.rejects(()=>peer.sync(),/NOC_REJECTED:CLOCK/);assert.deepEqual(readState(nf),before);
    assert.equal(noc.snapshot('XS-PEER').quality,'CLOCK_UNCERTAIN');
    console.log('PASS read-side NOC clock high-water survives rollback/restart, applies globally to first delivery from another pod, and inherits legacy receipt times without refreshing observations');
  }finally{edge?.close();peer?.close();await noc?.close();}
  const legacyPort=await reservePort(),legacyEf=path.join(dir,'legacy-edge.sqlite'),legacyNf=path.join(dir,'legacy-noc.sqlite');
  sourceNow=nocNow=1000;
  eopts={filename:legacyEf,privateKey:ek.privateKey,nocPublicKey:nk.publicKey,pod:POD,nocUrl:'http://127.0.0.1:'+legacyPort+'/report',clock:()=>sourceNow};
  try{
    edge=openEdge(eopts);const origin=edge.origin;edge.apply({kind:'clock',at:0});await assert.rejects(()=>edge.sync(),/fetch failed/);edge.close();
    seedLegacy(legacyEf,v=>{
      delete v.lastSourceClockMs;delete v.lastProducedAtMs;delete v.deliverySequence;
      for(const row of v.queue)delete row.producedAtMs;
      const value=JSON.parse(v.pending.packet.payload);for(const row of value.page.events)delete row.producedAtMs;
      v.pending.packet=signed(value,ek.privateKey);
    });
    sourceNow=nocNow=50000;edge=openEdge(eopts);
    noc=await startNoc({filename:legacyNf,privateKey:nk.privateKey,port:legacyPort,clock:()=>nocNow});
    noc.addSource({pod:POD,profile:'XS',origin,publicKey:ek.publicKey});await edge.sync();
    assert.equal(edge.origin,origin);assert.equal(edge.snapshot().cursor,1);
    assert.equal(noc.snapshot(POD).quality,'STALE_OR_UNAVAILABLE');assert.equal(noc.snapshot(POD).freshness.stateProducedAtMs,null);
    await noc.close();seedLegacy(legacyNf,v=>{
      const source=v.sources[POD];delete source.frontier;delete source.deliveries;
      delete source.projection.latestStateSequence;delete source.projection.latestProducedAtMs;delete source.projection.lastProducedAtMs;
    });
    noc=await startNoc({filename:legacyNf,privateKey:nk.privateKey,port:legacyPort,clock:()=>nocNow});
    assert.equal(noc.snapshot(POD).quality,'STALE_OR_UNAVAILABLE');assert.equal(noc.snapshot(POD).cursor,1);
    assert.equal((await edge.sync()).reason,'NO_PENDING_DATA');assert.equal(noc.snapshot(POD).quality,'STALE_OR_UNAVAILABLE');
    edge.apply({kind:'clock',at:1});await edge.sync();
    assert.equal(edge.origin,origin);assert.equal(noc.snapshot(POD).cursor,2);assert.equal(noc.snapshot(POD).quality,'FIXTURE');
    console.log('PASS existing v1 source/NOC checkpoint format reopens without reset; legacy missing capture time remains unknown until a new actual fixture capture is delivered');
  }finally{edge?.close();await noc?.close();}
}
async function legacyPartialPageClock(dir){
  const nk=keyPair(),ek=keyPair(),pk=keyPair(),nf=path.join(dir,'partial-noc.sqlite');
  let now=1000,noc,edge,peer;
  try{
    noc=await startNoc({filename:nf,privateKey:nk.privateKey,clock:()=>now});
    const ef=path.join(dir,'partial-edge.sqlite'),url=noc.url,port=Number(new URL(url).port);
    edge=openEdge({filename:ef,privateKey:ek.privateKey,nocPublicKey:nk.publicKey,pod:POD,nocUrl:url,clock:()=>now});
    noc.addSource({pod:POD,profile:'XS',origin:edge.origin,publicKey:ek.publicKey});
    edge.apply({kind:'clock',at:0});await edge.sync();
    now=40002;const configuration=edge.snapshot().local.configuration;
    edge.apply({kind:'meter',at:1,id:'PM-01',quantity:'energy',sampleId:'legacy-partial',observedAt:1,value:100,
      configVersion:configuration.version,configHash:configuration.hash});
    const state=JSON.parse(readState(ef).body),row=state.queue[0];assert.equal(row.kind,'meter');
    // Exercise a valid partial page through the real receiver: the meter row
    // arrives, but the following current state row remains queued at the source.
    const body=signed({schema:PUSH_SCHEMA,kind:'SOURCE_PAGE',pod:POD,profile:'XS',origin:edge.origin,bootId:edge.bootId,
      from:1,requestId:randomUUID(),path:'FIBRE',trafficClass:'FULL_FIXTURE_TELEMETRY',
      page:{schema:SCHEMA,mode:'SIMULATION_ONLY',stream:edge.origin,head:state.model.seq,pod:POD,events:[row]}},ek.privateKey);
    const frontier={schema:FRONTIER_SCHEMA,kind:'SOURCE_FRONTIER',pod:POD,profile:'XS',origin:edge.origin,pageHash:hash(body.payload),
      deliverySequence:2,sentAtMs:now,head:state.model.seq,stateSequence:state.model.seq,stateProducedAtMs:now,
      path:'FIBRE',trafficClass:'FULL_FIXTURE_TELEMETRY'};
    assert.equal((await post(noc.url,body,header(frontier,ek.privateKey))).status,200);
    const projection=noc.snapshot(POD);assert.equal(projection.cursor,2);assert.equal(projection.snapshotReceivedAt,1000);
    assert.equal(projection.quality,'CATCHING_UP');
    const stored=JSON.parse(readState(nf).body).sources[POD];
    assert.equal(decoded(stored.receipts.at(-1).packet,nk.publicKey).receivedAt,40002);
    await noc.close();seedLegacy(nf,v=>{
      delete v.lastNocClockMs;delete v.sources[POD].frontier;delete v.sources[POD].deliveries;
    });
    now=1001;noc=await startNoc({filename:nf,privateKey:nk.privateKey,port,clock:()=>now});
    peer=openEdge({filename:path.join(dir,'partial-peer.sqlite'),privateKey:pk.privateKey,nocPublicKey:nk.publicKey,
      pod:'XS-PEER',nocUrl:url,clock:()=>now});
    noc.addSource({pod:'XS-PEER',profile:'XS',origin:peer.origin,publicKey:pk.publicKey});peer.apply({kind:'clock',at:0});
    const before=readState(nf);await assert.rejects(()=>peer.sync(),/NOC_REJECTED:CLOCK/);assert.deepEqual(readState(nf),before);
    assert.equal(noc.snapshot('XS-PEER').quality,'CLOCK_UNCERTAIN');assert.equal(noc.snapshot(POD).clockHighWaterMs,40002);
    assert.deepEqual(JSON.parse(readState(nf).body).sources[POD].projection,stored.projection);
    console.log('PASS legacy partial meter page: immutable original ACK time exceeds last snapshot receipt; global clock fallback retains that later time and rejects another pod after rollback');
  }finally{edge?.close();peer?.close();await noc?.close();}
}
async function main(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-v63-freshness-'));
  try{
    if(mutation){
      if(mutation==='forget-read-clock')await clockAndLegacy(dir);
      else await boundedCase(dir,{age:mutation==='receipt-age-only'?30001:0,updates:mutation==='ignore-frontier'?1:0,lostAck:false,restart:false});
      throw Error('MUTANT_SURVIVED');
    }
    let cases=0;
    for(const age of [0,30000,30001,90000])for(const updates of [0,1,10])for(const lostAck of [false,true])for(const restart of [false,true]){
      await boundedCase(dir,{age,updates,lostAck,restart});cases++;
    }
    assert.equal(cases,48);
    console.log('PASS bounded runtime refinement: 48 actual signed HTTP/SQLite cases = 4 capture ages × 3 queued-update counts × lost ACK/no loss × restart/no restart; fresh, stale and catching-up controls are nonvacuous');
    await frontierControls(dir);await clockAndLegacy(dir);await legacyPartialPageClock(dir);
    for(const name of ['ignore-frontier','receipt-age-only','forget-read-clock']){
      const child=spawnSync(process.execPath,['--no-warnings',__filename,'--mutation='+name],{encoding:'utf8',timeout:15000,maxBuffer:1024*1024});
      assert.equal(child.error,undefined);assert.notEqual(child.status,0);
      assert.match(child.stderr,name==='forget-read-clock'?/NOC_READ_CLOCK_ROLLBACK/:/FRESHNESS_ORACLE first delivery/);
      assert.doesNotMatch(child.stderr,/MUTANT_SURVIVED|MUTATION_TARGET|SyntaxError/);
      console.log('PASS actual-code mutation witness killed: '+name+' by '+(name==='forget-read-clock'?'durable read-clock assertion':'first-delivery freshness assertion'));
    }
    console.log('VERIFIED IN SIMULATION: local signed reporting freshness under shared nonregressing fixture clocks, bounded history/replay retention and a trusted source key. No hardware-clock, physical WAN, multi-host or workload-owner authority claim.');
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
