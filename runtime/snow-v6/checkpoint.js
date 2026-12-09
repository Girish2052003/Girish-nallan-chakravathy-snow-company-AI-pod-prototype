'use strict';

const crypto = require('node:crypto');
const {Worker, parentPort, workerData} = require('node:worker_threads');

const PROGRAM = 'snow-synthetic-hash-chain-1';
const digest = value => crypto.createHash('sha256').update(value).digest();
function need(condition, reason) { if (!condition) throw Error(reason); }
function seed(tenant, job) { return digest(JSON.stringify([PROGRAM, tenant, job])); }
function advance(state, first, end) {
  let value = Buffer.from(state);
  const index = Buffer.alloc(4);
  for (let step = first; step < end; step++) {
    index.writeUInt32BE(step);
    value = crypto.createHash('sha256').update(value).update(index).digest();
  }
  return value;
}
function encode(total, cursor, state) {
  const b = Buffer.alloc(44);
  b.write('SNC1'); b.writeUInt32BE(total, 4); b.writeUInt32BE(cursor, 8);
  Buffer.from(state).copy(b, 12);
  return b;
}
function decode(hex, sha256) {
  need(typeof hex === 'string' && /^[a-f0-9]{88}$/.test(hex), 'CHECKPOINT_LENGTH');
  const bytes = Buffer.from(hex, 'hex');
  need(digest(bytes).toString('hex') === sha256, 'CHECKPOINT_DIGEST');
  need(bytes.toString('ascii', 0, 4) === 'SNC1', 'CHECKPOINT_FORMAT');
  const total = bytes.readUInt32BE(4), cursor = bytes.readUInt32BE(8);
  need(total >= 2 && total <= 4096 && cursor > 0 && cursor < total, 'CHECKPOINT_BOUNDS');
  return {total, cursor, state: bytes.subarray(12)};
}
function leaseLimit(db, q, offer, now = Date.now()) {
  need(Number.isSafeInteger(now) && now >= 0, 'CHECKPOINT_CLOCK');
  const previous = db.prepare('SELECT high_water FROM bridge_checkpoint_clock WHERE id=1').get()?.high_water;
  need(previous === undefined || now >= previous, 'CHECKPOINT_CLOCK');
  db.prepare('INSERT INTO bridge_checkpoint_clock VALUES(1,?) ON CONFLICT(id) DO UPDATE SET high_water=MAX(high_water,excluded.high_water)').run(now);
  const expiry = Date.parse(q.expiresAt);
  need(Number.isSafeInteger(expiry) && expiry > now, 'CHECKPOINT_LEASE_EXPIRED');
  need(expiry - now <= 5000 && offer && q.expiresAt === offer.expiresAt, 'CHECKPOINT_ISSUED_LEASE');
  need(offer?.generation === q.generation && offer.revision === q.revision && offer.boot === q.boot &&
    Array.isArray(offer.work) && offer.work.includes(q.job), 'CHECKPOINT_ISSUED_LEASE');
}
const signBytes = request => Buffer.from(JSON.stringify(['SNOW_PRIVATE_CHECKPOINT_1', request]));
function signed(request, privateKey) {
  return {request, signature: crypto.sign(null, signBytes(request), privateKey).toString('base64')};
}

