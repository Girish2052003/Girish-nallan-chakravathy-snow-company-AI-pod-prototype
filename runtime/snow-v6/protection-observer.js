'use strict';

// Read-only replay of synthetic observations from a single exercise. Times are
// integer seconds. An event describes the new state at its timestamp. Its values
// persist until the next event in this explicitly piecewise-constant fixture.
const SCOPE = 'PUBLIC_EDITOR_SIMULATION_ONLY';
const supplies = Object.freeze({
  bms: {dischargeS: 14400, chargeS: 7200},
  facp: {dischargeS: 259200, chargeS: 36000},
  intrusion: {dischargeS: 43200, chargeS: null},
  exitLight: {dischargeS: 3600, chargeS: 86400}
});

function checkTime(value) {
  if (!Number.isSafeInteger(value) || value < 0 || value > 1e9) throw Error('PROTECTION_TIME');
}
function tri(value) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'boolean') throw Error('PROTECTION_INDICATION');
  return value;
}
function all(values) {
  if (values.includes(false)) return false;
  return values.includes(null) ? null : true;
}
function frames(input) {
  if (!Array.isArray(input) || !input.length) throw Error('PROTECTION_TRACE');
  let prior = -1;
  for (const sample of input) {
    checkTime(sample.at);
    if (sample.at <= prior) throw Error('PROTECTION_CAPTURE_ORDER');
    prior = sample.at;
  }
  return input;
}

// Keep uncertainty as an interval. Loss of one device's supply evidence cannot
// silently consume, recharge, or invalidate another device's battery.
function standbyTrace(input, initialCharge = {}) {
  const ranges = {};
  for (const key of Object.keys(supplies)) {
    const charge = initialCharge[key];
    if (charge != null && (!Number.isFinite(charge) || charge < 0 || charge > 1)) throw Error('BATTERY_FRACTION');
    ranges[key] = charge == null ? [0, 1] : [charge, charge];
  }
  let previous;
  return frames(input).map(sample => {
    const devices = {};
    for (const [key, spec] of Object.entries(supplies)) {
      const current = tri(sample[key]);
      if (previous) {
        const elapsed = sample.at - previous.at;
        const prior = tri(previous[key]);
        const change = mains => mains ? (spec.chargeS ? elapsed / spec.chargeS : 0) : -elapsed / spec.dischargeS;
        const clamp = value => Math.max(0, Math.min(1, value));
        const [low, high] = ranges[key];
        ranges[key] = [clamp(low + change(prior === true)), clamp(high + change(prior !== false))];
      }
      const [low, high] = ranges[key];
      const available = low > 1e-12 ? true : high <= 1e-12 ? false : null;
      const alive = current === true || available === true ? true : current === false ? available : null;
      const lamp = current === true ? false : current === false ? available : available === false ? false : null;
      devices[key] = {mains: current, chargeFraction: [low, high], alive};
      if (key === 'exitLight') devices[key].illuminated = lamp;
    }
    previous = sample;
    return {at: sample.at, devices};
  });
}

function any(values) {
  if (values.includes(true)) return true;
  return values.includes(null) ? null : false;
}
function numeric(value, minimum) {
  if (value == null) return null;
  if (!Number.isFinite(value) || value < minimum) throw Error('PROTECTION_QUANTITY');
  return value;
}

// The manual describes the nominal eight-minute network transition. The
// educational editor additionally evaluates remaining UPS runtime and XS heat.
// Preserve both references, plus independent network readback, in one result.
function networkStandbyTrace(profile, input) {
  if (!['XS', 'P40'].includes(profile)) throw Error('PROTECTION_PROFILE');
  let since = null, previousBattery = null;
  return frames(input).map(sample => {
    const battery = tri(sample.onBattery), enabled = tri(sample.bmsAutoAndAlive);
    const bothFansFailed = tri(sample.bothFansFailed);
    const inlet = numeric(sample.inletC, -273.15), autonomy = numeric(sample.remainingAutonomyS, 0);
    if (battery !== true) since = null;
    if (battery === true && previousBattery === false) since = sample.at;
    previousBattery = battery;
    const age = since === null ? null : sample.at - since;
    const nominal = all([battery,age === null ? null : age >= 480]);
    const long = all([battery,age === null ? null : age > 480,autonomy === null ? null : autonomy < 1800]);
    const hot = profile === 'XS' ? (inlet === null ? null : inlet > 35) : false;
    const onBatteryHot = all([battery,hot]), fansHot = all([bothFansFailed,hot]);
    const editor = all([enabled,any([long,onBatteryHot,fansHot])]);
    return {at:sample.at, knownBatteryEpisodeAgeS:age, manualNominalCondition:nominal,
      editorStopCondition:editor, editorReasons:{long, onBatteryHot, fansHot},
      observedNetworkDown:tri(sample.networkDown), agreementWhenEditorRequiresStop:
        editor === true ? match(sample.networkDown,true) : 'UNKNOWN'};
  });
}

