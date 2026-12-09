'use strict';

const assert = require('node:assert/strict');
const { existsSync } = require('node:fs');
const { resolve } = require('node:path');
const { test } = require('node:test');
const matrix = require('../docs/points.json');
const { DEFINITIONS, PODS, devicesFor } = require('../runtime/devices');
const { decode, readFixture } = require('../runtime/connectors');
const { createFrequencyBench } = require('../runtime/modbus');

test('each registered point is documented exactly once in its source profile, with matching units, owner and connector', () => {
  assert.deepEqual(matrix.profileColumns, ['point', 'unit', 'connector', 'owner']);
  assert.deepEqual(Object.keys(matrix.profiles).sort(), Object.keys(DEFINITIONS).sort());
  const seen = new Set();
  const usedConnectors = new Set();
  for (const [profile, rows] of Object.entries(matrix.profiles)) {
    const definitions = DEFINITIONS[profile];
    assert.deepEqual(rows.map(row => row[0]).sort(), definitions.map(def => def.quantity).sort(), profile);
    for (const [point, unit, connector, owner] of rows) {
      assert.ok(!seen.has(point), 'duplicated point ' + point);
      seen.add(point);
      const definition = definitions.find(def => def.quantity === point);
      const driver = matrix.connectors[connector];
      assert.ok(driver, 'missing connector for ' + point);
      usedConnectors.add(connector);
      assert.equal(driver.runtimeAdapter, definition.adapter, point);
      assert.equal(unit, definition.unit, point);
      assert.equal(owner, definition.owner, point);
    }
  }
  assert.deepEqual([...usedConnectors].sort(), Object.keys(matrix.connectors).sort());
  for (const pod of PODS) {
    const documented = [...matrix.profiles.shared, ...matrix.profiles[pod.kind]].map(row => row[0]).sort();
    assert.deepEqual(documented, devicesFor(pod.id).map(def => def.quantity).sort(), pod.id);
  }
});

test('connector evidence matches the normal distributed read path and its declared maturity', async t => {
  assert.equal(matrix.fieldVerified, false);
  const wire = [];
  for (const [profile, rows] of Object.entries(matrix.profiles)) {
    for (const [point, unit, connector] of rows) {
      const driver = matrix.connectors[connector];
      for (const file of [driver.evidence, driver.path]) assert.ok(existsSync(resolve(__dirname, '..', file)), file);
      assert.ok(driver.fieldInput && driver.benchAcceptance, connector);
      if (driver.maturity === 'loopback-wire') {
        wire.push({point, unit});
        continue;
      }
      assert.equal(driver.maturity, 'typed-fixture', point);
      const def = DEFINITIONS[profile].find(item => item.quantity === point);
      const reading = readFixture(def, def.fixtureValue, false);
      assert.deepEqual(reading, {quantity: point, unit, value: def.fixtureValue, quality: 'SIMULATED'});
      assert.equal(decode(def, {}).quality, 'INVALID');
      assert.equal(decode(def, null).quality, 'UNAVAILABLE');
    }
  }
  assert.deepEqual(wire, [{point: 'grid_frequency', unit: 'Hz'}]);
  const bench = await createFrequencyBench();
  t.after(() => bench.close());
  assert.deepEqual(await bench.read(), {quantity: wire[0].point, unit: wire[0].unit, value: 49.9, quality: 'SIMULATED'});
});

test('uncommissioned families identify a field owner, required input and a reproducible acceptance exercise', () => {
  const ids = new Set();
  for (const family of matrix.plannedFamilies) {
    assert.ok(!ids.has(family.id), family.id);
    ids.add(family.id);
    assert.ok(['conditional', 'partially-modeled', 'model-only'].includes(family.status), family.id);
    for (const field of ['applies', 'missing', 'owner', 'fieldInput', 'benchAcceptance']) {
      assert.ok(typeof family[field] === 'string' && family[field].trim(), family.id + ' ' + field);
    }
  }
  for (const id of ['electrical-metering', 'standby-power', 'compute-hardware', 'workload-runtime',
    'water-heat-interface', 'water-store', 'xs-air-path', 'farm-zones', 'farm-control',
    'weather-environment', 'local-volcano-indicators', 'connectivity-monitoring',
    'identity-physical-protection', 'serial-modbus']) assert.ok(ids.has(id), id);
});

