'use strict';

// Collect selected numeric/boolean observations from isolated public XS layouts.
// Only the upstream simulator's in-memory board is edited between scenarios.
const fs = require('node:fs');
const {loadSources, runInEditor} = require('./snow-v64-editor-reference');

async function xsServiceReference(){
  const {buildXSPod} = await import('./pod/layouts.js');
  const {solvePod, resetWorld, WORLD} = await import('./pod/solver.js');
  const {CATALOG} = await import('./pod/catalog.js');
  function board(weather = 'mild'){
    resetWorld();
    WORLD.weather = weather;
    let id = 0;
    const {parts, wires} = buildXSPod(prefix => prefix + ++id);
    const tagged = tag => parts.find(p => p.tagName === tag);
    const servers = parts.filter(p => p.kind === 'B200');
    for(const p of servers) p.s.mode = 'train';
    function tick(dt){return solvePod(parts, wires, dt);}
    function click(tag){const p=tagged(tag); CATALOG[p.kind].click(p);}
    function cut(left, right){
      const index=wires.findIndex(w=>w.from.comp===tagged(left) && w.to.comp===tagged(right));
      if(index<0)throw Error('Reference connection missing: '+left+' '+right);
      wires.splice(index,1);
    }
    return {tick,tagged,servers,cut,click};
  }
  const r = {};
  const round=n=>Number.isFinite(n)?+n.toFixed(5):null;
  let b=board();
  const load=d=>({at:round(WORLD.simTime),itKW:round(d.it),meterKW:round(d.pm.P),
    perServerKW:d.servers.map(s=>round(s.P))});
  for(const p of b.servers)p.s.mode='off';
  r.jobOff=load(b.tick(1));
  for(const p of b.servers)p.s.mode='train';
  r.jobStart=load(b.tick(1));
  for(const p of b.servers)p.s.mode='sync';
  r.sync=[];
  for(let i=0;i<8;i++)r.sync.push(load(b.tick(0.25)));
  r.syncMean=load(b.tick(60));

  function branch(){
    return {lights:Array.from({length:6},(_,i)=>b.tagged('LT-0'+(i+1)).rt.live),
      sockets:Array.from({length:3},(_,i)=>b.tagged('SO-0'+(i+1)).rt.live),
      residualProtectionTripped:!!b.tagged('Q-L').s.sw.main.trip,
      danger:!!b.tagged('SO-01').rt.danger};
  }
  b=board(); const base=b.tick(1);
  r.service={intact:branch()};
  b.click('SO-01');const withTool=b.tick(1);
  r.service.toolKW=round(withTool.other-base.other);
  b.click('SO-01');b.tick(0.03);r.service.leak=branch();
  b=board();b.tagged('Q-L').s.rcd=0;b.tagged('SO-01').s.tool=2;
  b.tick(0.03);r.service.withoutResidualProtection=branch();
  b=board();b.cut('LT-02','LT-03');b.tick(1);r.service.openChain=branch();

  function heater(d){return {stages:b.tagged('HTR-103').rt.stages,elementKW:round(b.tagged('HTR-103').rt.P || 0),
    stormDetected:d.air.storm,pdtPa:round(d.air.pdt102),blocked:WORLD.bms.blocked};}
  b=board();r.heater={mild:heater(b.tick(1))};
  for(const [label,ice] of [['first',0],['second',0.35],['third',0.55]]){
    b=board('storm');WORLD.ice=ice;r.heater[label]=heater(b.tick(1));
  }
  b=board('storm');b.tagged('CB-103').s.hand='off';r.heater.disabled=[heater(b.tick(1))];
  for(let i=0;i<100;i++){
    const d=b.tick(10);
    if(i%10===0||d.air.pdt102>=145||WORLD.bms.blocked)r.heater.disabled.push(heater(d));
    if(WORLD.bms.blocked)break;
  }
  b=board('storm');b.click('Q-H');r.heater.noFeeder=heater(b.tick(1));
  b=board('storm');b.cut('CB-103','HTR-103');r.heater.openWire=heater(b.tick(1));
  b=board('storm');b.tagged('CB-103').s.hand='hand';b.tagged('FBS-01').s.release=true;
  for(let i=0;i<4;i++)b.tick(10);
  r.heater.fire=heater(b.tick(1));r.heater.fire.fireSignal=!!b.tagged('CB-103')._fire;

  function air(d){return {at:round(WORLD.simTime),outsideC:round(d.air.tOut),inletC:round(d.air.tIn),exhaustC:round(d.air.tHot),
    mixedC:round(d.air.tMix),outsideFraction:round(d.air.fOut),supplyM3h:round(d.air.Q),
    powerRoomC:round(d.air.tPr),intakeOpening:round(d.air.md01),returnOpening:round(d.air.md02),transferRunning:!!b.tagged('TF-01').rt.on};}
  r.air={};
  for(const weather of ['mild','winter','summer','heat']){
    b=board(weather);r.air[weather]=[air(b.tick(1))];
    for(let i=0;i<100;i++){
      const q=b.tick(10);
      if([9,29,59,99].includes(i))r.air[weather].push(air(q));
    }
  }
  b=board('summer');
  r.air.coolingWeather=[air(b.tick(1))];
  WORLD.weather='winter';
  for(let i=0;i<150;i++){
    const d=b.tick(10);
    if([0,9,29,59,99,149].includes(i))r.air.coolingWeather.push(air(d));
  }
  r.pi=[];
  for(const [integral,inletC] of [[0.4,14],[0.4,18],[0.4,16],[0.999,10],[0.001,25]]){
    b=board();b.tick(1);
    WORLD.bms.I=integral;WORLD.tIn=inletC;
    const before={integral,inletC};
    const d=b.tick(1);
    r.pi.push({before,dt:1,inletAfterC:round(d.air.tIn),afterIntegral:round(WORLD.bms.I),returnDemand:round(WORLD.bms.u),
      intakeOpening:round(d.air.md01),returnOpening:round(d.air.md02)});
  }
  r.transfer=[];
  for(const initialRoomC of [6,35]){
    for(const connected of [true,false]){
      b=board('mild');b.tick(1);
      if(!connected)b.cut('DB-F','TF-01');
      WORLD.tPr=initialRoomC;
      r.transfer.push({initialRoomC,connected,after:air(b.tick(1))});
    }
  }
  return {observations:r};
}

async function main(args){
  if(!args[0]||args.length>2)throw Error('Expected new output JSON path and optional pinned source directory');
  const {browser, browserExternalRequests, observations} = await runInEditor(await loadSources(args[1]),xsServiceReference);
  fs.writeFileSync(args[0],JSON.stringify({scope:'PUBLIC_EDITOR_SIMULATION_ONLY',browser,browserExternalRequests,observations},null,2)+'\n',{flag:'wx'});
}
if(require.main===module)main(process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1;});
module.exports={xsServiceReference};