const smokeIds = ['ASD-01', 'SD-01', 'SD-02', 'SD-03'];
function detectorEvidence(detectors = {}) {
  if (!detectors || typeof detectors !== 'object' || Array.isArray(detectors) ||
      Object.keys(detectors).some(k => !smokeIds.includes(k))) throw Error('FIRE_DETECTOR_ID');
  const levels = ['CLEAR', 'ALERT', 'ACTION', 'FIRE1', 'FIRE2'];
  const asd = detectors['ASD-01'];
  if (asd != null && !levels.includes(asd)) throw Error('FIRE_ASD_LEVEL');
  const points = [asd == null ? null : levels.indexOf(asd) >= 3, ...smokeIds.slice(1).map(k => tri(detectors[k]))];
  const known = points.filter(p => p === true).length;
  const possible = known + points.filter(p => p === null).length;
  return {confirmed: known >= 2 ? true : possible < 2 ? false : null, known, possible,
    preAlarm: any([asd == null ? null : asd !== 'CLEAR', ...points.slice(1)])};
}
function match(observed, expected) {
  const value = tri(observed);
  if (value === null || expected === null) return 'UNKNOWN';
  return value === expected ? 'MATCH' : 'DISAGREEMENT';
}

// A single panel episode. An optional indication can report that the local
// brigade station already initiated an episode. Omission selects the automatic
// detector exercise. There is no panel, reset, or actuator command here.
function fireTrace(profile, input) {
  if (!['XS', 'P40'].includes(profile)) throw Error('PROTECTION_PROFILE');
  let previous, active = false, missingHistory = false, minS = 0, maxS = 0;
  let released = false, releasePossible = false, panelContinuityLost = false;
  return frames(input).map(sample => {
    const detector = detectorEvidence(sample.detectors);
    const panel = tri(sample.panelAlive);
    const manual = Object.hasOwn(sample, 'manualInitiated') ? tri(sample.manualInitiated) : false;
    const confirmed = detector.confirmed === true || manual === true ? true :
      detector.confirmed === null || manual === null ? null : false;
    const hold = tri(sample.hold);
    const lockOff = tri(sample.lockOff);
    const doorOpen = tri(sample.doorOpen);
    const previousActive = active;
    if (active && previous) {
      const dt = sample.at - previous.at;
      if (previous.hold === false && previous.panelAlive === true) minS += dt;
      if (previous.hold !== true && previous.panelAlive !== false) maxS += dt;
      // An earlier unblocked opportunity may occur *between* captures. A later
      // inhibited observation cannot retroactively cancel a previous release.
      if (!panelContinuityLost && maxS > 30 && previous.lockOff !== true && previous.doorOpen !== true && previous.panelAlive !== false) {
        releasePossible = true;
        if (!panelContinuityLost && minS > 30 && previous.lockOff === false && previous.doorOpen === false && previous.panelAlive === true) released = true;
      }
    }
    if (previousActive && panel !== true) panelContinuityLost = true;
    if (panel === true && confirmed === true) active = true;
    if ((!active && confirmed !== false) || panel !== true) missingHistory = true;
    if (!previous && (detector.possible !== 0 || panel !== true || manual !== false)) missingHistory = true;
    // Once a gap could conceal an earlier confirmation, exact upper elapsed
    // time is unavailable. Positive observations still set a lower bound.
    const elapsedHigh = missingHistory ? null : maxS;
    const due = threshold => {
      if (panelContinuityLost) return null;
      if (active && minS >= threshold) return true;
      if (missingHistory) return null;
      return active && maxS >= threshold ? null : false;
    };
    const mature = due(30);
    const permits = all([panel, lockOff === null ? null : !lockOff, doorOpen === null ? null : !doorOpen]);
    if (mature !== false && permits !== false) releasePossible = true;
    if (mature === true && permits === true) released = true;
    const gasExpected = released ? true : releasePossible || missingHistory ? null : false;
    const powerExpected = due(25);
    const coolingExpected = panelContinuityLost ? null : active ? true : missingHistory ? null : false;
    const sounderExpected = panel !== true ? null : (active && !panelContinuityLost) || detector.known > 0 ? true :
      missingHistory || detector.possible > 0 ? null : false;
    const observed = sample.readback || {};
    const checks = {
      sounder: match(observed.sounder, sounderExpected),
      coolingStopped: match(observed.coolingStopped, coolingExpected),
      q0ShuntTrip: match(observed.q0ShuntTrip, powerExpected),
      upsOutputOff: match(observed.upsOutputOff, powerExpected),
      gasReleased: match(observed.gasReleased, gasExpected)
    };
    previous = {at: sample.at, hold, panelAlive: panel, lockOff, doorOpen};
    return {at: sample.at, detector, panel, localManualInitiationObserved: manual, observedConfirmation: active, firstConfirmedHere: active && !previousActive,
      activeSeconds: [active && !panelContinuityLost ? minS : null, active ? elapsedHigh : null],
      expected: {coolingStopped: coolingExpected, q0ShuntTrip: powerExpected, upsOutputOff: powerExpected, gasReleased: gasExpected},
      coolingReadbackGroup: profile === 'XS' ? 'XS_AIR_AND_HEATER_FIRE_CONTACTS' : 'P40_IN_ROW_COOLER_FIRE_INPUTS',
      checks, fieldAccepted: false};
  });
}

