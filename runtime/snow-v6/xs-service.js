'use strict';

const {create, step}=require('./model');
const reference=require('./xs-service-reference.json');
const finite=Number.isFinite;
const fraction=x=>finite(x)&&x>=0&&x<=1;
const boolean=x=>typeof x==='boolean';
const validTime=x=>finite(x)&&x>=0&&x<=1e8;
const tri=x=>boolean(x)?x:null;
const and=(...xs)=>xs.includes(false)?false:xs.includes(null)?null:true;

// Integrate one second at full power, one second at half power. Averaging
// intervals may cross either edge, and may span any number of complete cycles.
function synchronizedPower(from,to,servers=9){
  if(!validTime(from)||!validTime(to)||to<=from||!Number.isInteger(servers)||servers<0||servers>9)return null;
  const highTime=t=>Math.floor(t/2)+Math.min(1,t%2);
  const highFraction=(highTime(to)-highTime(from))/(to-from);
  const perServerKW=7.15*(1+highFraction);
  return {highFraction,perServerKW,itKW:servers*perServerKW};
}

function serviceBranch({feederLive,links,toolSocket=0,toolKW=0,leakMA=0,rcdMA=30,alreadyTripped=false}){
  if(!Array.isArray(links)||links.length!==6||!Number.isInteger(toolSocket)||toolSocket<0||toolSocket>2)
    throw Error('SERVICE_BRANCH_SHAPE');
  // Six consecutive spans begin at Q-L. Each socket taps its corresponding
  // batten output. This fixture represents one plugged tool and one local RCD.
  let supply=and(tri(feederLive),alreadyTripped===null?null:boolean(alreadyTripped)?!alreadyTripped:null);
  const lights=links.map(link=>(supply=and(supply,tri(link))));
  const sockets=[lights[2],lights[3],lights[5]];
  const energized=sockets[toolSocket];
  const knownLeak=finite(leakMA)&&leakMA>=0,knownRcd=finite(rcdMA)&&rcdMA>=0;
  const threshold=knownRcd&&rcdMA===0?false:knownLeak&&leakMA===0?false:
    knownLeak&&knownRcd?leakMA>=rcdMA:null;
  const trigger=and(energized,threshold);
  const tripped=alreadyTripped===true||trigger===true?true:
    alreadyTripped===false&&trigger===false?false:null;
  const after=x=>and(x,tripped===null?null:!tripped);
  const toolSupply=after(energized);
  return {lights:lights.map(after),sockets:sockets.map(after),residualProtectionTripped:tripped,
    toolKW:toolSupply===false?0:toolSupply===true&&finite(toolKW)&&toolKW>=0?toolKW:null,
    pendingLeakOnEnergizedTool:and(toolSupply,knownLeak?leakMA>0:null),tripTimeMeasuredMs:null,
    lightingTargetLuxAt1m:500,measuredLux:null};
}

function heaterBranch({selector,feederLive,connected,bmsOnline,fire,ash,storm,ice,blocked}){
  let stages=null;
  if(selector==='off'||feederLive===false||connected===false||fire===true)stages=0;
  else if(feederLive===true&&connected===true&&fire===false){
    if(selector==='hand')stages=3;
    if(selector==='auto'){
      if(bmsOnline===false||ash===true)stages=0;
      else if(bmsOnline===true&&ash===false){
        if(blocked===true)stages=3;
        else if(blocked===false&&fraction(ice)){
          if(ice>0.5)stages=3;
          else if(ice>0.3)stages=2;
          else if(storm===true||ice>0.15)stages=1;
          else if(storm===false)stages=0;
        }
      }
    }
  }
  return {stages,elementKW:stages===null?null:stages*3.3/3,
    editorFullKW:3.3,contactorArticlePerStageKW:2.3,installedRatingKW:null};
}

