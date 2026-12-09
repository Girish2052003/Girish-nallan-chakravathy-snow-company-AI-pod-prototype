'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {execFile} = require('node:child_process');
const {promisify} = require('node:util');
const pins = require('./snow-v64-editor-reference-pins.json');
const {create, step, snapshot} = require('../runtime/snow-v6/model');
const {TAGS} = require('../runtime/snow-v6/manual-sensors');
const origin = 'https://power.snowpod.eu/';
const virtualOrigin = 'http://127.0.0.1:18099/';
const curl = promisify(execFile);

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

async function readPublicModule(file, expected, revalidate) {
  const url = new URL(file,origin);
  const args = ['--proto','=https','--silent','--show-error','--compressed','--header','Accept-Encoding: identity',
    '--connect-timeout','10','--max-time','30','--retry','1','--write-out','%{stderr}SNOW-META:%{json}\n%{header_json}'];
  if (revalidate) {
    url.searchParams.set('nexus-sha256',expected);
    args.push('--header','Cache-Control: no-cache');
  }
  const {stdout,stderr} = await curl('curl',[...args,url.toString()],{encoding:'buffer',maxBuffer:2_000_000});
  const metadata = stderr.toString().split('SNOW-META:').at(-1);
  const split = metadata.indexOf('\n');
  const status = JSON.parse(metadata.slice(0,split));
  const headers = JSON.parse(metadata.slice(split+1));
  return {bytes:stdout,status:status.http_code,contentType:status.content_type ?? null,etag:headers.etag?.[0] ?? null};
}

// Finish inventory collection even when a remote representation changes. All
// returned bytes have to satisfy their original pins before the browser opens.
async function loadPublicSources(manifest, read = readPublicModule) {
  const results = [];
  const files = Object.entries(manifest);
  for (let offset=0;offset<files.length;offset+=4) {
    const batch = await Promise.all(files.slice(offset,offset+4).map(async ([file,expected]) => {
      const attempts = [];
      for (const revalidate of [false,true]) {
        const mode = revalidate ? 'versioned-revalidation' : 'normal';
        try {
          const response = await read(file,expected,revalidate);
          const digest = sha256(response.bytes);
          attempts.push({mode,status:response.status,bytes:response.bytes.length,sha256:digest,
            type:response.contentType?.slice(0,160) ?? null,etag:response.etag?.slice(0,160) ?? null});
          if (response.status===200 && digest===expected) return {file,expected,attempts,bytes:response.bytes};
        } catch (error) {
          // Command failures may include the response; retain only the code.
          attempts.push({mode,error:String(error.code || error.name).slice(0,64)});
        }
      }
      return {file,expected,attempts};
    }));
    results.push(...batch);
  }
  if (results.some(item=>!item.bytes)) {
    const inventory = results.map(({file,expected,attempts,bytes})=>({file,expected,matched:Boolean(bytes),attempts}));
    throw Error('Unreviewed source or unavailable public module. No modules admitted.\n'+
      inventory.map(row=>JSON.stringify(row)).join('\n'));
  }
  return new Map(results.map(item=>[item.file,item.bytes]));
}

async function loadSources(directory) {
  if (!directory) return loadPublicSources(pins);
  const sources = new Map();
  for (const [file,digest] of Object.entries(pins)) {
    const bytes = await fs.readFile(path.join(directory,file));
    assert.equal(sha256(bytes),digest,'Unreviewed source: '+file);
    sources.set(file,bytes);
  }
  return sources;
}

function installFrameCapture() {
  globalThis.captureReferenceFrame = function frame(devices, profile, atSeconds, omitted) {
    return {schema: 'snow.public-editor-observations/1', profile, atSeconds, parts: devices.map(p => {
        const readings = Object.create(null);
        function omit(key, reason) { omitted.push({id:p.id, path:key, reason}); }
        function collect(key, value, ancestors) {
          if (value === null || typeof value === 'boolean' || Number.isFinite(value) ||
              typeof value === 'string' && value.length <= 160) {
            readings[key] = value;
            return;
          }
          if (!value || typeof value !== 'object') { omit(key, 'NO_FINITE_BOUNDED_SCALAR'); return; }
          if (ancestors.has(value)) { omit(key, 'CYCLIC_REFERENCE'); return; }
          if (!(Array.isArray(value) || [null,Object.prototype].includes(Object.getPrototypeOf(value)))) {
            omit(key, 'NON_DATA_OBJECT'); return;
          }
          if (ancestors.size > 8) { omit(key, 'DEPTH_LIMIT'); return; }
          const entries = Object.entries(value);
          if (!entries.length) { omit(key, 'EMPTY_CONTAINER'); return; }
          ancestors.add(value);
          for (const [member, child] of entries) {
            const next = key ? key+'.'+member : member;
            if (next.length > 128 || !/^[a-zA-Z0-9_-]+$/.test(member) ||
                ['__proto__','prototype','constructor'].includes(member)) omit(next, 'UNSUPPORTED_PATH');
            else collect(next, child, ancestors);
          }
          ancestors.delete(value);
        }
        collect('',p.rt,new Set());
        return {id: p.id, kind: p.kind, tag: p.tagName, readings};
      })};
  };
}

