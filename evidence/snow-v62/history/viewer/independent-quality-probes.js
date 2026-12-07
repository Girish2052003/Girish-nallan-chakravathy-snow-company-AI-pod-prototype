'use strict';
const fs=require('node:fs');
const {renderReport}=require('/workspace/scratch/e846d02d3ab4/snow-nexus/runtime/snow-v6/report-viewer');
const report=JSON.parse(fs.readFileSync('/workspace/scratch/e846d02d3ab4/research/demo/review-demo.json','utf8'));
const cases=[
 ['invalid-covered-power-quality',r=>r.checks.find(c=>c.id==='reporting').evidence.facility.segments[0].quality='INVALID'],
 ['covered-power-beyond-declared-hold',r=>r.checks.find(c=>c.id==='reporting').evidence.facility.policy.maxHoldS=1],
 ['unknown-groups-with-known-header-flag',r=>r.checks.find(c=>c.id==='reporting').evidence.unknownHeader.uncertain=false],
 ['stale-header-with-known-flag',r=>r.checks.find(c=>c.id==='reporting').evidence.raised.header.observationQuality='STALE']
];
let bad=0;
for(const [name,mutate] of cases){
 const r=structuredClone(report);mutate(r);
 let rejected=false,reason=null;try{renderReport(r);}catch(e){rejected=true;reason=e.message;}
 if(!rejected)bad++;
 console.log(JSON.stringify({name,expected:'REJECT_CONTRADICTORY_QUALITY',rejected,reason}));
}
console.log(JSON.stringify({negativeCases:cases.length,incorrectlyAccepted:bad,scope:'STATIC_RENDERER_SOFTWARE_ONLY'}));
process.exitCode=bad?1:0;
