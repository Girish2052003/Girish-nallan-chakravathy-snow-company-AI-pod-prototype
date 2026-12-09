'use strict';
// Snow Power pod/solver.js, controls(): XS AT-101 uses strict threshold and
// continuous dwell. The maximum inter-sample gap is our telemetry policy.
const POLICY = Object.freeze({thresholdUgM3:1000, entrySeconds:300, clearSeconds:600, maxGapSeconds:60});
function capture(previous, sample, receivedAt) {
  const prior = previous || {active:false, since:null, band:null, at:null, config:null};
  if (prior.at !== null && sample.observedAt < prior.at) return prior;
  const at = sample.observedAt;
  const good = ['GOOD','SIMULATED'].includes(sample.quality) && Number.isFinite(sample.value) &&
    sample.value >= 0 && sample.unit === 'ug/m3' && Number.isSafeInteger(at) &&
    receivedAt >= at && receivedAt - at <= POLICY.maxGapSeconds;
  const band = good ? (sample.value > POLICY.thresholdUgM3 ? 'HIGH' : 'LOW') : null;
  const config = sample.configuration?.hash ?? null;
  const continuous = band && prior.band === band && prior.config === config &&
    prior.at !== null && at - prior.at <= POLICY.maxGapSeconds;
  const since = band ? (continuous ? prior.since : at) : null;
  let active = prior.active;
  if (band === 'HIGH' && at - since >= POLICY.entrySeconds) active = true;
  if (band === 'LOW' && at - since >= POLICY.clearSeconds) active = false;
  return {active, since, band, at, config};
}
function clearanceCurrent(ref, now) {
  return !ref || (!ref.active && ref.band === 'LOW' && now >= ref.at && now - ref.at <= POLICY.maxGapSeconds);
}
module.exports = {POLICY,capture,clearanceCurrent};
