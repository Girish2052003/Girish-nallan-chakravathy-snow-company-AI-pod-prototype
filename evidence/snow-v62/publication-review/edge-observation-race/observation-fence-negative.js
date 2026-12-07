'use strict';
// Test-only observation-fence checks with deliberately misleading fixture
// snapshots. These are not field/device or real transport acceptance.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {performance}=require('node:perf_hooks');
const {setTimeout:delay}=require('node:timers/promises');
const source=fs.readFileSync(path.resolve(__dirname,'../../../snow-nexus/tests/edge-process.test.js'),'utf8');
const start=source.indexOf('  async function observedSignal(');
const end=source.indexOf('  async function operator(',start);
assert(start>=0&&end>start);
const body=source.slice(start,end);
const make=fleet=>new Function('fleet','performance','delay','assert','AbortSignal',
  body+'\nreturn observedSignal;')(fleet,performance,delay,assert,AbortSignal);
function snapshot({sequence=3,boot='expected-boot',quality='SIMULATED',value=false}={}){
  return {gateways:[{pod_id:'L-03',boot_id:boot,sequence}],
    devices:[{pod_id:'L-03',quantity:'farm_pump_running',quality,value}],
    pods:[{id:'L-03',trip:false,heat:{direct:0,charge:0,discharge:0,backup:0}}]};
}
(async()=>{
  const invalid=[snapshot({sequence:2}),snapshot({quality:'STALE'}),
    snapshot({boot:'other-boot'}),snapshot({value:true})];
  const valid=snapshot();valid.pods[0].heat.direct=999;
  let positiveCalls=0;
  const positive=make(async()=>positiveCalls<invalid.length?invalid[positiveCalls++]:valid);
  const accepted=await positive('L-03','farm_pump_running',false,3,'expected-boot');
  assert.equal(positiveCalls,4);assert.equal(accepted,valid);
  assert.equal(accepted.pods[0].heat.direct,999); // Helper never blesses derived heat.
  let negativeCalls=0;
  const negative=make(async()=>invalid[negativeCalls++%invalid.length]);
  const started=performance.now();
  await assert.rejects(negative('L-03','farm_pump_running',false,3,'expected-boot'),
    /Central signal observation timed out/);
  const elapsedMs=performance.now()-started;
  assert(negativeCalls>=4);
  console.log(JSON.stringify({scope:'TEST_HELPER_FIXTURE_OBSERVATIONS_ONLY',
    rejectedBeforeValid:['older sequence','stale quality','different boot','wrong boolean'],
    derivedHeatNotUsedAsWaitPredicate:true,negativeCalls,elapsedMs,
    result:'PASS_EXPECTED_SOURCE_EVIDENCE_OR_BOUNDED_FAILURE'},null,2));
})().catch(error=>{console.error(error);process.exitCode=1;});
