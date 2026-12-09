'use strict';

const {createHash} = require('node:crypto');
const {PODS, devicesFor, alarmReason} = require('./devices');

class ProtocolError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function requireThat(condition, message, status = 422) {
  if (!condition) throw new ProtocolError(status, message);
}

function allowedKeys(value, fields) {
  requireThat(Object.keys(value).every(key => fields.includes(key)), 'Unexpected fields in telemetry');
}

function identifier(value) {
  return typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/.test(value);
}

function instant(value) {
  requireThat(typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(value), 'Expected UTC timestamp');
  const time = Date.parse(value);
  requireThat(Number.isFinite(time) && new Date(time).toISOString().slice(0, 19) === value.slice(0, 19),
    'Invalid UTC timestamp');
  return time;
}

// Digest canonical JSON so object-key reordering during transport still yields the same receipt.
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  }
  return value;
}

function frameDigest(frame) {
  return createHash('sha256').update(JSON.stringify(canonical(frame))).digest('hex');
}

function validateFrame(frame, identity, now) {
  requireThat(frame && typeof frame === 'object' && !Array.isArray(frame), 'Expected telemetry object');
  allowedKeys(frame, ['schema_version','message_type','message_id','site_id','pod_id','boot_id','sequence','observed_at_utc','sent_at_utc','trace_id','policy_version','payload']);
  const pod = PODS.find(entry => entry.id === identity);
  requireThat(pod && frame.site_id === pod.siteId && frame.pod_id === pod.id, 'Credential scope mismatch', 403);
  requireThat(frame.schema_version === '1.0' && frame.message_type === 'TELEMETRY' && frame.policy_version === 'sim-1',
    'Unsupported version, message type or policy');
  requireThat([frame.message_id, frame.boot_id, frame.trace_id].every(identifier), 'Invalid message, boot or trace identifier');
  requireThat(Number.isSafeInteger(frame.sequence) && frame.sequence >= 1, 'Expected positive sequence');
  const observed = instant(frame.observed_at_utc);
  const sent = instant(frame.sent_at_utc);
  requireThat(observed <= sent && sent <= now + 30_000, 'Timestamp ordering or clock skew');
  const payload = frame.payload;
  requireThat(payload?.source === 'digital-twin' && typeof payload.local_hold === 'boolean',
    'Expected synthetic source and local hold status');
  allowedKeys(payload,['source','local_hold','readings','cabinet_warning_receipts']);
  const receipts=payload.cabinet_warning_receipts;
  requireThat(receipts === undefined || (Array.isArray(receipts) && receipts.length<=32 &&
    receipts.every(id=>Number.isSafeInteger(id) && id>0) && new Set(receipts).size===receipts.length),
    'Invalid cabinet warning receipts');
  const defs = devicesFor(identity);
  requireThat(Array.isArray(payload.readings) && payload.readings.length === defs.length,
    'Expected one reading per registered signal');
  const points = new Map(defs.map(d => [d.quantity, d]));
  let failed = payload.local_hold;
  for (const reading of payload.readings) {
    requireThat(reading && points.has(reading.quantity), 'Unknown or duplicate quantity');
    allowedKeys(reading,['quantity','unit','value','quality']);
    const def = points.get(reading.quantity);
    points.delete(reading.quantity);
    requireThat(reading.unit === def.unit, 'Wrong measurement unit');
    requireThat(['SIMULATED', 'INVALID', 'UNAVAILABLE'].includes(reading.quality), 'Unsupported point quality');
    if (reading.quality === 'SIMULATED') {
      requireThat(typeof def.fixtureValue === 'boolean' ? typeof reading.value === 'boolean' : Number.isFinite(reading.value),
        'Unexpected measurement type or non-finite value');
      if (def.quantity === 'greenhouse_temperature') {
        requireThat(reading.value >= -50 && reading.value <= 75, 'Outside synthetic greenhouse model domain');
      }
      if (alarmReason(def, reading.value)) failed = true;
    } else {
      requireThat(reading.value === null, 'Missing/invalid readings must carry null');
      if (def.critical) failed = true;
    }
  }
  return {observed, sent, failed, hash:frameDigest(frame)};
}

module.exports = {validateFrame, frameDigest, ProtocolError, requireThat};
