'use strict';
// V5 source adapter -> V6 NOC projection, advisory-only. Never emits BMS actions.
const {createHazardReader}=require('../hazards');
function view(source,local){
  if(source?.actionability!=='advisory-only'||!['live','fixture'].includes(source.mode)||!source.streams||
     !Array.isArray(source.notices))throw Error('ADVISORY_SCHEMA');
  const streams={};
  for(const name of ['vals','vona']){
    const s=source.streams[name];
    if(!['ok','stale','unavailable','replay'].includes(s?.state))throw Error('ADVISORY_STREAM');
    streams[name]={state:s.state,lastSuccessAt:s.lastSuccessAt};
  }
  return {sourceMode:source.mode,sourceStatus:source.status,streams,
    notices:source.notices.map(n=>{
      const key=n.kind==='VALS'?'vals':n.kind==='VONA'?'vona':null;
      if(!key||Boolean(n.exercise)!==(source.mode==='fixture'))throw Error('ADVISORY_KIND');
      return {...n,streamState:streams[key].state,siteCoverage:'UNASSESSED'};
    }),
    local:{state:local?.snapshot?local.fresh?'OBSERVED_SIMULATED':'LAST_KNOWN_SIMULATED':'UNKNOWN',
      ashMode:local?.snapshot?.localAsh??null,observedSimSecond:local?.snapshot?.at??null},
    basis:'ADVISORY_ONLY_NO_SITE_GEOMETRY_OR_CONTROL'};
}
if(require.main===module){
  if(process.argv.slice(2).some(x=>x!=='--live'))throw Error('USAGE');
  createHazardReader({live:process.argv.includes('--live')}).refresh().then(s=>console.log(JSON.stringify(view(s),null,2)),
    e=>{console.error(e.message);process.exitCode=1;});
}
module.exports={view};