async function runInEditor(sources, task, args, requireFullInventory = false) {
  const {chromium} = require('playwright');
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--disable-dev-shm-usage']});
  try {
    const context = await browser.newContext({serviceWorkers: 'block'});
    const blocked = new Set(), loaded = new Set();
    await context.route('**/*', route => {
      const request = route.request();
      const url = new URL(request.url());
      const file = url.pathname.slice(1);
      if (request.method() !== 'GET' || url.origin + '/' !== virtualOrigin ||
          url.search || (file && !sources.has(file))) {
        blocked.add(url.origin + '/' + file);
        return route.abort();
      }
      if (!file) return route.fulfill({contentType: 'text/html', body: '<!doctype html><title>Reference</title>',
        headers: {'Content-Security-Policy': "default-src 'none'; script-src 'self'; connect-src 'none'"}});
      loaded.add(file);
      return route.fulfill({contentType: 'text/javascript', body: sources.get(file)});
    });
    const page = await context.newPage();
    await page.addInitScript(installFrameCapture);
    await page.goto(virtualOrigin);

    let timer;
    let result;
    try {
      result = await Promise.race([
        page.evaluate(task, args),
        new Promise((_, reject) => { timer = setTimeout(() => reject(Error('EDITOR_RUN_TIME_LIMIT')), 120000); })
      ]);
    } finally { clearTimeout(timer); }

    assert.deepEqual([...blocked], []);
    if (requireFullInventory) assert.deepEqual([...loaded].sort(), [...sources.keys()].sort());
    return {browser: browser.version(), browserExternalRequests: 0, ...result};
  } finally { await browser.close(); }
}

