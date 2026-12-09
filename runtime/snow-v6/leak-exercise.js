'use strict';

// Local observation of the public P40 editor's teaching model. Ground truth in
// this exercise and the indication a powered PCP can deliver are separate.
const {leakTrace} = require('./protection-observer');
const racks = Object.freeze(['R2','R3','R4','R5','R6','R7','R8']);

// Join the existing fluid-loss interval to the three servers on each rack.
// A stopped or blind leak detector cannot stand in for coolant delivery.
function observeLeakIntervals(intervals) {
  if (!Array.isArray(intervals) || !intervals.length) throw Error('LEAK_INTERVALS');
  let previousEnd=0;
  const inputs=intervals.map(frame=>{
    if(!frame || !Number.isSafeInteger(frame.start) || !Number.isSafeInteger(frame.end)
      || frame.start!==previousEnd || frame.end<=frame.start) throw Error('LEAK_TIMELINE');
    if(!Array.isArray(frame.racks) || frame.racks.length!==7) throw Error('LEAK_INVENTORY');
    if(![true,false,null].includes(frame.pumpsAvailable))throw Error('LEAK_PUMP_STATUS');
    previousEnd=frame.end;
    return {at:frame.start,pcpAvailable:frame.panelPowered,racks:frame.racks.map(r=>{
      if(!r || !racks.includes(r.id) || !Number.isInteger(r.runningServers)
        || r.runningServers<0 || r.runningServers>3)throw Error('LEAK_RACK');
      return {id:Number(r.id.slice(1)),leaking:r.leak,flowPathOpen:r.dropsOpen,cableConnected:r.cableConnected};
    })};
  });
  const result=leakTrace([...inputs,{...inputs.at(-1),at:previousEnd}]);
  const samples=intervals.map((frame,i)=>{
    const start=result[i],end=result[i+1],coolingLost=[],coolingUnknown=[];
    let runningWithoutCoolant=0, runningWithUncertainCoolant=0;
    for(const r of frame.racks) {
      if(end.lowReservoir===true || frame.pumpsAvailable===false || r.dropsOpen===false) {
        coolingLost.push(r.id);runningWithoutCoolant+=r.runningServers;
      } else if(end.lowReservoir===null || frame.pumpsAvailable===null || r.dropsOpen!==true) {
        coolingUnknown.push(r.id);runningWithUncertainCoolant+=r.runningServers;
      }
    }
    const panelIndication=start.indicators.some(r=>r.visibleWet===true)?'ACTIVE':
      start.indicators.every(r=>r.visibleWet===false)?'CLEAR':'UNKNOWN';
    return {atSeconds:frame.end,lostLitres:end.lostLitres,flowingLitresPerMinute:start.flowLitresPerMinute,
      reservoirLow:end.lowReservoir,panelIndication,coolingLost,coolingUnknown,runningWithoutCoolant,runningWithUncertainCoolant};
  });
  return {profile:'P40',scope:'PUBLIC_EDITOR_REFERENCE_SIMULATION',physicalWrites:0,fieldAccepted:false,samples};
}

function runLeakExercise() {
  const snapshot=(from,to,leak,open,running,panelPowered)=>({
    start:from,end:to,pumpsAvailable:true,panelPowered,
    racks:racks.map(id=>({id,leak:id==='R4'&&leak,dropsOpen:id!=='R4'||open,
      runningServers:id==='R4'?running:3,cableConnected:true}))
  });
  const sequence=[snapshot(0,60,true,true,3,true),snapshot(60,120,true,true,3,false),
    snapshot(120,126,true,false,0,true),snapshot(126,180,false,false,0,true)];
  const isolated=observeLeakIntervals(sequence);
  const prolonged=observeLeakIntervals([snapshot(0,1200,true,true,3,false),snapshot(1200,1201,true,true,3,false)]);
  return {isolated,prolonged};
}

module.exports={observeLeakIntervals,runLeakExercise};
