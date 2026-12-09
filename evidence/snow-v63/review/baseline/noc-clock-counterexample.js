'use strict';
// Root review witness, retained before the durable NOC high-water correction.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {generateKeyPairSync,createHash}=require('node:crypto');
const repo=path.resolve(__dirname,'../../../snow-nexus'),file=path.join(repo,'runtime/snow-v6/push-sync.js');
const {startNoc,openEdge}=require(file);
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-clock-review-')),nk=generateKeyPairSync('ed25519'),ek=generateKeyPairSync('ed25519');
 let now=1000,noc,edge;
 try{
  noc=await startNoc({filename:path.join(dir,'noc.sqlite'),privateKey:nk.privateKey,clock:()=>now});
  edge=openEdge({filename:path.join(dir,'edge.sqlite'),privateKey:ek.privateKey,nocPublicKey:nk.publicKey,nocUrl:noc.url,clock:()=>now});
  noc.addSource({pod:'XS-01',profile:'XS',origin:edge.origin,publicKey:ek.publicKey});
  edge.apply({kind:'clock',at:0});await edge.sync();assert.equal(noc.snapshot('XS-01').quality,'FIXTURE');
  now=100000;const aged=noc.snapshot('XS-01');assert.equal(aged.quality,'STALE_OBSERVATION');
  now=2000;const reversed=noc.snapshot('XS-01');assert.equal(reversed.quality,'FIXTURE');
  console.log(JSON.stringify({counterexample:'NOC_CLOCK_READ_ROLLBACK_RESURRECTS_FRESHNESS',sourceSha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),
   captureClockMs:1000,laterReadClockMs:100000,laterQuality:aged.quality,reversedReadClockMs:2000,reversedQuality:reversed.quality,
   snapshotReceivedAt:reversed.snapshotReceivedAt,scope:'Read-side fixture reporting freshness only; no hardware or ownership claim.'},null,2));
 }finally{edge?.close();await noc?.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1;});