async function referenceBoards() {
      const {buildXSPod, buildXSBambahus, build40ftPod} = await import('./pod/layouts.js');
      const {resetWorld, WORLD, solvePod} = await import('./pod/solver.js');
      const {CATALOG} = await import('./pod/catalog.js');
      const catalog = Object.fromEntries(Object.entries(CATALOG).map(([kind, spec]) =>
        [kind, {ports: spec.pins.map(p => [p.n, p.t])}]));
      const cases = {};
      for (const [profile, build] of Object.entries({XS:buildXSPod, XS_BAMBAHUS:buildXSBambahus, P40:build40ftPod})) {
        resetWorld();
        WORLD.weather = 'mild';
        // Match the editor's per-prefix ID allocation so the output can be
        // joined to a separately exported reference circuit by part ID.
        const counters = new Map();
        const {parts, wires} = build(prefix => {
          const value = (counters.get(prefix) || 0) + 1;
          counters.set(prefix, value);
          return prefix + value;
        });
        const devices = parts.filter(p => p.type === 'POD');
        const byId = new Map(devices.map(d => [d.id, d]));
        function port(endpoint) {
          const d = byId.get(endpoint.comp.id);
          // Some editor circuits expand per-instance pins beyond catalog defaults.
          if (!d || !d.pins.some(p => p.name === endpoint.pin)) throw Error('Dangling reference wire');
          return [d.id, endpoint.pin];
        }
        const inventory = {parts: devices.map(p => ({id: p.id, tag: p.tagName, kind: p.kind,
          ports: p.pins.map(v => v.name)})),
          graphicObjects: parts.filter(p => p.type !== 'POD').map(p => [p.id, p.type]),
          wires: wires.map(w => [w.id, ...port(w.from), ...port(w.to)])};
        for (const server of devices.filter(p => ['B200','B200L'].includes(p.kind))) server.s.mode = 'train';
        function advance(seconds) {
          let r;
          for (let i=0; i<seconds; i++) r = solvePod(parts, wires, 1);
          return {elapsedS: WORLD.simTime, controllers: r.bms, feeds: r.busways.map(b => b.live),
            ash: WORLD.bms.ash, unit: 'PUBLIC_EDITOR_MODEL', pm10UgM3: r.env.pm,
            runningServers: r.servers.filter(s => s.powered && !s.trip && !s.held).length,
            servers: r.servers.map(s => [s.tag, s.cap ?? null, s.held, s.trip ?? null]),
            liquid: r.liquid ? {lostLitres:r.liquid.lost, lowLevel:r.liquid.lowLevel,
              leaks:r.liquid.leaks.map(x=>({rack:x.rack,watched:x.watched,isolated:x.isolated})),
              rackFlow:r.liquid.loops.map(l=>l.flow), farmKW:r.liquid.farm[0]?.q ?? null,
              cduFlows:r.liquid.loops.flatMap(l=>l.cdus.map(c=>[c.tag,c.q,c.live])),
              blockedRackServers: r.servers.filter(s=>s.noFlow).map(s=>s.tag)} : null,
            greenhouse: r.bh ? {kind: 'AIR', fan: r.bh.ef, deliveredKW: r.bh.q, flowM3h: r.bh.qAir}
              : r.liquid ? {kind:'WATER', deliveredKW:r.liquid.farm[0]?.gh?.delivered ?? null} : null};
        }
        const omitted = [];
        const baseline = advance(10);
        const baselineFrame = globalThis.captureReferenceFrame(devices, profile === 'P40' ? 'P40' : 'XS', WORLD.simTime, omitted);
        const model = tag => {
          const part = devices.find(p => p.tagName === tag);
          if (!part) throw Error('Missing fixture part ' + tag);
          CATALOG[part.kind].click(part);
        };
        model('FIBRE');
        const fibreCut = advance(1);
        model('FIBRE');
        const fibreRestored = advance(1);
        model('Q-A');
        const singleFeed = advance(12);
        model('Q-A');
        const result = {inventory, baselineFrame, baselineFrameOmissions: omitted, baseline, fibreCut, fibreRestored, singleFeed};
        if (profile === 'XS') {
          WORLD.weather = 'ash';
          result.ashSamples = [];
          function ashCapture(seconds) {
            const response = advance(seconds);
            const readings = devices.filter(p => p.kind === 'SENSOR').map(p =>
              [p.s.point, p.rt.online === true ? p.rt.val : null]);
            result.ashSamples.push({at: WORLD.simTime, readings, editorAsh: response.ash});
            return response;
          }
          ashCapture(1);
          for (let i=0; i<9; i++) ashCapture(30);
          result.ashBefore = ashCapture(28);
          result.ashAfter = ashCapture(3);
        }
        if (profile === 'XS_BAMBAHUS') {
          model('BAMBAHÚS');
          result.extractorOff = advance(2);
        }
        if (profile === 'P40') {
          model('CDU-01');
          result.farmCduLost = advance(2);
          model('CDU-01');
          model('LD-01');
          result.leakAfterMinute = advance(60);
          for (const p of devices.filter(p => p.kind === 'B200L' && p.tagName.startsWith('R4-S'))) p.s.mode = 'off';
          model('R4-CDM');
          result.rackIsolated = advance(2);
          model('LD-01');
          model('R4-CDM');
          model('CDU-01');
          model('CDU-02');
          result.bothCdusLost = advance(12);
        }
        cases[profile] = result;
      }
      return {catalog, cases};
}

function editorRun(sources) { return runInEditor(sources, referenceBoards, null, true); }

