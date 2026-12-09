'use strict';

const thermal = require('./thermal-reference');
const sensors = require('./manual-sensors');

const SCOPE = 'READ_ONLY_SYNTHETIC_PLANT';
const REQUIREMENTS = Object.freeze(['W17', 'W19', 'W20', 'W21', 'W23', 'W24']);
const MAX_AGE_S = 60; // local exercise policy, not a site commissioning value
const isTime = value => Number.isSafeInteger(value) && value >= 0 && value <= 1e9;
const isFlag = value => typeof value === 'boolean';
const isQuantity = value => Number.isFinite(value) && value >= 0 && value <= 1e9;
const isTemperature = value => Number.isFinite(value) && value >= -273.15 && value <= 1e5;
const isCount = max => value => Number.isInteger(value) && value >= 0 && value <= max;

function capture(frame, now) {
  if (!isTime(now)) throw Error('PLANT_TIME');
  if (!frame || typeof frame !== 'object' || Array.isArray(frame)) return 'MISSING';
  if (!isTime(frame.at) || frame.at > now) return 'INVALID_TIME';
  if (frame.quality !== 'SIMULATED') return 'UNKNOWN_QUALITY';
  return now - frame.at <= MAX_AGE_S ? 'SIMULATED' : 'STALE';
}

function missing(frame, types) {
  return Object.keys(types).filter(name => !types[name](frame[name]));
}

// Each sample describes a simultaneous local observation. The recorded interval
// begins at first observed demand. An open blade at the deadline disproves a
// timely closure. First seeing a closed blade after the deadline cannot prove
// when it closed. A gap does not supply a mechanical readback.
function observeDampers(samples, now) {
  if (!Array.isArray(samples) || !isTime(now)) throw Error('DAMPER_INPUT');
  const episodes = [];
  let active = null;
  let previous = -1;
  let returnDamper = 'UNKNOWN';
  let lastDemand = null;
  for (const sample of samples) {
    if (!sample || !isTime(sample.at) || sample.at <= previous || sample.at > now) {
      throw Error('DAMPER_SAMPLE_ORDER');
    }
    if (active && sample.at - previous > MAX_AGE_S) active.continuityUnknown = true;
    previous = sample.at;
    const valid = sample.quality === 'SIMULATED';
    const signals = [sample.gas, sample.powerLost, sample.ash, sample.intakeBlocked];
    const demand = !valid ? null : signals.includes(true) ? true : signals.every(v => v === false) ? false : null;
    lastDemand = demand;
    returnDamper = !valid || !isFlag(sample.powerLost) ? 'UNKNOWN'
      : !sample.powerLost ? 'NO_SPRING_DEMAND'
      : !isFlag(sample.returnOpen) ? 'UNKNOWN' : sample.returnOpen ? 'SPRING_OPEN_OBSERVED' : 'OPEN_NOT_OBSERVED';
    if (demand === false) {
      if (active) active.endedAt = sample.at;
      active = null;
      continue;
    }
    if (demand === null) {
      if (active) active.continuityUnknown = true;
      continue;
    }
    if (!active) {
      active = {firstDemandAt: sample.at, endedAt: null, firstClosedAt: null,
        missedDeadline: false, reopenedDuringDemand: false, continuityUnknown: false};
      episodes.push(active);
    }
    if (sample.intakeClosed === true && active.firstClosedAt === null) {
      active.firstClosedAt = sample.at;
    }
    if (sample.intakeClosed === false) {
      if (active.firstClosedAt !== null) active.reopenedDuringDemand = true;
      else if (sample.at - active.firstDemandAt >= 20 && !active.continuityUnknown) active.missedDeadline = true;
    }
  }
  const fresh = previous >= 0 && now - previous <= MAX_AGE_S;
  function decision(ep) {
    if (ep.missedDeadline || ep.reopenedDuringDemand) return 'VIOLATION_OBSERVED';
    if (ep.continuityUnknown) return 'INDETERMINATE';
    if (ep.firstClosedAt !== null && ep.firstClosedAt - ep.firstDemandAt <= 20) return 'TIMELY_CLOSURE_OBSERVED';
    if (ep.endedAt === null && fresh && now - ep.firstDemandAt < 20) return 'WAITING_FOR_READBACK';
    return 'INDETERMINATE';
  }
  return {scope: SCOPE, fieldAccepted: false, physicalWrites: 0, at: now,
    observationsFresh: fresh, springDemand: fresh ? lastDemand : null, returnDamper: fresh ? returnDamper : 'UNKNOWN',
    episodes: episodes.map(ep => ({...ep, closure: decision(ep)}))};
}

