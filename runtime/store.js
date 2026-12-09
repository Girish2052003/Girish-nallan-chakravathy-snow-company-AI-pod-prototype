'use strict';

const {DatabaseSync} = require('node:sqlite');
const {join} = require('node:path');
const {mkdirSync} = require('node:fs');
const {PODS, devicesFor, farmAvailability} = require('./devices');
const {validateFrame, requireThat} = require('./protocol');
const {createNexus} = require('../engine');
const {openEnergyLedger}=require('./energy-ledger');

function openState(stateDir, clock, staleMs) {
  mkdirSync(stateDir, {recursive:true, mode:0o700});
  const db = new DatabaseSync(join(stateDir, 'fleet.sqlite'));
  // Exclusive ownership applies across OS processes; SQLite releases it on crash.
  try {
    db.exec(`
      PRAGMA locking_mode=EXCLUSIVE;
      PRAGMA synchronous=FULL;
      BEGIN EXCLUSIVE;
      CREATE TABLE IF NOT EXISTS receipts (
        pod TEXT NOT NULL, boot TEXT NOT NULL, seq INTEGER NOT NULL, msg TEXT NOT NULL,
        digest TEXT NOT NULL, received TEXT NOT NULL, gap INTEGER NOT NULL, hold INTEGER NOT NULL,
        PRIMARY KEY(pod,boot,seq), UNIQUE(pod,msg)
      );
      CREATE TABLE IF NOT EXISTS gateways (
        pod TEXT PRIMARY KEY, frame TEXT NOT NULL, received TEXT NOT NULL,
        observed INTEGER NOT NULL, failed INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS model_events (id INTEGER PRIMARY KEY, event TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS incidents (id INTEGER PRIMARY KEY, pod TEXT NOT NULL,
        type TEXT NOT NULL, detail TEXT NOT NULL, time TEXT NOT NULL);
      COMMIT;
    `);
  } catch (error) {
    db.close();
    throw error;
  }
  const energy=openEnergyLedger(db);
  const engine = createNexus({distributed:true});
  const health = new Map();
  const latest = new Map();
  const connected = new Set();
  const farmSignals = new Map();
  const temperatures = new Map(PODS.map(p => [p.id,null]));

  for (const pod of PODS) {
    health.set(pod.id, 'UNKNOWN');
    engine.setEdgeHealth(pod.id, 'UNKNOWN');
  }
  function setStatus(pod, value) {
    health.set(pod, value);
    engine.setEdgeHealth(pod, value);
  }
  function apply(event,onTick) {
    if (event.type === 'farm') {
      farmSignals.set(event.pod,event.value);
      engine.setFarmAvailability(event.pod,event.value);
      return;
    }
    if (event.type === 'temperature') {
      temperatures.set(event.pod,event.value);
      engine.setGreenhouseTemperature(event.pod,event.value);
      return;
    }
    if (event.type === 'health') return setStatus(event.pod, event.value);
    if (event.id === 'reset') {
      engine.reset();
      for (const [pod, value] of health) {
        if (event.latches.includes(pod)) engine.setEdgeHealth(pod, 'FAULT');
        engine.setEdgeHealth(pod, value);
        engine.setGreenhouseTemperature(pod,temperatures.get(pod));
      }
    } else if (event.id === 'tick' || event.id === 'advance') {
      for (let i = 0; i < (event.id === 'tick' ? 1 : 12); i++) {engine.tick();if(onTick)onTick(engine.snapshot());}
    } else {
      engine.scenario(event.id);
    }
  }
  function storeEvent(event) {
    return Number(db.prepare('INSERT INTO model_events(event) VALUES (?)').run(JSON.stringify(event)).lastInsertRowid);
  }
  for (const record of db.prepare('SELECT event FROM model_events ORDER BY id').iterate()) {
    apply(JSON.parse(record.event));
  }
  for (const record of db.prepare('SELECT * FROM gateways').all()) {
    latest.set(record.pod, {...record, frame:JSON.parse(record.frame)});
  }

  function transition(pod, next, at, detail) {
    if (health.get(pod) === next) return null;
    const types = {UNKNOWN:'TELEMETRY_STALE', FAULT:'LOCAL_HOLD', HEALTHY:'FRESH_TELEMETRY'};
    const event = {type:'health',pod,value:next};
    storeEvent(event);
    db.prepare('INSERT INTO incidents(pod,type,detail,time) VALUES (?,?,?,?)').run(pod,types[next],detail,at);
    return event;
  }
  function classify(failed, observed, now) {
    if (failed) return 'FAULT';
    return now - observed > staleMs ? 'UNKNOWN' : 'HEALTHY';
  }
  function temperatureEvent(pod, frame, next) {
    const point = frame.payload.readings.find(r => r.quantity === 'greenhouse_temperature');
    const value = next === 'HEALTHY' && point?.quality === 'SIMULATED' ? point.value : null;
    if (temperatures.get(pod) === value) return null;
    const event = {type:'temperature',pod,value};
    storeEvent(event);
    return event;
  }
  function farmEvent(pod, frame, fresh) {
    const value = farmAvailability(fresh ? frame.payload.readings : []);
    const prior = farmSignals.get(pod);
    if (prior && Object.keys(value).every(key => prior[key] === value[key])) return null;
    const event = {type:'farm',pod,value};
    storeEvent(event);
    return event;
  }
  function expire() {
    const now = clock();
    const events = [];
    db.exec('BEGIN');
    try {
      for (const [pod, record] of latest) {
        const next = connected.has(pod) || record.failed ? classify(record.failed, record.observed, now) : 'UNKNOWN';
        const event = transition(pod,next,new Date(now).toISOString(),'Freshness evaluated against the observation timestamp.');
        if (event) events.push(event);
        const temp = temperatureEvent(pod,record.frame,next);
        if (temp) events.push(temp);
        const farm = farmEvent(pod,record.frame,connected.has(pod) && now-record.observed <= staleMs);
        if (farm) events.push(farm);
      }
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    events.forEach(apply);
  }
  function scenario(id, recordExercise) {
    requireThat(typeof id === 'string' && /^[a-z][a-z_0-9]{0,40}$/.test(id), 'Invalid demo scenario');
    const allowed = new Set(['tick','advance','reset','cold','watch','volcano','ash','fibre1','fibre2','grid','sensor','cooling','backup','hazard_stale','central','restore','review','trench','road','night','training','substation','transmission','clear_hazard','reopen_road','uplink']);
    requireThat(allowed.has(id),'Unknown demo scenario');
    const event = {type:'scenario',id};
    // Reset clears scenario injections. A gateway-induced latch survives reset and reconnect.
    if (id === 'reset') event.latches = engine.snapshot().pods.filter(p => p.trip && p.edgeLatched).map(p => p.id);
    const before = recordExercise && engine.snapshot();
    db.exec('BEGIN');
    try {
      const snapshots=[];apply(event,snapshot=>snapshots.push(snapshot));
      const eventId=storeEvent(event);
      for(const [i,snapshot] of snapshots.entries())energy.record(snapshot,eventId,i+1);
      if (recordExercise) recordExercise(id,before,engine.snapshot());
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      // The in-memory state may have advanced; refuse further activity until journal replay.
      error.unrecoverable = true;
      throw error;
    }
  }

  function modelFor(pod) {
    return engine.snapshot().pods.find(p => p.id === pod);
  }
  function ingest(frame, identity, hasOutstanding, recordDelivery) {
    const now = clock();
    const at = new Date(now).toISOString();
    const {observed, failed, hash} = validateFrame(frame, identity, now);
    const existing = db.prepare('SELECT * FROM receipts WHERE pod=? AND (msg=? OR (boot=? AND seq=?))')
      .get(identity,frame.message_id,frame.boot_id,frame.sequence);
    if (existing) {
      requireThat(existing.digest === hash, 'Conflicting replay', 409);
      return {status:'DUPLICATE', message_id:existing.msg, frame_sha256:existing.digest,
        sequence:existing.seq, received_at_utc:existing.received, gap:existing.gap, model:modelFor(identity)};
    }
    const previous = latest.get(identity);
    const sameBoot = previous?.frame.boot_id === frame.boot_id;
    if (sameBoot) {
      requireThat(frame.sequence > previous.frame.sequence && observed >= previous.observed,
        'Out-of-order sequence or observation', 409);
    } else {
      requireThat(!db.prepare('SELECT 1 FROM receipts WHERE pod=? AND boot=? LIMIT 1').get(identity,frame.boot_id),
        'Retired boot', 409);
      requireThat(frame.sequence === 1, 'New boot must start at sequence one', 409);
      requireThat(!previous || !hasOutstanding(identity), 'Previous boot still owns unresolved work', 409);
      requireThat(!previous || observed >= previous.observed, 'Boot observation precedes current evidence', 409);
    }
    const gap = sameBoot ? frame.sequence - previous.frame.sequence - 1 : 0;
    const json = JSON.stringify(frame);
    let event, temp, farm;
    db.exec('BEGIN');
    try {
      if (recordDelivery) recordDelivery(identity,frame.payload.cabinet_warning_receipts);
      db.prepare('INSERT INTO receipts VALUES (?,?,?,?,?,?,?,?)')
        .run(identity,frame.boot_id,frame.sequence,frame.message_id,hash,at,gap,Number(frame.payload.local_hold));
      db.prepare('INSERT INTO gateways VALUES (?,?,?,?,?) ON CONFLICT(pod) DO UPDATE SET frame=excluded.frame, received=excluded.received, observed=excluded.observed, failed=excluded.failed')
        .run(identity,json,at,observed,Number(failed));
      const next = classify(failed,observed,now);
      event = transition(identity,next,at,
        failed ? 'Local hold, critical point failure or adverse simulated interlock.' : 'Complete synthetic inventory received.');
      temp = temperatureEvent(identity,frame,next);
      farm = farmEvent(identity,frame,now-observed <= staleMs);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    latest.set(identity,{pod:identity,frame,received:at,observed,failed});
    connected.add(identity);
    if (event) apply(event);
    if (temp) apply(temp);
    if (farm) apply(farm);
    return {status:'ACCEPTED', message_id:frame.message_id, frame_sha256:hash,
      sequence:frame.sequence, received_at_utc:at, gap, model:modelFor(identity)};
  }

  function fleet() {
    const now = clock();
    const devices = [];
    const gateways = [];
    for (const pod of PODS) {
      const record = latest.get(pod.id);
      const frame = record?.frame;
      const readings = new Map((frame?.payload.readings || []).map(r => [r.quantity, r]));
      for (const def of devicesFor(pod.id)) {
        const reading = readings.get(def.quantity);
        const reported = reading?.quality || 'UNAVAILABLE';
        devices.push({pod_id:pod.id,site_id:pod.siteId,quantity:def.quantity,unit:def.unit,critical:def.critical,
          owner:def.owner,source:'digital-twin',value:reading?.value ?? null,registered_quality:reported,
          quality:record && now-record.observed > staleMs ? 'STALE' : reported,
          observed_at_utc:frame?.observed_at_utc ?? null,received_at_utc:record?.received ?? null});
      }
      gateways.push({pod_id:pod.id,site_id:pod.siteId,health:health.get(pod.id),boot_id:frame?.boot_id ?? null,
        sequence:frame?.sequence ?? null,received_at_utc:record?.received ?? null});
    }
    const receipts = db.prepare('SELECT pod AS pod_id, boot AS boot_id, seq AS sequence, msg AS message_id, received AS received_at_utc, gap, hold AS local_hold FROM receipts ORDER BY rowid DESC LIMIT 80')
      .all().map(r => ({...r,site_id:PODS.find(p => p.id === r.pod_id).siteId,local_hold:Boolean(r.local_hold)}));
    const incidents = db.prepare('SELECT pod AS pod_id, type, detail, time AS received_at_utc FROM incidents ORDER BY id DESC LIMIT 80').all();
    return {...engine.snapshot(), mode:'distributed-simulation', gateways, devices, receipts, incidents,energy:energy.summary()};
  }
  function requireCurrentBoot(pod, boot) {
    const record = latest.get(pod);
    requireThat(connected.has(pod) && typeof boot === 'string' && record?.frame.boot_id === boot &&
      clock() - record.observed <= staleMs, 'A fresh authenticated gateway session is required', 409);
  }
  return {db, scenario, ingest, expire, fleet, engine, requireCurrentBoot};
}

module.exports = {openState};
