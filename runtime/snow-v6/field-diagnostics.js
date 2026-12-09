'use strict';

// Read-only electrical readbacks from a fictional XS board, rack, tap-off and
// service circuit. Each trace belongs to one unchanged board configuration.
const SOURCE = Object.freeze({url: 'https://power.snowpod.eu/', article: 'field-faults', table: 1});
const MAX_AGE_S = 60;
const isTime = value => Number.isSafeInteger(value) && value >= 0;
const validId = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,48}$/.test(value);
const all = values => values.includes(false) ? false : values.includes(null) ? null : true;
const any = values => values.includes(true) ? true : values.includes(null) ? null : false;
const invert = value => value === null ? null : !value;
const truth = value => typeof value === 'boolean' ? value : null;
const record = obj => obj !== null && typeof obj === 'object' && !Array.isArray(obj);

function snapshot(frame, now) {
  if (!frame || frame.quality !== 'SIMULATED' || now - frame.at > MAX_AGE_S || !record(frame.points)) return {};
  // Absent, stale, invalid, and unsupported point values never acquire a default.
  const points = Object.create(null);
  for (const [id, sample] of Object.entries(frame.points)) {
    if (record(sample)) {
      if (sample.quality === 'SIMULATED' && isTime(sample.at) && sample.at <= frame.at && now - sample.at <= MAX_AGE_S)
        points[id] = sample.value;
    } else points[id] = sample;
  }
  return points;
}

function sensorWires(points) {
  const list = points.sensors;
  if (points.inventoryComplete !== true || !Array.isArray(list) || list.length < 1 || list.length > 128 ||
      list.some(p => !record(p) || !validId(p.id)) || new Set(list.map(p => p.id)).size !== list.length) return null;
  return list.map(p => ({id: p.id, connected: truth(p.connected), visible: truth(p.visible)}));
}