test('offline discovery reads the seven known adapter frames and checks both pod profiles', () => {
  const { inventory } = require('../runtime/sensor-inventory');
  const cases = [
    ['XS-01', 'grid_frequency', 'modbus', {words: [499]}, 49.9],
    ['L-03', 'coolant_flow', 'opcua', {status: 'Good', value: {value: 20}}, 20],
    ['XS-01', 'greenhouse_temperature', 'bacnet', {property: 'present-value', value: 19}, 19],
    ['L-03', 'tank_energy', 'mqtt', {body: '{"value":20}'}, 20],
    ['XS-01', 'fan_rpm', 'snmp', {variable: {value: 1400}}, 1400],
    ['L-03', 'server_healthy', 'redfish', {Status: {Health: 'OK'}}, true],
    ['XS-01', 'gpu_temperature', 'dcgm', {status: 0, gauge: 55}, 55]
  ];
  const approved = cases.map(([podId, point, adapter], i) => ({podId, deviceId: 'added-' + i, point, adapter}));
  const observed = approved.map((row, i) => ({...row, frame: cases[i][3]}));
  const result = inventory(approved, observed);
  assert.deepEqual(result.discovered.map(r => [r.value, r.quality, r.access]),
    cases.map(c => [c[4], 'SIMULATED', 'read-only-fixture']));
  assert.deepEqual(result.quarantine, []);
  assert.deepEqual(result.missing, []);
  const moved = {...approved[0], podId: 'L-03'};
  const bound = inventory([...approved, moved], [...observed, {...moved, frame: {words: [505]}}]);
  assert.equal(bound.discovered.length, 8);
});

test('offline discovery quarantines conflicts, unknown sensors and bad readings, and applies approval changes on rerun', () => {
  const { inventory } = require('../runtime/sensor-inventory');
  const sensor = {podId: 'XS-01', deviceId: 'new-2', point: 'greenhouse_temperature', adapter: 'bacnet'};
  const frame = {property: 'present-value', value: 17};
  const known = {...sensor, frame};
  for (const [row, reason] of [
    [null, 'BAD_RECORD'], [{...known, approved: true}, 'BAD_RECORD'],
    [{...known, deviceId: 'stranger'}, 'NO_APPROVAL'], [{...known, podId: 'FARM'}, 'UNKNOWN_POD'],
    [{...known, point: 'tank_energy'}, 'UNKNOWN_POINT_FOR_POD'], [{...known, adapter: 'raw'}, 'WRONG_ADAPTER'],
    [{...known, point: 'outdoor_temperature'}, 'BINDING_CHANGED'],
    [{...known, frame: null}, 'MISSING_READING'], [{...known, frame: {property: 'present-value', value: '17'}}, 'BAD_READING']
  ]) {
    const result = inventory([sensor], [row]);
    assert.deepEqual(result.discovered, []);
    assert.equal(result.quarantine[0].reason, reason);
  }
  assert.deepEqual(inventory([sensor], [known, {...known}]).quarantine.map(x => x.reason),
    ['DUPLICATE_ID', 'DUPLICATE_ID']);
  assert.deepEqual(inventory([sensor], []).missing, ['XS-01/new-2']);
  assert.deepEqual(inventory([], [known]).discovered, []);
  assert.equal(inventory([sensor], [known]).discovered.length, 1);
  assert.throws(() => inventory([sensor, sensor], []), /DUPLICATE_ID/);
  assert.throws(() => inventory([{...sensor, adapter: 'unknown'}], []), /Approval row 1/);
  assert.throws(() => inventory([], {}), /list/);
});

test('a farm can edit the example files and see the new device through the CLI', t => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const {execFileSync, spawnSync} = require('node:child_process');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'snow-sensor-list-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const cli = path.resolve(__dirname, '../runtime/sensor-inventory.js');
  const run = (...args) => JSON.parse(execFileSync(process.execPath, [cli, ...args], {encoding: 'utf8'}));
  const approved = run('--example', 'approved');
  const seen = run('--example', 'observed');
  const a = path.join(dir, 'approved.json'), b = path.join(dir, 'seen.json');
  fs.writeFileSync(a, JSON.stringify(approved));
  fs.writeFileSync(b, JSON.stringify(seen));
  const initial = run(a, b);
  assert.equal(initial.discovered[0].value, 18.5);
  assert.equal(initial.quarantine[0].reason, 'NO_APPROVAL');
  assert.deepEqual(initial.missing, ['L-03/extra-meter-1']);
  approved.push({...approved[0], deviceId: 'visitor-probe'});
  fs.writeFileSync(a, JSON.stringify(approved));
  const changed = run(a, b);
  assert.deepEqual(changed.discovered.map(row => row.deviceId), ['greenhouse-probe-2', 'visitor-probe']);
  assert.deepEqual(changed.quarantine, []);
  fs.writeFileSync(a, '{');
  const invalid = spawnSync(process.execPath, [cli, a, b], {encoding: 'utf8'});
  assert.equal(invalid.status, 1);
  assert.equal(invalid.stdout, '');
});
