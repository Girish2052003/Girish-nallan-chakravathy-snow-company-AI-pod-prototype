'use strict';

// Public, read-only advisory input. This module has no reference to the fleet controller.
const SOURCE = 'https://api.vedur.is/volcanoes';
const { fixtureExposure } = require('../model/exposure');
const VERSION = '2026-06-04';
const STREAMS = ['vals', 'vona'];
const MAX_BYTES = 8 * 1024 * 1024;
const REPLAY_TIME = '2026-01-01T09:00:00.000Z';
const iso = milliseconds => new Date(milliseconds).toISOString();
const asMillis = clock => Number(clock());

// These events are invented. The different ground and aviation indicators are intentional.
const EXERCISE = {
  vals: [{ id: 1, volcano_code: 'DEMO', published_at: '2026-01-01T08:00:00Z',
    alert_level_info: { level: 2, code_is: 'DEMO', code_en: 'DEMO', description_is: 'DEMO', description_en: 'Exercise only' } }],
  vona: [{ id: 2, volcano_code: 'DEMO', published_at: '2026-01-01T08:30:00Z', notice_number: 1,
    aviation_color: { code: 'YELLOW', code_is: 'DEMO', description_is: 'DEMO', description_en: 'Exercise only' } }]
};

function normalizeRows(stream, rows, receivedAt, exercise) {
  if (!Array.isArray(rows) || rows.length > 20000) throw new Error('Unexpected notice list');
  const systems = new Map();
  const seenIds = new Map();
  for (const row of rows) {
    if (!row || !Number.isSafeInteger(row.id) || row.id < 0 ||
        typeof row.volcano_code !== 'string' || !/^[A-Za-z0-9_.-]{1,32}$/.test(row.volcano_code) ||
        typeof row.published_at !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/i.test(row.published_at)) {
      throw new Error('Invalid notice identity or issue time');
    }
    const issued = Date.parse(row.published_at);
    if (!Number.isFinite(issued) || issued > receivedAt + 300000) throw new Error('Invalid notice issue time');
    const item = { kind: stream.toUpperCase(), id: row.id, volcanoCode: row.volcano_code,
      publishedAt: iso(issued), exercise, sourceUrl: exercise ? null : SOURCE + '/' + stream + '/' + row.id };
    if (stream === 'vals') {
      const level = row.alert_level_info?.level;
      if (!Number.isInteger(level) || level < 0 || level > 3) throw new Error('Unrecognized VALS ground level');
      item.level = level;
    } else {
      const color = row.aviation_color?.code;
      if (!Number.isSafeInteger(row.notice_number) || row.notice_number < 0 ||
          !['GREEN', 'YELLOW', 'ORANGE', 'RED', 'GRAY'].includes(color)) {
        throw new Error('Unrecognized VONA notice or aviation color');
      }
      item.aviationColor = color;
      item.noticeNumber = row.notice_number;
    }
    const fingerprint = JSON.stringify(item);
    if (seenIds.has(item.id) && seenIds.get(item.id) !== fingerprint) throw new Error('Inconsistent notice ID');
    seenIds.set(item.id, fingerprint);
    const previous = systems.get(item.volcanoCode);
    if (!previous || previous.publishedAt < item.publishedAt) {
      systems.set(item.volcanoCode, item);
    } else if (previous.publishedAt === item.publishedAt) {
      if (previous.level !== item.level || previous.aviationColor !== item.aviationColor) {
        throw new Error('Conflicting notices at one issue time');
      }
      if (item.id > previous.id) systems.set(item.volcanoCode, item);
    }
  }
  return [...systems.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.volcanoCode.localeCompare(b.volcanoCode));
}

