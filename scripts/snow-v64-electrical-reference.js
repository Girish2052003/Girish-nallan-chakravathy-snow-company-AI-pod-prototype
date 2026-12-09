'use strict';

const fs = require('node:fs/promises');
const {loadSources,runInEditor,pins} = require('./snow-v64-editor-reference');

// This function runs only inside an isolated, hash-pinned browser. Each scenario
// gets a newly built public educational board and its own synthetic clock.
async function electricalExamples() {
  const {buildXSPod,build40ftPod} = await import('./pod/layouts.js');
  const {PodPart} = await import('./pod/part.js');
  const {PowerWire} = await import('./pod/wire.js');
  const {resetWorld,solvePod,WORLD} = await import('./pod/solver.js');
  const {cableIz} = await import('./pod/catalog.js');

  function board(profile='XS') {
    resetWorld(); WORLD.weather='mild';
    let counter=0;
    const {parts,wires}=(profile==='XS'?buildXSPod:build40ftPod)(prefix=>prefix+(++counter));
    const one=kind=>parts.find(p=>p.kind===kind);
    const byTag=tag=>parts.find(p=>p.tagName===tag);
    const run=(steps=1,dt=1)=>{
      let stats;
      for(let n=0;n<steps;n++) stats=solvePod(parts,wires,dt);
      return stats;
    };
    const connect=(a,pa,b,pb)=>wires.push(new PowerWire('example-wire-'+(++counter),{comp:a,pin:pa},{comp:b,pin:pb}));
    const add=(kind,state)=>{
      const part=new PodPart(kind,'example-part-'+(++counter),0,0,state);
      parts.push(part);return part;
    };
    const remove=(p,pin)=>{
      for(let i=wires.length-1;i>=0;i--) if([wires[i].from,wires[i].to].some(end=>end.comp===p&&end.pin===pin)) wires.splice(i,1);
    };
    for(const p of parts.filter(p=>['B200','B200L'].includes(p.kind))) p.s.mode='train';
    return {parts,one,byTag,run,add,connect,remove};
  }

  function grid(profile,scenario) {
    const {parts,one,byTag,run} = board(profile);
    if(scenario==='unloaded') for(const p of parts.filter(p=>p.s?.sw)) for(const sw of Object.values(p.s.sw)) sw.closed=false;
    if(scenario==='single'||scenario==='dark') one('PLANT_GEO').s.online=false;
    if(scenario==='dark') one('PLANT_HYDRO').s.online=false;
    if(scenario==='idle') for(const p of parts.filter(p=>['B200','B200L'].includes(p.kind))) p.s.mode='idle';
    if(scenario==='small-transformer') one('TX').s.kva=100;
    if(scenario==='warning-transformer') one('TX').s.kva=145;
    if(scenario==='long-copper') one('CABLE_LV').s.m=190;
    if(scenario==='incomer-open') byTag('Q0').s.sw.main.closed=false;
    const before=run(7);
    let stats=run(1);
    if(scenario==='unloaded') {
      // Re-energise only the virtual upstream path to get no-load voltage.
      one('SUBSTATION').s.sw.main.closed=true; one('RMU').s.sw.main.closed=true;
      stats=run(2);
    }
    const cable=one(profile==='XS'?'CABLE_LV':'CABLE_AL');
    return {sourceKW:stats.sources.filter(s=>s.kind.startsWith('PLANT_')).map(s=>s.P),
      pm:stats.pm,tx:stats.tx,generationKW:stats.gen,sourceVoltageKV:one('TX').s.kvIn,
      txUkPercent:one('TX').s.uk,groundedStar:one('TX').rt.starEarthed,
      siteElectrodeBonded:one('EARTH').rt.bonded,
      cable:{voltsIn:cable.rt.pins.in.V??null,voltsOut:cable.rt.pins.out.V??null,peakA:cable.rt.I,dropPercent:cable.rt.dUpct,
        lengthM:cable.s.m,sets:cable.s.sets??1},
      alarms:stats.alarms.filter(a=>a.tag==='TX-01'||a.tag==='PM-01').map(a=>a.p),
      priorKWh:before.pm.kwh,priorMeterKW:before.pm.P,
      bmsAlive:stats.bms.alive,netOn:byTag('R1-ROUTER')?.rt.live??null,firePanelAlive:!!one('FACP').rt.alive,ups:stats.ups.mode,
      buswayRatingA:one(profile==='XS'?'BUSWAY':'BUSWAY8').s.In,
      protection:[byTag('Q0').s.In,byTag('Q-A')?.s.In??null,byTag('Q-H')?.s.rcd??null,
        byTag('Q-L')?.s.rcd??null,one('DB_F')?.s.sw.h131?.closed??null]};
  }

  function fault(scenario) {
    const {parts,one,byTag,run,add,connect,remove}=board();
    const tx=one('TX'),met=one('MET'),spd=one('SPD');
    if(scenario==='tt'||scenario==='tt-rcd'||scenario==='floating') {
      remove(tx,'pe');
      connect(tx,'pe',add('EARTH',{tag:'SOURCE-ELECTRODE',ohm:1}),'pe');
    }
    if(scenario==='floating') remove(one('EARTH'),'pe');
    if(scenario==='spd-isolated') remove(spd,'pe');
    if(scenario==='long-line') one('CABLE_LV').s.m=190;
    if(scenario==='low-impedance') tx.s.uk=2;
    if(scenario==='heater-103'||scenario==='heater-131') {
      const branch=scenario==='heater-103'?byTag('HTR-103'):byTag('HTR-131');
      const socket=byTag('SO-01');remove(socket,'in');
      if(scenario==='heater-103'){
        const phaseTap=add('MCB1',{tag:'EXAMPLE-PHASE',rcd:0});
        connect(branch,'in',phaseTap,'in');connect(phaseTap,'out',socket,'in');
      } else connect(branch,'in',socket,'in');
    }
    if(scenario==='capacity') byTag('Q0').s.Icu=1;
    if(scenario==='tt-rcd') byTag('Q0').s.rcd=300;
    const target=scenario==='tap'?byTag('TO-A1'):scenario==='outlet'?byTag('R1-PDU-A'):byTag('MSB-01 busbar');
    const pin=scenario==='tap'?'s1':scenario==='outlet'?'o1a':'l1';
    const injection=add('FAULT',{tag:'EXAMPLE',mode:'off'});connect(target,pin,injection,'tap');
    run(2);
    const baselineVoltage=target.rt.pins[pin]?.V??null;
    if(['socket','socket-300','heater-103','heater-131'].includes(scenario)){
      if(scenario==='socket-300') byTag('Q-L').s.rcd=300;
      byTag('SO-01').s.tool=2;
    } else if(scenario!=='spd-isolated')
      injection.s.mode=['tn','tt','tt-rcd','floating'].includes(scenario)?'le':'lll';
    const stats=run(1,0.001);
    const events=stats.events.filter(e=>e.msg.startsWith('EXAMPLE:')||e.msg.includes('breaking capacity')||e.msg.includes('could not break')||e.msg.includes('earth leakage'));
    const switches=parts.filter(p=>p.s?.sw).flatMap(p=>Object.entries(p.s.sw).filter(([,sw])=>sw.trip).map(([k,sw])=>({
      tag:p.tagName,key:k,category:sw.trip.includes('DESTROYED')?'CAPACITY_EXCEEDED':sw.trip.includes('leakage')?'RESIDUAL':
        sw.trip.includes('earth fault')?'EARTH':sw.trip.includes('short circuit')?'SHORT':'OTHER'})));
    const matched=events.flatMap(e=>[...e.msg.matchAll(/(\d+(?:\.\d+)?) (kA|mA|A)\b/g)].slice(0,1)).map(m=>Number(m[1])*(m[2]==='kA'?1000:m[2]==='mA'?.001:1));
    return {system:stats.earth.sys,electrodeOhm:stats.earth.RE??null,sourceElectrodeOhm:stats.earth.RA??null,
      baselineVoltage,measuredA:injection.rt.Ik??null,roundedEventA:matched,switched:switches,
      energized:!!injection.rt.energised,uncleared:!!injection.rt.uncleared,touchWarning:!!injection.rt.danger,
      roundedTouchV:Number(injection.rt.danger?.match(/(\d+) V/)?.[1]??0)||null,
      socketLeakA:byTag('SO-01').rt.uncleared?.Ik??null,
      metAlarm:met.rt.alarm??null,spdEarthed:spd.rt.earthed,
      protectedOutlet:byTag('SO-01').rt.live,priorities:stats.alarms.filter(a=>['MET','EXAMPLE'].includes(a.tag)).map(a=>a.p)};
  }

  function tapHeatingSample() {
    const {byTag,run}=board();
    const tap=byTag('TO-A1');run(3);
    const publishedRatingA=tap.s.In;tap.s.In=12;
    const before=tap.s.sw.s1.heat;run(1,.001);
    return {publishedRatingA,fixtureRatingA:tap.s.In,currentA:tap.rt.Imax1,
      deltaHeat:tap.s.sw.s1.heat-before,stepS:.001};
  }

  function overload(limitA) {
    const {byTag,run}=board();
    // Constant fixture loading, previously unheated numerical trip unit.
    const branch=byTag('Q-A');branch.s.In=limitA;
    let startA=null,elapsed=0;
    for(;elapsed<200;elapsed++) {
      run(1,1);startA??=branch.rt.I;
      if(branch.s.sw.main.trip) return {startA,limitA,elapsedS:elapsed+1,thermal:branch.s.sw.main.trip.includes('overload')};
    }
    return {startA,limitA,elapsedS:null,thermal:false};
  }

  const grids={},faults={};
  for(const s of ['nominal','idle','unloaded','single','dark','incomer-open','long-copper','small-transformer','warning-transformer']) grids[s]=grid('XS',s);
  grids.p40=grid('P40','nominal');
  for(const s of ['nominal','tn','tt','tt-rcd','floating','tap','outlet','capacity','low-impedance','long-line','socket','socket-300','heater-103','heater-131','spd-isolated']) faults[s]=fault(s);
  return {grids,faults,tapHeating:tapHeatingSample(),overloads:[overload(70),overload(30)],copperAmpacities:[cableIz(240),cableIz(185),cableIz(120,'CABLE_FDR')]};
}

async function capture(dir) {
  const result = await runInEditor(await loadSources(dir),electricalExamples,null);
  return {schema:'snow.electrical-reference/1',origin:'https://power.snowpod.eu/',model:'PINNED_PUBLIC_EDUCATIONAL_SOLVER',
    sourceSha256:pins,physicalWrites:0,...result};
}
module.exports={capture,electricalExamples};
if(require.main===module) (async()=>{
  const [output,cache]=process.argv.slice(2);if(!output) throw Error('Use: node scripts/snow-v64-electrical-reference.js NEW_OUTPUT.json [PINNED_MODULE_DIRECTORY]');
  const result=await capture(cache);
  await fs.writeFile(output,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
  console.log('Captured',Object.keys(result.grids).length,'grid states,',Object.keys(result.faults).length,'fault or bonding examples and',result.overloads.length,'overload traces.');
})().catch(err=>{console.error(err);process.exitCode=1;});
