'use strict';

const assert = require('node:assert/strict');
const {generateKeyPairSync} = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {ALARM_CASES, NOMINAL} = require('./review-demo-fixtures');
const {openEdge, startNoc} = require('./push-sync');
const {rules, supplemental} = require('./alarm-source-catalog.json');

// Timed rules take their input from these measurements.
const timerPoints = {
  lowAir: ['supply_air_m3h', 'server_air_need_m3h'],
  upsBattery: ['ups_on_battery'],
  pcpAvailable: ['pcp_available']
};
function inputs(predicate) {
  if (predicate.point) return [predicate.point];
  if (predicate.timer) {
    assert(Object.hasOwn(timerPoints, predicate.timer), 'Missing timer input for ' + predicate.timer);
    return timerPoints[predicate.timer];
  }
  return (predicate.any || predicate.all || []).flatMap(inputs);
}

// A small, separate exercise lets the reader follow each actual delivery in
// order. It uses two real edge journals, one NOC, and synthetic instrument data.
async function runAlarmDelivery() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'snow-alarm-delivery-'));
  const keys = generateKeyPairSync('ed25519');
  const sites = new Map();
  const rows = [];
  let seconds = 0;
  let noc;
  const clock = () => 1000000 + seconds * 1000;
  try {
    noc = await startNoc({filename:path.join(directory, 'noc.sqlite'), privateKey:keys.privateKey, clock});
    for (const [profile,pod] of [['XS','XS-01'], ['P40','L-02']]) {
      const pair = generateKeyPairSync('ed25519');
      const edge = openEdge({filename:path.join(directory, pod+'.sqlite'), pod, profile, clock,
        privateKey:pair.privateKey, nocPublicKey:keys.publicKey, nocUrl:noc.url});
      sites.set(profile, {edge,pod});
      noc.addSource({pod,profile,origin:edge.origin,publicKey:pair.publicKey});
    }

    async function deliver(edge, pod) {
      let receipt;
      do {
        receipt = await edge.sync();
        assert(receipt.acknowledged, 'The pod did not receive a signed reply');
      } while (receipt.remaining);
      const received = noc.snapshot(pod);
      assert.equal(received.cursor,receipt.cursor);
      assert.equal(received.quality,'FIXTURE');
      return received;
    }
    const table = new Map([...rules,...supplemental].map(rule=>[rule.id,rule]));
    const exercises = [...ALARM_CASES, ['irc-unavailable','P40',{ircs_running:0},0,1]];
    for (const [id,profile,changed,wait,priority] of exercises) {
      const {edge,pod} = sites.get(profile);
      const points = table.get(id).clauses.filter(c=>!c.profiles || c.profiles.includes(profile))
        .flatMap(c=>inputs(c.predicate));
      const values = Object.fromEntries([...new Set([...points,...Object.keys(changed)])].map(p=>[p, NOMINAL[p]]));
      const sample = readings => {
        for (const [point, value] of Object.entries(readings)) {
          assert.notEqual(value, undefined, 'Missing test reading for ' + point);
          edge.apply({kind:'observation', point, value, at:seconds, observedAt:seconds, quality:'SIMULATED'});
        }
      };
      // Begin with healthy inputs, raise the alarm, and restore the same points.
      seconds++;
      sample(values);
      seconds++;
      sample({...values, ...changed});
      for (let elapsed=0;elapsed<wait;) {
        const step = Math.min(60, wait - elapsed);
        seconds += step;
        elapsed += step;
        sample({...values,...changed});
      }
      const raised = await deliver(edge,pod);
      const alarm = raised.snapshot.alarms.find(a=>a.id===id);
      assert(alarm && alarm.basis==='OBSERVATION_DERIVED', 'Missing received observation for '+id);
      assert.equal(alarm.priority,priority,id);
      const raisedAt = raised.snapshot.at;
      seconds++;
      sample(values);
      const clear = await deliver(edge,pod);
      assert(clear.cursor>raised.cursor && clear.snapshot.at>raisedAt);
      assert(!clear.snapshot.alarms.some(a=>a.id===id), 'Alarm did not clear: '+id);
      assert(!clear.snapshot.alarmUnknown.some(a=>a.id===id), 'Missing evidence for clearance: '+id);
      rows.push({id,profile,pod,priority,raisedAt,clearAt:clear.snapshot.at,
        raisedSequence:raised.cursor,clearedSequence:clear.cursor});
    }
    return {scope:'SIGNED_LOOPBACK_ALARM_DELIVERY',rows,fieldAccepted:false};
  } finally {
    for (const {edge} of sites.values()) edge.close();
    try { if(noc) await noc.close(); }
    finally { fs.rmSync(directory,{recursive:true,force:true}); }
  }
}

if (require.main===module) runAlarmDelivery().then(v=>console.log(JSON.stringify(v,null,2)))
  .catch(error=>{console.error(error);process.exitCode=1;});
module.exports = {runAlarmDelivery};