const P40 = {
  liquidHeatKW: isQuantity, roomHeatKW: isQuantity, farmCduRunning: isFlag, trimCduRunning: isFlag,
  farmPumpRunning: isFlag, farmAreaM2: isQuantity, lossWPerM2K: isQuantity, setpointC: isTemperature,
  ambientC: isTemperature, pipeLengthM: isQuantity, backupAvailableKW: isQuantity,
  glycolPumps: isCount(2), hydronicPowered: isFlag, dryFansRunning: isFlag, dryReturnC: isTemperature,
  dryCapacityKW: isQuantity, rawCoolerOutletC: isTemperature, ircsAvailable: isCount(3),
  fireHvacStop: isFlag, roomC: isTemperature
};

function observeP40(frame, now) {
  const quality = capture(frame, now);
  const known = quality === 'SIMULATED';
  const point = value => ({value, quality: 'SIMULATED', unit: 'Cel', observedAt: frame.at});
  const reference = thermal.evaluate('P40', known ? {
    server_room_c: point(frame.roomC), tcs_supply_c: point(frame.tcsC)
  } : {}, now);
  const room = reference.room;
  const envelope = {reference, roomAlarmPriority: !reference.observations.room.known ? null
    : room.fasterCapStepRequired ? 1 : room.capRequired ? 2 : 0};
  const base = {profile: 'P40', scope: SCOPE, fieldAccepted: false, physicalWrites: 0, quality,
    envelope, missing: [], balance: null, farmPumpOwner: 'FARM', localControlOwner: 'LOCAL_PLANT'};
  if (!known) return base;
  base.missing = missing(frame, P40);
  if (base.missing.length) return {...base, quality: 'INCOMPLETE'};

  const demandKW = frame.farmAreaM2 * frame.lossWPerM2K * Math.max(0, frame.setpointC - frame.ambientC) / 1000;
  // A circulating hot pipe can still lose heat with zero delivered crop heat.
  const offeredKW = frame.farmCduRunning && frame.farmPumpRunning
    ? Math.min(frame.liquidHeatKW, demandKW + frame.pipeLengthM * 0.015, 600) : 0;
  const pipeLossKW = Math.min(offeredKW, frame.pipeLengthM * 0.015);
  const cropKW = offeredKW - pipeLossKW;
  const unmetBeforeBackup = Math.max(0, demandKW - cropKW);
  const backupKW = Math.min(unmetBeforeBackup, frame.backupAvailableKW);
  const glycolFlow = frame.hydronicPowered && frame.glycolPumps > 0;
  // Ambient is a lower bound. dryCapacityKW is the scenario's available
  // capacity at this ambient, not a universal nameplate or an OEM curve.
  const mixedSupplyC = glycolFlow ? Math.max(20, frame.ambientC, frame.rawCoolerOutletC) : null;
  const dryPath = glycolFlow && frame.dryFansRunning && frame.dryReturnC > frame.ambientC;
  const capacityKW = dryPath ? frame.dryCapacityKW : 0;
  const runningIrcs = glycolFlow && !frame.fireHvacStop ? frame.ircsAvailable : 0;
  // Snow's educational solver rates an IRC at 28 kW for 20 K approach.
  const ircCapacityKW = runningIrcs ? runningIrcs * Math.min(30.8,
    28 * Math.max(0, frame.roomC + 15 - mixedSupplyC) / 20) : 0;
  // The PG40 loop sees the in-row coolers upstream of the trim exchanger.
  const airRejectedKW = Math.min(frame.roomHeatKW, ircCapacityKW, capacityKW);
  const trimRejectedKW = frame.trimCduRunning
    ? Math.min(frame.liquidHeatKW - offeredKW, capacityKW - airRejectedKW, 600) : 0;
  return {...base, balance: {demandKW, offeredKW, pipeLossKW, cropKW, backupKW,
    unmetFarmKW: unmetBeforeBackup - backupKW, glycolFlow, mixedSupplyC, runningIrcs,
    holdStagedRestart: runningIrcs === 0, tcsPumping: frame.farmCduRunning || frame.trimCduRunning,
    singleGlycolPump: glycolFlow && frame.glycolPumps === 1,
    airRejectedKW, trimRejectedKW, dryRejectedKW: airRejectedKW + trimRejectedKW,
    unremovedRoomKW: frame.roomHeatKW - airRejectedKW,
    unremovedLiquidKW: frame.liquidHeatKW - offeredKW - trimRejectedKW,
    capacityBasis: 'SCENARIO_AVAILABLE_AT_CURRENT_AMBIENT',
    fanOffCredit: 'NO_UNMEASURED_PASSIVE_REJECTION_CREDIT'}};
}