async function fetchRows(stream, fetchImpl, timeoutMs) {
  const response = await fetchImpl(SOURCE + '/' + stream, {
    method: 'GET', redirect: 'error', signal: AbortSignal.timeout(timeoutMs),
    headers: { Accept: 'application/json', 'x-vi-api-version': VERSION }
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error('Provider returned HTTP ' + response.status);
  }
  if (!response.body) throw new Error('Provider returned no body');
  if (Number(response.headers.get('content-length')) > MAX_BYTES) {
    await response.body.cancel();
    throw new Error('Provider body too large');
  }
  let bytes = 0;
  const chunks = [];
  for await (const chunk of response.body) {
    bytes += chunk.length;
    if (bytes > MAX_BYTES) throw new Error('Provider body too large');
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new Error('Provider returned invalid JSON'); }
}

function createHazardReader({ live = false, fetchImpl = globalThis.fetch, clock = Date.now,
    timeoutMs = 5000, staleAfterMs = 1800000, cooldownMs = 30000 } = {}) {
  const sources = Object.fromEntries(STREAMS.map(stream => [stream, {
    state: live ? 'unavailable' : 'replay', checkedAt: live ? null : REPLAY_TIME,
    lastSuccessAt: live ? null : REPLAY_TIME, error: null,
    notices: live ? [] : normalizeRows(stream, EXERCISE[stream], Date.parse(REPLAY_TIME), true)
  }]));
  let pending = null;
  let lastAttempt = null;
  let latestClock = -Infinity;

  function readClock() {
    const now = asMillis(clock);
    if (now > latestClock) latestClock = now;
    return now;
  }

  function snapshot() {
    const now = readClock();
    const streams = {};
    for (const name of STREAMS) {
      const source = sources[name];
      let state = source.state;
      const success = Date.parse(source.lastSuccessAt);
      if (state === 'ok' && (now - success >= staleAfterMs || now < latestClock)) state = 'stale';
      streams[name] = { state, checkedAt: source.checkedAt, lastSuccessAt: source.lastSuccessAt,
        count: source.notices.length, error: source.error };
    }
    const states = Object.values(streams).map(source => source.state);
    let status = 'replay';
    if (live) {
      if (states.every(state => state === 'ok')) status = 'ok';
      else if (states.includes('ok')) status = 'partial';
      else if (states.includes('stale')) status = 'stale';
      else status = 'unavailable';
    }
    const times = key => Object.values(streams).map(source => source[key]).filter(Boolean).sort().at(-1) || null;
    return {
      mode: live ? 'live' : 'fixture', status, checkedAt: times('checkedAt'), lastSuccessAt: times('lastSuccessAt'),
      attribution: live ? 'Icelandic Meteorological Office (Veðurstofa Íslands), CC BY 4.0' : 'SNOW NEXUS synthetic exercise',
      actionability: 'advisory-only', sourceUrl: SOURCE + '/', streams, exerciseExposure: fixtureExposure(),
      notices: STREAMS.flatMap(name => sources[name].notices.map(notice => ({ ...notice })))
    };
  }

  async function read(stream) {
    const entry = sources[stream];
    try {
      const rows = await fetchRows(stream, fetchImpl, timeoutMs);
      const now = readClock();
      if (now < latestClock) throw new Error('Local clock moved back during refresh');
      const notices = normalizeRows(stream, rows, now, false);
      if (!notices.length) throw new Error('No published records returned');
      const updated = new Map(notices.map(notice => [notice.volcanoCode, notice]));
      for (const old of entry.notices) {
        const latest = updated.get(old.volcanoCode);
        if (!latest || latest.publishedAt < old.publishedAt) throw new Error('Missing or older volcano history');
        if (latest.publishedAt === old.publishedAt &&
            (latest.level !== old.level || latest.aviationColor !== old.aviationColor)) {
          throw new Error('Conflicting revision requires review');
        }
      }
      entry.notices = notices;
      entry.lastSuccessAt = iso(now);
      entry.error = null;
      entry.state = 'ok';
    } catch (error) {
      entry.state = entry.notices.length ? 'stale' : 'unavailable';
      entry.error = String(error.message || 'Provider unavailable').slice(0, 180);
    }
    entry.checkedAt = iso(readClock());
  }

  function refresh() {
    if (!live) return Promise.resolve(snapshot());
    if (pending) return pending;
    const now = readClock();
    if (now < latestClock) return Promise.resolve(snapshot());
    if (lastAttempt !== null && now >= lastAttempt && now - lastAttempt < cooldownMs) return Promise.resolve(snapshot());
    lastAttempt = now;
    pending = Promise.all(STREAMS.map(read)).then(snapshot).finally(() => { pending = null; });
    return pending;
  }
  return { snapshot, refresh };
}

const fixtureSnapshot = () => createHazardReader().snapshot();
module.exports = { createHazardReader, fixtureSnapshot };

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 1 || args[0] !== '--live')) {
    console.error('Usage: node runtime/hazards.js [--live]');
    process.exitCode = 2;
  } else {
    createHazardReader({ live: args.includes('--live') }).refresh().then(snapshot => {
      console.log(JSON.stringify(snapshot, null, 2));
      if (snapshot.mode === 'live' && snapshot.status !== 'ok') process.exitCode = 1;
    });
  }
}
