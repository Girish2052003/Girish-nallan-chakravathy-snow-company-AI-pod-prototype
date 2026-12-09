'use strict';
// Integration acceptance: run the real local fixture services and CPU workers.
// These checks inspect actual results, emitted HTTP requests and durable replay.
const assert=require('node:assert/strict');
const {runDemo}=require('../runtime/snow-v6/review-demo');

async function main(){
  const https=require('node:https'),originalGet=https.get,requests=[],originalFetch=globalThis.fetch;
  https.get=function(options,...args){
    if(options.path==='/redfish/v1/Systems/bmc-1'){
      assert.equal(options.host,'127.0.0.1');assert.equal(options.rejectUnauthorized,true);
      assert.equal(options.minVersion,'TLSv1.3');requests.push({method:'GET',path:options.path});
    }
    return originalGet.call(this,options,...args);
  };
  globalThis.fetch=async(input,options={})=>{
    const url=new URL(typeof input==='string'?input:input.url);
    assert.equal(url.protocol,'http:');assert.equal(url.hostname,'127.0.0.1');
    assert(['GET','POST'].includes(options.method??'GET') || (options.method==='PATCH' && /^\/exercise\/redfish\/v1\/Chassis\/BMC-[1-9]\/Power$/.test(url.pathname)));
    requests.push({method:options.method??'GET',path:url.pathname});
    return originalFetch(input,options);
  };
  let r;
  try{r=await runDemo();}finally{https.get=originalGet;globalThis.fetch=originalFetch;}
  const result=id=>{const check=r.checks.find(c=>c.id===id);assert(check,id);return check.evidence;};
  assert.deepEqual(r.phases[0].activePods,['XS-01']);
  assert.deepEqual(r.phases[1].activePods,['XS-01','L-02']);
  assert(r.phases.every(p=>p.nocCount===1));
  assert.equal(result('initial').cpuJobs,3);
  assert.equal(result('initial').multiplyAccumulates,3*32768);
  assert.equal(result('wan').offline.nocAsh,false);
  assert.equal(result('wan').offline.localAsh,true);
  assert.equal(result('wan').offline.quality,'STALE_OBSERVATION');
  assert(result('wan').replayDidNotDuplicate);
  assert.equal(result('wan').cellularBudget.firstDelivery.records,2);
  assert(result('wan').cellularBudget.firstSequenceLag>0);
  assert.equal(result('wan').cellularBudget.qualityDuringCatchup,'CATCHING_UP');
  assert.equal(result('wan').finalCursor,result('wan').finalHead);
  for(const [mode,readings] of Object.entries(result('telemetry').modes)){
    assert.equal(Object.keys(readings).length,3);
    assert.equal(readings.bmcHealth.transportSecurity,'REDFISH_MUTUALLY_PINNED_TLS_1_3');
    assert.equal(readings.bmcHealth.podId,'XS-01');assert.equal(readings.bmcHealth.deviceId,'bmc-1');
    for(const reading of Object.values(readings))assert.equal(reading.usable,mode==='ok');
  }
  const journal=result('telemetry').nocReadings;
  assert.equal(journal.length,12);assert.equal(new Set(journal.map(row=>row.sequence)).size,12);
  for(const [scenario,quality] of Object.entries({ok:'SIMULATED',stale:'STALE',missing:'UNAVAILABLE',invalid:'INVALID'})){
    const captured=journal.filter(row=>row.scenario===scenario).map(row=>row.reading);
    assert.deepEqual(captured.map(row=>row.protocol),['modbus','snmp','redfish']);
    for(const row of captured){
      const observed=result('telemetry').modes[scenario][row.quantity];
      for(const field of Object.keys(row))assert.deepEqual(row[field],observed[field]);
      assert.equal(row.quality,quality);assert.equal(row.podId,'XS-01');
    }
  }
  const capture=result('telemetry').pm01Capture;
  assert.equal(capture.receipts.length,11);
  for(const field of capture.fields){
    const row=capture.receipts.find(r=>r.quantity===field.quantity&&r.channel===field.channel);
    assert(row);assert.equal(row.value,field.value);assert.equal(row.unit,field.unit);assert.equal(row.configHash,capture.sourceConfigHash);
  }
  assert.equal(result('identity').devices.length,11);
  assert(result('identity').devices.every(d=>d.version===2&&d.oldKeyRejected&&d.currentKeyAccepted));
  assert.equal(result('identity').revokedAfterRestart,11);
  assert.deepEqual(result('cap').shed.map(s=>[s.at,s.server]),[[377,3],[387,2]]);
  assert(result('cap').perServerCapEvidence.every(c=>c.measuredHardwareMilliseconds===null));
  assert.equal(result('p40').deviceKeys,23);assert.equal(result('p40').revokedAfterRestart,23);
  assert(result('p40').devices.every(d=>d.version===2&&d.oldKeyRejected&&d.currentKeyAccepted));assert.equal(result('p40').oneFeedCaps,0);
  assert.deepEqual(result('cap').wireCaps.map(r=>r.status),['CONFIRMED','HOLD','CONFIRMED','HOLD','CONFIRMED','CONFIRMED','CONFIRMED']);
  assert(result('cap').wireCaps.every(r=>r.receipts.length===9&&r.physicalWrites===0));
  const releases=result('cap').wireCaps.filter(batch=>batch.receipts.every(row=>row.requestedW===null));
  assert.deepEqual(releases.map(batch=>batch.status), ['HOLD','CONFIRMED','CONFIRMED']);
  assert(releases[1].receipts.every(row=>row.previousW===11700&&row.appliedW===null));
  assert(releases[2].receipts.every(row=>row.previousW===12200&&row.appliedW===null));
  assert(r.plantExercise&&r.protectionExercise);
  const ownership=result('ownership');
  assert(ownership.stoppedBeforeReadback&&ownership.coordinatorRestartPreservedOwnership);
  assert.equal(ownership.destinationCpu.jobs,1);assert.equal(ownership.destinationCpu.multiplyAccumulates,32768);
  assert.deepEqual(ownership.finalReservations.find(x=>x.pod==='XS-01').jobs.sort(),['J-CAP','J-PINNED']);
  assert.deepEqual(ownership.finalReservations.find(x=>x.pod==='L-02').jobs,['J-PORTABLE']);
  assert.equal(result('power').xs.networkOffAt-result('power').xs.lossAt,480);
  assert.equal(result('power').xs.firstServerAt-result('power').xs.returnAt,120);
  assert.equal(result('power').xs.secondServerAt-result('power').xs.firstServerAt,30);
  assert.equal(result('power').p40.fabricOnUps,false);
  const grid=result('power').gridOnly;
  assert.equal(grid.pod,'XS-01');assert(grid.restoredFromDisk);
  const stages=Object.fromEntries(grid.rows.map(row=>[row.step,row]));
  assert.deepEqual(Object.keys(stages),['grid-loss','ups-119','ups-120','ups-479','network-off-480','stale-after-cutoff',
    'grid-return','stable-119','first-server','second-server','all-servers']);
  const outage=stages['grid-loss'].at,restored=stages['grid-return'].at,last=stages['ups-479'];
  assert.equal(last.observedAt-outage,479);assert(last.management&&!last.gridAvailable&&last.running===0);
  assert(stages['ups-119'].alarms.some(a=>a.id==='ups-initial'&&a.priority===2));
  assert(stages['ups-120'].alarms.some(a=>a.id==='ups-prolonged'&&a.priority===1));
  assert.deepEqual([stages['network-off-480'].at-outage,stages['network-off-480'].ageMs],[480,1000]);
  assert.equal(stages['stale-after-cutoff'].ageMs,31000);assert.equal(stages['stale-after-cutoff'].quality,'STALE_OBSERVATION');
  for(const row of grid.rows){
    assert.equal(row.path,'FIBRE');
    const offline=['network-off-480','stale-after-cutoff'].includes(row.step);
    assert.equal(row.acknowledged,!offline);
    if(offline){
      assert.equal(row.sequence,last.sequence);assert.equal(row.observedAt,last.observedAt);
      assert.equal(row.management,last.management);
    }else{
      assert.equal(row.quality,'FIXTURE');assert.equal(row.ageMs,0);assert.equal(row.observedAt,row.at);
    }
    const reservations=row.reservations.flatMap(r=>r.jobs);
    assert.equal(reservations.length,new Set(reservations).size);
  }
  assert(grid.replayedCutoff.sequence>last.sequence&&grid.replayedCutoff.sequence<stages['grid-return'].sequence);
  assert.equal(grid.replayedCutoff.observedAt,outage+480);assert.equal(grid.replayedCutoff.receivedBy,restored);
  assert.equal(grid.replayedCutoff.management,false);
  assert.deepEqual(['grid-return','stable-119','first-server','second-server','all-servers'].map(k=>[
    stages[k].observedAt-restored,stages[k].running]),[[0,0],[119,0],[120,1],[150,2],[360,9]]);
  assert.deepEqual(grid.recoveryReadbacks.map(row=>[row.observedAt-restored,row.running]),
    Array.from({length:9},(_,i)=>[120+30*i,i+1]));
  assert(grid.recoveryReadbacks.every((row,i,rows)=>i===0||row.sequence>rows[i-1].sequence));
  const owner=(step,pod)=>stages[step].reservations.find(r=>r.pod===pod).jobs;
  assert(owner('stale-after-cutoff','XS-01').includes('J-PORTABLE'));
  assert.deepEqual(owner('stale-after-cutoff','L-02'),[]);assert.deepEqual(owner('grid-return','L-02'),['J-PORTABLE']);
  assert.deepEqual(owner('second-server','XS-01'),['J-CAP','J-PINNED']);
  assert.equal(stages['all-servers'].jobs.find(j=>j.id==='J-PINNED').owner,'LOCAL');
  const meters=result('meters');assert.equal(meters.rows.length,13);
  assert.deepEqual(meters.wireHeat.map(x=>x.configVersion),[1,2]);
  for(const block of meters.wireHeat){
    assert.equal(block.gateway,'PCP-01');assert.equal(block.rows.length,5);
    for(const row of block.rows){
      assert.equal(row.transport,'REAL_LOOPBACK_SOCKET');assert.equal(row.fixtureUnit,2);
      assert(meters.rows.some(saved=>saved.id===row.id&&saved.quantity===row.quantity&&
        saved.value===row.value&&saved.observedAt===row.observedAtMs/1000&&saved.configHash===block.configHash));
    }
  }
  assert(meters.rows.some(m=>m.id==='HM-FARM'&&m.unit==='kWhth'&&m.source==='PCP-01_FIXTURE'));
  assert(meters.rows.some(m=>m.id==='PM-01'&&m.unit==='kWh'));
  assert(meters.rows.some(m=>m.configuration.version===1)&&meters.rows.some(m=>m.configuration.version===2));
  assert(meters.intervals.some(i=>i.allocation==='CROSSES_CONFIGURATION_NO_SPLIT_ESTIMATED'));
  const alarms=result('alarms');assert.equal(alarms.rows.length,42);assert.equal(alarms.supplementalRows,1);
  assert.deepEqual([...new Set(alarms.rows.map(x=>x.priority))].sort(),[1,2,3]);
  assert(alarms.rows.every(x=>x.positive&&x.negative&&x.recovery&&x.staleUnknown));
  assert.equal(alarms.integratedHotAlarm.basis,'OBSERVATION_DERIVED');
  assert.equal(alarms.injectedAlarm.basis,'INJECTED_ALARM');
  assert.equal(result('advisory').advisory.sourceStatus,'unavailable');
  assert.equal(result('advisory').advisory.local.ashMode,true);
  assert(result('advisory').expired.every(s=>s.warnings.every(w=>w.state==='EXPIRED')));
  assert(result('advisory').localControlUnchanged);
  assert.equal(result('manual-sensors').readings.length,14);
  assert.equal(result('manual-sensors').staleUnknownTags.length,14);
  assert.deepEqual(result('manual-sensors').simultaneousP1,['inlet-hot','inlet-cold']);
  assert(result('manual-sensors').latchSurvivesFreshNominalFrame);
  const reporting=result('reporting');
  assert.equal(reporting.raised.header.status,'Fault');
  assert(reporting.raised.events.some(e=>e.id==='inlet-hot'&&e.kind==='RAISED'));
  assert(reporting.cleared.events.some(e=>e.id==='inlet-hot'&&e.kind==='CLEARED'));
  assert(reporting.reporterRestoreDeduplicated);
  assert.equal(reporting.facility.meanKW,126);assert.equal(reporting.facility.energyKWh,0.35);
  assert.equal(reporting.incomplete.energyKWh,null);assert(reporting.incomplete.gaps.length>0);
  assert.equal(reporting.pue.value,null);assert.equal(reporting.pue.reason,'MISSING_IT_NETWORK_BOUNDARY');
  assert.notEqual(reporting.unknownHeader.status,'Normal');
  const intrusion=result('intrusion');
  assert.equal(intrusion.schema,'snow.ids-demo/1');assert.equal(intrusion.mode,'SIMULATION_ONLY');
  for(const name of ['independentPathDuringBmsLoss','bmsDuringNocLoss','bmsPredicateAndHold',
    'bothLostQueued','restartDeduplicated','queuedClearNotCurrent','captureAgeChecked','clockRollbackChecked','noActuation'])
    assert.equal(intrusion[name],true,'W35 '+name);
  assert.deepEqual(intrusion.finalCursors,{NOC_DIRECT:3,BMS_LOCAL:3});
  assert.equal(r.checks.length,14);
  assert.deepEqual(r.requirements.map(x=>x.id),Array.from({length:9},(_,i)=>'T0'+(i+1)));
  assert(r.requirements.every(q=>q.remaining.length&&q.hardware==='STILL_OPEN'));
  assert.equal(r.requirements[8].cluster,'STILL_OPEN');assert.equal(r.clusterExecuted,false);
  assert(r.cleanup.temporaryStateRemoved);assert.equal(r.cleanup.privateKeysExported,false);
  assert(!JSON.stringify(r).includes('PRIVATE KEY'));
  for(const route of ['/report','/bridge/observation','/api/dispatch','/api/result','/redfish/v1/Systems/bmc-1'])
    assert(requests.some(r=>r.path===route),route+' was actually used');
  assert(!requests.some(r=>/reset|shutdown|power\/write/.test(r.path)));
  console.log('PASS integrated review demo: one XS + one NOC, then a P40 edge; '+requests.length+' actual loopback HTTP calls');
  console.log('PASS T01–T09 executable simulation evidence: signed durable reporting, three protocol qualities, device keys, 42+1 alarms, CPU ownership, power/caps, capture provenance and advisory separation');
  console.log('PASS source CPU termination precedes accepted stop readback and destination CPU execution; temporary state and runtime keys removed');
  console.log('PASS fourteen raw sensor tags, priority symbols and alarm transitions, time-weighted PM-01 energy with explicit gaps and unavailable PUE');
  console.log('PASS W35 independent IDS paths, separate signed receipts, durable replay, BMS-derived P1 and retained local hold; no physical panel control');
  console.log('STILL OPEN: isolated Kubernetes execution, production transport/IAM, approved device/specification maps and authorized hardware measurements');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
