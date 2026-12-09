'use strict';

const fs = require('node:fs');
const { PODS, devicesFor } = require('./devices');
const { decode } = require('./connectors');

const profiles = new Map(PODS.map(pod => [pod.id,
  new Map(devicesFor(pod.id).map(point => [point.quantity, point]))]));
const bindingKeys = ['deviceId', 'podId', 'point', 'adapter'];
const idPattern = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const maxRows = 2048;

function plainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function keyOf(row) {
  if (!plainObject(row) || typeof row.deviceId !== 'string' || typeof row.podId !== 'string' ||
      !idPattern.test(row.deviceId) || !idPattern.test(row.podId)) return null;
  return row.podId + '/' + row.deviceId;
}

function checkBinding(row, observed) {
  if (!keyOf(row) || typeof row.point !== 'string' || typeof row.adapter !== 'string') return 'BAD_RECORD';
  const allowed = observed ? [...bindingKeys, 'frame'] : bindingKeys;
  if (Object.keys(row).some(key => !allowed.includes(key))) return 'BAD_RECORD';
  const profile = profiles.get(row.podId);
  if (!profile) return 'UNKNOWN_POD';
  const point = profile.get(row.point);
  if (!point) return 'UNKNOWN_POINT_FOR_POD';
  if (row.adapter !== point.adapter) return 'WRONG_ADAPTER';
  return null;
}

function inventory(approved, observed) {
  for (const list of [approved, observed]) {
    if (!Array.isArray(list) || list.length > maxRows) throw Error('Expected a list of up to ' + maxRows + ' devices.');
  }
  const permissions = new Map();
  for (const [i, row] of approved.entries()) {
    const key = keyOf(row);
    const reason = checkBinding(row, false) || (permissions.has(key) && 'DUPLICATE_ID');
    if (reason) throw Error('Approval row ' + (i + 1) + ': ' + reason);
    permissions.set(key, row);
  }

  const counts = new Map();
  for (const row of observed) {
    const key = keyOf(row);
    if (key) counts.set(key, (counts.get(key) || 0) + 1);
  }
  const discovered = [];
  const quarantine = [];
  for (const [i, row] of observed.entries()) {
    const key = keyOf(row);
    let reason = checkBinding(row, true);
    if (!reason && counts.get(key) > 1) reason = 'DUPLICATE_ID';
    const approval = permissions.get(key);
    if (!reason && !approval) reason = 'NO_APPROVAL';
    if (!reason && (approval.point !== row.point || approval.adapter !== row.adapter)) reason = 'BINDING_CHANGED';
    if (!reason) {
      const point = profiles.get(row.podId).get(row.point);
      const reading = decode(point, row.frame);
      if (reading.quality === 'SIMULATED') {
        discovered.push({deviceId: row.deviceId, podId: row.podId, siteId: point.siteId,
          owner: point.owner, adapter: point.adapter, access: point.access, ...reading});
      } else {
        reason = reading.quality === 'UNAVAILABLE' ? 'MISSING_READING' : 'BAD_READING';
      }
    }
    if (reason) quarantine.push({row: i + 1, device: key, reason});
  }

  const missing = [...permissions.keys()].filter(key => !counts.has(key));
  return {source: 'offline-fixture', discovered, quarantine, missing};
}

function example(kind) {
  const meter = {deviceId: 'extra-meter-1', podId: 'L-03', point: 'grid_frequency', adapter: 'modbus'};
  const probe = {deviceId: 'greenhouse-probe-2', podId: 'XS-01', point: 'greenhouse_temperature', adapter: 'bacnet'};
  if (kind === 'approved') return [probe, meter];
  if (kind === 'observed') return [
    {...probe, frame: {property: 'present-value', value: 18.5}},
    {...probe, deviceId: 'visitor-probe', frame: {property: 'present-value', value: 19}}
  ];
  throw Error('Choose approved or observed.');
}

function readList(file) {
  const stat = fs.statSync(file);
  if (!stat.isFile() || stat.size > 2 * 1024 * 1024) throw Error('Use a regular JSON file up to 2 MiB.');
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    if (args.length !== 2) throw Error('Use: node runtime/sensor-inventory.js APPROVED.json OBSERVED.json, or --example approved|observed');
    const report = args[0] === '--example' ? example(args[1]) : inventory(readList(args[0]), readList(args[1]));
    console.log(JSON.stringify(report, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = {inventory};
