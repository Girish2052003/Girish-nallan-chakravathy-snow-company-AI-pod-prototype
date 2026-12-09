'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const evidence=require('../evidence/snow-v64/electrical-reference.json');
const pins=require('../scripts/snow-v64-editor-reference-pins.json');
const {phaseAmps,neutralReadback,deratedAmps,cableReadback,transformerFaultAmps,transformerPriorities,bondingReadback,runElectricalStudy}
  =require('../runtime/snow-v6/electrical-study');
const {initial,observe,evaluate}=require('../runtime/snow-v6/alarm-observations');
const {grids:g,faults:f}=evidence;
const near=(value,target,tol)=>assert.ok(Number.isFinite(value)&&Math.abs(value-target)<=tol,value+' ≠ '+target);
const switches=x=>x.switched.map(s=>[s.tag,s.key,s.category]);

test('pinned native source runs include separate 132/11 kV supply, transformer and metering outcomes on both boards',()=>{
  assert.deepEqual(evidence.sourceSha256,pins);assert.equal(evidence.browserExternalRequests,0);
  assert.equal(evidence.physicalWrites,0);assert.match(evidence.model,/EDUCATIONAL/);
  for(const sample of [g.nominal,g.p40]){
    assert(sample.groundedStar && sample.siteElectrodeBonded);assert.equal(sample.sourceVoltageKV,11);assert.equal(sample.txUkPercent,4);
    assert(sample.sourceKW.length===2&&sample.sourceKW.every(k=>k>0));
    near(sample.sourceKW.reduce((a,b)=>a+b,0),sample.generationKW,1e-8);assert(sample.generationKW>sample.pm.P);
    assert.equal(sample.pm.Iph.length,3);assert(sample.pm.live);assert(sample.pm.pf>0&&sample.pm.pf<=1);
    near(sample.pm.kwh-sample.priorKWh,sample.priorMeterKW/3600,.00001);
  }
  assert(g.single.sourceKW.length===1&&g.single.pm.live);near(g.single.pm.P,g.nominal.pm.P,.01);
  assert.deepEqual(g.dark.sourceKW,[]);assert(!g.dark.pm.live&&g.dark.pm.P===0);
  const opened=g['incomer-open'];
  assert(!opened.pm.live&&opened.pm.P===0&&opened.bmsAlive&&opened.firePanelAlive&&opened.netOn&&opened.ups==='battery');
  near(g.unloaded.tx.V,420,.03);assert(g.nominal.tx.V<g.idle.tx.V && g.idle.tx.V<g.unloaded.tx.V);
  assert(g.nominal.tx.loading>.5&&g.nominal.tx.loading<.6);assert.equal(g.nominal.tx.kva,250);
  assert(g.p40.tx.loading>.8&&g.p40.tx.loading<.9);assert.equal(g.p40.tx.kva,315);
});

test('text and simulator transformer warning thresholds are reported separately; local alarm follows the table at each boundary',()=>{
  for(const [p,manual,editor] of [[0,null,null],[80,null,null],[80.001,2,null],[90,2,null],
    [90.001,2,2],[100,2,2],[100.001,1,1]]) {
    assert.deepEqual(transformerPriorities(p),{manual,editor});
    const s=observe(initial('XS'),{quality:'SIMULATED',at:1,observedAt:1,point:'transformer_load_pct',value:p},'XS');
    const nativeRows=evaluate(s,1,'XS').alarms.filter(a=>a.id.startsWith('transformer-'));
    assert.equal(nativeRows[0]?.priority??null,manual);
  }
  for(const key of ['p40','warning-transformer','small-transformer']) {
    const sample=g[key];
    assert.equal(sample.alarms[0]??null,transformerPriorities(sample.tx.loading*100).editor);
  }
  assert.deepEqual(g.p40.alarms,[]);assert.deepEqual(g['warning-transformer'].alarms,[2]);assert.deepEqual(g['small-transformer'].alarms,[1]);
  assert.equal(g['small-transformer'].tx.kva,100);
});

test('power, phase balance, triplen current, and cable drop use independent arithmetic',()=>{
  near(phaseAmps(135,414,.99,3),190.17,.02);near(phaseAmps(2,230,1,1),8.696,.001);
  for(const key of ['nominal','idle','long-copper','p40']) {
    const s=g[key];
    // Published balanced-load equation uses one supply voltage; the editor resolves
    // each downstream node at a different voltage and operating point.
    const phaseMean=s.pm.Iph.reduce((a,b)=>a+b,0)/3;
    near(phaseAmps(s.pm.P,s.pm.V,s.pm.pf,3),phaseMean,phaseMean*.005);
    near(neutralReadback(s.pm.Iph).fundamentalA,s.pm.In,1e-9);
    const c=s.cable,delta=cableReadback(key==='p40'?.29:.19,c.lengthM,c.peakA,c.sets);
    near(c.voltsIn-c.voltsOut,delta,1e-9);near(c.dropPercent,delta/400*100,1e-9);
  }
  assert.deepEqual(neutralReadback([100,100,100],[5,5,5]),{fundamentalA:0,thirdHarmonicA:15,totalRmsA:15});
  assert.deepEqual(neutralReadback([3,0,0],[1,1,2]),{fundamentalA:3,thirdHarmonicA:4,totalRmsA:5});
  near(cableReadback(.19,190,218),7.8698,.00001);
  const hot=evidence.tapHeating;
  // Invert the first native step of the simulated C-curve thermal accumulator.
  const heatRate=hot.deltaHeat/hot.stepS;
  const effectivePickupA=hot.currentA/Math.sqrt(50*heatRate+1.13**2);
  near(effectivePickupA/hot.fixtureRatingA,.88,1e-8);
  assert.equal(deratedAmps(hot.publishedRatingA,.88),28.16);
  assert(g['long-copper'].cable.dropPercent>g.nominal.cable.dropPercent);
  assert.deepEqual(evidence.copperAmpacities,[333,289,284]);assert.equal(Math.round(deratedAmps(346,.82)),284);
  assert(evidence.copperAmpacities[0]>=g.nominal.protection[0]&&evidence.copperAmpacities[1]<g.nominal.protection[0]);
  assert.equal(g.nominal.buswayRatingA,250);assert(evidence.copperAmpacities[2]>250);
  assert.equal(g.p40.cable.sets,2);assert.equal(g.p40.protection[0],500);assert(260*2>=500);
});

