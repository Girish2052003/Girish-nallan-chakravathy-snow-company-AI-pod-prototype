'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const {createShowcase}=require('../runtime/snow-v6/showcase');
const {renderReport}=require('../runtime/snow-v6/report-viewer');
const cli=path.resolve(__dirname,'../runtime/snow-v6/showcase.js');
function execute(args){
  return new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,['--no-warnings',cli,...args],{stdio:['ignore','pipe','pipe']});
    let out='',err='';
    child.stdout.on('data',s=>out+=s);child.stderr.on('data',s=>err+=s);
    child.once('error',reject);child.once('close',(code,signal)=>resolve({code,signal,out,err}));
  });
}
async function main(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-showcase-test-'));
  try{
    assert.notEqual((await execute([])).code,0);
    await assert.rejects(createShowcase('bad\npath'),/new output directory/);
    // Two CLI instances contend for one new directory. Only one complete
    // pair can win. Using spaces, apostrophes and shell metacharacters tests
    // argv/path handling without invoking a shell.
    const target=path.join(dir,"Girish's demo & files");
    const runs=await Promise.all([execute([target]),execute([target])]);
    const winner=runs.filter(r=>r.code===0),loser=runs.filter(r=>r.code!==0);
    assert.equal(winner.length,1,JSON.stringify(runs.map(r=>[r.code,r.err.slice(-800)])));
    assert.equal(loser.length,1);assert(loser[0].err);
    const jsonFile=path.join(target,'report.json'),htmlFile=path.join(target,'report.html');
    assert(winner[0].out.includes(pathToFileURL(htmlFile).href));assert(winner[0].out.includes(jsonFile));
    assert.deepEqual(fs.readdirSync(target).sort(),['report.html','report.json']);
    const json=fs.readFileSync(jsonFile,'utf8'),r=JSON.parse(json),html=fs.readFileSync(htmlFile,'utf8');
    assert.equal(renderReport(r),html);assert.equal(r.physicalWrites,0);assert.equal(r.clusterExecuted,false);
    assert.equal(r.implementationRelease,'6.4');assert(html.includes('Snow Nexus V6.4'));
    assert(html.includes('A separate Kubernetes test runs the pods and control room on a test cluster.'));
    assert(html.includes('Portable CPU job')&&html.includes(r.checkpointTransfer.resumedDigest));
    assert(html.includes('Optional farm heat storage')&&html.includes('Below charging temperature'));
    const rejectDelivery=(change,expected)=>{const copy=structuredClone(r);change(copy);assert.throws(()=>renderReport(copy),expected);};
    const delivery=r=>r.checks.find(c=>c.id==='alarms').evidence.nocDelivery;
    const received=delivery(r);
    assert.equal(received.rows.length,43);
    for(const row of received.rows)assert(html.includes('<td>'+row.raisedSequence+'</td><td>'+row.clearedSequence+'</td>'),row.id);
    assert(html.includes('See the messages for all 43 alarms'));
    rejectDelivery(r=>delivery(r).scope='UNCONFIRMED',/VIEWER_ALARM_DELIVERY/);
    rejectDelivery(r=>delivery(r).fieldAccepted=true,/VIEWER_ALARM_DELIVERY/);
    rejectDelivery(r=>delivery(r).rows.pop(),/VIEWER_ALARM_DELIVERY/);
    rejectDelivery(r=>delivery(r).rows[1]=delivery(r).rows[0],/VIEWER_ALARM_DELIVERY_ROW/);
    rejectDelivery(r=>delivery(r).rows[0].priority=3,/VIEWER_ALARM_DELIVERY_ROW/);
    rejectDelivery(r=>delivery(r).rows.at(-1).profile='XS',/VIEWER_ALARM_DELIVERY_ROW/);
    rejectDelivery(r=>delivery(r).rows[0].pod='unregistered',/VIEWER_ALARM_DELIVERY_ROW/);
    rejectDelivery(r=>delivery(r).rows[0].clearAt=delivery(r).rows[0].raisedAt,/VIEWER_ALARM_DELIVERY_ROW/);
    rejectDelivery(r=>delivery(r).rows[0].clearedSequence=delivery(r).rows[0].raisedSequence,/VIEWER_ALARM_DELIVERY_ROW/);
    assert(html.includes('11/11 devices had a working new key')&&html.includes('23/23 devices had a working new key'));
    assert(html.includes('The farm heat meter sent 10 readings through the PCP-01 test device over Modbus.'));
    const mismatchedHeat=structuredClone(r);
    mismatchedHeat.checks.find(c=>c.id==='meters').evidence.wireHeat[0].rows[0].value++;
    assert.throws(()=>renderReport(mismatchedHeat),/VIEWER_HEAT_DELIVERY/);
    assert(html.includes('See the 12 device messages'));
    const readings=r=>r.checks.find(c=>c.id==='telemetry').evidence.nocReadings;
    const badReading=structuredClone(r);
    readings(badReading).find(e=>e.scenario==='missing').reading.value=0;
    assert.throws(()=>renderReport(badReading),/VIEWER_DEVICE_DELIVERY_ROW/);
    const repeatedMessage=structuredClone(r);
    readings(repeatedMessage)[1].sequence=readings(repeatedMessage)[0].sequence;
    assert.throws(()=>renderReport(repeatedMessage),/VIEWER_DEVICE_DELIVERY_ROW/);
    assert(html.includes('Follow the 11 stages')&&html.includes('480 s, local network stops'));
    const gridReport=copy=>copy.checks.find(c=>c.id==='power').evidence.gridOnly;
    for(const [mutate,code] of [
      [g=>g.rows[4].acknowledged=true,/VIEWER_GRID_RECEIPT_STATUS/],
      [g=>g.rows[5].running=9,/VIEWER_GRID_RECEIPT_TIME/],
      [g=>g.replayedCutoff.sequence=g.rows[6].sequence,/VIEWER_GRID_REPLAY/],
      [g=>g.recoveryReadbacks[4].sequence=g.recoveryReadbacks[3].sequence,/VIEWER_GRID_SERVER_RESTART/]
    ]){
      const changed=structuredClone(r);mutate(gridReport(changed));assert.throws(()=>renderReport(changed),code);
    }
    const older=structuredClone(r);
    delete older.checks.find(c=>c.id==='power').evidence.gridOnly;
    assert(!renderReport(older).includes('id="grid-receipts"'),'older runs have no grid-only receipts to show');
    const recorded=path.resolve(__dirname,'../evidence/snow-v64/showcase');
    const example=JSON.parse(fs.readFileSync(path.join(recorded,'report.json'),'utf8'));
    assert.equal(renderReport(example),fs.readFileSync(path.join(recorded,'report.html'),'utf8'));
    assert.equal(example.implementationRelease,'6.4');
    assert.equal(example.electricalStudy.fieldAccepted,false);
    for(const section of ['xsServiceExercise','electricalStudy','fieldDiagnostics','plantExercise','protectionExercise','hypotheticalStorage']){
      assert.deepEqual(example[section],r[section],'The published example must match the current deterministic '+section);
    }
    assert(html.includes('Branch circuit observations')&&html.includes('Grid and transformer comparison'));
    const badCheckpoint=structuredClone(r);badCheckpoint.checkpointTransfer.targetStartIteration++;
    assert.throws(()=>renderReport(badCheckpoint),/VIEWER_CHECKPOINT_PROOF/);
    const badStorage=structuredClone(r);badStorage.hypotheticalStorage.backupSavedKWh++;
    assert.throws(()=>renderReport(badStorage),/VIEWER_STORAGE_STUDY/);
    assert(json.includes('SNMPv3_AUTHPRIV_SHA256_AES128'));assert(json.includes('REDFISH_MUTUALLY_PINNED_TLS_1_3'));
    const privatePem=/BEGIN (?:[A-Z]+ )*PRIVATE KEY/;assert(!privatePem.test(json));assert(!privatePem.test(html));
    // A caller-supplied label remains text in the validated renderer used by
    // the launcher. Preserve backward compatibility with archived 6.2 reports.
    const before=r.checks[0].title;r.checks[0].title='<em>literal & historical</em>';
    assert(renderReport(r).includes('&lt;em&gt;literal &amp; historical&lt;/em&gt;'));r.checks[0].title=before;
    delete r.implementationRelease;assert(renderReport(r).includes('Report schema 6.2'));
    assert.notEqual((await execute([target])).code,0);
    assert.equal(fs.readFileSync(jsonFile,'utf8'),json);assert.equal(fs.readFileSync(htmlFile,'utf8'),html);
    const occupied=path.join(dir,'occupied');fs.mkdirSync(occupied);
    await assert.rejects(createShowcase(occupied),/already exists/);
    const file=path.join(dir,'file');fs.writeFileSync(file,'preserve');
    await assert.rejects(createShowcase(file),/already exists/);assert.equal(fs.readFileSync(file,'utf8'),'preserve');
    if(process.platform!=='win32'){
      const broken=path.join(dir,'dangling');fs.symlinkSync(path.join(dir,'no target'),broken);
      await assert.rejects(createShowcase(broken),/already exists/);assert(fs.lstatSync(broken).isSymbolicLink());
    }
    const interrupted=path.join(dir,'interrupted');await assert.rejects(createShowcase(interrupted,()=>{
      assert(!fs.existsSync(interrupted),'The final directory must not be visible during the run');
      throw Error('INJECTED_LOCAL_INTERRUPT');
    }),/INJECTED_LOCAL_INTERRUPT/);
    assert(!fs.existsSync(interrupted));assert(!fs.readdirSync(dir).some(f=>f.startsWith('.snow-showcase-')));
    console.log('PASS protected showcase CLI: JSON+HTML from the same validated run, secure socket modes, file URL, safe text rendering, old schema, exclusive concurrent publication and failed-run cleanup.');
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
