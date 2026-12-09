'use strict';

// Reproducible, isolated integration exercise. All addresses are loopback;
// Ed25519 keys and SQLite files live only in a freshly created temporary folder.
// Real work here means local sockets, signatures, durable files and CPU threads.
// Electrical plants, telemetry values, link selection and time are simulations.
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const crypto=require('node:crypto');
const {setTimeout:sleep}=require('node:timers/promises');
const {create,snapshot,LIMITS}=require('./model');
const {applyFixture}=require('./recovery');
const {startNoc,openEdge}=require('./push-sync');
const {controller}=require('./identity');
const {createTelemetryBench,issueRedfishFixtureIdentities}=require('./bench');
const {openCoordinator,createLocalEdge,fixtureIdentity}=require('./workload-bridge');
const {energyIntervals}=require('./validation');
const alarmInput=require('./alarm-observations');
const {catalog}=require('./alarms');
const {fleetView}=require('./fleet');
const {view:advisoryView}=require('./advisories');
const {fixtureSnapshot}=require('../hazards');
const {NOMINAL,ALARM_CASES}=require('./review-demo-fixtures');
const {TAGS}=require('./manual-sensors');
const {alarmHeader,createAlarmReporter,fromMeterReceipt,powerWindow,pue}=require('./reporting');
const {openRackCapFixture}=require('./rack-cap-fixture');
const {runIntrusionDemo}=require('./intrusion-demo');

const VERIFIED='VERIFIED_IN_SIMULATION';
const MANUAL='https://power.snowpod.eu/';
const source=(article)=>({url:MANUAL,manualArticle:article});
const key=()=>crypto.generateKeyPairSync('ed25519');
const sign=(payload,pair)=>crypto.sign(null,Buffer.from(payload),pair.privateKey);

async function until(fn){
  for(let n=0;n<100;n++){const value=fn();if(value)return value;await sleep(20);}
  throw Error('DEMO_CPU_RECEIPT_TIMEOUT');
}
function exerciseAlarmCatalog(){
  function seed(profile,values={}){
    let s=alarmInput.initial(profile);
    for(const [point,value] of Object.entries({...NOMINAL,...values})){
      if(alarmInput.POINTS[point].profiles.includes(profile))
        s=alarmInput.observe(s,{point,value,at:0,observedAt:0,quality:'SIMULATED'},profile);
    }
    return s;
  }
  const rows=[];
  assert.deepEqual(ALARM_CASES.map(x=>x[0]).sort(),Object.keys(catalog).sort());
  for(const [id,profile,values,end,priority] of ALARM_CASES){
    assert(!alarmInput.evaluate(seed(profile),0,profile).alarms.some(a=>a.id===id));
    let s=seed(profile,values);
    for(let at=60;at<=end;at+=60)for(const [point,entry] of Object.entries(s.points))
      s=alarmInput.observe(s,{point,value:entry.value,quality:'SIMULATED',at,observedAt:at},profile);
    const active=alarmInput.evaluate(s,end,profile).alarms.find(a=>a.id===id);
    assert(active);assert.equal(active.priority,priority);assert.equal(active.basis,'OBSERVATION_DERIVED');
    const stale=alarmInput.evaluate(s,end+61,profile);
    assert(stale.unknown.some(a=>a.id===id));
    for(const point of Object.keys(values))s=alarmInput.observe(s,
      {point,value:NOMINAL[point],quality:'SIMULATED',at:end+1,observedAt:end+1},profile);
    assert(!alarmInput.evaluate(s,end+1,profile).alarms.some(a=>a.id===id));
    rows.push({id,profile,priority,positive:true,negative:true,recovery:true,staleUnknown:true,
      basis:active.basis,observationKind:active.observationKind,evidenceScope:'SIMULATION_ONLY'});
  }
  const supplemental=alarmInput.evaluate(seed('P40',{ircs_running:0}),0,'P40');
  assert(supplemental.alarms.some(a=>a.id==='irc-unavailable'&&a.priority===1));
  return {sourceRows:rows.length,supplementalRows:1,rows,
    supplemental:[{id:'irc-unavailable',priority:1,result:VERIFIED,source:source('p40-05-air')}],
    openObligations:alarmInput.OPEN_OBLIGATIONS};
}