// Independent observations taken during an exercise with an upstream supply.
// Opening Q0 does not establish that its line side or any other circuit is dead.
function panelRecoveryWitness(profile, sample) {
  if (!['XS', 'P40'].includes(profile)) throw Error('PROTECTION_PROFILE');
  const alarm = detectorEvidence(sample.detectors);
  const detectorsClear = alarm.known ? false : alarm.possible ? null : true;
  const manual = tri(sample.manualInitiated);
  const resetConditions = all([tri(sample.panelAlive), detectorsClear, manual === null ? null : !manual]);
  const reset = tri(sample.localResetAccepted);
  const conditions = reset === true ? resetConditions : null;
  let restartEvidence = null;
  if (profile === 'P40' && sample.serversRestarted === true) restartEvidence = tri(sample.oneIrcRunning);
  return {localResetConsistency: conditions, p40CoolingRestartEvidence: restartEvidence,
    q0Reclosed:tri(sample.q0RecloseReadback), upsRestored:tri(sample.upsOutputReadback),
    sourceAuthority:'LOCAL_PANEL_AND_EQUIPMENT', remoteReset:false, fieldAccepted:false};
}
function emergencyStopWitness(sample) {
  const epo = tri(sample.epoObserved);
  const supply = tri(sample.incomingLive);
  const expectedOff = epo === true ? true : null;
  const expectedLine = epo === true && supply === true ? true : null;
  return {q0: match(sample.q0ShuntTripped, expectedOff), ups: match(sample.upsOutputOff, expectedOff),
    lineSide: Object.fromEntries(['cableLive','terminalsLive','spdLive','q6Live','q8Live'].map(
      key => [key, match(sample[key], expectedLine)])), isolatedForWork: null, remoteReset: false};
}

// Public editor quantities only: loss is accumulated even while PCP is blind;
// detector coverage and observed isolation determine the editor indication.
function leakTrace(input, initialLostLitres = 0) {
  if (!Number.isFinite(initialLostLitres) || initialLostLitres < 0) throw Error('LEAK_INITIAL_LOSS');
  let low = initialLostLitres, high = initialLostLitres, previous;
  return frames(input).map(sample => {
    if (previous) {
      const minutes = (sample.at - previous.at) / 60;
      const change = count => (count ? 3 * count : -10) * minutes;
      low = Math.max(0, low + change(previous.flowMin));
      high = Math.max(0, high + change(previous.flowMax));
    }
    const pcp = tri(sample.pcpAvailable);
    if (!Array.isArray(sample.racks) || sample.racks.length !== 7) throw Error('P40_SEVEN_RACKS');
    let flowMin = 0, flowMax = 0;
    const seen = new Set();
    const indicators = sample.racks.map(rack => {
      if (!rack || !Number.isInteger(rack.id) || rack.id < 2 || rack.id > 8 || seen.has(rack.id)) throw Error('P40_RACK_ID');
      seen.add(rack.id);
      const wet = tri(rack.leaking), open = tri(rack.flowPathOpen), cable = tri(rack.cableConnected);
      const flow = all([wet,open]), observed = all([pcp,cable]);
      if (flow === true) flowMin++;
      if (flow !== false) flowMax++;
      let editorPriority = null;
      if (observed === true && wet === true && open !== null) editorPriority = open ? 1 : 2;
      return {id: rack.id, visibleWet: observed === true ? wet : null, editorPriority, fieldPriority: null};
    });
    previous = {at: sample.at, flowMin, flowMax};
    return {at: sample.at, lostLitres: [low, high], lowReservoir: low > 60 ? true : high <= 60 ? false : null,
      flowLitresPerMinute: [3 * flowMin,3 * flowMax], pcpUnavailableEditorPriority: pcp === false ? 2 : null, indicators};
  });
}

