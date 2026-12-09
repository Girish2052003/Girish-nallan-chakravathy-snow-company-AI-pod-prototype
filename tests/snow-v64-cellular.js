'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {generateKeyPairSync} = require('node:crypto');
const {test} = require('node:test');
const {openEdge, startNoc} = require('../runtime/snow-v6/push-sync');

test('cellular pages bound new traffic while signed retries, alarm observations and queued history survive a path change', async () => {
  for (let limit = 1; limit <= 8; limit++) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'snow-cellular-'));
    const center = generateKeyPairSync('ed25519'), site = generateKeyPairSync('ed25519');
    const clock = () => 100000;
    let edge, noc;
    try {
      noc = await startNoc({filename: path.join(dir, 'noc.sqlite'), privateKey: center.privateKey, clock});
      const options = {filename: path.join(dir, 'edge.sqlite'), privateKey: site.privateKey,
        nocPublicKey: center.publicKey, nocUrl: noc.url, clock, cellularPageRecords: limit};
      for (const invalid of [0, -1, 9, 1.5, '2', null]) {
        assert.throws(() => openEdge({...options, cellularPageRecords: invalid}), /CELLULAR_PAGE_RECORDS/);
      }
      edge = openEdge(options);
      noc.addSource({pod: 'XS-01', profile: 'XS', origin: edge.origin, publicKey: site.publicKey});
      let at = 0;
      const apply = (kind = 'clock', fields = {}) => edge.apply({at: at++, kind, ...fields});
      for (let i = 0; i < 10; i++) apply();
      assert.equal((await edge.sync({dropAck: true})).acknowledged, false);
      const first = noc.snapshot('XS-01');
      assert.deepEqual(first.lastDelivery, {createdOn: 'FIBRE', carriedOn: 'FIBRE', records: 8});
      apply('wan', {fibre: false, cellular: true});
      for (let i = 0; i < 8; i++) apply();
      apply('ash', {active: true});
      edge.close(); edge = openEdge(options);
      const replay = await edge.sync();
      assert.deepEqual([replay.records, replay.path, replay.pageCreatedOn], [8, '4G', 'FIBRE']);
      assert.deepEqual(noc.snapshot('XS-01').saved, first.saved);
      const next = await edge.sync();
      assert.equal(next.pageCreatedOn, '4G'); assert.equal(next.records, limit);
      const partial = noc.snapshot('XS-01');
      assert.equal(partial.sequenceLag, next.remaining); assert(partial.sequenceLag > 0);
      assert.equal(partial.quality, 'CATCHING_UP');
      apply('wan', {fibre: false, cellular: false});
      assert.equal((await edge.sync()).reason, 'WAN_DOWN');
      assert(edge.snapshot().local.localAsh);
      apply('wan', {fibre: true, cellular: true});
      for (let i = 0; i < 8; i++) apply();
      const restored = await edge.sync();
      assert.deepEqual([restored.records, restored.path, restored.pageCreatedOn], [8, 'FIBRE', 'FIBRE']);
      while (edge.snapshot().queued) { assert((await edge.sync()).acknowledged); }
      const final = noc.snapshot('XS-01');
      assert.equal(final.sequenceLag, 0); assert.equal(final.quality, 'FIXTURE');
      assert(final.snapshot.localAsh);
      assert.deepEqual(final.saved.map(r => r.seq), Array.from({length: final.head}, (_, i) => i + 1));
      assert.equal(edge.snapshot().outboxEvictions, 0);
    } finally { edge?.close(); await noc?.close(); fs.rmSync(dir, {recursive: true, force: true}); }
  }
});