function compare(result) {
  for (const [variant, r] of Object.entries(result.cases)) {
    const profile = variant === 'P40' ? 'P40' : 'XS';
    let nexus = create(profile);
    const baseline = snapshot(nexus);
    assert.equal(r.baseline.controllers.noc, 'fibre');
    assert.equal(baseline.transport, 'FIBRE');
    assert.equal(r.baseline.runningServers, baseline.running);
    assert.equal(r.baseline.feeds.filter(Boolean).length, baseline.intactFeeds);
    assert.equal(new Set(r.inventory.parts.map(p=>p.id)).size, r.inventory.parts.length);
    assert.equal(new Set(r.inventory.wires.map(w=>w[0])).size, r.inventory.wires.length);
    nexus = step(nexus,{at:1,kind:'wan',fibre:false,cellular:true});
    assert.equal(r.fibreCut.controllers.noc,'4G backup');
    assert.equal(snapshot(nexus).transport,'4G');
    nexus = step(nexus,{at:2,kind:'wan',fibre:true,cellular:true});
    assert.equal(r.fibreRestored.controllers.noc,'fibre');
    assert.equal(snapshot(nexus).transport,'FIBRE');
    nexus = step(nexus,{at:3,kind:'feeds',count:1});
    nexus = step(nexus,{at:15,kind:'clock'});
    const single = snapshot(nexus);
    assert.equal(r.singleFeed.feeds.filter(Boolean).length, single.intactFeeds);
    assert.equal(r.singleFeed.controllers.cap ?? null, profile === 'XS' ? 11.7 : null);
    assert(r.singleFeed.servers.every(s => s[1] === (profile === 'XS' ? 11.7 : null)));
    assert(single.servers.every(s => s.capW === (profile === 'XS' ? 11700 : null)));
    if (variant === 'XS') {
      assert(!r.ashBefore.ash && r.ashAfter.ash);
      // Submit actual upstream XS readings through the normal, config-bound
      // gateway event. No ash bit from Snow is copied into Nexus's decision.
      let receiving = create('XS');
      for (const sample of r.ashSamples) {
        assert.deepEqual(sample.readings.map(x => x[0]).sort(), Object.keys(TAGS).sort());
        const readings = sample.readings.map(([tag, value]) => ({tag, value, unit: TAGS[tag].unit}));
        receiving = step(receiving,{kind:'sensor-frame',at:sample.at,observedAt:sample.at,
          quality:'SIMULATED',configVersion:receiving.config.version,
          configHash:receiving.config.hash,readings});
        const received = snapshot(receiving);
        assert.equal(received.localAsh, sample.editorAsh);
        assert(received.manualSensors.readings.every(p => p.known && p.captureConfiguration));
      }
      assert.equal(r.ashAfter.runningServers,0);
      assert.equal(snapshot(receiving).running,0);
    }
    if (variant === 'XS_BAMBAHUS') {
      assert(r.baseline.greenhouse?.kind === 'AIR' && r.baseline.greenhouse.deliveredKW > 0);
      assert.equal(r.extractorOff.greenhouse.deliveredKW,0);
      assert.equal(r.extractorOff.greenhouse.flowM3h,0);
      assert.equal(r.extractorOff.runningServers,r.baseline.runningServers);
    }
    if (variant === 'P40') {
      assert(r.baseline.greenhouse?.kind === 'WATER' && r.baseline.greenhouse.deliveredKW > 0);
      assert.equal(r.farmCduLost.greenhouse.deliveredKW,0);
      assert(r.farmCduLost.liquid.rackFlow.every(Boolean));
      assert(r.farmCduLost.liquid.cduFlows.find(x=>x[0]==='CDU-02')[1] > 0);
      assert(Math.abs(r.leakAfterMinute.liquid.lostLitres - 3) < 1e-6);
      assert(r.leakAfterMinute.liquid.leaks.some(l => l.watched && !l.isolated));
      assert(r.rackIsolated.liquid.leaks.some(l => l.rack==='R4' && l.isolated));
      assert(r.rackIsolated.liquid.lostLitres <= r.leakAfterMinute.liquid.lostLitres);
      assert(r.bothCdusLost.liquid.rackFlow.every(v=>!v));
      assert(r.bothCdusLost.servers.some(s=>s[3]));
    }
  }
}

async function main() {
  const args = process.argv.slice(2);
  const frameOption = args.indexOf('--frames-dir');
  let frameDirectory;
  if (frameOption >= 0) {
    if (frameOption !== args.length-2 || !args[frameOption+1]) throw Error('Missing frame output directory');
    frameDirectory = args[frameOption+1];
    args.splice(frameOption, 2);
  }
  if (!args.length || args.length > 2) throw Error('Use: node scripts/snow-v64-editor-reference.js NEW_OUTPUT.json [PINNED_MODULE_DIRECTORY] [--frames-dir NEW_DIRECTORY]');
  const sources = await loadSources(args[1]);
  const result = await editorRun(sources);
  compare(result);
  if (frameDirectory) await fs.mkdir(frameDirectory);
  for (const [variant, sample] of Object.entries(result.cases)) {
    const bytes = JSON.stringify(sample.baselineFrame) + '\n';
    const name = variant.toLowerCase().replaceAll('_','-') + '.json';
    if (frameDirectory) await fs.writeFile(path.join(frameDirectory,name),bytes,{flag:'wx'});
    sample.baselineFrameDigest = {file:name,sha256:createHash('sha256').update(bytes).digest('hex')};
    delete sample.baselineFrame;
  }
  const output = {schema:'snow.public-editor-comparison-1',sourceOrigin:origin,sourceSha256:pins,
    scope:'Independent runs of the published educational solver in Chromium. Only the stated observations are compared to Nexus.',
    fieldAccepted:false, physicalWrites:0, comparators:['active servers','intact feeds','fibre/4G/fibre',
      'XS one-feed cap','P40 one-feed exception','XS synthetic local ash hold'],
    ...result};
  await fs.writeFile(args[0], JSON.stringify(output)+'\n',{flag:'wx'});
  console.log('PASS pinned public editor vs Nexus; browser '+result.browser+', '+sources.size+' exact modules, '+
    Object.keys(result.catalog).length+' catalogue kinds, no external browser requests');
  for (const [k,v] of Object.entries(result.cases)) console.log(k, v.inventory.parts.length+' devices', v.inventory.wires.length+' wires');
}
module.exports = {loadPublicSources, loadSources, runInEditor, editorRun, compare, pins};
if (require.main === module) main().catch(e=>{console.error(e);process.exitCode=1;});
