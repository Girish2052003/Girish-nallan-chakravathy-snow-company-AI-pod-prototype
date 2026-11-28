'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createNetwork, createFleetNetwork } = require('../model/network');
const pods = [
  { id: 'A', region: 'N', links: [true, true] },
  { id: 'B', region: 'N', links: [true, true] },
  { id: 'C', region: 'E', links: [true, true] }
];

test('a feasibility probe consumes zero capacity; committed shared capacity is exclusive across pods', () => {
  const net = createFleetNetwork(pods, { linkCaps: { 'uplink-core': 10 } });
  assert.equal(net.canReserve('A', 8).ok, true);
  assert.equal(net.snapshot().reservations.length, 0);
  const one = net.reserve('A', 8, { reservationId: 'j1' });
  assert.equal(one.pathId, 'A-A');
  one.linkDebits[0].rateMbps = 0;
  assert.equal(net.reserve('B', 4).ok, false);
  assert.equal(net.reserve('B', 2, { reservationId: 'j2' }).ok, true);
  assert.equal(net.reserve('C', 1).ok, false);
  assert.equal(net.reserve('B', 1, { reservationId: 'j2' }).ok, false);
  const snap = net.snapshot();
  assert.equal(snap.links.find(l => l.id === 'uplink-core').availableMbps, 0);
  assert.equal(snap.links.find(l => l.id === 'A-access-A').reservedMbps, 8);
  assert.equal(snap.reservations.length, 2);
});

test('prefers an intact alternate corridor before queuing; impact on a shared risk group can isolate both paths', () => {
  const alt = createFleetNetwork(pods, { blockedRiskGroups: ['N-corridor-A-ground'] });
  assert.equal(alt.reserve('A', 10).pathId, 'A-B');
  assert.equal(alt.reserve('B', 10).pathId, 'B-B');
  assert.equal(alt.reserve('C', 10).pathId, 'C-A');
  const works = createFleetNetwork(pods, { blockedRiskGroups: ['north-common-works'] });
  assert.equal(works.reserve('A', 1).ok, false);
  assert.equal(works.reserve('B', 1).ok, false);
  assert.equal(works.reserve('C', 1).ok, true);
  const lastMile = createFleetNetwork([{ ...pods[0], links: [false, true] }]);
  assert.equal(lastMile.reserve('A', 651).ok, false);
  assert.equal(lastMile.reserve('A', 650).pathId, 'A-B');
});

test('saturated primary chooses a viable whole alternate; two undersized paths cannot be combined', () => {
  const net = createFleetNetwork(pods, { linkCaps: { 'A-access-A': 5, 'A-access-B': 8 } });
  assert.equal(net.reserve('A', 10).ok, false);
  assert.equal(net.reserve('A', 6).pathId, 'A-B');
  assert.equal(net.reserve('A', 5).pathId, 'A-A');
  assert.equal(net.reserve('A', 3).ok, false);
});

test('checkpoint feasibility includes MiB to Mbit conversion, deadline, live traffic and both access legs', () => {
  const net = createFleetNetwork(pods, { linkCaps: { 'uplink-core': 20, 'A-access-A': 1, 'A-access-B': 4 } });
  const quick = { sourcePodId: 'A', checkpointMiB: 1, maxTransferSeconds: 1 };
  assert.equal(net.reserve('C', 1, quick).ok, false);
  const grant = net.reserve('C', 1, { ...quick, maxTransferSeconds: 4 });
  assert.equal(grant.sourcePathId, 'A-B');
  assert.equal(grant.pathId, 'C-A');
  assert.equal(grant.checkpointMbps, 2.097152);
  assert.equal(grant.rateMbps, 3.097152);
  const snap = net.snapshot();
  const used = id => snap.links.find(l => l.id === id).reservedMbps;
  assert.equal(used('A-access-B'), 2.097152);
  assert.equal(used('C-access-A'), 3.097152);
  assert.equal(used('uplink-core'), 3.097152);
  assert.equal(net.reserve('C', 1, { sourcePodId: 'A', checkpointMiB: 100 }).ok, false);
  assert.equal(net.reserve('C', 0).ok, false);
  assert.equal(net.reserve('C', 0, { checkpointMiB: 1, maxTransferSeconds: 10 }).ok, true);
});

test('partition retains original path through physical capacity loss and reduced aggregate quota', () => {
  const healthy = createFleetNetwork(pods);
  const previous = healthy.reserve('A', 10, { reservationId: 'held-A' });
  const cut = createFleetNetwork([{ ...pods[0], links: [false, false] }, ...pods.slice(1)], {
    heldReservations: [previous], linkCaps: { 'uplink-core': 5 }
  });
  assert.equal(cut.reserve('B', 1).ok, false);
  const snap = cut.snapshot();
  assert.equal(snap.reservations[0].held, true);
  assert.equal(snap.reservations[0].pathId, previous.pathId);
  assert.equal(snap.links.find(l => l.id === 'A-access-A').reservedMbps, 10);
  assert.equal(snap.links.find(l => l.id === 'A-access-A').availableMbps, 0);
  assert.equal(snap.links.find(l => l.id === 'uplink-core').overcommittedMbps, 5);
  assert.equal(snap.unreconciledHold, false);
  const unknown = createFleetNetwork(pods, { heldReservations: [{ podId: 'A', pathId: 'lost-path', rateMbps: 10 }] });
  assert.equal(unknown.snapshot().unreconciledHold, true);
  assert.equal(unknown.canReserve('C', 1).ok, false);
});

test('validates route topology and denies invalid demand, endpoints and infeasible transfers', () => {
  assert.throws(() => createNetwork({ links: [], paths: [{ id: 'A-A', podId: 'A', linkIds: ['missing'] }] }));
  assert.throws(() => createFleetNetwork(pods, { linkCaps: { mystery: 6 } }));
  assert.throws(() => createFleetNetwork(pods, { linkCaps: { 'uplink-core': -6 } }));
  const zero = createFleetNetwork(pods, { linkCaps: { 'uplink-core': 0 } });
  assert.equal(zero.reserve('A', 0, { checkpointMiB: 1, maxTransferSeconds: 90 }).ok, false);
  for (const [target, rate, options] of [['A', NaN], ['A', -1], ['missing', 5], ['A', 1, { checkpointMiB: -1 }],
    ['A', 0, { checkpointMiB: 1, maxTransferSeconds: 0 }], ['A', 1, { sourcePodId: 'B' }]]) {
    assert.equal(zero.reserve(target, rate, options).ok, false);
  }
  assert.equal(zero.snapshot().reservations.length, 0);
});
