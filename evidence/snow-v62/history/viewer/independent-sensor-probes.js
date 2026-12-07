'use strict';
const fs=require('node:fs');
const {renderReport}=require('/workspace/scratch/e846d02d3ab4/snow-nexus/runtime/snow-v6/report-viewer');
const report=JSON.parse(fs.readFileSync('/workspace/scratch/e846d02d3ab4/research/demo/review-demo.json','utf8'));
const cases=[
 ['known-after-max-age',false,(s,p)=>s.ageS=p.maxAgeS+1],
 ['invalid-capture-with-usable-effective-quality',false,(s)=>s.captureQuality='INVALID'],
 ['known-at-inclusive-age-boundary',true,(s,p)=>s.ageS=p.maxAgeS],
 ['historical-value-with-correct-stale-view',true,(s,p)=>{s.ageS=p.maxAgeS+1;s.quality='STALE';s.known=false;}]
];
let bad=0;
for(const [name,expectedAccepted,mutate] of cases){
 const r=structuredClone(report),e=r.checks.find(c=>c.id==='manual-sensors').evidence;mutate(e.readings[0],e.policy);
 let accepted=true,reason=null;try{renderReport(r);}catch(e){accepted=false;reason=e.message;}
 if(accepted!==expectedAccepted)bad++;
 console.log(JSON.stringify({name,expectedAccepted,accepted,reason}));
}
console.log(JSON.stringify({cases:cases.length,mismatches:bad,scope:'STATIC_RENDERER_SOFTWARE_ONLY'}));
process.exitCode=bad?1:0;
