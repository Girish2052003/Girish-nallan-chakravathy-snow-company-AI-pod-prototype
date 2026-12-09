'use strict';
// Historical counterexample against main45df256, not a passing acceptance test.
// Local loopback, temporary SQLite and ephemeral generated signing keys only.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),net=require('node:net'),crypto=require('node:crypto');
const repo=path.resolve(process.argv[2]||path.join(__dirname,'../../../snow-nexus'));
const {startNoc,openEdge}=require(path.join(repo,'runtime/snow-v6/push-sync'));
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-v63-stale-page-'));
 const nkey=crypto.generateKeyPairSync('ed25519'),ekey=crypto.generateKeyPairSync('ed25519');
 const socket=net.createServer();await new Promise(r=>socket.listen(0,'127.0.0.1',r));const port=socket.address().port;await new Promise(r=>socket.close(r));
 let now=1000,edge,noc;
 try{
  edge=openEdge({filename:path.join(dir,'edge.sqlite'),privateKey:ekey.privateKey,nocPublicKey:nkey.publicKey,nocUrl:'http://127.0.0.1:'+port+'/report',clock:()=>now});
  edge.apply({kind:'clock',at:0});
  await assert.rejects(()=>edge.sync(),/fetch failed/);
  assert.equal(edge.snapshot().pending,true);
  now=101000;edge.apply({kind:'grid',up:false,at:100});
  assert.equal(edge.snapshot().local.running,0);assert.equal(edge.snapshot().local.gridAvailable,false);
  noc=await startNoc({filename:path.join(dir,'noc.sqlite'),privateKey:nkey.privateKey,port,clock:()=>now,staleAfterMs:30000});
  noc.addSource({pod:'XS-01',profile:'XS',origin:edge.origin,publicKey:ekey.publicKey});
  const ack=await edge.sync(),reported=noc.snapshot('XS-01'),actual=edge.snapshot();
  assert.equal(reported.quality,'FIXTURE');assert.equal(reported.snapshot.running,9);assert.equal(reported.snapshot.gridAvailable,true);
  assert.equal(actual.queued,1);assert.equal(actual.local.running,0);
  console.log(JSON.stringify({counterexample:'OLD_FIRST_DELIVERY_IS_RECLASSIFIED_FRESH',sourceFile:'runtime/snow-v6/push-sync.js',
   sourceSha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(repo,'runtime/snow-v6/push-sync.js'))).digest('hex'),
   initialCaptureClockMs:1000,currentClockMs:now,nocStaleAfterMs:30000,ack,
   noc:{quality:reported.quality,snapshotAt:reported.snapshot.at,snapshotReceivedAt:reported.snapshotReceivedAt,running:reported.snapshot.running,gridAvailable:reported.snapshot.gridAvailable,cursor:reported.cursor,head:reported.head},
   actualEdge:{snapshotAt:actual.local.at,running:actual.local.running,gridAvailable:actual.local.gridAvailable,queued:actual.queued},
   scope:'Reporting freshness only; no claim of duplicate job execution or physical behavior.'},null,2));
  await edge.sync();const caughtUp=noc.snapshot('XS-01');assert.equal(caughtUp.snapshot.running,0);
  console.log('After a separate second sync, NOC receives the current grid-loss state. The first accepted old page was incorrectly labeled FIXTURE rather than stale/catching up.');
 }finally{edge?.close();await noc?.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
