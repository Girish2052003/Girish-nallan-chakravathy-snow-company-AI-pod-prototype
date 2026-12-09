'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {randomUUID,generateKeyPairSync,sign}=require('node:crypto');
const {openModePanel,signModeIntent,verifyModeReceipt,MAX_TTL_MS}=require('../runtime/snow-v6/intrusion-mode');
const {runIntrusionDemo}=require('../runtime/snow-v6/intrusion-demo');

async function main(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-ids-mode-review-'));
  const keys=()=>generateKeyPairSync('ed25519'),operator=keys(),panelKey=keys(),untrusted=keys();
  const identity={pod:'XS-01',profile:'XS',origin:randomUUID()};
  let now=1000,panel,peer;
  const opts={filename:path.join(dir,'mode.db'),identity,operatorPublicKey:operator.publicKey,
    panelPrivateKey:panelKey.privateKey,clock:()=>now};
  const command=(sequence,set,issued=now,expires=now+100)=>signModeIntent(identity,sequence,set,issued,expires,operator.privateKey);
  const local=(door,motion,powered=true)=>panel.observeContacts({sampleId:'fixture',doorOpen:door,motion,powered});
  function alter(packet,fields,privateKey=operator.privateKey){
    const payload=JSON.stringify({...JSON.parse(packet.payload),...fields});
    return {payload,signature:sign(null,Buffer.from(payload),privateKey).toString('base64')};
  }
  try{
    panel=openModePanel(opts);
    assert.throws(()=>panel.apply(command(1,false)),/PANEL_UNAVAILABLE/);
    assert(local(true,null).triggered);
    assert(local(false,false).triggered);
    assert.equal(local(null,null,false).quality,'UNAVAILABLE');
    const before=command(1,false);
    assert.throws(()=>panel.apply(before),/PANEL_UNAVAILABLE/);
    for(const delta of [{profile:'P40'},{pod:'OTHER'},{origin:randomUUID()},{role:'BMS_LOCAL'},
      {scope:'PRODUCTION'},{kind:'RESET'},{device:'FACP-01'},{sequence:3},{set:'false'},
      {issuedAtMs:now+1},{expiresAtMs:now},{expiresAtMs:now+MAX_TTL_MS+1},{extra:true}]) {
      assert.throws(()=>panel.apply(alter(before,delta)),/IDS_MODE/);
    }
    assert.throws(()=>panel.apply(alter(before,{},untrusted.privateKey)),/SIGNATURE/);
    const altered={payload:alter(before,{set:true}).payload,signature:before.signature};
    assert.throws(()=>panel.apply(altered),/SIGNATURE/);
    assert.equal(local(false,false).armed,true);
    peer=openModePanel(opts);
    const changed=panel.apply(before);
    assert.equal(changed.duplicate,false);
    verifyModeReceipt(changed.receipt,panelKey.publicKey,before,identity);
    assert.throws(()=>verifyModeReceipt(changed.receipt,untrusted.publicKey,before,identity),/SIGNATURE/);
    assert.throws(()=>verifyModeReceipt(changed.receipt,panelKey.publicKey,command(1,true),identity),/RECEIPT/);
    assert.throws(()=>peer.observeContacts({sampleId:'stale',doorOpen:true,motion:false,powered:true}),/WRITER_CONFLICT/);
    peer.close();peer=null;
    assert.equal(local(true,true).armed,false);assert.equal(local(true,true).triggered,false);
    panel.close();panel=openModePanel(opts);
    now+=200;
    assert.deepEqual(panel.apply(before),{duplicate:true,receipt:changed.receipt});
    assert.throws(()=>panel.apply(command(1,true)),/SEQUENCE/);
    const expired=command(2,true,1000,1200);
    assert.throws(()=>panel.apply(expired),/EXPIRED/);
    now=1199;panel.close();panel=openModePanel(opts);
    assert.throws(()=>panel.apply(expired),/CLOCK_ROLLBACK/);
    now=1300;const set=command(2,true);
    assert.equal(verifyModeReceipt(panel.apply(set).receipt,panelKey.publicKey,set,identity).armed,true);
    assert.equal(local(null,false).quality,'UNAVAILABLE');assert.equal(local(false,true).triggered,true);
    assert.throws(()=>panel.apply(before),/SEQUENCE/);
    now+=5001;
    assert.throws(()=>panel.apply(command(3,false)),/PANEL_UNAVAILABLE/);
    assert.deepEqual(panel.apply(set).receipt, panel.apply(set).receipt);
    assert(local(false,false,true).triggered);
    assert.equal(panel.apply(command(3,false)).duplicate,false);
    assert.throws(()=>openModePanel({...opts,operatorPublicKey:untrusted.publicKey}),/IDENTITY_OR_INTEGRITY/);
    console.log('PASS scoped operator identity, device, TTL, sequence, conflicting intent, duplicate receipts, restart, clock rollback and stale writer');
    const report=await runIntrusionDemo();
    assert.deepEqual(report.operatorMode,{signedUnset:true,signedSet:true,durableRetry:true,bmsHoldRetained:true,physicalWrites:0});
    assert.deepEqual(report.finalCursors,{NOC_DIRECT:3,BMS_LOCAL:3});
    assert.equal(report.noActuation,true);
    console.log('PASS actual dual signed observation routes consume local simulated mode changes; independent BMS protection remains latched');
  }finally{peer?.close();panel?.close();fs.rmSync(dir,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
