'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createHazardReader, fixtureSnapshot } = require('../runtime/hazards');

const issuedAt = '2025-11-01T10:00:00Z';
const received = Date.parse('2026-11-01T10:00:00Z');
const ground = (level, more = {}) => ({ id: 11, volcano_code: 'ASK', published_at: issuedAt,
  alert_level_info: { level, code_is: 'fixture', code_en: 'fixture', description_is: 'fixture', description_en: 'fixture' }, ...more });
const aviation = (code, more = {}) => ({ id: 12, volcano_code: 'ASK', published_at: issuedAt, notice_number: 4,
  aviation_color: { code, code_is: 'fixture', description_is: 'fixture', description_en: 'fixture' }, ...more });
function makeReader(data, options = {}) {
  return createHazardReader({ live: true, cooldownMs: 0, clock: () => received,
    fetchImpl: async url => Response.json(data[url.split('/').pop()]), ...options });
}

test('default deterministic replay performs no requests and its state is isolated', async () => {
  let requests = 0;
  const reader = createHazardReader({ fetchImpl() { requests++; } });
  const snap = await reader.refresh();
  assert.equal(requests, 0);
  assert.deepEqual(snap, fixtureSnapshot());
  assert.equal(snap.status, 'replay');
  assert.equal(snap.actionability, 'advisory-only');
  assert.ok(snap.notices.every(n => n.exercise && n.sourceUrl === null));
  snap.notices[0].level = 3;
  assert.equal(reader.snapshot().notices[0].level, 2);
});

test('live starts unknown; fixed versioned GETs normalize the most recently issued notices per channel and system', async () => {
  const calls = [];
  const data = { vals: [ground(0), ground(3, { id: 8, published_at: '2025-10-31T16:00:00Z' }),
    ground(2, { id: 10, volcano_code: 'KAT' })], vona: [aviation('RED'), aviation('RED')] };
  const reader = makeReader(data, { fetchImpl: async (url, options) => {
    calls.push([url, options.method, options.redirect, options.headers['x-vi-api-version']]);
    return Response.json(data[url.split('/').pop()]);
  } });
  assert.equal(reader.snapshot().status, 'unavailable');
  assert.deepEqual(reader.snapshot().notices, []);
  const snap = await reader.refresh();
  assert.deepEqual(calls, [
    ['https://api.vedur.is/volcanoes/vals', 'GET', 'error', '2026-06-04'],
    ['https://api.vedur.is/volcanoes/vona', 'GET', 'error', '2026-06-04']
  ]);
  assert.equal(snap.status, 'ok');
  assert.equal(snap.streams.vals.count, 2);
  assert.equal(snap.streams.vona.count, 1);
  assert.equal(snap.notices.find(n => n.volcanoCode === 'ASK' && n.kind === 'VALS').level, 0);
  assert.equal(snap.notices.find(n => n.kind === 'VONA').aviationColor, 'RED');
  assert.ok(snap.notices.every(n => !n.exercise && n.sourceUrl.startsWith('https://api.vedur.is/volcanoes/')));
  assert.ok(Date.parse(snap.lastSuccessAt) > Date.parse(snap.notices[0].publishedAt));
});

test('failed, empty, malformed or conflicting refresh retains last evidence and marks affected streams', async () => {
  const data = { vals: [ground(3)], vona: [aviation('GRAY')] };
  const reader = makeReader(data);
  assert.equal((await reader.refresh()).status, 'ok');
  for (const invalid of [[], { entries: [] }, [ground(8)], [ground(2)], [ground(3), ground(0)],
    [ground(0, { id: 25 }), ground(3, { id: 26 })], [ground(3, { published_at: '2025-10-31T12:00:00Z' })],
    [ground(2, { published_at: '2099-01-01T00:00:00Z' })]]) {
    data.vals = invalid;
    const snap = await reader.refresh();
    assert.equal(snap.status, 'partial');
    assert.equal(snap.streams.vals.state, 'stale');
    assert.ok(snap.streams.vals.error);
    assert.equal(snap.notices.find(n => n.kind === 'VALS').level, 3);
  }
  data.vona = [aviation('UNRECOGNIZED')];
  assert.equal((await reader.refresh()).status, 'stale');
  data.vals = [ground(0, { id: 20, published_at: '2026-08-01T12:00:00Z' })];
  data.vona = [aviation('GREEN', { id: 21, published_at: '2026-09-01T12:00:00+00:00' })];
  const clearedFeed = await reader.refresh();
  assert.equal(clearedFeed.status, 'ok');
  assert.equal(clearedFeed.actionability, 'advisory-only');
});

test('cache freshness is measured from successful retrieval; time passage or clock reversal marks stale', async () => {
  let now = received;
  const reader = makeReader({ vals: [ground(2)], vona: [aviation('GREEN')] }, { clock: () => now, staleAfterMs: 100 });
  await reader.refresh();
  now += 99;
  assert.equal(reader.snapshot().status, 'ok');
  now += 1;
  assert.equal(reader.snapshot().status, 'stale');
  now = received + 50;
  assert.equal(reader.snapshot().status, 'stale');
  now = received - 1;
  assert.equal(reader.snapshot().status, 'stale');
  assert.equal(reader.snapshot().notices.length, 2);
  const reversed = await reader.refresh();
  assert.equal(reversed.status, 'stale');
  assert.equal(Date.parse(reversed.lastSuccessAt), received);
  now = received + 101;
  assert.equal((await reader.refresh()).status, 'ok');
});

test('initial errors and oversized replies are unknown with no synthetic fallback', async () => {
  for (const response of [
    () => new Response('not found', { status: 404 }),
    () => new Response('bad JSON'),
    () => new Response('[]', { headers: { 'content-length': '999999999' } }),
    () => new Response(Buffer.alloc(8 * 1024 * 1024 + 1)),
    () => { throw new Error('fixture offline'); }
  ]) {
    const snap = await makeReader({}, { fetchImpl: response }).refresh();
    assert.equal(snap.mode, 'live');
    assert.equal(snap.status, 'unavailable');
    assert.equal(snap.lastSuccessAt, null);
    assert.equal(snap.notices.length, 0);
    assert.ok(snap.streams.vals.error && snap.streams.vona.error);
  }
});

test('simultaneous calls share a single request per product and manual refresh honors cooldown', async () => {
  let now = received;
  let calls = 0;
  const reader = makeReader({}, { clock: () => now, cooldownMs: 30000, fetchImpl: async url => {
    calls++;
    return Response.json(url.endsWith('/vals') ? [ground(0)] : [aviation('GRAY')]);
  } });
  await Promise.all([reader.refresh(), reader.refresh(), reader.refresh()]);
  assert.equal(calls, 2);
  now += 29999;
  await reader.refresh();
  assert.equal(calls, 2);
  now += 1;
  await reader.refresh();
  assert.equal(calls, 4);
});
