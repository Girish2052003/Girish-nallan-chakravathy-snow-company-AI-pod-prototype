'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {DatabaseSync} = require('node:sqlite');
const {PROGRAM, encode, decode, seed, advance, signed, checkpointExchange, leaseLimit} = require('../runtime/snow-v6/checkpoint');
const {runCheckpointDemo} = require('../runtime/snow-v6/checkpoint-demo');
const hash = b => crypto.createHash('sha256').update(b).digest('hex');

function reference(tenant, job, total) {
  let hex = hash(JSON.stringify([PROGRAM, tenant, job]));
  for (let index = 0; index < total; index++) {
    hex = hash(Buffer.from(hex + index.toString(16).padStart(8, '0'), 'hex'));
  }
  return hex;
}
// Exercise the store independently of bridge approval, which has its own live
// worker integration below. Faults here are local SQLite transaction failures.
function storeFaults() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'snow-checkpoint-fault-'));
  const filename = path.join(tmp, 'journal.db');
  let db = new DatabaseSync(filename);
  const keys = {XS: crypto.generateKeyPairSync('ed25519'), P40: crypto.generateKeyPairSync('ed25519')};
  const vault = () => checkpointExchange(db, () => {}, pod => keys[pod]?.publicKey);
  const data = encode(17, 7, Buffer.alloc(32, 13));
  const common = {tenant:'fixture', job:'J-WORK', transfer:crypto.randomUUID(), program:PROGRAM, source:'XS', destination:'P40'};
  const capture = {...common, pod:'XS', boot:'s', generation:'source-generation', revision:1, operation:'capture',
    expiresAt: new Date(5000).toISOString(), bytes:data.toString('hex'), sha256:hash(data)};
  const restore = {...common, pod:'P40', boot:'d', generation:'destination-generation', revision:1, operation:'restore',
    expiresAt:new Date(5200).toISOString()};
  try {
    db.exec('CREATE TABLE bridge_audit(seq INTEGER PRIMARY KEY, kind TEXT, body TEXT)');
    const record = (kind, body) => db.prepare('INSERT INTO bridge_audit(kind,body) VALUES(?,?)').run(kind, JSON.stringify(body));
    record('WORKSET_OFFER', {pod:'XS',work:['J-WORK'],generation:capture.generation,revision:1,boot:'s',expiresAt:capture.expiresAt});
    let exchange = vault();
    const from = signed(capture, keys.XS.privateKey), to = signed(restore, keys.P40.privateKey);
    db.exec("CREATE TEMP TRIGGER fail_capture BEFORE INSERT ON bridge_checkpoints BEGIN SELECT RAISE(ABORT,'storage-full'); END");
    assert.throws(() => exchange(from), /storage-full/);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM bridge_checkpoints').get().n, 0);
    db.exec('DROP TRIGGER fail_capture');
    assert.equal(exchange(from).duplicate, false);
    assert.throws(() => exchange(to), /CHECKPOINT_RELEASE_OR_GRANT/);
    record('STOP_OR_WORK_READBACK_ACCEPTED', {pod:'XS',generation:capture.generation,revision:2,applied:[]});
    assert.throws(() => exchange(to), /CHECKPOINT_RELEASE_OR_GRANT/);
    record('WORKSET_OFFER', {pod:'P40',generation:restore.generation,revision:1,work:['J-WORK']});
    const raw = db.prepare('SELECT source_request FROM bridge_checkpoints').get().source_request;
    const write = json => db.prepare('UPDATE bridge_checkpoints SET source_request=?').run(json);
    write(JSON.stringify({...JSON.parse(raw), bytes:'00'.repeat(44)}));
    assert.throws(() => exchange(to), /CHECKPOINT_STORED_SIGNATURE/);
    write(raw);
    db.exec("CREATE TEMP TRIGGER fail_claim BEFORE UPDATE ON bridge_checkpoints BEGIN SELECT RAISE(ABORT,'write-fault'); END");
    assert.throws(() => exchange(to), /write-fault/);
    assert.equal(db.prepare('SELECT claimant FROM bridge_checkpoints').get().claimant, null);
    db.exec('DROP TRIGGER fail_claim');
    assert.equal(exchange(to).sha256, capture.sha256);
    const offer = {generation:capture.generation, revision:1, boot:'s', expiresAt:capture.expiresAt, work:['J-WORK']};
    leaseLimit(db, capture, offer, 4999);
    assert.throws(() => leaseLimit(db, capture, offer, 5000), /CHECKPOINT_LEASE_EXPIRED/);
    db.close(); db = new DatabaseSync(filename); exchange = vault();
    assert.throws(() => leaseLimit(db, capture, offer, 4999), /CHECKPOINT_CLOCK/);
    assert.equal(exchange(to).bytes, capture.bytes, 'Same-grant retry after restart must preserve exact bytes');
    assert.throws(() => exchange(signed({...restore,boot:'other-boot'},keys.P40.privateKey)), /CHECKPOINT_ALREADY_CLAIMED/);
  } finally {db.close(); fs.rmSync(tmp, {recursive:true,force:true});}
}

async function main() {
  storeFaults();
  let splits = 0;
  for (let n = 2; n <= 24; n++) for (let i = 1; i < n; i++) {
    const prefix = advance(seed('t', 'J-X'), 0, i);
    const b = encode(n, i, prefix);
    const c = decode(b.toString('hex'), hash(b));
    assert.equal(advance(c.state, c.cursor, n).toString('hex'), reference('t', 'J-X', n));
    splits++;
  }
  for (const [total, cursor] of [[1,0],[17,0],[17,17],[17,18],[4097,5]]) {
    const bytes = encode(total, cursor, Buffer.alloc(32));
    assert.throws(() => decode(bytes.toString('hex'), hash(bytes)), /CHECKPOINT_BOUNDS/);
  }
  const b = encode(2, 1, Buffer.alloc(32)); b[0] = 0;
  assert.throws(() => decode(b.toString('hex'), hash(b)), /CHECKPOINT_FORMAT/);
  assert.throws(() => decode('ff', hash(b)), /CHECKPOINT_LENGTH/);
  const proof = await runCheckpointDemo({total: 257, split: 91, negativeChecks: true});
  assert.equal(proof.resumedDigest, reference('demo-tenant', 'J-CHECKPOINT', 257));
  assert.equal(proof.rejected.length, 16);
  for (const split of [1,16]) {
    const edge = await runCheckpointDemo({total:17, split});
    assert.equal(edge.resumedDigest, reference('demo-tenant', 'J-CHECKPOINT', 17));
    assert.equal(edge.targetOperations, 17-split);
  }
  console.log(JSON.stringify({boundedSplits:splits, ...proof}));
  console.log('PASS signed durable CPU checkpoint with actual source/destination worker threads, coordinator restart, 16 denied authority/integrity cases, format/bounds rejections, SQLite capture/claim aborts and retries, stored-signature corruption, exact lease expiry and durable rollback denial.');
}
main().catch(e => {console.error(e);process.exitCode=1;});