const XS = {gapMm: isQuantity, centred: isFlag, enclosed: isFlag, independentSupply: isFlag,
  extractorPowered: isFlag, extractorRunning: isFlag, exhaustFlowM3h: isQuantity,
  exhaustC: isTemperature, intakeC: isTemperature, exhaustHeatKW: isQuantity,
  demandKW: isQuantity, requestedFlowM3h: isQuantity};

function observeXS(frame, now) {
  const quality = capture(frame, now);
  const base = {profile: 'XS', scope: SCOPE, quality, fieldAccepted: false, physicalWrites: 0,
    heatMedium: 'AIR', waterStorage: false, heatExchanger: false, capture: null, missing: []};
  if (quality !== 'SIMULATED') return base;
  base.missing = missing(frame, XS);
  if (base.missing.length) return {...base, quality: 'INCOMPLETE'};
  if (frame.gapMm !== 900 || !frame.centred || frame.enclosed || !frame.independentSupply) {
    return {...base, quality: 'OUTSIDE_REFERENCE_GEOMETRY_OR_SUPPLY'};
  }
  const airHeatKWPerM3hK = 1.2 * 1.006 / 3600;
  const flowM3h = frame.extractorPowered && frame.extractorRunning
    ? Math.min(frame.requestedFlowM3h, frame.exhaustFlowM3h, 2000) : 0;
  const availableKW = flowM3h * airHeatKWPerM3hK * Math.max(0, frame.exhaustC - 2 - frame.intakeC);
  const deliveredKW = Math.min(availableKW, frame.exhaustHeatKW, frame.demandKW);
  return {...base, capture: {flowM3h, deliveredKW, unmetKW: frame.demandKW - deliveredKW,
    remainingExhaustKW: frame.exhaustHeatKW - deliveredKW,
    captureShare: frame.exhaustHeatKW ? deliveredKW / frame.exhaustHeatKW : null}};
}

