'use strict';

// Observer for optional sources on the public editor board. The transfer switch
// has one selected pole position. Displaying an island never authorizes switching.
const modes = ['AUTO','NORMAL','EMERGENCY','OFF'];
const options = Object.freeze({generatorKVA:200,batteryKW:150,batteryKWh:300});
function finiteNonnegative(x){return typeof x==='number' && Number.isFinite(x) && x>=0;}
function farmCapacity(board) {
  if(!board || board.siteLimitConfirmed!==true || ![board.spareA,board.lineVoltageV,
    board.powerFactor,board.transformerKVA,board.otherFarmKW].every(finiteNonnegative)
    || board.powerFactor===0 || board.powerFactor>1 || board.lineVoltageV===0) return null;
  const feederKW=Math.sqrt(3)*board.lineVoltageV*board.spareA*board.powerFactor/1000;
  return Math.max(0,Math.min(feederKW,board.transformerKVA*board.powerFactor-board.otherFarmKW));
}

function observeSourceTrace(frames,config=options) {
  if(!Array.isArray(frames)||!frames.length||frames.length>86400)throw Error('OPTIONAL_POWER_SAMPLES');
  if(![config.generatorKVA,config.batteryKW,config.batteryKWh].every(x=>finiteNonnegative(x)&&x>0))
    throw Error('OPTIONAL_POWER_RATINGS');
  const fuel0=config.initialFuel??1,soc0=config.initialSOC??1;
  if(![fuel0,soc0].every(x=>finiteNonnegative(x)&&x<=1))throw Error('OPTIONAL_POWER_INITIAL_STATE');
  let fuel=fuel0,soc=soc0,lossSince=null,normalSince=null,readySince=null,crankSince=null;
  let runDownSince=null,coolDownSince=null,requestStart=false,running=false,trip=false,autoPosition='NORMAL';
  let batteryBlocked=false, previousBatteryMode='OFF', batteryEnergyUncertain=false, fuelUncertain=false;
  const readings=[];
  for(const [at,f] of frames.entries()) {
    if(!f || f.at!==at || !modes.includes(f.mode) || !['GENERATOR','BATTERY'].includes(f.backup)
      || !['STANDBY','ISLAND','OFF'].includes(f.batteryMode) || !['AUTO','RUN','OFF'].includes(f.generatorMode)
      || ![true,false,null].includes(f.normalLive) || ![true,false,null].includes(f.parallelObserved)
      || !finiteNonnegative(f.demandKW))throw Error('OPTIONAL_POWER_FRAME');
    const known=f.normalLive!==null && f.parallelObserved!==null;
    const emergencyForced=f.mode==='EMERGENCY';
    if(f.mode==='AUTO' && f.normalLive===false) {
      normalSince=null;runDownSince=null;lossSince??=at;
      if(at-lossSince>2)requestStart=true;
    } else if(f.normalLive===true) {
      lossSince=null;readySince=null;normalSince??=at;
      if(autoPosition==='EMERGENCY' && at-normalSince>20) {autoPosition='NORMAL';runDownSince=at;}
      if(autoPosition==='NORMAL' && requestStart){runDownSince??=at;if(at-runDownSince>30)requestStart=false;}
    } else {lossSince=null;normalSince=null;readySince=null;runDownSince=null;}
    if(f.mode!=='AUTO')requestStart=emergencyForced;
    const want=f.generatorMode==='RUN' || (f.generatorMode==='AUTO' && requestStart && f.backup==='GENERATOR');
    if(f.parallelObserved && f.normalLive && f.backup==='GENERATOR')trip=true;
    if(fuel<=0 || trip){running=false;crankSince=null;coolDownSince=null;}
    else if(want){coolDownSince=null;crankSince??=at;if(at-crankSince>=10)running=true;}
    else {crankSince=null;if(running){coolDownSince??=at;if(at-coolDownSince>30)running=false;}}
    if(f.batteryMode!=='ISLAND' || previousBatteryMode!=='ISLAND')batteryBlocked=false;
    if(f.parallelObserved===true && f.normalLive===true && f.batteryMode==='ISLAND')batteryBlocked=true;
    previousBatteryMode=f.batteryMode;
    const batteryForcedStandby=batteryBlocked;
    const island=f.batteryMode==='ISLAND'&&!batteryForcedStandby&&soc>0;
    const emergencyLive=f.backup==='GENERATOR'?running:island;
    if(f.mode==='AUTO' && f.normalLive===false && emergencyLive) {
      readySince??=at;if(at-readySince>3)autoPosition='EMERGENCY';
    } else readySince=null;
    const position=f.mode==='AUTO'?autoPosition:f.mode;
    const normalKW=f.farmBoard===undefined?f.demandKW:farmCapacity(f.farmBoard);
    const generatorRatingKW=config.generatorKVA*0.8;
    const generatorSelected=position==='EMERGENCY'&&f.backup==='GENERATOR'&&running;
    const generatorLoadKW=generatorSelected?Math.min(f.demandKW,generatorRatingKW):0;
    const fuelPerSecond=(0.25+0.75*generatorLoadKW/generatorRatingKW)/(8*3600);
    const runningFraction=running?Math.min(1,fuel/fuelPerSecond):0;
    let source='NONE',available=0;
    if(!known || (position==='NORMAL' && f.normalLive===true && normalKW===null))source='UNKNOWN';
    else if(position==='NORMAL' && f.normalLive) {source='NORMAL';available=normalKW;}
    else if(position==='EMERGENCY' && emergencyLive) {
      source=f.backup;available=source==='GENERATOR'?generatorLoadKW*runningFraction:
        Math.min(config.batteryKW,soc*config.batteryKWh*3600);
    }
    const served=source==='UNKNOWN'?null:Math.min(f.demandKW,available);
    const possibleBatteryDelivery=source==='UNKNOWN' && position==='EMERGENCY' && f.backup==='BATTERY' && island;
    if(possibleBatteryDelivery){batteryEnergyUncertain=true;soc=Math.max(0,soc-Math.min(config.batteryKW,f.demandKW)/(3600*config.batteryKWh));}
    if(source==='BATTERY')soc=Math.max(0,soc-served/(3600*config.batteryKWh));
    if(f.batteryMode==='STANDBY'||batteryForcedStandby) {
      // Credit the fixture's standby charge only on a confirmed normal supply.
      if(source==='UNKNOWN'&&position==='NORMAL'&&f.normalLive!==false&&soc<1)batteryEnergyUncertain=true;
      if(source==='NORMAL'&&f.parallelObserved===false) {
        const headroomKW=f.farmBoard===undefined?Infinity:Math.max(0,available-served);
        const chargeKW=Math.min(0.2*config.batteryKWh,config.batteryKW,headroomKW);
        soc=Math.min(1,soc+chargeKW/(3600*config.batteryKWh));
      }
    }
    if(source==='UNKNOWN'&&generatorSelected)fuelUncertain=true;
    if(running)fuel=Math.max(0,fuel-fuelPerSecond);
    readings.push({at,source,position,servedKW:served,unservedKW:served===null?null:f.demandKW-served,
      startContact:requestStart,generatorRunning:running,generatorTrip:trip,batteryForcedStandby,batterySOC:soc,fuel,batteryEnergyUncertain,fuelUncertain});
  }
  return {scope:'OPTIONAL_SOURCE_FIXTURE_ONLY',fieldAccepted:false,writesAllowed:false,readings};
}

function optionalSourceExercise() {
  const scenario=Array.from({length:80},(_,at)=>({at,normalLive:at<2||at>=40,parallelObserved:false,
    mode:'AUTO',backup:'GENERATOR',generatorMode:'AUTO',batteryMode:'OFF',demandKW:130}));
  const trace=observeSourceTrace(scenario);
  return {...trace,readings:trace.readings.filter((r,i,rows)=>!i||i===rows.length-1||r.source!==rows[i-1].source)};
}
module.exports={farmCapacity,observeSourceTrace,optionalSourceExercise};
