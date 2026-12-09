'use strict';
// Reproducible, disposable IDS dual-route exercise. Generated fixture keys and
// SQLite state remain in a private temporary directory and are never returned.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {generateKeyPairSync,randomUUID}=require('node:crypto');
const {openIntrusionSource,startIntrusionReceiver,ROLES,LIMITS}=require('./intrusion-reporting');
const {create,step,snapshot}=require('./model');
const {openModePanel,signModeIntent,verifyModeReceipt}=require('./intrusion-mode');
const {applyNominal}=require('./observation-fixture');

async function runIntrusionDemo(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-ids-demo-'));
  const sourceKey=generateKeyPairSync('ed25519'),keys=Object.fromEntries(ROLES.map(r=>[r,generateKeyPairSync('ed25519')]));
  const identity={pod:'XS-01',profile:'XS',origin:randomUUID()};
  let now=1000,source,panel,receivers={};
  const operatorKey=generateKeyPairSync('ed25519'),panelKey=generateKeyPairSync('ed25519');
  const panelOptions={filename:path.join(dir,'mode.db'),identity,operatorPublicKey:operatorKey.publicKey,
    panelPrivateKey:panelKey.privateKey,clock:()=>now};
  const setMode=(sequence,set)=>{
    const intent=signModeIntent(identity,sequence,set,now,now+1000,operatorKey.privateKey);
    const result=panel.apply(intent);
    assert.equal(verifyModeReceipt(result.receipt,panelKey.publicKey,intent,identity).armed,set);
    return intent;
  };
  const options=role=>({filename:path.join(dir,role+'.db'),...identity,role,sourcePublicKey:sourceKey.publicKey,
    privateKey:keys[role].privateKey,clock:()=>now,staleAfterMs:5000});
  function openSource(){source=openIntrusionSource({filename:path.join(dir,'source.db'),...identity,privateKey:sourceKey.privateKey,clock:()=>now,
    destinations:Object.fromEntries(ROLES.map(r=>[r,{url:receivers[r].url,publicKey:keys[r].publicKey}]))});}
  const capture=(sampleId,doorOpen)=>panel.observeContacts({sampleId,doorOpen,motion:false,powered:true});
  let bms=applyNominal(create('XS','XS-01'));
  bms=step(bms,{kind:'job',at:0,id:'IDS-LOCAL-JOB',watts:9000,portable:false,checkpoint:true});
  function applyReceivedBms(){
    const view=receivers.BMS_LOCAL.snapshot(),record=view.observation;
    assert.equal(view.quality,'FRESH');assert(record);assert.equal(view.role,'BMS_LOCAL');
    // Both fixtures share integer-second demonstration time. Only received
    // observations enter the existing BMS predicate; this is no field adapter.
    for(const [point,value] of [['intrusion_armed',record.armed],['intrusion_triggered',record.triggered]])
      bms=step(bms,{kind:'observation',point,value,quality:record.quality,at:view.atMs/1000,observedAt:record.observedAtMs/1000});
    return snapshot(bms);
  }
  try{
    for(const role of ROLES)receivers[role]=await startIntrusionReceiver(options(role));
    panel=openModePanel(panelOptions);
    openSource();source.observe(capture('alarm-1',true));
    await receivers.BMS_LOCAL.close();await assert.rejects(source.deliver('BMS_LOCAL'));
    await source.deliver('NOC_DIRECT');
    assert.equal(receivers.NOC_DIRECT.snapshot().alarm.status,'ACTIVE');
    assert.equal(source.snapshot().routes.BMS_LOCAL.cursor,0);
    const independentPathDuringBmsLoss=true;

    now=2000;receivers.BMS_LOCAL=await startIntrusionReceiver(options('BMS_LOCAL'));await receivers.NOC_DIRECT.close();
    source.close();openSource();await source.deliver('BMS_LOCAL');
    let bmsView=applyReceivedBms();
    assert(bmsView.alarms.some(a=>a.id==='intrusion'&&a.priority===1&&a.basis==='OBSERVATION_DERIVED'));
    assert(bms.observationHoldLatched);assert.equal(bms.jobs[0].owner,'THROTTLED');
    now=3000;const unset=setMode(1,false);
    panel.close();panel=openModePanel(panelOptions);assert(panel.apply(unset).duplicate);
    const unsetReading=capture('clear-2',true);
    assert.equal(unsetReading.armed,false);assert.equal(unsetReading.triggered,false);
    source.observe(unsetReading);await source.deliver('BMS_LOCAL');
    await assert.rejects(source.deliver('NOC_DIRECT'));
    bmsView=applyReceivedBms();assert(!bmsView.alarms.some(a=>a.id==='intrusion'));
    assert(bms.observationHoldLatched&&bms.observationHold);assert.equal(bms.jobs[0].owner,'THROTTLED');
    const bmsDuringNocLoss=true,bmsPredicateAndHold=true;

    await receivers.BMS_LOCAL.close();now=4000;setMode(2,true);const third=capture('alarm-3',true);source.observe(third);
    for(const role of ROLES)await assert.rejects(source.deliver(role));
    assert.deepEqual(ROLES.map(r=>source.snapshot().routes[r].pending),[2,1]);
    const bothLostQueued=true;
    assert.equal(source.observe(third).duplicate,true);source.close();
    for(const role of ROLES)receivers[role]=await startIntrusionReceiver(options(role));
    openSource();assert.equal(source.snapshot().head,3);now=5000;
    await source.deliver('NOC_DIRECT');
    assert.equal(receivers.NOC_DIRECT.snapshot().quality,'BACKLOG');
    assert.equal(receivers.NOC_DIRECT.snapshot().alarm.status,'UNKNOWN');
    const queuedClearNotCurrent=true;
    await source.deliver('NOC_DIRECT');await source.deliver('BMS_LOCAL');
    for(const role of ROLES){assert.equal(source.snapshot().routes[role].cursor,3);assert.equal(receivers[role].snapshot().alarm.status,'ACTIVE');}
    const restartDeduplicated=true;

    now=10000;assert.equal(receivers.NOC_DIRECT.snapshot().quality,'STALE');
    assert.equal(receivers.NOC_DIRECT.snapshot().alarm.status,'UNKNOWN');
    const captureAgeChecked=true;now=9000;
    assert.equal(receivers.NOC_DIRECT.snapshot().quality,'CLOCK_UNCERTAIN');
    await receivers.NOC_DIRECT.close();receivers.NOC_DIRECT=await startIntrusionReceiver(options('NOC_DIRECT'));
    assert.equal(receivers.NOC_DIRECT.snapshot().quality,'CLOCK_UNCERTAIN');
    const clockRollbackChecked=true;
    return {schema:'snow.ids-demo/1',mode:'SIMULATION_ONLY',source:{url:'https://power.snowpod.eu/',article:'part-ids'},
      operatorMode:{signedUnset:true,signedSet:true,durableRetry:true,bmsHoldRetained:bms.observationHoldLatched,physicalWrites:0},
      independentPathDuringBmsLoss,bmsDuringNocLoss,bmsPredicateAndHold,bothLostQueued,restartDeduplicated,
      queuedClearNotCurrent,captureAgeChecked,clockRollbackChecked,noActuation:true,
      captures:3,finalCursors:{NOC_DIRECT:3,BMS_LOCAL:3},limits:LIMITS,
      scope:'One generated IDS source, two independently stopped loopback HTTP recipients and persistent SQLite files; existing simulated BMS P1/local hold; no physical write or real alert.',
      remaining:'Installed IDS protocol, production identities, approved routing/acknowledgment policy, independently surveyed carriers and actual alarm delivery require authorized field acceptance.'};
  }finally{
    panel?.close();source?.close();for(const receiver of Object.values(receivers))await receiver.close();fs.rmSync(dir,{recursive:true,force:true});
  }
}
if(require.main===module)runIntrusionDemo().then(result=>console.log(JSON.stringify(result,null,2))).catch(e=>{console.error(e);process.exitCode=1;});
module.exports={runIntrusionDemo};
