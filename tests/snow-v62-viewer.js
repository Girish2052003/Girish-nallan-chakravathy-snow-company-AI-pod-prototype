'use strict';
// Static renderer acceptance only. This does not launch a browser or claim a
// visual-layout, accessibility or operator-usability pass.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const {runDemo}=require('../runtime/snow-v6/review-demo');
const {renderReport,escape,MAX_BYTES}=require('../runtime/snow-v6/report-viewer');
const {TAGS}=require('../runtime/snow-v6/manual-sensors');

async function main(){
  const report=await runDemo(),html=renderReport(report);
  const check=id=>report.checks.find(c=>c.id===id).evidence;
  assert(html.startsWith('<!doctype html>'));
  assert(html.includes('Content-Security-Policy'));
  assert(html.includes("default-src 'none'; style-src 'unsafe-inline'"));
  assert(!/<\/?(?:script|iframe|object|embed|form|input|button|a|link|img|audio|video)\b/i.test(html));
  assert(!/\b(?:src|href|action)\s*=/i.test(html));
  assert(!/url\((?!#)/i.test(html));
  assert(html.includes('The report checks the shape of the data and displays text safely. The browser tests check the layout separately.'));
  assert(html.includes('A separate Kubernetes test runs the pods and control room on a test cluster. The site team still needs to test the installed equipment.'));
  assert(html.includes('The measurements on this page come from a saved software test.'));
  for(const q of report.requirements)assert(html.includes(escape(q.title)),q.id);
  for(const tag of Object.keys(TAGS))assert(html.includes('<strong>'+tag+'</strong>'),tag);
  for(const reading of check('manual-sensors').readings){
    assert(html.includes(escape(reading.label)));
    assert(html.includes(reading.observedAt+' s / '+reading.receivedAt+' s'));
    assert(html.includes(reading.captureConfiguration.hash));
  }
  assert(html.includes('Later stale check: 14 unknown tags'));
  assert(html.includes('This record gives no time for the later check.'));
  assert(html.includes('test pod at 2116 s'));
  assert(html.includes('uncertain evidence'));
  assert(html.includes('observation quality FRESH'));
  assert(html.includes('P1 — act now; square'));
  assert(html.includes('P2 — act today; triangle'));
  assert(html.includes('P3 — information; circle'));
  assert(html.includes('Cleared; circle'));
  for(const state of ['RAISED','CLEARED','OBSERVATION_DERIVED','INJECTED_ALARM'])assert(html.includes(state));
  assert(html.includes('Power at the end of this recorded period'));
  assert(html.includes('126 kW at 15 s'));
  assert(html.includes('0.35 kWh'));
  assert(html.includes('MISSING_READING_FOR_CONFIGURATION'));
  assert(html.includes('CROSSES_CONFIGURATION_NO_SPLIT_ESTIMATED'));
  assert(html.includes('MISSING_IT_NETWORK_BOUNDARY'));
  assert(html.includes('kWhth'));assert(html.includes('PCP-01_FIXTURE'));
  assert(html.includes('Independent intrusion reporting — W35'));
  assert(html.includes('NOC_DIRECT 3; BMS_LOCAL 3'));
  assert(html.includes('A site test must check whether the two network routes are physically separate.'));
  assert(!html.includes('nowKW'));assert(!html.includes('PRIVATE KEY'));
  assert.equal(renderReport(report),html,'renderer must not invent wall-clock timestamps or random data');

  const attack='</td><img src="https://invalid.example/x" onerror="alert(1)"><script>alert(2)</script>&\'"';
  const adversarial=structuredClone(report);
  adversarial.checks[0].title=attack;
  adversarial.requirements[0].remaining[0]=attack;
  adversarial.checks.find(c=>c.id==='manual-sensors').evidence.readings[0].label=attack;
  const escaped=renderReport(adversarial);
  assert(!escaped.includes(attack));assert(escaped.includes(escape(attack)));
  assert(!/<(?:script|img)\b/i.test(escaped));
  for(const tag of escaped.match(/<[^>]+>/g)||[])assert(!/\son[a-z]+\s*=|\b(?:src|href|action)\s*=/i.test(tag));
  assert.equal(escape('&<>"\''),'&amp;&lt;&gt;&quot;&#39;');

  const deny=(mutate,pattern)=>{const copy=structuredClone(report);mutate(copy);assert.throws(()=>renderReport(copy),pattern);};
  deny(r=>r.clusterExecuted=true,/VIEWER_SCOPE/);
  deny(r=>r.physicalWrites=1,/VIEWER_SCOPE/);
  deny(r=>r.requirements[0].hardware='VERIFIED_ON_AUTHORIZED_HARDWARE',/VIEWER_REQUIREMENT/);
  deny(r=>r.checks.push(r.checks[0]),/VIEWER_CHECK/);
  deny(r=>r.checks=r.checks.filter(c=>c.id!=='manual-sensors'),/VIEWER_REQUIRED_CHECK/);
  deny(r=>r.checks.find(c=>c.id==='manual-sensors').evidence.readings.pop(),/VIEWER_SENSORS/);
  deny(r=>r.checks.find(c=>c.id==='manual-sensors').evidence.readings[1]=r.checks.find(c=>c.id==='manual-sensors').evidence.readings[0],/VIEWER_SENSOR/);
  deny(r=>r.checks.find(c=>c.id==='manual-sensors').evidence.readings[0].ageS=61,/VIEWER_SENSOR_QUALITY/);
  deny(r=>r.checks.find(c=>c.id==='manual-sensors').evidence.readings[0].captureQuality='INVALID',/VIEWER_SENSOR_QUALITY/);
  deny(r=>r.checks.find(c=>c.id==='reporting').evidence.raised.header.status='Normal',/VIEWER_ALARM_STATUS/);
  deny(r=>r.checks.find(c=>c.id==='reporting').evidence.unknownHeader.uncertain=false,/VIEWER_ALARM_STATUS/);
  deny(r=>r.checks.find(c=>c.id==='reporting').evidence.raised.header.observationQuality='STALE',/VIEWER_ALARM_STATUS/);
  deny(r=>r.checks.find(c=>c.id==='reporting').evidence.incomplete.energyKWh=100,/VIEWER_WINDOW_COMPLETENESS/);
  deny(r=>r.checks.find(c=>c.id==='reporting').evidence.facility.evaluatedAt=2116,/VIEWER_WINDOW/);
  deny(r=>r.checks.find(c=>c.id==='reporting').evidence.facility.segments[0].to=16,/VIEWER_WINDOW_SEGMENT/);
  deny(r=>r.checks.find(c=>c.id==='reporting').evidence.facility.segments[0].quality='INVALID',/VIEWER_WINDOW_SEGMENT/);
  deny(r=>r.checks.find(c=>c.id==='reporting').evidence.facility.policy.maxHoldS=1,/VIEWER_WINDOW_SEGMENT/);
  deny(r=>r.checks.find(c=>c.id==='reporting').evidence.facility.energyKWh=100,/VIEWER_WINDOW_ACCOUNTING/);
  deny(r=>r.checks.find(c=>c.id==='reporting').evidence.facility.windowEndQuality='INVALID',/VIEWER_WINDOW_END_QUALITY/);
  deny(r=>r.checks.find(c=>c.id==='reporting').evidence.pue.value=1.1,/VIEWER_PUE_SCOPE/);
  deny(r=>r.checks.find(c=>c.id==='meters').evidence.rows[0].unit='kWhth',/VIEWER_METER/);
  deny(r=>r.scope.assumptions=['x'.repeat(MAX_BYTES+1)],/VIEWER_SIZE/);
  deny(r=>r.checks.find(c=>c.id==='intrusion').evidence.noActuation=false,/VIEWER_IDS_SCOPE/);
  deny(r=>r.checks.find(c=>c.id==='intrusion').evidence.bmsDuringNocLoss=false,/VIEWER_IDS_SCOPE/);
  deny(r=>r.checks.find(c=>c.id==='intrusion').evidence.finalCursors.BMS_LOCAL=2,/VIEWER_IDS_SCOPE/);
  const previous=structuredClone(report);
  assert(!renderReport(previous).includes('Which alarms reached the control room?'),'older reports have no alarm delivery record');
  previous.checks=previous.checks.filter(c=>c.id!=='intrusion');
  assert(!renderReport(previous).includes('Independent intrusion reporting — W35'),'older V6.2 reports remain supported without invented IDS evidence');
  const ageBoundary=structuredClone(report),boundaryReading=ageBoundary.checks.find(c=>c.id==='manual-sensors').evidence.readings[0];
  boundaryReading.ageS=60;assert(renderReport(ageBoundary).includes('60 s'));
  boundaryReading.ageS=61;boundaryReading.quality='STALE';boundaryReading.known=false;
  assert(renderReport(ageBoundary).includes('SIMULATED / STALE · unknown'));

  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-static-viewer-'));
  try{
    const input=path.join(dir,'report.json'),output=path.join(dir,'report.html');
    fs.writeFileSync(input,JSON.stringify(report));
    const cli=path.resolve(__dirname,'../runtime/snow-v6/report-viewer.js');
    let result=spawnSync(process.execPath,[cli,input,output],{encoding:'utf8'});
    assert.equal(result.status,0,result.stderr);assert.equal(fs.readFileSync(output,'utf8'),html);
    result=spawnSync(process.execPath,[cli,input,output],{encoding:'utf8'});
    assert.notEqual(result.status,0,'CLI must not overwrite an existing artifact');
    assert.equal(fs.readFileSync(output,'utf8'),html);
    result=spawnSync(process.execPath,[cli,input,input],{encoding:'utf8'});
    assert.notEqual(result.status,0);assert.deepEqual(JSON.parse(fs.readFileSync(input)),report);
    fs.writeFileSync(path.join(dir,'bad.json'),'{bad-json');
    result=spawnSync(process.execPath,[cli,path.join(dir,'bad.json'),path.join(dir,'bad.html')],{encoding:'utf8'});
    assert.notEqual(result.status,0);assert(!fs.existsSync(path.join(dir,'bad.html')));
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
  console.log('PASS static V6.2 viewer: real integrated report, all9 requirements, all14 historical sensor tags, priority shapes/lifecycle and explicit accounting/PUE gaps');
  console.log('PASS HTML escaping, schema/quality/scope rejection, deterministic output and exclusive-file CLI');
  console.log('STILL OPEN: actual browser layout, accessibility and operator usability acceptance; no browser or cluster executed by this test');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
