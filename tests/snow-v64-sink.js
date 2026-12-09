'use strict';
const assert = require('node:assert/strict');
const {evaluateSink,runSinkStudy} = require('../runtime/snow-v6/sink-study');
const study = runSinkStudy();
const config = study.config;
const [day,night] = study.intervals;
function close(x,y) {assert.ok(Math.abs(x-y) <= 1e-8 * Math.max(1, Math.abs(x), Math.abs(y)), x+' != '+y);}
function verify(result, capacity) {
  assert.equal(result.status,'SIMULATED');
  for (const row of result.intervals) {
    assert.ok(row.closingKWh >= 0 && row.closingKWh <= capacity);
    assert.ok(row.chargeInputKWh === 0 || row.deliveredFromStoreKWh === 0);
    close(row.demandKWh, row.directKWh+row.deliveredFromStoreKWh+row.backupKWh+row.unmetKWh);
    close(row.openingKWh+row.sourceKWh,row.closingKWh+row.directKWh+row.deliveredFromStoreKWh+
      row.standingLossKWh+row.conversionLossKWh+row.rejectedKWh);
  }
}
assert.equal(study.assignedPod,null);
assert.equal(study.installedChemistry,null);
assert.equal(study.backupSavedKWh,24);
assert.equal(study.withStore.totals.closingKWh,0);
assert.equal(study.withStore.totals.backupKWh,2);
assert.equal(study.belowChargingTemperature.totals.backupKWh,26);
for (const key of Object.keys(config)) {
  const partial={...config};delete partial[key];assert.equal(evaluateSink(partial,[day]).status,'UNKNOWN',key);
}
for (const key of Object.keys(day)) {
  assert.equal(evaluateSink(config,[day,{...night,[key]:null},day]).status,'UNKNOWN',key);
}
for (const bad of [{chargeEfficiency:0},{dischargeEfficiency:1.3},{retainedFractionPerHour:-1},{maxChargeKW:-1},
  {initialKWh:41},{capacityKWh:Infinity},{minChargeC:NaN}]) {
  assert.equal(evaluateSink({...config,...bad},[day]).status,'UNKNOWN');
}
assert.equal(evaluateSink({enabled:false},[{...day,storePathAvailable:undefined}]).status,'SIMULATED');
assert.equal(evaluateSink(config,[{...day,hours:Number.MAX_VALUE}]).status,'UNKNOWN');
assert.equal(evaluateSink(config,[day,{...night,quality:'STALE'}]).status,'UNKNOWN');
const absent=evaluateSink(config,[{...day,storePathAvailable:false},night]);close(absent.totals.chargeInputKWh,0);
const capped=evaluateSink({...config,maxChargeKW:10,maxDischargeKW:2},[day,night]);
close(capped.intervals[0].chargeInputKWh,10);close(capped.intervals[1].deliveredFromStoreKWh,2);
const isolated=evaluateSink({...config,initialKWh:10},[{...day,directPathAvailable:false,storePathAvailable:false}]);
close(isolated.totals.directKWh,0);close(isolated.totals.deliveredFromStoreKWh,0);assert.equal(isolated.totals.usefulRecoveredKWh,null);
let cases=0;
for(const capacityKWh of [0,20,40])for(const fraction of [0,0.5,1])for(const retention of [0,0.75,1])
for(const hours of [0.25,1,2])for(const inputC of [40,59.9,60,61])for(const outC of [39.9,40,41])
for(const sourceKW of [0,10,60])for(const available of [false,true]) {
  const cfg={...config,capacityKWh,initialKWh:capacityKWh*fraction,retainedFractionPerHour:retention,dischargeSupplyC:outC};
  const series=[{...day,hours,sourceKW,sourceC:inputC,storePathAvailable:available},{...night,hours,backupKW:0}];
  const result=evaluateSink(cfg,series);verify(result,capacityKWh);
  if(inputC<config.minChargeC||!available)close(result.intervals[0].chargeInputKWh,0);
  if(outC<night.farmMinC)close(result.intervals[1].deliveredFromStoreKWh,0);
  close(result.intervals[0].closingKWh,result.intervals[1].openingKWh);cases++;
}
console.log('PASS '+cases+' bounded two-interval energy balances; rate, capacity, temperature, loss, absent input, isolated path and empty/full boundaries.');
console.log('Hypothetical study only: 24 kWh useful recovered heat displaces 24 kWh backup. No physical store or chemistry assigned to either pod.');
