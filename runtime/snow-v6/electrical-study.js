'use strict';

// Independent arithmetic for a bounded educational fixture. Amperes are RMS,
// 3-phase supply volts are line-to-line. Each phase has the same fundamental
// displacement angle. Explicitly specified third harmonics are aligned.
function magnitude(value,max=1e6) {
  if (!Number.isFinite(value)||value<0||value>max) throw Error('ELECTRICAL_FIXTURE_RANGE');
  return value;
}

function phaseAmps(powerKW,voltageV,powerFactor,phases) {
  if (![1,3].includes(phases)) throw Error('ELECTRICAL_FIXTURE_PHASES');
  if ([powerKW,voltageV,powerFactor].some(v=>v==null)) return null;
  magnitude(powerKW);magnitude(voltageV);magnitude(powerFactor,1);
  if (!voltageV||!powerFactor) return null;
  return 1000*powerKW/((phases===3?Math.sqrt(3):1)*voltageV*powerFactor);
}

function neutralReadback(fundamentalA,thirdHarmonicA) {
  function phases(values) {
    if (!Array.isArray(values)||values.length!==3) throw Error('ELECTRICAL_FIXTURE_PHASES');
    for (const value of values) if(value!=null) magnitude(value);
    return [0,1,2].every(i=>values[i]!=null);
  }
  const f=phases(fundamentalA);
  const h=thirdHarmonicA!=null&&phases(thirdHarmonicA);
  const [a,b,c]=fundamentalA;
  // Pairwise differences avoid cancellation near balanced load.
  const fundamental=f?Math.hypot(a-b,b-c,c-a)/Math.SQRT2:null;
  const third=h?thirdHarmonicA.reduce((sum,i)=>sum+i,0):null;
  return {fundamentalA:fundamental,thirdHarmonicA:third,
    totalRmsA:f&&h?Math.hypot(fundamental,third):null};
}

function deratedAmps(ratedA,temperatureFactor) {
  if(ratedA==null||temperatureFactor==null) return null;
  return magnitude(ratedA)*magnitude(temperatureFactor,1);
}

function cableReadback(millivoltsPerAmpMetre,lengthM,amps,sets=1) {
  if(!Number.isSafeInteger(sets)||sets<1||sets>16) throw Error('ELECTRICAL_FIXTURE_SETS');
  if ([millivoltsPerAmpMetre,lengthM,amps].some(v=>v==null)) return null;
  return magnitude(millivoltsPerAmpMetre,100)*magnitude(lengthM,10000)*magnitude(amps)/1000/sets;
}

function transformerFaultAmps(kva,voltageV,impedancePercent) {
  if([kva,voltageV,impedancePercent].some(v=>v==null)) return null;
  magnitude(kva);magnitude(voltageV);magnitude(impedancePercent,100);
  if(!voltageV||!impedancePercent) return null;
  return kva*1000/(Math.sqrt(3)*voltageV*(impedancePercent/100));
}

function bondingReadback(captures) {
  const groups=['siteElectrode','steelCorner1','steelCorner2','cabinets','buswayHousings','cableLadder','fanDoor','louvreFrames','gasPipework'];
  if(!captures||typeof captures!=='object'||Array.isArray(captures)||
    Object.keys(captures).some(key=>!groups.includes(key))) throw Error('ELECTRICAL_FIXTURE_BOND');
  const paths=Object.fromEntries(groups.map(key=>{
    const value=captures[key];
    if(value!=null && typeof value!=='boolean') throw Error('ELECTRICAL_FIXTURE_BOND');
    return [key,value==null?'UNKNOWN':value?'CONNECTED':'OPEN'];
  }));
  return {paths,status:Object.values(paths).includes('OPEN')?'OPEN_PATH':
    Object.values(paths).includes('UNKNOWN')?'INCOMPLETE':'ALL_REPORTED_CONNECTED'};
}

function transformerPriorities(loadPercent) {
  if(loadPercent==null) return {manual:null,editor:null};
  magnitude(loadPercent,10000);
  return {manual:loadPercent>100?1:loadPercent>80?2:null,editor:loadPercent>100?1:loadPercent>90?2:null};
}

function runElectricalStudy() {
  const c=require('../../evidence/snow-v64/electrical-reference.json');
  const xs=c.grids.nominal,large=c.grids.p40,tt=c.faults.tt,small=c.grids['small-transformer'];
  return {schema:'snow.electrical-study/1',mode:'SIMULATION_ONLY',source:c.origin,
    model:c.model,physicalWrites:0,fieldAccepted:false,
    gridCases:Object.keys(c.grids).length,faultCases:Object.keys(c.faults).length,
    overloadCases:c.overloads.length,domain:'Generated XS and P40 educational circuits',
    xs:{powerKW:xs.pm.P,meterVoltageV:xs.pm.V,meterPhaseA:xs.pm.Iph,neutralFundamentalA:neutralReadback(xs.pm.Iph).fundamentalA,
      meterKWAfterIncomerOpen:c.grids['incomer-open'].pm.P,bmsAlive:c.grids['incomer-open'].bmsAlive,
      networkOn:c.grids['incomer-open'].netOn,ups:c.grids['incomer-open'].ups},
    publicArithmetic:{designDropV:cableReadback(.19,190,218),designDropPercent:cableReadback(.19,190,218)/400*100,
      hotTapEffectiveA:deratedAmps(32,.88),hotFeederA:deratedAmps(346,.82),
      ratedTransformerEstimateA:transformerFaultAmps(250,400,4),threePhaseEstimateA:phaseAmps(135,414,.99,3),
      thirdHarmonicExample:neutralReadback([100,100,100],[5,5,5])},
    largeTransformer:{loadPercent:large.tx.loading*100,priorities:transformerPriorities(large.tx.loading*100),
      nativeReportedPriority:large.alarms[0]??null,fieldSetpoint:null},
    smallTransformer:{loadPercent:small.tx.loading*100,nativePriority:small.alarms[0]??null},
    pairedFaults:{distributionA:c.faults.nominal.roundedEventA[0],afterExtendedLineA:c.faults['long-line'].roundedEventA[0],
      reducedTransformerImpedanceA:c.faults['low-impedance'].roundedEventA[0],unearthedA:c.faults.floating.measuredA,
      TTcurrentA:tt.measuredA,TTtouchV:tt.roundedTouchV,thermalTripSeconds:c.overloads.map(r=>r.elapsedS)},
    nativeReportedBonding:bondingReadback({siteElectrode:xs.siteElectrodeBonded}),
    limits:['Installed protective devices, conductor ratings and bonding need field verification.',
      'Native neutral uses only its fundamental; the separate triplen example uses stated synthetic harmonic inputs.',
      'A native time step only bounds a simulated response. Simulator trip curves are compressed.',
      'The public field table and overview use an earlier transformer warning than the public solver.']};
}

module.exports={phaseAmps,neutralReadback,deratedAmps,cableReadback,transformerFaultAmps,transformerPriorities,bondingReadback,runElectricalStudy};
if(require.main===module) console.log(JSON.stringify(runElectricalStudy(),null,2));
