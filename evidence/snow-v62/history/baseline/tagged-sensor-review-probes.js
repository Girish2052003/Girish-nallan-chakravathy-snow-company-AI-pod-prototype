'use strict';
// Independent observational review probes. A printed accepted:true for the last
// case is the pre-fix counterexample, not a passing correctness assertion.
const path=require('node:path');
const root=process.argv[2];if(!root)throw Error('REPOSITORY_PATH_REQUIRED');
const {create,step,snapshot}=require(path.join(root,'runtime/snow-v6/model'));
const {TAGS,IDS}=require(path.join(root,'runtime/snow-v6/manual-sensors'));
const {snapshot:validate}=require(path.join(root,'runtime/snow-v6/validation'));
const {acceptPage,SCHEMA}=require(path.join(root,'runtime/snow-v6/recovery'));
const {randomUUID}=require('node:crypto');
const values={'TT-101':5,'MT-101':60,'AT-101':10,'PDT-102':50,'PDT-101':40,'TT-102':22,
  'TT-111':25,'TT-112':25,'TT-113':25,'MT-111':50,'PDT-111':20,'TT-121':40,'TT-122':38,'TT-131':22};
let state=create();state=step(state,{kind:'sensor-frame',at:15,observedAt:15,quality:'SIMULATED',
  configVersion:state.config.version,configHash:state.config.hash,
  readings:IDS.map(tag=>({tag,value:values[tag],unit:TAGS[tag].unit}))});
const good=snapshot(state);validate(good,state.pod,state.now);
for(const [name,mutate] of [
  ['missing tag',v=>v.manualSensors.readings.pop()],
  ['duplicate tag',v=>v.manualSensors.readings[1]=v.manualSensors.readings[0]],
  ['wrong unit',v=>v.manualSensors.readings[0].unit='bananas'],
  ['wrong capture hash',v=>v.manualSensors.readings[0].configuration.hash='f'.repeat(64)],
  ['hidden hot rack',v=>v.manualSensors.readings.find(r=>r.tag==='TT-111').value=99],
  ['fake fresh capture',v=>v.manualSensors.readings[0].quality='GOOD'],
  ['future capture',v=>v.manualSensors.readings[0].observedAt=99],
]){
  const bad=structuredClone(good);mutate(bad);let rejected=false;
  try{validate(bad,state.pod,state.now);}catch{rejected=true;}
  console.log(JSON.stringify({case:name,rejected}));
}
const stream=randomUUID(),empty={stream:null,cursor:0,head:0,latest:null,gaps:0,saved:[]};
const page=(seq,state)=>({schema:SCHEMA,mode:'SIMULATION_ONLY',stream,pod:state.pod,head:seq,
  events:[{pod:state.pod,seq,at:state.at,kind:'state',value:state}]});
const prior=acceptPage(empty,page(1,good),state.pod,{receivedAt:100});
let next=step(create(),{kind:'config',at:10,version:2,settings:{samplePeriodS:10}});
next=step(next,{kind:'clock',at:20});
let accepted=false,reason=null;
try{acceptPage(prior,page(2,snapshot(next)),state.pod,{receivedAt:101});accepted=true;}catch(e){reason=e.message;}
console.log(JSON.stringify({case:'newly learned transition invalidates earlier tagged capture',
  priorCaptureAt:15,priorVersion:1,laterVersion:2,laterActiveAt:10,accepted,reason}));