// Educational three-topology comparison. The observation of a tripped nearest
// protective device never establishes an actual clearing time or touch voltage.
function earthingWitness(sample) {
  const local = tri(sample.metElectrodeBond), transformer = tri(sample.transformerBond);
  const branch = tri(sample.branchTripped), parent = tri(sample.parentTripped);
  const classification = local === null ? 'UNKNOWN' : !local ? 'UNEARTHED' :
    transformer === null ? 'UNKNOWN' : transformer ? 'TN-C-S' : 'TT';
  return {classification, spdBondObserved: tri(sample.spdBond),
    selectiveReadback: all([branch, parent === null ? null : !parent]),
    socketRcdReadback: tri(sample.socketRcdObserved), fieldAccepted:false};
}

// Complete readings establish only an observed exercise. Missing selectivity,
// bond or proof records can never turn into a commissioning certificate.
function commissioningWitness(sample) {
  const required = ['metElectrodeBond','transformerBond','spdBond','branchSelective','socketRcdObserved',
    'controlsHealthy','coolingReady','bothFeedsFullLoad','noP1OrP2','protectiveExercisesWitnessed'];
  const details = Object.fromEntries(required.map(key => [key, tri(sample[key])]));
  return {details, completeFixtureEvidence: all(Object.values(details)), fieldAccepted: false, energisationAuthorized: false};
}

function protectionDemo() {
  const detectors = {'ASD-01':'CLEAR', 'SD-01':false, 'SD-02':false, 'SD-03':false};
  const base = {detectors, panelAlive:true, hold:false, lockOff:false, doorOpen:false};
  const alarm = {...base, detectors:{...detectors,'ASD-01':'FIRE1','SD-01':true}};
  const stopped = {sounder:true,coolingStopped:true,q0ShuntTrip:true,upsOutputOff:true,gasReleased:false};
  const fire = fireTrace('XS', [{...base,at:0},{...alarm,at:1},{...alarm,at:6,hold:true},
    {...alarm,at:16,lockOff:true},{...alarm,at:36,lockOff:true,readback:stopped},
    {...alarm,at:41,lockOff:true,readback:stopped}]);
  const energized = {bms:true, facp:true, intrusion:true, exitLight:true};
  const dark = {bms:false, facp:false, intrusion:false, exitLight:false};
  const supply = standbyTrace([{...energized,at:0},{...dark,at:1},{...dark,at:3601},{...dark,at:14401}],
    {bms:1,facp:1,intrusion:1,exitLight:1});
  const racks = Array.from({length:7},(_,i)=>({id:i+2,leaking:i===0,flowPathOpen:true,cableConnected:true}));
  const leaks = leakTrace([{at:0,pcpAvailable:false,racks},{at:1200,pcpAvailable:false,racks},{at:1220,pcpAvailable:true,racks}]);
  const epo = emergencyStopWitness({epoObserved:true,incomingLive:true,q0ShuntTripped:true,upsOutputOff:true,
    cableLive:true,terminalsLive:true,spdLive:true,q6Live:true,q8Live:true});
  const net={bmsAutoAndAlive:true,bothFansFailed:false,inletC:20,remainingAutonomyS:800,networkDown:false};
  const network=networkStandbyTrace('XS',[{...net,at:0,onBattery:false},{...net,at:1,onBattery:true},
    {...net,at:481,onBattery:true},{...net,at:482,onBattery:true,networkDown:true}]);
  return {scope:SCOPE, fieldAccepted:false, physicalWrites:0, fire, supply, network, leaks, epo,
    recovery:panelRecoveryWitness('P40',{detectors,panelAlive:true,manualInitiated:false,localResetAccepted:true,serversRestarted:true,oneIrcRunning:false}),
    earthing:earthingWitness({metElectrodeBond:true,transformerBond:true,spdBond:true,branchTripped:true,parentTripped:false,socketRcdObserved:true}),
    commissioning:commissioningWitness({metElectrodeBond:true,transformerBond:true,spdBond:true})};
}

module.exports = {standbyTrace, networkStandbyTrace, detectorEvidence, fireTrace, panelRecoveryWitness, emergencyStopWitness, leakTrace, earthingWitness, commissioningWitness, protectionDemo};