function mixing({outsideC,returnC,outsideFraction,minimumInletC=15}){
  const known=[outsideC,returnC,minimumInletC].every(t=>finite(t)&&t>=-273.15);
  if(!known)return {mixedC:null,maxOutsideFraction:null,minimumFeasible:null};
  // Dry-air mixing at equal density. This bound is before fan heat and
  // construction-specific losses. The fraction is not a damper position.
  const feasible=Math.max(outsideC,returnC)>=minimumInletC;
  const upper=!feasible?null:outsideC>=minimumInletC?1:(returnC-minimumInletC)/(returnC-outsideC);
  return {mixedC:fraction(outsideFraction)?returnC+outsideFraction*(outsideC-returnC):null,
    maxOutsideFraction:upper,minimumFeasible:feasible};
}

// Normal-speed, enabled XS loop; transient thermal state is supplied by the
// replay. Use a trapezoid over two inlet readings rather than assuming that
// the initial error remained constant throughout the interval.
function mixingPI({initialIntegral,startInletC,endInletC,seconds}){
  if(!fraction(initialIntegral)||![startInletC,endInletC].every(t=>finite(t)&&t>=-273.15)||
      !finite(seconds)||seconds<=0||seconds>1)return {integral:null,returnDemand:null};
  const saturate=value=>Math.min(1,Math.max(0,value));
  const meanError=16-(startInletC+endInletC)/2;
  const integral=saturate(initialIntegral+meanError*seconds/400);
  return {integral,returnDemand:saturate(integral+(16-endInletC)/20)};
}

function transfer({running,aisleC,roomC}){
  const m3h=running===true?300:running===false?0:null;
  const heatKW=m3h===0?0:m3h!==null&&[aisleC,roomC].every(t=>finite(t)&&t>=-273.15)?
    m3h*1.2*(aisleC-roomC)/3600:null;
  return {transferM3h:m3h,forcedHeatToRoomKW:heatKW,elementElectricalKW:running===true?0.03:running===false?0:null};
}

function restartSeries(){
  let s=create('XS');
  s=step(s,{at:0,kind:'grid',up:false});
  s=step(s,{at:1,kind:'grid',up:true});
  return [120,121,150,151,180,181,361].map(at=>{
    s=step(s,{at,kind:'clock'});
    return {at,running:s.servers.filter(x=>x.on).length};
  });
}

function xsServiceExercise(){
  const data=reference.observations;
  const sample=data.air.winter.at(-1);
  return {scope:'PUBLIC_EDITOR_SIMULATION_ONLY',physicalWrites:0,fieldAccepted:false,
    source:{editor:'https://power.snowpod.eu/',capture:'xs-service-reference.json',script:'scripts/snow-v64-xs-service-reference.js'},
    jobStartDeltaKW:data.jobStart.meterKW-data.jobOff.meterKW,
    sync:data.sync.map((v,i)=>({at:v.at,itKW:v.itKW,expectedKW:synchronizedPower(2+i/4,v.at).itKW})),
    minuteMeanKW:synchronizedPower(4,64).itKW,editorMinuteMeanKW:data.syncMean.itKW,restart:restartSeries(),
    winter:{...sample,...mixing({outsideC:sample.outsideC,returnC:sample.exhaustC,outsideFraction:sample.outsideFraction}),
      editorMixedC:sample.mixedC},hottestCapturedExhaustC:Math.max(...data.air.heat.map(s=>s.exhaustC)),
    pi:data.pi.map(s=>({...s,expected:mixingPI({initialIntegral:s.before.integral,startInletC:s.before.inletC,
      endInletC:s.inletAfterC,seconds:s.dt})})),service:data.service,heater:data.heater,transfer:data.transfer.map(r=>({initialRoomC:r.initialRoomC,
      editorAfterC:r.after.powerRoomC,...transfer({running:r.after.transferRunning,aisleC:r.after.inletC,roomC:r.initialRoomC})})),
    installedHeaterKW:null,fieldPhotometryLux:null,fieldTripTimeMs:null,fieldGridFlicker:null};
}
module.exports={synchronizedPower,serviceBranch,heaterBranch,mixing,mixingPI,transfer,restartSeries,xsServiceExercise};