// A second, independently labelled reference: the public editor's time-step
// law differs from its narrative 9/7 kW example. No physical setting is inferred.
function observeEditorCaps(samples, now) {
  if (!Array.isArray(samples) || !isTime(now)) throw Error('CAP_INPUT');
  const history = [];
  let previous = -1;
  let capKW = null;
  let lastChange = null;
  for (const sample of samples) {
    if (!sample || !isTime(sample.at) || sample.at <= previous || sample.at > now) throw Error('CAP_SAMPLE_ORDER');
    previous = sample.at;
    const valid = sample.quality === 'SIMULATED' && isFlag(sample.hasServers);
    const temperaturesKnown = isTemperature(sample.tcsC) && isTemperature(sample.roomC);
    let status = 'UNKNOWN';
    if (valid && !sample.hasServers) {
      capKW = null;
      lastChange = null;
      status = 'NO_SERVERS';
    } else if (valid && temperaturesKnown && isFlag(sample.tcsFlow)) {
      const tcsHot = sample.tcsFlow && sample.tcsC > 50;
      if (tcsHot || sample.roomC > 29) {
        const interval = (sample.tcsFlow && sample.tcsC > 53) || sample.roomC > 32 ? 15 : 30;
        if (capKW === null || sample.at - lastChange >= interval) {
          capKW = Math.max(2, (capKW ?? 11.67) * 0.85);
          lastChange = sample.at;
        }
        status = 'HOT';
      } else if (!sample.tcsFlow) {
        status = 'NO_FLOW_NO_RECOVERY_CREDIT';
      } else if (capKW !== null && sample.tcsC < 48 && sample.roomC < 27.5 && sample.at - lastChange >= 60) {
        capKW *= 1.1;
        if (capKW >= 11.67) capKW = null;
        lastChange = sample.at;
        status = 'RELEASE_STEP';
      } else status = 'MONITORED';
    }
    history.push({at: sample.at, status, lastObservedCapKW: capKW, lastChange});
  }
  const last = history.at(-1);
  const known = !!last && !['UNKNOWN', 'NO_FLOW_NO_RECOVERY_CREDIT'].includes(last.status) && now - last.at <= MAX_AGE_S;
  return {scope: SCOPE, physicalWrites: 0, fieldAccepted: false, known,
    editorReferenceKW: known ? capKW : null, history, source: 'pod/solver.js hydronic L.capKW'};
}

// Each row is an explicit constant interval in a local fixture, not sampled
// field telemetry. Missing intervals give no continuous dry-running credit.
function observeRackIntervals(intervals) {
  if (!Array.isArray(intervals)) throw Error('RACK_INTERVALS');
  let previous = null;
  let drySeconds = 0;
  let modeledTrip = false;
  return intervals.map(row => {
    if (!row || !isTime(row.start) || !isTime(row.end) || row.end <= row.start ||
        previous !== null && row.start < previous) throw Error('RACK_INTERVAL_ORDER');
    if (row.start !== previous) drySeconds = 0;
    previous = row.end;
    const known = row.quality === 'SIMULATED' && [row.busy, row.tcsPumpAvailable, row.rackValvesOpen].every(isFlag)
      && isTemperature(row.roomC) && isTemperature(row.tcsC);
    if (!known) {
      drySeconds = 0;
      return {at: row.end, known, modeledTrip, creditedDrySeconds: null};
    }
    const flow = row.tcsPumpAvailable && row.rackValvesOpen;
    drySeconds = row.busy && !flow ? drySeconds + row.end - row.start : 0;
    const editorDryTrip = drySeconds > 10;
    const editorThermalTrip = row.busy && (row.tcsC > 60 || row.roomC > 45);
    modeledTrip ||= editorDryTrip || editorThermalTrip;
    return {at: row.end, known, modeledTrip, creditedDrySeconds: drySeconds, editorDryTrip, editorThermalTrip,
      manualCoolantShutdownRange: row.tcsC >= 60, actualHardwareOperation: null};
  });
}

// Use the existing quality-checked fourteen-tag pipeline directly. These are
// diagnostic references; actual fan motion, thermostat state and damper position
// require independent readbacks. Missing points cannot be reconstructed here.
function observeAirLoops(sensorState, now, options = {}) {
  const view = sensors.view(sensorState, now);
  const values = new Map(view.readings.filter(v => v.known).map(v => [v.tag, v.value]));
  const inlet = sensors.RACKS.map(r => values.get(r));
  const mixing = inlet.every(isTemperature) ? Math.min(...inlet) : null;
  const pressure = values.get('PDT-111') ?? null;
  const outside = values.get('TT-101'), humidity = values.get('MT-101'), powerRoom = values.get('TT-131');
  const {fansAvailable, serverAirDemandM3h, clearAirPath} = options;
  // The unobstructed reference proportion uses server demand (including R1).
  // The hardware PI target/gains and actual speed readback are separate evidence.
  let speed = null;
  if (clearAirPath === true && pressure !== null && isCount(2)(fansAvailable) && isQuantity(serverAirDemandM3h)) {
    if (fansAvailable === 0) speed = 0;
    if (fansAvailable === 1) speed = 1;
    if (fansAvailable === 2) speed = Math.min(26000 / 29139, Math.max(0.25, 1.05 * serverAirDemandM3h / 29139));
  }
  return {scope: SCOPE, physicalWrites: 0, fieldAccepted: false, at: now,
    coldestInletC: mixing, editorMixingErrorK: mixing === null ? null : 16 - mixing,
    aislePressurePa: pressure, unobstructedEditorFanFraction: speed,
    stormWeatherReference: outside === undefined || humidity === undefined ? null : outside < 2 && humidity > 90,
    heaterDemandReference: powerRoom === undefined ? null : powerRoom < 10,
    actualDamperPosition: null, actualFanSpeed: null, actualHeaterFeedback: null};
}

