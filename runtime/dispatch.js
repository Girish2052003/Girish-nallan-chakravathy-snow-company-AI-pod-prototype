'use strict';

// A job stays reserved at its previous edge until that edge reports its replacement workset.
// SQLite serializes the release/offer transition even when gateways poll at the same time.
const {randomUUID} = require('node:crypto');

function conflict(message) {
  return Object.assign(new Error(message), {status: 409});
}

function eligible(pod,fleet) {
  return pod && fleet.central && !pod.trip && pod.links.some(Boolean) &&
    pod.edgeHealth !== 'UNKNOWN' && pod.edgeHealth !== 'FAULT' && pod.hazard === 'CLEAR';
}
function createDispatch({db}) {
  db.exec(`CREATE TABLE IF NOT EXISTS dispatch_edges (
    pod TEXT PRIMARY KEY, generation TEXT NOT NULL, rev INTEGER NOT NULL,
    applied TEXT NOT NULL, pending TEXT, last_result TEXT, received_at TEXT)`);
  const lookup = db.prepare('SELECT * FROM dispatch_edges WHERE pod=?');
  const rows = db.prepare('SELECT * FROM dispatch_edges ORDER BY pod');
  const create = db.prepare("INSERT OR IGNORE INTO dispatch_edges VALUES (?,?,0,'[]',NULL,NULL,NULL)");
  function transaction(fn) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const value = fn();
      db.exec('COMMIT');
      return value;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function offer(podId, fleet) {
    const pod = fleet.pods.find(p => p.id === podId);
    if (!pod) throw conflict('Unknown pod');
    return transaction(() => {
      create.run(podId, randomUUID());
      const row = lookup.get(podId);
      // Refresh the decision even if a previous ack is missing. Previously offered
      // jobs remain reserved (possible) until a newer revision is acknowledged.
      const occupied = new Set();
      for (const peer of rows.all().filter(other => other.pod !== podId)) {
        for (const job of JSON.parse(peer.applied)) occupied.add(job);
        for (const job of (JSON.parse(peer.pending) || {possible: []}).possible) occupied.add(job);
      }
      const work = eligible(pod,fleet) ? pod.alloc.filter(job => !occupied.has(job)).sort() : [];
      const pending = JSON.parse(row.pending);
      if (pending && JSON.stringify(pending.work) === JSON.stringify(work)) return publicOffer(row, pending.work);
      if (!pending && row.received_at && JSON.stringify(work) === row.applied) return publicOffer(row, work);
      const possible = [...new Set([...(pending?.possible || []), ...work])];
      const rev = row.rev + 1;
      db.prepare('UPDATE dispatch_edges SET rev=?,pending=? WHERE pod=?').run(rev, JSON.stringify({work, possible}), podId);
      return publicOffer({...row, rev}, work);
    });
  }
  function publicOffer(row, work) {
    return {version: 1, scope: 'SIMULATION_ONLY', pod_id: row.pod, generation: row.generation,
      revision: row.rev, expires_at: new Date(Date.now()+5000).toISOString(), action: 'REPLACE_SYNTHETIC_WORKSET', work};
  }
  function result(podId, body, fleet) {
    if (!body || body.version !== 1 || body.pod_id !== podId ||
        !Array.isArray(body.applied) || body.applied.length > 256 ||
        body.applied.some(v => typeof v !== 'string') ||
        !['APPLIED', 'LOCAL_HOLD'].includes(body.outcome)) throw conflict('Invalid readback');
    if (fleet && body.outcome === 'APPLIED' && body.applied.length) {
      const pod=fleet.pods.find(p => p.id === podId);
      if (!eligible(pod,fleet) || body.applied.some(id => !pod.alloc.includes(id))) {
        // Issue a superseding revision, keeping every possible owner reserved until
        // the edge confirms release. An outdated result cannot turn the UI green.
        offer(podId,fleet);
        throw conflict('Workset superseded by fleet policy');
      }
    }
    return transaction(() => {
      const row = lookup.get(podId);
      if (!row || body.generation !== row.generation || body.revision !== row.rev) throw conflict('Stale readback');
      const applied = JSON.stringify(body.applied);
      if (row.pending === null && row.applied === applied && row.last_result === body.outcome)
        return {accepted: true, duplicate: true};
      const expected = row.pending ? JSON.parse(row.pending).work : JSON.parse(row.applied);
      const required = body.outcome === 'LOCAL_HOLD' ? [] : expected;
      if (JSON.stringify(required) !== applied) throw conflict('Readback differs from offer');
      db.prepare('UPDATE dispatch_edges SET applied=?,pending=NULL,last_result=?,received_at=? WHERE pod=?')
        .run(applied, body.outcome, new Date().toISOString(), podId);
      return {accepted: true, duplicate: false};
    });
  }
  function snapshot() {
    return rows.all().map(row => ({
      pod_id: row.pod, revision: row.rev, applied: JSON.parse(row.applied),
      pending: row.pending ? {revision: row.rev, work: JSON.parse(row.pending).work} : null,
      confirmed: row.pending === null && !!row.received_at, outcome: row.last_result, received_at: row.received_at
    }));
  }
  function hasOutstanding(podId) {
    const row=lookup.get(podId);
    return Boolean(row && (JSON.parse(row.applied).length || JSON.parse(row.pending)?.possible.length));
  }
  return {offer, result, snapshot, hasOutstanding};
}
module.exports = {createDispatch};
