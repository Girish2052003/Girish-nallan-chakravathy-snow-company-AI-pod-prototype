'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { fixtureExposure, intersectsFootprint } = require('../model/exposure');
const { createHazardReader } = require('../runtime/hazards');
const square = [[0, 0], [6, 0], [6, 6], [0, 6]];

test('points on an edge or vertex count; a collinear point outside the edge does not', () => {
  for (const ring of [square, [...square].reverse(), [...square, [0, 0]]]) {
    for (const p of [[3, 3], [0, 0], [3, 0], [0, 6]]) assert.equal(intersectsFootprint(ring, p), true);
    for (const p of [[-1, 0], [7, 3], [2, 7]]) assert.equal(intersectsFootprint(ring, p), false);
  }
});

test('route crossing with both ends outside, tangency, boundary overlap and a disconnected route', () => {
  for (const line of [[[-1, 3], [8, 3]], [[-3, -1], [0, 0]], [[-2, 6], [8, 6]], [[1, 1], [1, 5]]]) {
    assert.ok(intersectsFootprint(square, line));
  }
  assert.equal(intersectsFootprint(square, [[-3, 2], [-1, 7], [7, 7]]), false);
  assert.equal(intersectsFootprint(square, [[-6, 0], [-1, 0]]), false);
});

test('concave footprints preserve indentations and invalid geometries reject evaluation', () => {
  const l = [[0, 0], [6, 0], [6, 2], [2, 2], [2, 6], [0, 6]];
  assert.equal(intersectsFootprint(l, [4, 4]), false);
  assert.equal(intersectsFootprint(l, [1, 4]), true);
  assert.equal(intersectsFootprint(l, [4, 1]), true);
  for (const ring of [[], [[0, 0], [0, 0], [4, 4]], [[0, 0], [2, 2], [4, 4]],
    [[0, 0], [3, 3], [0, 3], [3, 0]], [[0, 0], [5, 0], [2, 0], [2, 2]], [[0, 0], [2.2, 0], [2, 2]]]) {
    assert.throws(() => intersectsFootprint(ring, [1, 1]));
  }
  assert.throws(() => intersectsFootprint(square, [Infinity, 1]));
  assert.throws(() => intersectsFootprint(square, [[1, 1]]));
  assert.throws(() => fixtureExposure('unconfirmed'));
});

test('volcanic fixture distinguishes one direct site, shared feeder, one of two fibre paths and a road', () => {
  const report = fixtureExposure('volcano');
  assert.equal(report.exercise, true);
  assert.deepEqual(report.directlyExposedPodIds, ['XS-04']);
  assert.deepEqual(report.affectedPodIds, ['L-05', 'XS-04']);
  assert.deepEqual(report.holdPodIds, report.affectedPodIds);
  assert.deepEqual(report.degradedNetworkPodIds, report.affectedPodIds);
  assert.deepEqual(report.accessRestrictedPodIds, report.affectedPodIds);
  assert.deepEqual(report.intersectedAssets.map(asset => asset.id), ['XS-04', 'SW-ACCESS', 'S1', 'SW-FIBRE-A']);
  assert.ok(report.impacts.find(i => i.podId === 'L-05').reasons.every(reason => reason.kind !== 'site'));
});

test('road-only fixture restricts technician access while power, compute and fibre remain available', () => {
  const report = fixtureExposure('road');
  assert.deepEqual(report.intersectedAssets, [{ id: 'SW-ACCESS', kind: 'road' }]);
  assert.deepEqual(report.accessRestrictedPodIds, ['L-05', 'XS-04']);
  assert.deepEqual(report.holdPodIds, []);
  assert.deepEqual(report.directlyExposedPodIds, []);
  assert.deepEqual(report.degradedNetworkPodIds, []);
});

test('live source outage leaves the independent labelled exercise preview unchanged and live notices unknown', async () => {
  const reader = createHazardReader({ live: true, fetchImpl: async () => { throw Error('test offline'); } });
  const result = await reader.refresh();
  assert.equal(result.status, 'unavailable');
  assert.deepEqual(result.notices, []);
  assert.deepEqual(result.exerciseExposure, fixtureExposure('volcano'));
  assert.equal(result.actionability, 'advisory-only');
  result.exerciseExposure.footprint[0][0] = 999;
  assert.deepEqual(reader.snapshot().exerciseExposure, fixtureExposure('volcano'));
});