async function runDemo({progress=()=>{},protectedSnmp=false}={}){
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'snow-v62-review-demo-'));
  let wall=3000000,noc,authority,coordinator,rackBench;
  const clock=()=>wall;
  const signing=key();
  const report={version:'6.2',implementationRelease:'6.4',mode:'SIMULATION_ONLY',result:VERIFIED,
    physicalWrites:0,externalAlerts:0,productionConnections:0,clusterExecuted:false,
    topology:{initial:{pods:['XS-01'],nocCount:1},expanded:{pods:['XS-01','L-02'],nocCount:1},
      logicalNocServices:['signed outbound telemetry receiver','signed workset coordinator'],
      preauthorizedFutureSite:'L-02 is an immutable allowlist entry; its edge starts only in phase 2'},
    phases:[],checks:[],timeline:[],requirements:[],scope:{
      real:['FC04 over loopback TCP and instrument reads over UDP','mutually authenticated TLS Redfish readings',
        protectedSnmp?'SNMPv3 authPriv over UDP':'SNMPv2c loopback compatibility reader','Ed25519 signatures','SQLite persistence',
        'Nine synthetic cap endpoints with independent readbacks','local CPU thread stop, checkpoint migration and resumed result'],
      simulated:['electrical and cooling state','protocol values','fibre/4G selection','device inventory','seconds on plant timeline'],
      assumptions:['One trusted local operator, one SQLite writer and honest fixture workers.',
        'An authentic key does not attest physical truth. No production VPN or field TLS is exercised.',
        'Observation freshness is a 60-second fixture policy; the signed NOC projection uses a 30-second fixture policy.',
        'The workset coordinator uses 5-second host-time leases and fresh signed observations.']}};
  const sites=[];
  const settings={filename:path.join(directory,'worksets.sqlite'),
    sites:[{pod:'XS-01',profile:'XS',tenant:'tenant-a',country:'IS'},
      {pod:'L-02',profile:'P40',tenant:'tenant-a',country:'IS'}],
    identities:[fixtureIdentity('XS-01'),fixtureIdentity('L-02')],clock};
  const pass=(id,title,evidence)=>{report.checks.push({id,title,status:VERIFIED,evidence});};
  const phase=(id,title,activePods)=>{progress(title);report.phases.push({id,title,activePods,nocCount:1});};
  const state=(site)=>snapshot(site.stage.model);
  function capture(label,site){
    const s=state(site);
    const row={label,pod:s.pod,at:s.at,path:s.transport,grid:s.gridAvailable,management:s.management,
      fabric:s.fabric,running:s.running,ash:s.localAsh,powerHold:s.powerHold,observationHold:s.observationHold,
      capW:s.servers[0].capW,alarms:s.alarms.map(a=>({id:a.id,priority:a.priority,basis:a.basis})),
      jobs:s.jobs.map(j=>({id:j.id,owner:j.owner,server:j.server}))};
    report.timeline.push(row);return row;
  }
  async function apply(site,event){
    // Both paths use the same event, including capture identity and de-duplication.
    const next=applyFixture(site.stage,event),actual=site.reporter.apply(event);
    assert.deepEqual(actual.local,snapshot(next.model));site.stage=next;
    await site.worker?.observe(site.stage.model);
    return state(site);
  }
  const at=(site,time,kind,fields={})=>apply(site,{at:time,kind,...fields});
  async function drain(site){
    const receipts=[];
    for(let i=0;i<64;i++){
      const r=await site.reporter.sync();receipts.push(r);
      if(!r.sent||r.remaining===0)return receipts;
    }
    throw Error('DEMO_SYNC_BOUND');
  }
  function reopen(site){
    site.reporter=openEdge({filename:site.filename,pod:site.pod,profile:site.profile,
      privateKey:site.key.privateKey,nocPublicKey:signing.publicKey,nocUrl:noc.url,clock});
  }
  async function addSite(pod,profile,simAt){
    const site={pod,profile,key:key(),filename:path.join(directory,pod+'.sqlite'),
      stage:{index:0,model:create(profile,pod)}};
    reopen(site);sites.push(site);
    noc.addSource({pod,profile,origin:site.reporter.origin,publicKey:site.key.publicKey});
    await at(site,simAt,'clock');return site;
  }
  function enrollSite(pod,profile,count){
    authority.approvePod(pod,profile);const devices=[];
    for(const [id,role] of [['router-1','router'],['switch-1','switch'],
      ...Array.from({length:count},(_,i)=>['bmc-'+(i+1),'bmc'])]){
      const pair=key(),permit=authority.issue(pod,id,role);
      const proof=authority.beginEnrollment(permit,pod,id,role,pair.publicKey);
      authority.completeEnrollment(pod,id,proof,sign(proof,pair));
      const challenge=authority.challenge(pod,id);
      assert(authority.authenticate(pod,id,challenge,sign(challenge,pair)));
      assert(!authority.authenticate(pod,id,challenge,sign(challenge,pair)));
      devices.push({id,role,pair,fingerprint:authority.inspect(pod,id).fingerprint});
    }
    assert.equal(new Set(devices.map(x=>x.fingerprint)).size,count+2);return devices;
  }
  function rotateAndRevoke(pod,devices){
    const identities=[];
    for(const device of devices){
      const next=key(),challenge=authority.rotationChallenge(pod,device.id,next.publicKey);
      authority.rotateSigned(pod,device.id,challenge,sign(challenge,device.pair),sign(challenge,next));
      const oldProof=authority.challenge(pod,device.id);
      assert(!authority.authenticate(pod,device.id,oldProof,sign(oldProof,device.pair)));
      const currentProof=authority.challenge(pod,device.id);
      assert(authority.authenticate(pod,device.id,currentProof,sign(currentProof,next)));
      device.pair=next;identities.push({id:device.id,role:device.role,version:authority.inspect(pod,device.id).version,
        oldKeyRejected:true,currentKeyAccepted:true});
    }
    for(const device of devices){
      const challenge=authority.revocationChallenge(pod,device.id);
      authority.revokeSigned(pod,device.id,challenge,sign(challenge,device.pair));
    }
    authority.close();authority=controller({stateFile:path.join(directory,'identity.sqlite'),clock,keyTtlMs:1000000});
    for(const device of devices){assert(authority.inspect(pod,device.id).revoked);
      assert.throws(()=>authority.challenge(pod,device.id),/DEVICE/);}
    return identities;
  }
  async function seedObservations(site,time){
    for(const [point,value] of Object.entries(NOMINAL))if(alarmInput.POINTS[point].profiles.includes(site.profile))
      await at(site,time,'observation',{point,value,observedAt:time,quality:'SIMULATED'});
    assert.equal(state(site).alarmUnknown.length,0);await drain(site);
  }
  try{
    noc=await startNoc({filename:path.join(directory,'noc.sqlite'),privateKey:signing.privateKey,clock});
    authority=controller({stateFile:path.join(directory,'identity.sqlite'),clock,keyTtlMs:1000000});
    phase(1,'Start one XS pod and one logical NOC',['XS-01']);
    const xs=await addSite('XS-01','XS',0),xsDevices=enrollSite('XS-01','XS',9);
    for(const [id,watts,portable] of [['J-CAP',13000,false],['J-PORTABLE',9000,true],['J-PINNED',9000,false]])
      await at(xs,0,'job',{id,watts,portable,checkpoint:true});
    coordinator=await openCoordinator(settings);
    xs.worker=createLocalEdge({site:settings.sites[0],identity:settings.identities[0],model:xs.stage.model});
    xs.worker.connect(coordinator.url);
    for(const j of xs.stage.model.jobs)coordinator.registerJob({...j,originPod:xs.pod,tenant:'tenant-a',
      allowedPods:j.portable?['XS-01','L-02']:['XS-01'],allowedCountries:['IS']});
    await xs.worker.sync();await drain(xs);
    const firstCpu=await until(()=>xs.worker.snapshot().worker.execution.latest);
    assert.equal(firstCpu.jobs,3);assert.match(firstCpu.digest,/^[a-f0-9]{64}$/);
    assert.equal(noc.snapshot(xs.pod).snapshot.running,9);
    capture('one XS running before a second edge exists',xs);
    pass('initial','One active XS and one NOC; bounded CPU jobs actually execute',{
      activePods:sites.map(s=>s.pod),cpuJobs:firstCpu.jobs,multiplyAccumulates:firstCpu.multiplyAccumulates,digest:firstCpu.digest});

    progress('Exercise outbound WAN failover and durable reconnect');
    await at(xs,1,'wan',{fibre:false,cellular:true});
    for(let i=0;i<4;i++)await at(xs,1,'clock');
    const cellular=await xs.reporter.sync(),duringCatchup=noc.snapshot(xs.pod);
    assert.equal(cellular.records,xs.reporter.snapshot().newPageRecordLimits['4G']);
    assert.equal(duringCatchup.quality,'CATCHING_UP');assert(duringCatchup.sequenceLag>0);
    await drain(xs);
    assert.equal(cellular.trafficClass,'STATUS_ALARM_METER_TELEMETRY');
    assert.equal(noc.snapshot(xs.pod).snapshot.transport,'4G');capture('fibre cut; telemetry over simulated 4G',xs);
    const last=noc.snapshot(xs.pod);
    await at(xs,2,'wan',{fibre:false,cellular:false});await at(xs,3,'ash',{active:true});
    assert.equal((await xs.reporter.sync()).reason,'WAN_DOWN');wall+=30001;
    assert.equal(noc.snapshot(xs.pod).snapshot.at,last.snapshot.at);
    assert.equal(noc.snapshot(xs.pod).quality,'STALE_OBSERVATION');assert.equal(state(xs).localAsh,true);
    const offline={nocAt:last.snapshot.at,nocAsh:last.snapshot.localAsh,localAt:state(xs).at,
      localAsh:state(xs).localAsh,quality:noc.snapshot(xs.pod).quality,queued:xs.reporter.snapshot().queued};
    const origin=xs.reporter.origin,boot=xs.reporter.bootId;
    xs.reporter.close();reopen(xs);assert.equal(xs.reporter.origin,origin);assert.notEqual(xs.reporter.bootId,boot);
    assert.equal(xs.reporter.snapshot().local.localAsh,true);
    await at(xs,4,'wan',{fibre:true,cellular:true});
    const lost=await xs.reporter.sync({dropAck:true});assert.equal(lost.acknowledged,false);
    const accepted=noc.snapshot(xs.pod);assert(xs.reporter.snapshot().pending);
    xs.reporter.close();await noc.close();
    noc=await startNoc({filename:path.join(directory,'noc.sqlite'),privateKey:signing.privateKey,clock});
    reopen(xs);assert(xs.reporter.snapshot().pending);
    const retry=await xs.reporter.sync();assert(retry.acknowledged);
    assert.equal(noc.snapshot(xs.pod).acceptedPages,accepted.acceptedPages);
    assert.equal(noc.snapshot(xs.pod).snapshotReceivedAt,accepted.snapshotReceivedAt);
    await drain(xs);assert.equal(noc.snapshot(xs.pod).quality,'FIXTURE');
    assert.equal(noc.snapshot(xs.pod).snapshot.transport,'FIBRE');
    pass('wan','Fibre to 4G to total loss to fibre; offline state and signed restart replay',{
      cellular,cellularBudget:{newPageLimits:xs.reporter.snapshot().newPageRecordLimits,
        firstDelivery:duringCatchup.lastDelivery,firstSequenceLag:duringCatchup.sequenceLag,qualityDuringCatchup:duringCatchup.quality},
      offline,restart:'COMPONENT_REOPEN_SAME_SQLITE',sameOriginAfterRestart:true,
      replayDidNotDuplicate:true,finalCursor:noc.snapshot(xs.pod).cursor,finalHead:noc.snapshot(xs.pod).head,
      edgeHasListener:false,fieldVpnVerified:false});

    progress('Read synthetic Modbus, SNMP and Redfish endpoints');
    const protocols={},nocReadings=[];
    const bmc=xsDevices.find(device=>device.id==='bmc-1');
    const redfishIdentity=issueRedfishFixtureIdentities([bmc.id],{authority,podId:xs.pod,
      enrolledKeys:{[bmc.id]:bmc.pair.privateKey}})[bmc.id];
    await at(xs,5,'clock');
    const captureAt=state(xs).at,captureConfig=structuredClone(xs.stage.model.config);
    let electricalBlock;
    for(const mode of ['ok','stale','missing','invalid']){
      const fixture=await createTelemetryBench({clock,mode,profile:xs.profile,podId:xs.pod,redfishIdentity,snmpSecurity:protectedSnmp?'authPriv':'v2c',
        timeoutMs:mode==='missing'?100:1000});
      let value;
      try{
        value=await fixture.readAll();
        if(mode==='ok')electricalBlock=await fixture.readElectricalMeter();
      }finally{await fixture.close();}
      for(const row of Object.values(value)){
        assert.equal(row.transport,'REAL_LOOPBACK_SOCKET');assert.equal(row.usable,mode==='ok');
        if(mode!=='ok')assert.equal(row.value,null);
      }
      protocols[mode]=value;
      const before=noc.snapshot(xs.pod).cursor;
      for(const reading of Object.values(value))await at(xs,5,'instrument',{reading});
      if(mode==='missing'){
        await xs.reporter.sync({dropAck:true});
        xs.reporter.close();reopen(xs);
      }
      await drain(xs);
      const received=noc.snapshot(xs.pod).saved.filter(r=>r.seq>before&&r.kind==='instrument');
      assert.equal(received.length,3);
      for(const [index,row] of received.entries()){
        const observed=Object.values(value)[index];
        for(const [field,actual] of Object.entries(row.value))assert.deepEqual(actual,observed[field]);
        nocReadings.push({scenario:mode,sequence:row.seq,reading:row.value});
      }
    }
    assert.equal(protocols.ok.pm01Power.value,126);assert.equal(protocols.ok.pduPhaseA.value,25);
    assert.equal(protocols.ok.bmcHealth.value,true);
    const cfg1=captureConfig;
    const blockIds=new Set();
    for(const reading of electricalBlock){
      assert(reading.usable);
      const sampleId=reading.quantity==='power'?'pm-power-from-modbus':'pm-block-'+reading.quantity+(reading.channel??'');
      blockIds.add(sampleId);
      await at(xs,5,'meter',{id:'PM-01',sampleId,quantity:reading.quantity,channel:reading.channel,unit:reading.unit,
        value:reading.value,observedAt:captureAt,configVersion:cfg1.version,configHash:cfg1.hash});
    }
    await at(xs,5,'pdu-observation',{id:'READONLY-SNMP-PDU',servers:[1,2,3],
      currentA:protocols.ok.pduPhaseA.value,quality:'SIMULATED',observedAt:5});
    await drain(xs);
    const powerReceipt=noc.snapshot(xs.pod).saved.find(r=>r.kind==='meter'&&r.value.sampleId==='pm-power-from-modbus');
    assert(powerReceipt);
    const blockReceipts=noc.snapshot(xs.pod).saved.filter(r=>r.kind==='meter'&&blockIds.has(r.value.sampleId));
    assert.equal(blockReceipts.length,electricalBlock.length);
    assert(blockReceipts.every(r=>r.value.configHash===cfg1.hash&&r.value.observedAt===captureAt));
    pass('telemetry','All three actual loopback protocol reads have usable and unusable results',{
      modes:protocols,nocReadings,pm01Capture:{fields:electricalBlock,sourceConfigHash:cfg1.hash,observedAt:captureAt,
        receipts:blockReceipts.map(r=>({sequence:r.seq,quantity:r.value.quantity,channel:r.value.channel??null,
          value:r.value.value,unit:r.value.unit,configHash:r.value.configHash}))},redfishResource:'/redfish/v1/Systems/'+bmc.id,credential:authority.inspect(xs.pod,bmc.id).fingerprint,integratedInto:'All three device reads reach the signed control-room history with their times and quality. PM-01 also enters the meter history and SNMP current enters the XS power-strip test.',
      limits:'Fictional register/OID/Redfish mappings; no vendor mapping, field transport or physical sensor credit'});

    const identities=rotateAndRevoke(xs.pod,xsDevices);
    pass('identity','Separate router, switch and nine BMC keys enroll, rotate and revoke durably',{
      devices:identities,revokedAfterRestart:xsDevices.length,
      boundary:'Device identities are a local authority exercise. The separate pod-reporting keys and workset credentials remain runtime fixtures, not a field PKI deployment.'});

    // Recover locally from the earlier offline ash exercise. Reconnection
    // delivered the queued telemetry, and could not release a CPU job.
    assert.equal(state(xs).running,0);
    await at(xs,5,'ash',{active:false});assert.equal(state(xs).running,0);
    await at(xs,5,'ash-review');await at(xs,124,'clock');assert.equal(state(xs).running,0);
    await at(xs,125,'clock');assert.equal(state(xs).running,1);
    await at(xs,365,'clock');assert.equal(state(xs).running,9);await xs.worker.sync();
    progress('Connect XS power constraints to running CPU worksets');
    rackBench=await openRackCapFixture();
    const wireCaps=[];
    async function applyWireCap(time,limit,switchUp) {
      // Prevent work admission while awaiting independent per-device GETs.
      await at(xs,time,'cap-link',{available:false});
      const result=await rackBench.apply({at:time,limit,switchUp});
      wireCaps.push(result);
      await at(xs,time,'cap-link',{available:result.status==='CONFIRMED'});
      return result;
    }
    await at(xs,366,'cap-link',{available:false});await at(xs,366,'feeds',{count:1});
    await applyWireCap(366,LIMITS.feedCapW,true);await xs.worker.sync();
    assert.equal(state(xs).servers[0].capW,11700);
    assert.deepEqual(xs.worker.snapshot().worker.work,['J-PINNED','J-PORTABLE']);
    const caps=state(xs).capEvidence;
    assert(caps.every(x=>x.elapsedSimSeconds<=10&&x.measuredHardwareMilliseconds===null&&x.basis==='SIMULATED_READBACK'));
    await applyWireCap(367,LIMITS.feedCapW,false);
    await at(xs,367,'server-priority',{server:1,priority:100});
    await at(xs,367,'server-priority',{server:2,priority:10});
    await at(xs,367,'server-priority',{server:3,priority:1});
    await at(xs,367,'pdu-observation',{id:'OVERLOAD-FIXTURE',servers:[1,2,3],currentA:25.61,quality:'SIMULATED',observedAt:367});
    assert.equal(xs.worker.snapshot().worker.execution.activeLease,null);await xs.worker.sync();
    await at(xs,376,'clock');assert.equal(state(xs).powerEvents.length,0);
    await at(xs,377,'clock');await at(xs,387,'clock');
    assert.deepEqual(state(xs).powerEvents.map(x=>[x.at,x.server]),[[377,3],[387,2]]);
    await at(xs,388,'pdu-observation',{id:'OVERLOAD-FIXTURE',servers:[1,2,3],currentA:24,quality:'SIMULATED',observedAt:388});
    await at(xs,397,'clock');assert.equal(state(xs).powerEvents.length,2);
    const shed=state(xs).powerEvents;
    await applyWireCap(398,LIMITS.feedCapW,true);await at(xs,399,'feeds',{count:2});
    await at(xs,698,'clock');assert(state(xs).servers.filter(x=>x.on).every(x=>x.capW===11700));
    assert.equal(xs.stage.model.capRequest.watts,11700);
    await at(xs,698,'cap-link',{available:false});
    await applyWireCap(699,null,false);
    assert(state(xs).powerHold&&state(xs).jobs.every(job=>job.owner!=='LOCAL'));
    await applyWireCap(699,null,true);
    assert.equal(state(xs).servers[0].capW,null);assert.equal(state(xs).powerHold,false);
    await at(xs,700,'cap-link',{available:false});await at(xs,700,'fan',{failed:true});
    await applyWireCap(700,LIMITS.fanCapW,true);assert.equal(state(xs).servers[0].capW,12200);
    await at(xs,700,'cap-link',{available:false});
    await at(xs,701,'fan',{failed:false});assert(state(xs).powerHold);
    await applyWireCap(701,null,true);await xs.worker.sync();await drain(xs);
    assert.deepEqual(xs.worker.snapshot().worker.work,['J-CAP','J-PINNED','J-PORTABLE']);
    pass('cap','XS cap, failed reachability, current-driven priority shedding and recovery',{
      perServerCapEvidence:caps,wireCaps,shed,fanCapW:12200,feedRestoreAt:399,capLiftAt:699,
      hardwareReadbackMeasured:false,cpuJobsAfterRecovery:xs.worker.snapshot().worker.work});

    phase(2,'Add the second site with the 40 ft profile',['XS-01','L-02']);
    const large=await addSite('L-02','P40',701),largeDevices=enrollSite('L-02','P40',21);
    await at(large,701,'job',{id:'J-PORTABLE',watts:9000,portable:true,checkpoint:true});
    large.worker=createLocalEdge({site:settings.sites[1],identity:settings.identities[1],model:large.stage.model});
    large.worker.connect(coordinator.url);await large.worker.sync();
    assert.deepEqual(large.worker.snapshot().worker.work,[]);
    await at(large,701,'feeds',{count:1});assert(state(large).servers.every(x=>x.capW===null&&x.on));
    await drain(large);capture('P40 added; single-feed exception',large);
    pass('p40','Second edge has 21 servers, 21 independent BMC keys and no single-feed cap',{
      activePods:sites.map(s=>s.pod),servers:state(large).running,deviceKeys:largeDevices.length,
      devices:rotateAndRevoke(large.pod,largeDevices),revokedAfterRestart:largeDevices.length,
      oneFeedCaps:state(large).servers.filter(x=>x.capW!==null).length});

    progress('Prove ownership remains reserved until the source has stopped and acknowledged');
    const gridOnly={pod:xs.pod,rows:[],recoveryReadbacks:[],restoredFromDisk:false,replayedCutoff:null};
    const wallAtGridLoss=wall;
    async function gridEvent(time,kind,fields={}){
      wall=wallAtGridLoss+(time-702)*1000;
      return at(xs,time,kind,fields);
    }
    async function gridReading(step,showInSummary=true){
      const delivery=await drain(xs),view=noc.snapshot(xs.pod);
      const record=view.saved.find(r=>r.seq===view.freshness.stateSequence);
      assert(record&&record.kind==='state');assert.deepEqual(record.value,view.snapshot);
      const confirmed=delivery.some(d=>d.sent&&d.acknowledged);
      const s=record.value;
      const row={step,at:state(xs).at,observedAt:s.at,sequence:record.seq,acknowledged:confirmed,
        quality:view.quality,path:view.lastKnownPath,gridAvailable:s.gridAvailable,management:s.management,running:s.running,
        ageMs:view.clockHighWaterMs-record.producedAtMs,
        alarms:s.alarms.map(a=>({id:a.id,priority:a.priority})),jobs:s.jobs.map(j=>({id:j.id,owner:j.owner,server:j.server})),
        reservations:coordinator.snapshot().reservations.map(r=>({pod:r.pod,jobs:r.jobs}))};
      if(showInSummary)gridOnly.rows.push(row);
      assert.equal(xs.stage.model.fibre,true);
      if(confirmed){assert.equal(row.observedAt,row.at);assert.equal(row.quality,'FIXTURE');assert.equal(row.path,'FIBRE');}
      else assert.equal(delivery.at(-1).reason,'WAN_DOWN');
      return row;
    }
    await gridEvent(702,'grid',{up:false});
    const lossReading=await gridReading('grid-loss');
    assert(lossReading.acknowledged&&!lossReading.gridAvailable&&lossReading.management&&lossReading.running===0);
    assert.equal(state(xs).running,0);assert.equal(state(xs).management,true);assert.equal(state(xs).fabric,true);
    assert.equal(xs.worker.snapshot().worker.execution.activeLease,null);
    assert.equal(xs.worker.snapshot().worker.execution.terminationPending,false);
    assert.throws(()=>coordinator.requestMove('J-PINNED','L-02'),/MOVE_POLICY/);
    coordinator.requestMove('J-PORTABLE','L-02');await large.worker.sync();
    assert.deepEqual(large.worker.snapshot().worker.work,[]);
    const reserved=coordinator.snapshot().reservations;
    assert(reserved.find(r=>r.pod==='XS-01').jobs.includes('J-PORTABLE'));
    await coordinator.close();coordinator=await openCoordinator(settings);
    xs.worker.connect(coordinator.url);large.worker.connect(coordinator.url);
    assert.deepEqual(coordinator.snapshot().reservations,reserved);
    await large.worker.sync();assert.deepEqual(large.worker.snapshot().worker.work,[]);
    await gridEvent(821,'clock');const early=await gridReading('ups-119');
    assert(early.alarms.some(a=>a.id==='ups-initial'&&a.priority===2));
    capture('XS first 119 seconds on UPS',xs);
    await gridEvent(822,'clock');const prolonged=await gridReading('ups-120');
    assert(prolonged.alarms.some(a=>a.id==='ups-prolonged'&&a.priority===1));
    capture('XS 120 seconds on UPS',xs);
    await gridEvent(1181,'clock');const lastPowered=await gridReading('ups-479');
    assert(lastPowered.acknowledged&&lastPowered.management&&lastPowered.running===0);
    await gridEvent(1182,'clock');assert.equal(state(xs).management,false);xs.worker.setOnline(false);
    const disconnected=await gridReading('network-off-480');capture('XS 480 seconds; network shuts down',xs);
    assert(!disconnected.acknowledged&&disconnected.sequence===lastPowered.sequence&&disconnected.ageMs===1000);
    await gridEvent(1212,'clock');const stale=await gridReading('stale-after-cutoff');
    assert.equal(stale.sequence,lastPowered.sequence);assert.equal(stale.quality,'STALE_OBSERVATION');
    // Reopen the real SQLite receiver while the XS still cannot send. Verify
    // that the 479-second reading survives and its original age is preserved.
    const previousBoot=noc.bootId;
    for(const site of sites)site.reporter.close();
    await noc.close();noc=await startNoc({filename:path.join(directory,'noc.sqlite'),privateKey:signing.privateKey,clock});
    for(const site of sites)reopen(site);
    const reopened=noc.snapshot(xs.pod);
    assert.notEqual(noc.bootId,previousBoot);assert.equal(reopened.freshness.stateSequence,stale.sequence);
    assert.equal(reopened.snapshot.at,stale.observedAt);assert.equal(reopened.quality,stale.quality);
    gridOnly.restoredFromDisk=true;
    await gridEvent(1213,'grid',{up:true});
    xs.worker.setOnline(true);await xs.worker.sync();
    const release=xs.worker.snapshot().history.filter(e=>e.kind==='ACK_AFTER_CPU_STOP').at(-1);
    assert.equal(release.execution.activeLease,null);assert.equal(release.execution.terminationPending,false);
    assert.deepEqual(release.body.applied,[]);
    await large.worker.sync();assert.deepEqual(large.worker.snapshot().worker.work,['J-PORTABLE']);
    const destinationCpu=await until(()=>large.worker.snapshot().worker.execution.latest);
    assert.equal(destinationCpu.jobs,1);assert.equal(destinationCpu.results[0].job,'J-PORTABLE');
    const returned=await gridReading('grid-return');
    assert(returned.acknowledged&&returned.gridAvailable&&returned.management&&returned.running===0);
    const cutoffRecord=noc.snapshot(xs.pod).saved.find(r=>r.kind==='state'&&r.value.at===1182&&r.seq>lastPowered.sequence);
    assert(cutoffRecord&&!cutoffRecord.value.management&&cutoffRecord.seq<returned.sequence);
    gridOnly.replayedCutoff={sequence:cutoffRecord.seq,observedAt:cutoffRecord.value.at,
      management:cutoffRecord.value.management,running:cutoffRecord.value.running,receivedBy:returned.at};
    // Release the model's job only after the actual source stop receipt was accepted.
    for(const id of ['J-CAP','J-PINNED','J-PORTABLE'])await gridEvent(1214,'release',{id,fixtureStopReceipt:true});
    await gridEvent(1332,'clock');await xs.worker.sync();
    assert.equal((await gridReading('stable-119')).running,0);
    for(let running=1;running<=9;running++){
      await gridEvent(1333+(running-1)*30,'clock');await xs.worker.sync();
      const step={1:'first-server',2:'second-server',9:'all-servers'}[running];
      const observation=await gridReading(step??'next-server',Boolean(step));
      assert(observation.acknowledged&&observation.gridAvailable&&observation.running===running);
      gridOnly.recoveryReadbacks.push({sequence:observation.sequence,observedAt:observation.observedAt,running});
    }
    assert.deepEqual(xs.worker.snapshot().worker.work,['J-CAP','J-PINNED']);
    const owners=coordinator.snapshot().reservations.flatMap(r=>r.jobs);assert.equal(owners.length,new Set(owners).size);
    pass('ownership','A disconnected source cannot lose ownership; only accepted stop readback enables destination',{
      reservedBeforeAcknowledgment:reserved,sourceStopReadback:release.body,
      stoppedBeforeReadback:release.execution.activeLease===null&&!release.execution.terminationPending,
      destinationCpu:{jobs:destinationCpu.jobs,multiplyAccumulates:destinationCpu.multiplyAccumulates,digest:destinationCpu.digest},
      finalReservations:coordinator.snapshot().reservations,pinnedMoveRejected:true,coordinatorRestartPreservedOwnership:true});

    await at(large,1220,'grid',{up:false});assert.equal(state(large).management,true);assert.equal(state(large).fabric,false);
    await large.worker.sync();
    const liquidStop=large.worker.snapshot().history.filter(e=>e.kind==='ACK_AFTER_CPU_STOP').at(-1);
    assert.equal(liquidStop.execution.activeLease,null);
    await at(large,1221,'release',{id:'J-PORTABLE',fixtureStopReceipt:true});
    await at(large,1230,'grid',{up:true});await at(large,1350,'clock');assert.equal(state(large).running,1);
    await at(large,1950,'clock');assert.equal(state(large).running,21);
    await at(large,1951,'feeds',{count:2});await drain(large);
    pass('power','Grid, UPS alarm boundaries, profile-specific fabric and staggered restart execute',{
      xs:{lossAt:702,p2UntilExclusive:822,p1At:822,networkOffAt:1182,returnAt:1213,firstServerAt:1333,secondServerAt:1363,allServersAt:1573},
      gridOnly,
      p40:{lossAt:1220,upsManagement:true,fabricOnUps:false,returnAt:1230,firstServerAt:1350,allServersAt:1950},
      timingBasis:'SIMULATED_SECONDS',physicalUpsAutonomyMeasured:false});

    progress('Carry electrical and thermal readings through configuration changes and restart');
    // Capture the active definition and meter time at the edge, before delivery.
    // The test sends the older readings later to exercise the actual journal.
    const wireHeat=[];
    async function readMeters(suffix,electricalKWh,heatKWh){
      const config=structuredClone(large.stage.model.config);
      const fixture=await createTelemetryBench({profile:'P40',podId:large.pod,clock:()=>state(large).at*1000,
        electricalValues:{energy:electricalKWh},heatValues:{energy:heatKWh??0}});
      try{
        const electrical=(await fixture.readElectricalMeter()).find(r=>r.quantity==='energy');
        const readings=[electrical];
        if(heatKWh!==undefined){
          const rows=await fixture.readHeatMeter();
          readings.push(...rows);
          wireHeat.push({pod:large.pod,device:'HM-FARM',gateway:'PCP-01',configVersion:config.version,
            configHash:config.hash,rows});
        }
        return readings.map(row=>{
          assert(row.usable&&row.transport==='REAL_LOOPBACK_SOCKET'&&row.podId===large.pod);
          const prefix=row.id==='PM-01'?'pm':'hm';
          return {kind:'meter',at:2001,id:row.id,sampleId:prefix+'-'+row.quantity+'-'+suffix,quantity:row.quantity,
            unit:row.unit,value:row.value,observedAt:row.observedAtMs/1000,configVersion:config.version,configHash:config.hash};
        });
      }finally{await fixture.close();}
    }
    await at(large,1990,'clock');
    const firstCapture=await readMeters('first',100,500);
    await at(large,1999,'clock');
    const secondCapture=await readMeters('second',100.5625);
    await at(large,2000,'config',{version:2,settings:{samplePeriodS:10}});
    const current=large.stage.model.config;
    const finalCapture=await readMeters('third',100.625,500.5);
    const readings=[...secondCapture,...firstCapture,...finalCapture];
    for(const event of readings)await apply(large,event);
    await apply(large,{...readings[0],at:2002});
    assert.throws(()=>large.reporter.apply({...readings[0],at:2003,value:111}),/SAMPLE_CONFLICT/);
    assert.throws(()=>large.reporter.apply({...readings[0],at:2003,configHash:current.hash}),/METER_CONFIGURATION/);
    await large.reporter.sync({dropAck:true});large.reporter.close();reopen(large);await drain(large);
    const meterRows=noc.snapshot(large.pod).saved.filter(r=>r.kind==='meter');
    assert.equal(meterRows.length,readings.length);
    assert.equal(new Set(meterRows.map(r=>r.value.sampleId)).size,readings.length);
    for(const sample of readings){
      const receipt=meterRows.find(r=>r.value.sampleId===sample.sampleId)?.value;
      assert(receipt&&receipt.value===sample.value&&receipt.configHash===sample.configHash&&
        receipt.unit===sample.unit&&receipt.quantity===sample.quantity&&receipt.observedAt===sample.observedAt);
    }
    assert(meterRows.every(r=>r.value.configuration.hash===r.value.configHash));
    const intervals=energyIntervals(meterRows);
    assert(intervals.some(r=>r.allocation==='CROSSES_CONFIGURATION_NO_SPLIT_ESTIMATED'));
    pass('meters','PM-01 and HM-FARM energy retain capture configuration through late, duplicate and restart paths',{
      rows:meterRows.map(r=>r.value),intervals,wireHeat,duplicateAcceptedOnce:true,conflictingDuplicateRejected:true,
      wrongConfigurationRejected:true,thermalGateway:'PCP-01_FIXTURE',hardwareMetersMeasured:false});

    progress('Derive alarms from observations and retain unknown input states');
    await at(xs,2000,'ash',{active:false});await seedObservations(xs,2000);await seedObservations(large,2003);
    const alarmBaseline=state(xs);
    await xs.worker.sync();
    await at(xs,2001,'observation',{point:'rack_inlet_c',value:33,observedAt:2001,quality:'SIMULATED'});
    await at(xs,2001,'alarm',{id:'branch-trip',active:true});
    const alarmRaisedSnapshot=state(xs),active=alarmRaisedSnapshot.alarms;
    assert(active.some(a=>a.id==='inlet-hot'&&a.basis==='OBSERVATION_DERIVED'));
    assert(active.some(a=>a.id==='branch-trip'&&a.basis==='INJECTED_ALARM'));
    assert.equal(xs.worker.snapshot().worker.execution.activeLease,null);await xs.worker.sync();
    await at(xs,2002,'observation',{point:'rack_inlet_c',value:25,observedAt:2002,quality:'SIMULATED'});
    await at(xs,2002,'alarm',{id:'branch-trip',active:false});
    const alarmClearedSnapshot=state(xs);
    await at(xs,2003,'observation',{point:'storm_mode',value:true,observedAt:2003,quality:'SIMULATED'});
    const stormSnapshot=state(xs);
    assert(stormSnapshot.alarms.some(a=>a.id==='storm'&&a.priority===3));
    await at(xs,2004,'observation',{point:'storm_mode',value:false,observedAt:2004,quality:'SIMULATED'});
    await at(xs,2005,'observation',{point:'rack_inlet_c',value:null,observedAt:2005,quality:'MISSING'});
    const unknown=state(xs).alarmUnknown;assert(unknown.some(a=>a.id==='inlet-hot'));
    assert(state(xs).observationHold);assert.equal(xs.worker.snapshot().worker.execution.activeLease,null);
    await at(xs,2006,'observation',{point:'rack_inlet_c',value:25,observedAt:2006,quality:'SIMULATED'});
    await at(xs,2007,'observation',{point:'supply_air_m3h',value:20000,observedAt:2007,quality:'SIMULATED'});
    await at(xs,2022,'clock');assert(!state(xs).alarms.some(a=>a.id==='sustained-low-air'));
    await at(xs,2023,'clock');assert(state(xs).alarms.some(a=>a.id==='sustained-low-air'));
    await at(xs,2024,'observation',{point:'supply_air_m3h',value:26000,observedAt:2024,quality:'SIMULATED'});
    await at(large,2024,'observation',{point:'ircs_running',value:0,observedAt:2024,quality:'SIMULATED'});
    assert(state(large).alarms.some(a=>a.id==='irc-unavailable'&&a.priority===1));assert(state(large).observationHold);
    await at(large,2025,'observation',{point:'ircs_running',value:3,observedAt:2025,quality:'SIMULATED'});
    await drain(xs);await drain(large);
    const alarmChecks=exerciseAlarmCatalog();
    if(protectedSnmp) alarmChecks.nocDelivery=await require('./alarm-delivery').runAlarmDelivery();
    pass('alarms','Every source table row executes plus numeric timing, injected labels and unknown safety hold',{
      ...alarmChecks,integratedHotAlarm:active.find(a=>a.id==='inlet-hot'),
      injectedAlarm:active.find(a=>a.id==='branch-trip'),unknownExample:unknown,
      lowAirBoundary:{at15Seconds:'NOT_ACTIVE',at16Seconds:'ACTIVE'},
      physicalDetectionVerified:false});

    await at(xs,2050,'ash',{active:true});
    await at(xs,2050,'observation',{point:'ash_mode',value:true,observedAt:2050,quality:'SIMULATED'});
    await drain(xs);const before=state(xs);
    const notices=[{id:'DEMO-SHARED-DEPENDENCY',source:'EXERCISE',siteIds:['XS-01'],
      affectedDependencies:['DEMO-FIBRE-ROUTE'],issuedAt:2050,expiresAt:2060}];
    const fleetSites=[{id:xs.pod,dependencies:['DEMO-FIBRE-ROUTE'],ash:true,receivedAt:2050},
      {id:large.pod,dependencies:['DEMO-FIBRE-ROUTE'],ash:false,receivedAt:2050}];
    const shared=fleetView(fleetSites,notices,2050),expired=fleetView(fleetSites,notices,2060);
    assert(shared[0].warnings[0].direct);assert.equal(shared[1].warnings[0].direct,false);
    assert.deepEqual(shared[1].warnings[0].shared,['DEMO-FIBRE-ROUTE']);
    assert(expired.every(s=>s.warnings[0].state==='EXPIRED'));
    const missing=fixtureSnapshot();missing.status='unavailable';missing.notices=[];
    for(const stream of Object.values(missing.streams)){stream.state='unavailable';stream.lastSuccessAt=null;}
    wall+=30001;
    const advisory=advisoryView(missing,{snapshot:noc.snapshot(xs.pod).snapshot,fresh:noc.snapshot(xs.pod).quality==='FIXTURE'});
    assert.equal(advisory.sourceStatus,'unavailable');assert.equal(advisory.local.state,'LAST_KNOWN_SIMULATED');
    assert.equal(advisory.local.ashMode,true);assert.deepEqual(state(xs),before);
    pass('advisory','Local ash, shared dependencies and unavailable external streams remain distinct',{
      shared,expired,advisory,localControlUnchanged:true,
      geometryVerified:false,pm10EditorReference:require('./ash-reference').POLICY,installedPolicy:'OPEN_APPROVED_SITE_SPECIFICATION_REQUIRED'});

    progress('Carry all fourteen XS sensor tags through the same local and NOC path');
    const sensorValues={'TT-101':5,'MT-101':50,'AT-101':8,'PDT-102':100,'PDT-101':50,
      'TT-102':24,'TT-111':24,'TT-112':25,'TT-113':26,'MT-111':45,'PDT-111':20,
      'TT-121':40,'TT-122':39,'TT-131':15};
    const sensorConfig=xs.stage.model.config;
    await at(xs,2052,'config',{version:2,settings:{samplePeriodS:10}});
    const sensorFrame=(at,observedAt,cfg,overrides={})=>({kind:'sensor-frame',at,observedAt,
      quality:'SIMULATED',configVersion:cfg.version,configHash:cfg.hash,
      readings:Object.keys(sensorValues).map(tag=>({tag,unit:TAGS[tag].unit,
        value:Object.hasOwn(overrides,tag)?overrides[tag]:sensorValues[tag]}))});
    await apply(xs,sensorFrame(2053,2051,sensorConfig));await drain(xs);
    const capturedSensors=noc.snapshot(xs.pod).snapshot.manualSensors;
    assert.equal(capturedSensors.readings.length,14);
    assert(capturedSensors.readings.every(r=>r.captureConfiguration.hash===sensorConfig.hash));
    await apply(xs,sensorFrame(2054,2054,xs.stage.model.config,{'TT-111':33,'TT-112':9}));
    const simultaneous=state(xs).manualSensors.alarms.filter(a=>a.priority===1).map(a=>a.id);
    assert.deepEqual(simultaneous,['inlet-hot','inlet-cold']);
    await apply(xs,sensorFrame(2055,2055,xs.stage.model.config));
    assert(state(xs).observationHoldLatched);assert.equal(state(xs).manualSensors.alarms.length,0);
    await at(xs,2116,'clock');await drain(xs);
    assert.equal(state(xs).manualSensors.unknownTags.length,14);assert(state(xs).observationHold);
    pass('manual-sensors','All fourteen source tags retain capture configuration and independent rack extremes',{
      readings:capturedSensors.readings,simultaneousP1:simultaneous,
      staleUnknownTags:state(xs).manualSensors.unknownTags,latchSurvivesFreshNominalFrame:true,
      policy:state(xs).manualSensors.policy,fieldSensorMappingsVerified:false});

    progress('Report actual alarm transitions and time-weighted PM-01 evidence');
    const alarmReporter=createAlarmReporter();
    alarmReporter.observe(alarmBaseline);
    const raisedReport=alarmReporter.observe(alarmRaisedSnapshot),clearedReport=alarmReporter.observe(alarmClearedSnapshot);
    const stormReport=alarmReporter.observe(stormSnapshot);
    assert.equal(raisedReport.header.status,'Fault');
    assert(raisedReport.events.some(e=>e.id==='inlet-hot'&&e.kind==='RAISED'));
    assert(clearedReport.events.some(e=>e.id==='inlet-hot'&&e.kind==='CLEARED'&&e.symbol.colour==='grey'));
    assert.equal(raisedReport.header.alarms.find(a=>a.id==='inlet-hot').symbol.shape,'square');
    assert.equal(raisedReport.header.alarms.find(a=>a.id==='branch-trip').symbol.shape,'triangle');
    assert.equal(stormReport.header.alarms.find(a=>a.id==='storm').symbol.shape,'circle');
    const restoredReporter=createAlarmReporter({state:alarmReporter.snapshot()});
    assert(restoredReporter.observe(stormSnapshot).duplicate);
    const boundary={pod:xs.pod,device:'PM-01',kind:'FACILITY_TOTAL',unit:'kW'},samples=[fromMeterReceipt(powerReceipt)];
    const facility=powerWindow({boundary,samples,configurations:xs.stage.model.configHistory,
      from:5,to:15,asOf:state(xs).at,maxHoldS:60});
    assert(facility.complete);assert.equal(facility.meanKW,protocols.ok.pm01Power.value);
    assert(Math.abs(facility.energyKWh-protocols.ok.pm01Power.value*10/3600)<1e-12);
    const incomplete=powerWindow({boundary,samples,configurations:xs.stage.model.configHistory,
      from:5,to:state(xs).at,asOf:state(xs).at,maxHoldS:60});
    assert(!incomplete.complete);assert.equal(incomplete.meanKW,null);assert.equal(incomplete.energyKWh,null);
    assert(incomplete.gaps.some(g=>g.reason==='STALE'));
    assert(incomplete.gaps.some(g=>g.reason==='MISSING_READING_FOR_CONFIGURATION'));
    const pueResult=pue({facility,itNetwork:null,minimumItKW:1});
    assert.equal(pueResult.value,null);assert.equal(pueResult.reason,'MISSING_IT_NETWORK_BOUNDARY');
    const unknownHeader=alarmHeader(state(xs));assert.notEqual(unknownHeader.status,'Normal');
    pass('reporting','Priority shapes, real alarm transitions and power integration preserve missing evidence',{
      raised:raisedReport,cleared:clearedReport,information:stormReport,unknownHeader,
      facility,incomplete,pue:pueResult,reporterRestoreDeduplicated:true,
      inputReceipt:{pod:powerReceipt.pod,seq:powerReceipt.seq,sampleId:powerReceipt.value.sampleId},
      operatorUiAndFieldSamplingVerified:false});

    progress('Verify independent IDS reporting to the NOC and BMS');
    const intrusion=await runIntrusionDemo();
    report.hypotheticalStorage=require('./sink-study').runSinkStudy();
    report.checkpointTransfer=await require('./checkpoint-demo').runCheckpointDemo();
    report.plantExercise=require('./plant-observer').runPlantExercise();
    report.protectionExercise=require('./protection-observer').protectionDemo();
    report.fieldDiagnostics=require('./field-diagnostics').fieldDiagnosticDemo();
    report.xsServiceExercise=require('./xs-service').xsServiceExercise();
    report.electricalStudy=require('./electrical-study').runElectricalStudy();
    pass('intrusion','W35: independent IDS-to-NOC and IDS-to-BMS delivery, with local hold and durable replay',intrusion);
    report.scope.assumptions.push('The IDS subsection is a separate bounded XS-01 reporting exercise with its own fixture clock and recipients; its captured times are not merged into the plant timeline.');

    const requirements=[
      ['T01','WAN failover and NOC visibility',['wan'],source('path-10-bms'),
        ['Authorized fibre/4G router, VPN policy, bandwidth and surveyed routes; physical disconnect/reconnect acceptance.']],
      ['T02','Modbus, SNMP and Redfish quality',['telemetry'],source('part-meter'),
        ['Approved device register/OID/Redfish maps, units and secure field transports; authorized device reads.']],
      ['T03','Pod enrollment and separate device keys',['identity','p40'],source('part-router'),
        ['Production IAM, PKI/keystore and rotation/revocation through actual router, switch and every BMC.']],
      ['T04','CTL-601 priorities, timing and recovery',['alarms','reporting'],source('field-alarms'),
        ['Approved CTL-601, exact status maps, unspecified hysteresis/recovery, ash and storm thresholds; physical fault detection.']],
      ['T05','Grid, UPS, restart and workload ownership',['power','ownership'],source('path-08-ups'),
        ['UPS autonomy and physical staged restart measurements; real GPU checkpoint/release with authorized field hardware.']],
      ['T06','XS capping, fallback and 40 ft exception',['cap','p40'],source('path-06-busways'),
        ['Measured Redfish application/readback within 10 seconds, actual PDU map/current and approved shedding priorities.']],
      ['T07','Electrical and heat data configuration provenance',['meters','reporting'],source('part-heatmeter'),
        ['Calibrated PM-01 and HM-FARM/PCP-01 capture, meter counter/reset policy and accepted profile revisions.']],
      ['T08','Local ash versus fleet advisory',['advisory','wan'],source('part-sensor'),
        ['Local PM10 thresholds and controls, surveyed hazard geometry/shared routes, authorized local recovery and notification receipts.']],
      ['T09','Pod/NOC placement, offline operation and durable reconnect',['wan','ownership'],
        {repository:'deploy/snow-v61/fixture.yaml'},
        ['This local run uses processes on one computer. See the separate Kubernetes run for its network, restart and storage checks. Site acceptance still needs independent hosts.']]
    ];
    report.requirements=requirements.map(([id,title,checks,source,remaining])=>({id,title,status:VERIFIED,
      checks,source,hardware:'STILL_OPEN',cluster:id==='T09'?'STILL_OPEN':'NOT_CLAIMED',remaining}));
    report.final={activePods:sites.map(s=>s.pod),sourceLocalAsh:state(xs).localAsh,
      sourceNocQuality:noc.snapshot(xs.pod).quality,
      meterRows:meterRows.length,alarmRows:alarmChecks.sourceRows,supplementalAlarms:alarmChecks.supplementalRows,
      ownershipReservations:coordinator.snapshot().reservations};
    report.sourceGaps=['Supplier specifications require authorized access.',
      'Public model values are not field protection settings; contradictory heater/power ratings remain unresolved.',
      'Published website examples and workload performance are proposals or scripted demonstrations.',
      'This local report records no Kubernetes execution or site acceptance. Separate CI receipts document isolated cluster and network runs. Physical equipment, site alert receipt and protective resets require external acceptance.'];
    return report;
  }finally{
    for(const site of sites)await site.worker?.close();
    await rackBench?.close();await coordinator?.close();
    for(const site of sites)site.reporter.close();
    authority?.close();await noc?.close();fs.rmSync(directory,{recursive:true,force:true});
    report.cleanup={temporaryStateRemoved:!fs.existsSync(directory),privateKeysExported:false};
  }
}
if(require.main===module)runDemo({protectedSnmp:process.argv.includes('--protected'),progress:s=>console.error('DEMO '+s)})
  .then(report=>console.log(JSON.stringify(report,null,2)),e=>{console.error(e);process.exitCode=1;});
module.exports={runDemo,exerciseAlarmCatalog};