// Only the private compute fixture calls this store. The authenticated OT routes
// carry none of the application state. All decisions share the dispatcher's
// SQLite connection and execute synchronously with its ownership transitions.
function checkpointExchange(db, authorize, publicKey) {
  db.exec(`CREATE TABLE IF NOT EXISTS bridge_checkpoints(
    id TEXT PRIMARY KEY, source_request TEXT NOT NULL, signature TEXT NOT NULL,
    captured_seq INTEGER NOT NULL, claimant TEXT
  ) STRICT;
  CREATE TABLE IF NOT EXISTS bridge_checkpoint_clock(
    id INTEGER PRIMARY KEY CHECK(id=1), high_water INTEGER NOT NULL CHECK(high_water>=0)
  ) STRICT`);
  const select = db.prepare('SELECT * FROM bridge_checkpoints WHERE id=?');
  const firstRelease = db.prepare(`SELECT seq FROM bridge_audit WHERE seq>? AND kind='STOP_OR_WORK_READBACK_ACCEPTED'
    AND json_extract(body,'$.pod')=? AND json_extract(body,'$.generation')=? AND json_extract(body,'$.revision')>?
    AND NOT EXISTS (SELECT 1 FROM json_each(body,'$.applied') WHERE value=?)
    ORDER BY seq LIMIT 1`);
  const firstOffer = db.prepare(`SELECT body FROM bridge_audit WHERE seq>? AND kind='WORKSET_OFFER'
    AND EXISTS (SELECT 1 FROM json_each(body,'$.work') WHERE value=?) ORDER BY seq LIMIT 1`);
  return ({request: q, signature}) => {
    need(q && (q.operation === 'capture' || q.operation === 'restore') && typeof q.pod === 'string' &&
      typeof q.transfer === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(q.transfer) &&
      q.program === PROGRAM && q.source !== q.destination &&
      (q.operation === 'capture' ? q.pod === q.source : q.pod === q.destination), 'CHECKPOINT_SCOPE');
    const fields = ['transfer','program','tenant','job','source','destination','operation','pod','boot','generation','revision','expiresAt'];
    if (q.operation === 'capture') fields.push('bytes','sha256');
    need(Object.keys(q).length === fields.length && fields.every(field => Object.hasOwn(q, field)), 'CHECKPOINT_FIELDS');
    const key = publicKey(q.pod);
    const bytes = signBytes(q);
    need(key && bytes.length <= 2048 && typeof signature === 'string' && /^[A-Za-z0-9+/]{86}==$/.test(signature) &&
      crypto.verify(null, bytes, key, Buffer.from(signature, 'base64')), 'CHECKPOINT_SIGNATURE');
    authorize(q);
    const existing = select.get(q.transfer);
    if (q.operation === 'capture') {
      decode(q.bytes, q.sha256);
      if (existing) {
        need(existing.source_request === JSON.stringify(q) && existing.signature === signature, 'CHECKPOINT_CONFLICT');
        return {captured: true, duplicate: true};
      }
      need(db.prepare('SELECT COUNT(*) AS n FROM bridge_checkpoints').get().n < 128, 'CHECKPOINT_LIMIT');
      const seq = db.prepare('SELECT MAX(seq) AS seq FROM bridge_audit').get().seq;
      db.prepare('INSERT INTO bridge_checkpoints VALUES(?,?,?,?,NULL)').run(q.transfer, JSON.stringify(q), signature, seq);
      return {captured: true, duplicate: false};
    }
    need(existing, 'CHECKPOINT_MISSING');
    const source = JSON.parse(existing.source_request);
    for (const field of ['transfer','program','tenant','job','source','destination']) {
      need(source[field] === q[field], 'CHECKPOINT_TRANSFER_SCOPE');
    }
    need(crypto.verify(null, signBytes(source), publicKey(source.pod), Buffer.from(existing.signature, 'base64')),
      'CHECKPOINT_STORED_SIGNATURE');
    decode(source.bytes, source.sha256);
    const released = firstRelease.get(existing.captured_seq, source.pod, source.generation, source.revision, q.job);
    const granted = released && firstOffer.get(released.seq, q.job);
    const first = granted && JSON.parse(granted.body);
    need(first && first.pod === q.pod && first.generation === q.generation && first.revision === q.revision,
      'CHECKPOINT_RELEASE_OR_GRANT');
    const claimant = JSON.stringify([q.pod, q.boot, q.generation, q.revision]);
    need(existing.claimant === null || existing.claimant === claimant, 'CHECKPOINT_ALREADY_CLAIMED');
    db.prepare('UPDATE bridge_checkpoints SET claimant=? WHERE id=?').run(claimant, q.transfer);
    return {bytes: source.bytes, sha256: source.sha256, releasedAtSequence: released.seq, sourceSignature: existing.signature};
  };
}