function inspectFieldFaults(frames, now) {
  if (!Array.isArray(frames) || !frames.length || !isTime(now)) throw Error('DIAGNOSTIC_TRACE');
  const {asset, configuration} = frames[0] || {};
  if (!validId(asset) || !validId(configuration)) throw Error('DIAGNOSTIC_IDENTITY');
  let previousAt = -1;
  for (const frame of frames) {
    if (!record(frame) || frame.asset !== asset || frame.configuration !== configuration || frame.profile !== 'XS' ||
        !isTime(frame.at) || frame.at <= previousAt || frame.at > now) throw Error('DIAGNOSTIC_FRAME');
    previousAt = frame.at;
  }
  const current = frames.at(-1);
  const raw = snapshot(current, now);
  const prior = snapshot(frames.at(-2), now);
  const wires = sensorWires(raw);
  const count = value => Number.isSafeInteger(value) && value >= 0;
  const temperature = value => Number.isFinite(value) && value >= -100 && value <= 200;
  const delta = (key, valid) => valid(raw[key]) && valid(prior[key]) ? raw[key] - prior[key] : null;
  // Repeated trips require a strictly increasing cumulative counter on the same
  // fixture. A falling count can mark a reset. An inlet trend needs two readings.
  function freshAcquisition(f, k) {
    const p = f?.points?.[k];
    return record(p) ? p.at : f?.at;
  }
  function trend(key, valid, compare) {
    const change = delta(key, valid);
    return change === null || freshAcquisition(current,key) <= freshAcquisition(frames.at(-2),key) ? null : compare(change);
  }
  const inletRising = trend('rackInletC', temperature, n => n > 0);
  let firstTrips = null;
  let lastTrips = null;
  let lastAcquisition = null;
  let counterSamples = 0;
  for (const frame of frames) {
    const reading = snapshot(frame,now).tapTripCount;
    const acquisition = freshAcquisition(frame,'tapTripCount');
    if (!count(reading)) {
      firstTrips = lastTrips = lastAcquisition = null;
      counterSamples = 0;
      continue;
    }
    if (lastAcquisition === acquisition && reading === lastTrips) continue;
    if (firstTrips === null || acquisition <= lastAcquisition || reading < lastTrips) {
      firstTrips = reading;
      counterSamples = 0;
    }
    counterSamples++;
    lastTrips = reading;
    lastAcquisition = acquisition;
  }
  const oneFeed = (a,b) => typeof a === 'boolean' && typeof b === 'boolean' ? a !== b : null;
  const derived = {
    inletRising, repeatedTrips:counterSamples >= 2 ? lastTrips - firstTrips >= 2 : null,
    epoEndpointFailed:any([invert(truth(raw.q0Tripped)),invert(truth(raw.upsRpoActive))]),
    noSensors: count(raw.visibleSensorCount) ? raw.visibleSensorCount === 0 : null,
    singleFeed:oneFeed(raw.serverA,raw.serverB),
    singleBusway:oneFeed(raw.buswayA,raw.buswayB),
    allSensorWiresAbsent: wires && all(wires.map(p => all([invert(p.connected),invert(p.visible)]))),
    sensorInventoryConflict: wires && count(raw.visibleSensorCount) && wires.every(p => p.visible !== null)
      ? wires.filter(p => p.visible).length !== raw.visibleSensorCount : null
  };
  const value = key => Object.hasOwn(derived,key) ? derived[key] : truth(raw[key]);
  function evidence(key, expected) {
    const observed = value(key);
    return {point:key, expected, observed, matches:observed === null ? null : observed === expected};
  }
  function matching(pattern) {
    const facts = Object.entries(pattern).map(([id, wanted]) => evidence(id,wanted));
    return {matches:all(facts.map(f => f.matches)), facts};
  }
  const rows = [];
  function add(row, symptom, pattern, alternatives) {
    const observation = matching(pattern);
    const hypotheses = alternatives.map(([location,expected]) => {
      const test = matching(expected);
      return {location, readbacks:test.facts, state:test.matches === true ? 'SUPPORTED' : test.matches === false ? 'CONTRADICTED' : 'UNKNOWN'};
    });
    const supported = hypotheses.filter(h => h.state === 'SUPPORTED').length;
    const partial = hypotheses.some(h => h.state === 'UNKNOWN');
    const result = observation.matches === false ? 'SYMPTOM_ABSENT' : observation.matches === null ? 'SYMPTOM_UNKNOWN'
      : supported > 1 ? 'MULTIPLE_SUPPORTED' : supported === 1 && partial ? 'SUPPORTED_WITH_OPEN_ALTERNATIVES'
      : supported === 1 ? 'SUPPORTED_HYPOTHESIS' : 'CAUSE_UNRESOLVED';
    rows.push({row, symptom, symptomEvidence:observation.facts, result,
      hypotheses:observation.matches === true ? hypotheses : []});
  }
  add(2,'Dark main distribution',{busbar:false,buswayA:false,buswayB:false},[
    ['generation',{generationOnline:false}],
    ['substation feeder',{generationOnline:true,substationClosed:false}],
    ['RMU',{substationOutput:true,rmuClosed:false}],
    ['fuse-switch',{rmuOutput:true,fuseClosed:false}],
    ['Q0 incomer',{fuseOutput:true,q0Closed:false}]
  ]);
  for (const side of ['A','B']) {
    const upstream = {busbar:true,[`busway${side}`]:false};
    add(3,`Live busbar, busway ${side} unavailable`,upstream,[
      [`Q-${side}`,{[`q${side}Closed`]:false}],
      [`feeder cable ${side}`,{[`q${side}Output`]:true,[`cable${side}Output`]:false}],
      [`end-feed ${side}`,{[`cable${side}Output`]:true,[`endFeed${side}Connected`]:false}]
    ]);
    add(4,`Server missing feed ${side}`,{singleFeed:true,[`server${side}`]:false},[
      [`tap-off breaker ${side}`,{[`busway${side}`]:true,[`tap${side}Closed`]:false}],
      [`PDU input ${side}`,{[`tap${side}Output`]:true,[`pdu${side}Input`]:false}],
      [`server cord ${side}`,{[`pdu${side}Output`]:true,[`cord${side}Connected`]:false}],
      [`upstream busway ${side}`,{[`busway${side}`]:false}]
    ]);
  }
  add(5,'Repeated trips at one tap-off',{repeatedTrips:true},[
    ['single feed with capping disabled',{singleBusway:true,capEnabled:false}],
    ['R1-MGMT management path',{singleBusway:true,bmsToServer:false,managementSwitchOnline:false}],
    ['BMS-01 LAN path',{singleBusway:true,bmsToServer:false,bmsLanConnected:false}]
  ]);
  add(6,'Powered fan stationary',{fanPowered:true,fanTurning:false},[
    ['BMS fan-speed wire',{bmsSpeedOutput:true,fanSpeedInput:false,fanSignalConnected:false}],
    ['BMS fan-speed source',{bmsSpeedOutput:false,fanSpeedInput:false}],
    ['fan response with signal present',{fanSpeedInput:true}]
  ]);
  add(7,'Rising rack inlet',{inletRising:true},[
    ['supply fan response',{fanTurning:false}],
    ['DB-F damper supply',{damper24V:false}],
    ['damper response',{damper24V:true,damperTracksDemand:false}],
    ['mixing sensor readbacks',{mixSensorsConsistent:false}]
  ]);
  add(8,'RCD trip on this circuit',{rcdTripped:true},[
    ['tool residual-current evidence',{toolLeakObserved:true}],
    ['cable residual-current evidence',{cableLeakObserved:true}]
  ]);
  add(9,'EPO response incomplete',{epoInitiated:true,responseCaptureComplete:true,epoEndpointFailed:true},[
    ['Q0 shunt-trip signal path',{q0Tripped:false,epoSTSignal:true,q0STSignal:false}],
    ['UPS RPO signal path',{upsRpoActive:false,epoRpoSignal:true,upsRpoSignal:false}],
    ['Q0 response with ST received',{q0Tripped:false,q0STSignal:true}],
    ['UPS response with RPO received',{upsRpoActive:false,upsRpoSignal:true}]
  ]);
  add(10,'Empty BMS sensor inventory',{bmsOnline:true,noSensors:true},[
    ['individual sensor bus connections',{sensorBusOnline:true,allSensorWiresAbsent:true,sensorInventoryConflict:false}],
    ['shared BMS sensor bus',{sensorBusOnline:false}],
    ['contradictory sensor inventory',{sensorInventoryConflict:true}]
  ]);
  add(11,'TT reported',{earthingTT:true},[
    ['TX-01 star-to-MET bond',{starMetBondObserved:false}],
    ['conflicting TT and bond observations',{starMetBondObserved:true}]
  ]);
  return {scope:'READ_ONLY_SYNTHETIC_XS_DIAGNOSTICS', source:SOURCE, asset, configuration, at:current.at, asOf:now,
    physicalWrites:0, fieldDiagnosisCertified:false, certainty:'Each hypothesis depends on the supplied synthetic readbacks.',
    trend:{priorInletC:temperature(prior.rackInletC)?prior.rackInletC:null,
      inletC:temperature(raw.rackInletC)?raw.rackInletC:null,
      firstTripsInWindow:firstTrips, counterSamples, trips:count(raw.tapTripCount)?raw.tapTripCount:null},
    sensorWires:wires, rows};
}

function fieldDiagnosticDemo() {
  const points = {busbar:true,buswayA:false,buswayB:true,qAClosed:true,qAOutput:true,cableAOutput:false,endFeedAConnected:true,
    serverA:false,serverB:true,capEnabled:false,tapTripCount:10,rackInletC:25,fanPowered:true,fanTurning:false,
    bmsSpeedOutput:true,fanSpeedInput:false,fanSignalConnected:false,damper24V:true,damperTracksDemand:true,
    mixSensorsConsistent:null};
  const first = {asset:'XS-DIAGNOSTIC',configuration:'DEMO-A',profile:'XS',at:0,quality:'SIMULATED',points};
  return inspectFieldFaults([first,{...first,at:20,points:{...points,rackInletC:28,tapTripCount:12}}],20);
}
module.exports = {inspectFieldFaults,fieldDiagnosticDemo};
