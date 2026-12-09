'use strict';

const assert = require('node:assert/strict');
const {setTimeout: delay} = require('node:timers/promises');

const xs = 'XS-01';
const p40 = 'P40-02';
const movable = 'J-KUBE-MOVE';
const pinned = 'J-KUBE-PIN';

function reservations(noc, pod) {
  const entry = noc.workload.reservations.find(row => row.pod === pod);
  assert.ok(entry, 'No recorded reservation for ' + pod);
  return [...entry.jobs].sort();
}

function checkHeld(noc, destination, moveSeq) {
  assert.equal(noc.sources[xs].quality, 'STALE_OBSERVATION');
  assert.equal(noc.sources[p40].quality, 'FIXTURE');
  assert.deepEqual(reservations(noc, xs), [movable, pinned]);
  assert.deepEqual(reservations(noc, p40), []);
  const events = noc.workload.events;
  assert.ok(events.some(e => e.seq === moveSeq && e.kind === 'DESIRED_MOVE_ONLY'));
  assert.ok(!events.some(e => e.seq >= moveSeq && e.kind === 'WORKSET_OFFER' &&
    e.body.pod === p40 && e.body.work.includes(movable)), 'Destination received a premature grant');
  const cpu = destination.workload.worker.execution;
  assert.equal(cpu.completedJobs, 0);
  assert.deepEqual(cpu.activeLease?.jobs ?? [], []);
}

function checkTransfer(noc, destination, moveSeq) {
  const events = noc.workload.events.filter(e => e.seq >= moveSeq);
  assert.equal(events[0]?.seq, moveSeq, 'Audit window lost the requested transfer');
  const stop = events.find(e => e.kind === 'STOP_OR_WORK_READBACK_ACCEPTED' &&
    e.body.pod === xs && e.body.outcome === 'APPLIED' && !e.body.duplicate &&
    e.body.applied.includes(pinned) && !e.body.applied.includes(movable));
  const offer = events.find(e => e.kind === 'WORKSET_OFFER' &&
    e.body.pod === p40 && e.body.work.includes(movable));
  assert.ok(stop && offer && stop.seq < offer.seq, 'Expected source stop before first destination grant');
  assert.deepEqual(reservations(noc, xs), [pinned]);
  assert.deepEqual(reservations(noc, p40), [movable]);
  const receipt = destination.workload.worker.execution.latest.results.find(r => r.job === movable);
  assert.ok(receipt?.digest, 'A real destination CPU result is required');
  return {sourceReadbackSequence: stop.seq, destinationOfferSequence: offer.seq, digest: receipt.digest};
}

// The adapters operate actual gateway processes or an actual isolated cluster.
// Each reported outcome requires evidence from both sides of the boundary.
async function exercise(io) {
  async function until(role, predicate, label) {
    const deadline = Date.now() + io.timeoutMs;
    let lastError;
    while (Date.now() < deadline) {
      try {
        const s = await io.read(role);
        if (s.healthy && predicate(s)) return s;
      } catch (error) { lastError = error; }
      await delay(io.pollMs);
    }
    throw Error('Timed out waiting for ' + label + (lastError ? ' (' + lastError.message + ')' : ''));
  }
  const initial = await until('xs', s => s.workload.worker.execution.latest?.results.some(r => r.job === movable),
    'XS CPU receipt');
  const sourceReceipt = initial.workload.worker.execution.latest.results.find(r => r.job === movable);
  await io.startDestination();
  await until('noc', s => s.sources[p40].quality === 'FIXTURE' && s.workload.reservations.some(r => r.pod === p40),
    'second site attested and reporting');
  let resumed = false;
  await io.suspend();
  try {
    const started = Date.now();
    const before = await until('noc', s => s.sources[xs].quality === 'STALE_OBSERVATION' &&
      s.sources[p40].quality === 'FIXTURE', 'stale XS and reachable P40');
    const moveId = await io.move();
    const desired = await until('noc', s => s.lastCommand?.id === moveId && s.lastCommand.ok &&
      s.workload.events.some(e => e.kind === 'DESIRED_MOVE_ONLY' && e.body.id === movable && e.body.to === p40),
      'durable desired transfer');
    const moveSeq = desired.workload.events.find(e => e.kind === 'DESIRED_MOVE_ONLY' && e.body.id === movable).seq;
    const steady = await until('noc', s => s.sources[p40].cursor > desired.sources[p40].cursor &&
      Date.now() - started > 5500, 'live destination past the five-second fixture lease while XS is unavailable');
    assert.equal(steady.sources[xs].cursor, before.sources[xs].cursor);
    checkHeld(steady, await io.read('p40'), moveSeq);
    await io.resume();
    resumed = true;
    const destination = await until('p40', s => s.workload.worker.execution.latest?.results.some(r => r.job === movable),
      'real destination CPU receipt after XS returns');
    const moved = await until('noc', s => s.sources[xs].quality === 'FIXTURE' &&
      reservations(s, p40).includes(movable) && !reservations(s, xs).includes(movable), 'NOC ownership transfer');
    const transfer = checkTransfer(moved, destination, moveSeq);
    assert.equal(transfer.digest, sourceReceipt.digest, 'Portable synthetic CPU result changed across nodes');
    const restored = await io.read('xs');
    assert.equal(restored.processBoot, initial.processBoot, 'An original live owner must acknowledge its release');
    assert.equal(restored.reporting.origin, initial.reporting.origin);
    assert.ok(moved.sources[xs].cursor > steady.sources[xs].cursor);
    // Cold boot is a separate fault. A new boot may resume reporting from disk,
    // but it has no authority over a reservation belonging to its predecessor.
    await io.coldBoot();
    const replaced = await until('xs', s => s.processBoot !== initial.processBoot &&
      s.reporting.cursor > restored.reporting.cursor && s.lastWorkloadError === 'OBSERVATION_REJECTED_409',
      'new boot reporting with old workload ownership fenced');
    assert.equal(replaced.reporting.origin, initial.reporting.origin);
    assert.equal(replaced.workload.worker.execution.activeLease, null);
    assert.equal(replaced.workload.worker.execution.completedJobs, 0);
    const final = await io.read('noc');
    assert.deepEqual(reservations(final, xs), [pinned]);
    assert.deepEqual(reservations(final, p40), [movable]);
    return {sourceOrigin: replaced.reporting.origin, oldProcessBoot: initial.processBoot,
      newProcessBoot: replaced.processBoot, sourceCursorDuringLoss: steady.sources[xs].cursor,
      sourceCursorAfterReconnection: moved.sources[xs].cursor, destinationCursorAtMove: desired.sources[p40].cursor,
      destinationCursorWhileHeld: steady.sources[p40].cursor, desiredMoveSequence: moveSeq, ...transfer,
      coldBootDenial: replaced.lastWorkloadError, finalReservations: final.workload.reservations};
  } finally { if (!resumed) await io.resume(); }
}

module.exports = {exercise, checkHeld, checkTransfer};