function runPlantExercise() {
  const p = {at: 0, quality: 'SIMULATED', liquidHeatKW: 213, roomHeatKW: 42, farmCduRunning: true,
    trimCduRunning: true, farmPumpRunning: true, farmAreaM2: 1000, lossWPerM2K: 9, setpointC: 20,
    ambientC: 6, pipeLengthM: 150, backupAvailableKW: 150, glycolPumps: 2, hydronicPowered: true,
    dryFansRunning: true, dryReturnC: 35, dryCapacityKW: 245, rawCoolerOutletC: 15,
    ircsAvailable: 3, fireHvacStop: false, roomC: 25, tcsC: 45};
  const x = {at: 0, quality: 'SIMULATED', gapMm: 900, centred: true, enclosed: false, independentSupply: true,
    extractorPowered: true, extractorRunning: true, exhaustFlowM3h: 16900, exhaustC: 30,
    intakeC: 18, exhaustHeatKW: 130, demandKW: 1.1, requestedFlowM3h: 500};
  const d = {at: 0, quality: 'SIMULATED', gas: false, ash: true, powerLost: false,
    intakeBlocked: false, intakeClosed: false, returnOpen: false};
  const sensorFrame = sensors.capture(sensors.initial(), {at: 0, observedAt: 0, quality: 'SIMULATED',
    readings: Object.entries({'TT-111': 13, 'TT-112': 16, 'TT-113': 17, 'PDT-111': 4,
      'TT-101': 1, 'MT-101': 95, 'TT-131': 9}).map(([tag, value]) => ({tag, value, unit: sensors.TAGS[tag].unit}))});
  const capPoint = {quality: 'SIMULATED', hasServers: true, tcsFlow: true, roomC: 33, tcsC: 45};
  return {scope: SCOPE, requirements: [...REQUIREMENTS], fieldAccepted: false, physicalWrites: 0,
    phases: {optionalSources: require('./optional-power').optionalSourceExercise(), leakMargin: require('./leak-exercise').runLeakExercise(), noFlow: observeRackIntervals([10, 11].map((end, i) => ({start: i ? 10 : 0, end,
      quality: 'SIMULATED', busy: true, tcsPumpAvailable: false, rackValvesOpen: true, roomC: 25, tcsC: 45}))),
      airLoops: observeAirLoops(sensorFrame, 0, {clearAirPath: true, fansAvailable: 2, serverAirDemandM3h: 19000}),
      editorCap: observeEditorCaps([0, 14, 15, 75].map(at => ({...capPoint, at, roomC: at === 75 ? 25 : 33})), 75),
      damperAtDeadline: observeDampers([d, {...d, at: 20, intakeClosed: true}], 20),
      farmFirst: observeP40(p, 0), farmPumpStopped: observeP40({...p, farmPumpRunning: false}, 0),
      dryPathLost: observeP40({...p, glycolPumps: 0, roomC: 42}, 0),
      extractorOn: observeXS(x, 0), extractorOff: observeXS({...x, extractorPowered: false}, 0)}};
}

module.exports = {observeDampers, observeP40, observeXS, observeEditorCaps, observeAirLoops, observeRackIntervals, runPlantExercise, REQUIREMENTS};
