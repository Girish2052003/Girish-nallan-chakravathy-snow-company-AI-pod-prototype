'use strict';

// Optional engineering sensitivity study. All temperatures, thermal conversion
// efficiencies, usable capacity, power limits and farm coupling are inputs.
// The fixture deliberately specifies neither a material nor a chemical process.
const quantities = ['sourceKWh','demandKWh','directKWh','chargeInputKWh','deliveredFromStoreKWh',
  'standingLossKWh','conversionLossKWh','rejectedKWh','backupKWh','unmetKWh'];
const finite = value => typeof value === 'number' && Number.isFinite(value);
const nonnegative = v => finite(v) && v >= 0;
const efficiency = v => finite(v) && v > 0 && v <= 1;
function unknown(reason) { return {status:'UNKNOWN', reason, totals:null, intervals:null}; }

function evaluateSink(config, intervals) {
  if (!config || typeof config.enabled !== 'boolean') return unknown('Storage presence was not supplied.');
  if (!Array.isArray(intervals) || !intervals.length) return unknown('A nonempty heat and demand series is required.');
  if (config.enabled) {
    for (const key of ['capacityKWh','initialKWh','maxChargeKW','maxDischargeKW']) {
      if (!nonnegative(config[key])) return unknown('Missing or invalid ' + key);
    }
    for (const key of ['chargeEfficiency','dischargeEfficiency']) {
      if (!efficiency(config[key])) return unknown('Missing or invalid ' + key);
    }
    if (!finite(config.retainedFractionPerHour) || config.retainedFractionPerHour < 0 ||
        config.retainedFractionPerHour > 1 || !finite(config.minChargeC) || !finite(config.dischargeSupplyC) ||
        config.initialKWh > config.capacityKWh) return unknown('Invalid thermal envelope or initial inventory.');
  }
  let stored = config.enabled ? config.initialKWh : 0;
  const rows = [], totals = Object.fromEntries(quantities.map(k => [k,0]));
  for (const [index, p] of intervals.entries()) {
    if (!p || p.quality !== 'SUPPLIED_SCENARIO' || !finite(p.hours) || p.hours <= 0 ||
        !['sourceKW','demandKW','backupKW'].every(k => nonnegative(p[k])) ||
        !finite(p.sourceC) || !finite(p.farmMinC) || typeof p.directPathAvailable !== 'boolean' ||
        (config.enabled && typeof p.storePathAvailable !== 'boolean')) {
      return unknown('Missing or invalid interval ' + index + '. Later inventory depends on this interval.');
    }
    const before = stored, sourceKWh = p.sourceKW * p.hours, demandKWh = p.demandKW * p.hours;
    const retained = config.enabled ? before * config.retainedFractionPerHour ** p.hours : 0;
    const standingLossKWh = before - retained;
    const directKWh = p.directPathAvailable && p.sourceC >= p.farmMinC ? Math.min(sourceKWh,demandKWh) : 0;
    const surplus = sourceKWh-directKWh, deficit = demandKWh-directKWh;
    const available = config.enabled && p.storePathAvailable;
    let chargeInputKWh = 0, deliveredFromStoreKWh = 0, conversionLossKWh = 0;
    stored = retained;
    if (available && deficit > 0 && config.dischargeSupplyC >= p.farmMinC) {
      deliveredFromStoreKWh = Math.min(deficit, config.maxDischargeKW*p.hours, retained*config.dischargeEfficiency);
      const withdrawn = deliveredFromStoreKWh/config.dischargeEfficiency;
      stored = Math.max(0,retained-withdrawn);
      conversionLossKWh = withdrawn-deliveredFromStoreKWh;
    }
    // A single interface cannot charge and discharge during the same interval.
    if (available && deliveredFromStoreKWh === 0 && p.sourceC >= config.minChargeC) {
      chargeInputKWh = Math.min(surplus, config.maxChargeKW*p.hours, (config.capacityKWh-retained)/config.chargeEfficiency);
      const charged = chargeInputKWh*config.chargeEfficiency;
      stored = Math.min(config.capacityKWh,retained+charged);
      conversionLossKWh += chargeInputKWh-charged;
    }
    const remaining = Math.max(0,deficit-deliveredFromStoreKWh);
    const backupKWh = Math.min(remaining,p.backupKW*p.hours);
    const row = {openingKWh:before, closingKWh:stored, sourceKWh,demandKWh,directKWh,chargeInputKWh,
      deliveredFromStoreKWh,standingLossKWh,conversionLossKWh,rejectedKWh:surplus-chargeInputKWh,
      backupKWh,unmetKWh:remaining-backupKWh};
    if (!Object.values(row).every(nonnegative)) return unknown('Energy outside numeric range at interval ' + index);
    for (const k of quantities) totals[k] += row[k];
    if (!Object.values(totals).every(finite)) return unknown('Totals exceed numeric range.');
    rows.push(row);
  }
  totals.openingKWh = rows[0].openingKWh;
  totals.closingKWh = stored;
  totals.directPlusStoredKWh = totals.directKWh + totals.deliveredFromStoreKWh;
  // The provenance of a nonempty starting inventory is intentionally unknown.
  totals.usefulRecoveredKWh = totals.openingKWh === 0 ? totals.directPlusStoredKWh : null;
  return {status:'SIMULATED', units:'kWh thermal', totals, intervals:rows};
}

function runSinkStudy() {
  // A deliberately hypothetical two-hour experiment; equal initial/final
  // inventories avoid counting donated initial heat as useful recovered heat.
  const conservative = {enabled:true,capacityKWh:40,initialKWh:0,maxChargeKW:40,maxDischargeKW:40,
    chargeEfficiency:0.8,dischargeEfficiency:0.75,retainedFractionPerHour:1,minChargeC:60,dischargeSupplyC:45};
  const day = {quality:'SUPPLIED_SCENARIO',hours:1,sourceKW:60,demandKW:20,backupKW:30,sourceC:70,farmMinC:40,
    directPathAvailable:true,storePathAvailable:true};
  const night = {...day,sourceKW:0,demandKW:26,sourceC:25};
  const intervals = [day,night];
  const without = evaluateSink({enabled:false},intervals);
  const withStore = evaluateSink(conservative,intervals);
  const cool = evaluateSink(conservative,[{...day,sourceC:55},night]);
  return {scope:'HYPOTHETICAL_SENSITIVITY_ONLY', assignedPod:null, installedChemistry:null, config:conservative, intervals,
    without, withStore, belowChargingTemperature:cool, missingDefinition:evaluateSink(null,intervals),
    backupSavedKWh:without.totals.backupKWh-withStore.totals.backupKWh};
}

if (require.main === module) console.log(JSON.stringify(runSinkStudy(),null,2));
module.exports = {evaluateSink,runSinkStudy};
