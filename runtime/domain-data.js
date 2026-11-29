'use strict';
// Distinct, explicitly fictional numerical adapter fixtures for every enabled application.
// Feature names describe the synthetic experiment, not approved instruments or diagnostic criteria.
// Labels are generated benchmark classes, not real engineering, clinical, language or safety decisions.
const definitions={
 'fish-route':['route-fit-index','weather-variability-index','weather and navigation fixture'],
 'fish-sort':['shape-marker','appearance-marker','vessel image feature fixture'],
 'fish-fillet':['surface-marker','image-artifact-marker','plant inspection feature fixture'],
 'fish-pack':['pattern-match-index','simulation-error-index','packing simulator feature fixture'],
 'fish-salmon':['observation-match-index','image-noise-index','pen observation feature fixture'],
 'care-room':['task-match-index','simulator-error-index','room task simulator fixture'],
 'care-intake':['tray-marker','occlusion-marker','generated tray observation fixture'],
 'care-dose':['symbol-match-index','label-noise-index','fictional inventory matching fixture; no dosing'],
 'care-night':['mat-pattern-match','sensor-noise-index','generated mat event fixture'],
 'care-note':['token-match-index','audio-noise-index','generated transcript feature fixture; no speech model'],
 'care-stock':['count-match-index','shelf-noise-index','generated stock feature fixture'],
 'mine-core':['sample-pattern-index','scan-noise-index','synthetic geology feature fixture'],
 'mine-seismic':['trace-match-index','signal-noise-index','synthetic waveform pattern; no hazard prediction'],
 'mine-stope':['survey-match-index','missing-data-index','synthetic survey pattern; no clearance decision'],
 'mine-haul':['dispatch-pattern-index','record-noise-index','synthetic dispatch record fixture'],
 'mine-scan':['geometry-match-index','scan-noise-index','synthetic point-cloud feature fixture'],
 'mine-air':['series-match-index','sensor-noise-index','synthetic equipment signal; no ventilation control'],
 'mine-patrol':['inspection-match-index','image-noise-index','synthetic inspection pattern'],
 'mine-grade':['assay-match-index','sample-noise-index','synthetic assay pattern'],
 'mine-froth':['texture-match-index','image-noise-index','synthetic process image feature'],
 'mine-cell':['thermal-pattern-index','image-noise-index','synthetic tankhouse observation pattern'],
 'mine-tailings':['series-match-index','measurement-noise-index','synthetic instrument pattern; no safety conclusion'],
 'mine-drone':['survey-match-index','image-noise-index','synthetic drone survey feature'],
 'mine-coal':['equipment-match-index','sensor-noise-index','synthetic equipment record feature'],
 'mine-belt':['inspection-pattern-index','image-noise-index','synthetic conveyor observation feature'],
 'mine-blend':['sample-match-index','record-noise-index','synthetic quality record fixture'],
 'vet-swab':['count-match-index','occlusion-index','synthetic checklist fixture; no surgical clearance'],
 'vet-pack':['checklist-match-index','unexpected-marker-index','synthetic instrument checklist fixture'],
 'vet-dispense':['label-match-index','label-noise-index','synthetic label fixture; no dispensing'],
 'vet-vial':['register-match-index','measurement-noise-index','synthetic reconciliation fixture'],
 'vet-lump':['reference-match-index','image-noise-index','synthetic measurement fixture; no diagnosis'],
 'community-farm':['observation-match-index','record-noise-index','synthetic agriculture feature fixture'],
 'community-voice':['token-match-index','audio-noise-index','synthetic language feature fixture; no speech model'],
 'community-wild':['observation-match-index','image-noise-index','synthetic conservation feature fixture'],
 'community-edge':['request-match-index','record-noise-index','synthetic offline service feature fixture'],
 'compute-benchmark':['feature-a','feature-b','generated generic CPU benchmark']
};
function profileIndex(id){
  if(!Object.hasOwn(definitions,id))throw Error('DOMAIN_ADAPTER_DISABLED');
  let n=0;for(const c of id)n=(Math.imul(n,31)+c.charCodeAt(0))>>>0;return n;
}
function adapter(id){
  const n=profileIndex(id),[a,b,source]=definitions[id];
  return {id:'synthetic-domain-numeric-v1:'+id,fields:[{id:a,unit:'normalized -1..1'},{id:b,unit:'normalized -1..1'}],source,labelScope:'FICTIONAL_BINARY_BENCHMARK_NOT_DOMAIN_DECISION',license:'synthetic-demo-only'};
}
function generator(id,seed,count){
  const n=profileIndex(id);if(!Number.isInteger(seed)||!Number.isSafeInteger(count)||count<1||count>10000)throw Error('DOMAIN_GENERATOR_RANGE');
  let x=(seed^n)>>>0;const next=()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296;};
  const w1=1.5+(n%7)*.1,w2=1.0+(n%5)*.1,bias=.08+(n%3)*.02;
  const rows=[];for(let i=0;i<count;i++){const a=2*next()-1,b=2*next()-1;rows.push([a,b,w1*a-w2*b+bias>0?1:0]);}
  return rows;
}
module.exports={adapter,generator,enabled:Object.freeze(Object.keys(definitions))};
