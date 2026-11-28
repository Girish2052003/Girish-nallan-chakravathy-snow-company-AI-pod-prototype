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