test('fault variants produce differential currents, branch selectivity, backup clearance and state-based alarms',()=>{
  near(transformerFaultAmps(250,400,4),9021.1,.1);
  const distribution=f.nominal.roundedEventA[0],downstream=f.tap.roundedEventA[0];
  assert(distribution>downstream&&downstream>5000&&distribution<transformerFaultAmps(250,400,4));
  assert(f['low-impedance'].roundedEventA[0]>distribution&&f['long-line'].roundedEventA[0]<distribution);
  assert.deepEqual(switches(f.nominal),[['Q0','main','SHORT']]);
  for(const row of [f.tap,f.outlet]) assert.deepEqual(switches(row),[['TO-A1','s1','SHORT']]);
  assert.deepEqual(switches(f.capacity),[['TX-01 LV FS','main','SHORT'],['Q0','main','CAPACITY_EXCEEDED']]);
  assert.deepEqual(switches(f.tn),[['Q0','main','SHORT']]);assert.equal(f.tn.system,'TN-C-S');
  assert(f.tn.roundedEventA[0]>1000&&f.tn.roundedEventA[0]<distribution);
  assert.equal(f.tt.system,'TT');assert(f.tt.uncleared&&f.tt.touchWarning);assert.deepEqual(switches(f.tt),[]);
  near(f.tt.measuredA,(f.tt.baselineVoltage/Math.sqrt(3))/(f.tt.electrodeOhm+f.tt.sourceElectrodeOhm),.04);
  near(f.tt.roundedTouchV,f.tt.measuredA*f.tt.electrodeOhm,.51);
  assert.equal(f.floating.system,'UNEARTHED');assert.equal(f.floating.measuredA,0);
  near(f.floating.roundedTouchV,f.floating.baselineVoltage/Math.sqrt(3),.6);
  assert(f.floating.priorities.includes(1)&&f.floating.touchWarning&&f.floating.uncleared);
  assert(f.nominal.spdEarthed&&!f['spd-isolated'].spdEarthed);assert.equal(f['spd-isolated'].system,'TN-C-S');
});

test('residual detection changes with circuit and pickup; dynamic simulated overload shortens as its multiple increases',()=>{
  for(const [key,tag,branch] of [['socket','Q-L','main'],['heater-103','Q-H','main'],['heater-131','DB-F','h131']]){
    assert.deepEqual(switches(f[key]),[[tag,branch,'RESIDUAL']]);
    assert.equal(f[key].roundedEventA[0],.04);
  }
  assert.equal(f['socket-300'].socketLeakA,.04);assert.equal(f['socket-300'].switched.length,0);
  assert.deepEqual(switches(f['tt-rcd']),[['Q0','main','RESIDUAL']]);
  const [normal,severe]=evidence.overloads;
  assert(normal.thermal&&severe.thermal);near(normal.startA/normal.limitA,1.3,.01);near(severe.startA/severe.limitA,3,.04);
  assert(normal.elapsedS>45&&severe.elapsedS<10&&severe.elapsedS>0);
});

test('unknown harmonic, meter and bonding evidence stays unknown and corrupt parameters are rejected',()=>{
  assert.equal(phaseAmps(null,400,.9,3),null);assert.equal(phaseAmps(1,400,0,3),null);
  assert.equal(cableReadback(.19,null,218),null);assert.equal(transformerFaultAmps(250,400,0),null);
  assert.deepEqual(neutralReadback([0,0,0]),{fundamentalA:0,thirdHarmonicA:null,totalRmsA:null});
  assert.equal(neutralReadback([null,0,0],[1,1,1]).totalRmsA,null);
  assert.throws(()=>neutralReadback([0,NaN,0]),/RANGE/);assert.throws(()=>cableReadback(.19,1,1,0),/SETS/);
  assert.throws(()=>phaseAmps(1,400,1.1,3),/RANGE/);assert.throws(()=>transformerFaultAmps(250,-1,4),/RANGE/);
  const open=runElectricalStudy().nativeReportedBonding;assert.equal(open.status,'INCOMPLETE');
  assert.equal(open.paths.siteElectrode,'CONNECTED');assert.equal(open.paths.steelCorner2,'UNKNOWN');
  const complete=Object.fromEntries(Object.keys(open.paths).map(key=>[key,true]));
  assert.equal(bondingReadback(complete).status,'ALL_REPORTED_CONNECTED');
  for(const key of Object.keys(complete)) assert.equal(bondingReadback({...complete,[key]:false}).status,'OPEN_PATH');
  assert.throws(()=>bondingReadback({unknownName:true}),/BOND/);
});
