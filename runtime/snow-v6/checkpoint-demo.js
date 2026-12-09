'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const {setTimeout: delay} = require('node:timers/promises');
const {create, step} = require('./model');
const {createLocalEdge, openCoordinator, fixtureIdentity} = require('./workload-bridge');
const {PROGRAM, seed, advance, signed, checkpointExecutor} = require('./checkpoint');

async function runCheckpointDemo({total = 257, split = 91, negativeChecks = false} = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'snow-checkpoint-demo-'));
  const scope = {transfer: crypto.randomUUID(), tenant: 'demo-tenant', job: 'J-CHECKPOINT',
    source: 'XS-01', destination: 'L-02'};
  const sites = [{pod: scope.source, profile: 'XS'}, {pod: scope.destination, profile: 'P40'}]
    .map(site => ({...site, tenant: scope.tenant, country: 'IS'}));
  const identities = sites.map(s => fixtureIdentity(s.pod));
  const settings = {filename: path.join(tmp, 'authority.sqlite'), sites, identities};
  let coordinator, capture, restore;
  const rejected = [];
  const privateExchange = packet => {
    const result = coordinator.privateCheckpoint(packet);
    if (packet.request.operation === 'capture') capture = packet; else restore = packet;
    return result;
  };
  const workers = [];
  async function result(worker, end) {
    for (let i = 0; i < 150; i++) {
      const cpu = worker.snapshot().worker.execution;
      if (cpu.lastError) throw Error(cpu.lastError);
      if (cpu.latest?.end === end) return cpu.latest;
      await delay(20);
    }
    throw Error('CHECKPOINT_WORKER_TIMEOUT');
  }
  try {
    coordinator = await openCoordinator(settings);
    const job = {id: scope.job, watts: 9000, portable: true, checkpoint: true};
    coordinator.registerJob({...job, originPod: scope.source, tenant: scope.tenant,
      allowedPods: sites.map(s => s.pod), allowedCountries: ['IS']});
    for (const [index, site] of sites.entries()) {
      const identity = identities[index];
      const worker = createLocalEdge({site, identity, model: step(create(site.profile, site.pod), {at: 0, kind: 'job', ...job}),
        executionFactory: ({boot}) => checkpointExecutor({scope, pod: site.pod, boot, privateKey: identity.privateKey,
          exchange: privateExchange, total, split})});
      worker.connect(coordinator.url); workers.push(worker);
    }
    const [source, target] = workers;
    await source.sync();
    const prefix = await result(source, split);
    await target.sync();
    if (negativeChecks) {
      function refuses(name, packet, reason) {
        assert.throws(() => coordinator.privateCheckpoint(packet), reason); rejected.push(name);
      }
      const q = capture.request, sourceKey = identities[0].privateKey, destKey = identities[1].privateKey;
      const forged = {...q, bytes: '00'.repeat(44)};
      refuses('altered signed payload', {...capture, request: forged}, /CHECKPOINT_SIGNATURE/);
      refuses('wrong signing identity', signed(q, destKey), /CHECKPOINT_SIGNATURE/);
      refuses('wrong tenant', signed({...q, tenant: 'other'}, sourceKey), /CHECKPOINT_JOB_POLICY/);
      refuses('wrong job', signed({...q, job: 'J-OTHER'}, sourceKey), /CHECKPOINT_JOB_POLICY/);
      refuses('unapproved destination', signed({...q, destination: 'UNKNOWN'}, sourceKey), /CHECKPOINT_JOB_POLICY/);
      refuses('wrong boot', signed({...q, boot: crypto.randomUUID()}, sourceKey), /FRESH_EDGE_SESSION/);
      refuses('wrong workset revision', signed({...q, revision: q.revision + 1}, sourceKey), /CHECKPOINT_CURRENT_OWNER/);
      refuses('wrong workset generation', signed({...q, generation: crypto.randomUUID()}, sourceKey), /CHECKPOINT_CURRENT_OWNER/);
      refuses('damaged application bytes', signed(forged, sourceKey), /CHECKPOINT_DIGEST/);
      refuses('invented future expiry', signed({...q, expiresAt: new Date(Date.parse(q.expiresAt) + 60000).toISOString()}, sourceKey),
        /CHECKPOINT_ISSUED_LEASE/);
      refuses('additional unsigned-semantics field', signed({...q, bypass: true}, sourceKey), /CHECKPOINT_FIELDS/);
      const conflict = Buffer.from(q.bytes, 'hex'); conflict[43] ^= 1;
      refuses('conflicting duplicate', signed({...q, bytes: conflict.toString('hex'),
        sha256: crypto.createHash('sha256').update(conflict).digest('hex')}, sourceKey), /CHECKPOINT_CONFLICT/);
      assert.equal(coordinator.privateCheckpoint(capture).duplicate, true);
      // A newer accepted grant can retain the same generation and revision.
      // Its source may stay eligible while a signed packet from the prior grant expires.
      const prior = capture;
      await delay(5);
      await source.sync();
      refuses('superseded same-revision lease', prior, /CHECKPOINT_ISSUED_LEASE/);
      await delay(Math.max(0, Date.parse(q.expiresAt) - Date.now() + 10));
      await source.sync();
      refuses('expired prior lease while source is fresh', prior, /CHECKPOINT_LEASE_EXPIRED/);
      const waiting = target.snapshot().worker;
      refuses('destination before release', signed({...scope, program: PROGRAM, pod: scope.destination,
        boot: target.boot, generation: waiting.generation, revision: waiting.revision, operation: 'restore', expiresAt: capture.request.expiresAt}, destKey),
        /CHECKPOINT_CURRENT_OWNER/);
    }
    source.setOnline(false);
    coordinator.requestMove(scope.job, scope.destination);
    await target.sync();
    assert.deepEqual(target.snapshot().worker.work, []);
    assert.deepEqual(coordinator.snapshot().reservations.find(r => r.pod === scope.source).jobs, [scope.job]);
    // A cold coordinator reads the actual checkpoint and owner reservation from
    // SQLite. No source was available to regenerate the prefix during recovery.
    await coordinator.close(); coordinator = await openCoordinator(settings);
    for (const w of workers) w.connect(coordinator.url);
    await target.sync(); assert.deepEqual(target.snapshot().worker.work, []);
    source.setOnline(true); await source.sync();
    assert.deepEqual(source.snapshot().worker.work, []);
    await target.sync();
    const suffix = await result(target, total);
    const baseline = advance(seed(scope.tenant, scope.job), 0, total).toString('hex');
    assert.equal(suffix.output, baseline);
    assert.deepEqual([prefix.first, prefix.end, prefix.operations, suffix.first, suffix.end, suffix.operations],
      [0, split, split, split, total, total - split]);
    assert.equal(prefix.checkpointSha256, suffix.checkpointSha256);
    assert.ok(suffix.sourceReleaseSequence > 0);
    if (negativeChecks) {
      const retry = coordinator.privateCheckpoint(restore);
      assert.equal(retry.sha256, prefix.checkpointSha256);
      assert.throws(() => coordinator.privateCheckpoint(capture), /CHECKPOINT_CURRENT_OWNER/);
      rejected.push('former owner after release');
      await target.sync();
      assert.equal(target.snapshot().worker.execution.completedJobs, 1, 'Same-grant retry must not run suffix twice');
    }
    return {program: PROGRAM, source: scope.source, destination: scope.destination, checkpointBytes: prefix.checkpointSize,
      checkpointSha256: prefix.checkpointSha256, sourceOperations: prefix.operations,
      targetStartIteration: suffix.first, targetOperations: suffix.operations, totalOperations: total,
      resumedDigest: suffix.output, uninterruptedDigest: baseline, sourceReleaseSequence: suffix.sourceReleaseSequence,
      coordinatorRestoredFromDisk: true, prematureDestinationBlocked: true, rejected, scope: 'SYNTHETIC_CPU_WORKER_THREADS'};
  } finally {
    await Promise.all(workers.map(w => w.close()));
    await coordinator?.close();
    fs.rmSync(tmp, {recursive: true, force: true});
  }
}

if (require.main === module) runCheckpointDemo().then(r => console.log(JSON.stringify(r, null, 2)))
  .catch(e => {console.error(e.message); process.exitCode = 1;});
module.exports = {runCheckpointDemo};