if (workerData?.task === PROGRAM && parentPort) {
  const {first, end, state} = workerData;
  parentPort.postMessage({first, end, operations: end - first, state: advance(state, first, end).toString('hex')});
}

// One synthetic job, with a durable barrier at the selected source iteration.
// The normal worker invokes start only after an accepted, current lease and
// awaits stop before sending any subsequent replacement-workset readback.
function checkpointExecutor({scope, pod, boot, privateKey, exchange, total, split}) {
  need(pod === scope.source || pod === scope.destination, 'CHECKPOINT_EXECUTOR_SITE');
  need(Number.isSafeInteger(split) && Number.isSafeInteger(total) && split > 0 && split < total && total <= 4096, 'CHECKPOINT_BOUNDS');
  let current = null, stopping = Promise.resolve(), terminating = 0, latest = null, lastError = null, lease = null;
  let completedJobs = 0;
  function stop() {
    const thread = current;
    current = null; lease = null;
    if (thread) {
      terminating++;
      const ending = thread.terminate().finally(() => { terminating--; });
      stopping = Promise.all([stopping, ending]).then(() => {});
    }
    return stopping;
  }
  function start({podId, generation, revision, jobs, leaseUntil, expiresAt}) {
    need(!current && !terminating && !lease && podId === pod && performance.now() < leaseUntil, 'CHECKPOINT_LEASE');
    if (!jobs.length) return;
    need(jobs.length === 1 && jobs[0] === scope.job, 'CHECKPOINT_EXECUTOR_JOB');
    lease = {podId, generation, revision, expiresAt, jobs: [...jobs]};
    if (latest?.generation === generation && latest?.revision === revision) return;
    const base = {...scope, pod, boot, generation, revision, expiresAt, program: PROGRAM};
    let first = 0, end = split, state = seed(scope.tenant, scope.job), receipt = null;
    if (pod === scope.destination) {
      receipt = exchange(signed({...base, operation: 'restore'}, privateKey));
      const recovered = decode(receipt.bytes, receipt.sha256);
      need(recovered.total === total && recovered.cursor === split, 'CHECKPOINT_EXECUTOR_PARAMETERS');
      first = recovered.cursor; end = total; state = recovered.state;
    }
    const thread = new Worker(__filename, {workerData: {task: PROGRAM, first, end, state},
      resourceLimits: {maxOldGenerationSizeMb: 32}});
    current = thread;
    thread.on('message', value => {
      if (current !== thread || performance.now() >= leaseUntil) return;
      try {
        need(value.first === first && value.end === end && value.operations === end - first &&
          typeof value.state === 'string' && /^[a-f0-9]{64}$/.test(value.state), 'CHECKPOINT_CPU_RESULT');
        if (pod === scope.source) {
          const b = encode(total, split, Buffer.from(value.state, 'hex'));
          receipt = {bytes: b.toString('hex'), sha256: digest(b).toString('hex')};
          exchange(signed({...base, operation: 'capture', ...receipt}, privateKey));
        }
        latest = {generation, revision, first, end, operations: value.operations,
          output: value.state, checkpointSha256: receipt.sha256, checkpointSize: receipt.bytes.length / 2,
          sourceReleaseSequence: receipt.releasedAtSequence ?? null};
        if (end === total) completedJobs++;
      } catch (error) { lastError = error.message; }
    });
    thread.on('error', error => { if (current === thread) lastError = error.message; });
    thread.on('exit', () => { if (current === thread) current = null; });
  }
  return {start, stop, snapshot: () => ({mode: PROGRAM, activeLease: lease && structuredClone(lease),
    running: !!current, terminationPending: terminating > 0, latest: latest && {...latest}, completedJobs, lastError})};
}

module.exports = {PROGRAM, seed, advance, encode, decode, signed, leaseLimit, checkpointExchange, checkpointExecutor};
