'use strict';

// node scripts/verify-snow-v64-public-model.js [--module-dir DIRECTORY]
// With Playwright Chromium installed, replay all published reference evidence.
// Public source stays in memory. Only the initial HTTPS module reads use the network.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {loadSources,runInEditor,editorRun,compare,pins} = require('./snow-v64-editor-reference');
const {electricalExamples} = require('./snow-v64-electrical-reference');
const {xsServiceReference} = require('./snow-v64-xs-service-reference');
const native = require('../tests/snow-v64-native-replay');
const base = path.resolve(__dirname,'../evidence/snow-v64');
const json = async filename => JSON.parse(await fs.readFile(filename,'utf8'));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const version = /^\d+\.\d+\.\d+\.\d+$/;

// All object keys, array order, strings, nulls, booleans and integer-to-integer
// comparisons are exact. Only finite floating point readbacks have a tolerance.
function equivalent(expected,actual,locator) {
  if (expected === actual) return;
  if (typeof expected === 'number' && typeof actual === 'number') {
    const tolerance = Math.max(1e-8,Math.abs(expected)*1e-10);
    assert(Number.isFinite(expected) && Number.isFinite(actual) &&
      !(Number.isInteger(expected) && Number.isInteger(actual)) && Math.abs(expected-actual)<=tolerance,
      locator+' expected '+expected+'; captured '+actual);
    return;
  }
  assert(expected !== null && actual !== null && typeof expected === 'object' && typeof actual === 'object' &&
    Array.isArray(expected) === Array.isArray(actual),locator+' differs');
  assert.deepEqual(Object.keys(actual).sort(),Object.keys(expected).sort(),locator+' keys');
  for (const key of Object.keys(expected)) equivalent(expected[key],actual[key],locator+'.'+key);
}

function browserResult(saved,current) {
  assert.match(saved.browser,version);
  assert.match(current.browser,version);
  assert.equal(current.browserExternalRequests,0);
  assert.equal(saved.browserExternalRequests,0);
  const {browser: previous, ...want} = saved;
  const {browser: present, ...got} = current;
  return [want,got];
}

async function checkCore(sources) {
  const stored = await json(path.join(base,'editor-reference.json'));
  assert.deepEqual(stored.sourceSha256,pins);
  assert.equal(stored.physicalWrites,0);
  assert.equal(stored.fieldAccepted,false);
  const result = await editorRun(sources);
  compare(result);
  const saved = {browser:stored.browser,browserExternalRequests:stored.browserExternalRequests,
    catalog:stored.catalog,cases:stored.cases};
  for (const [variant,scenario] of Object.entries(saved.cases)) {
    const {file,sha256} = scenario.baselineFrameDigest;
    const fileName = variant.toLowerCase().replaceAll('_','-')+'.json';
    assert.equal(file,fileName);
    const bytes = await fs.readFile(path.join(base,'editor-frames',fileName));
    assert.equal(sha(bytes),sha256,'stored frame digest '+variant);
    delete scenario.baselineFrameDigest;
    scenario.baselineFrame = JSON.parse(bytes);
  }
  equivalent(...browserResult(saved,result),'editor');
  console.log('PASS three full board frames, catalogue, topology, fault traces and independent Nexus outcomes; Chromium '+result.browser);
}

// Rebuild the public layouts with their own serialization and replay the saved
// training settings, meter integrators and greenhouse temperatures. The
// exact native export hash must match before a byte reaches the replay engine.
async function rebuildDownloads(checkpoints) {
  const {buildXSBambahus,build40ftPod} = await import('./pod/layouts.js');
  const boards = [];
  for (const [profile,make] of Object.entries({xs:buildXSBambahus,'40':build40ftPod})) {
    const seed = checkpoints[profile];
    const counters = new Map();
    function id(prefix) {
      const n = (counters.get(prefix) || 0)+1;
      counters.set(prefix,n);
      return prefix+n;
    }
    const {parts,wires} = make(id);
    for (const p of parts) {
      if (p.kind === 'B200' || p.kind === 'B200L') p.s.mode = 'train';
      if (Object.hasOwn(seed.state,p.id)) Object.assign(p.s,seed.state[p.id]);
    }
    boards.push({app:'snow-silicon',version:3,savedAt:seed.savedAt,meta:seed.meta,
      placed:parts.map(p=>p.toJSON()),wires:wires.map(w=>w.toJSON())});
  }
  return {boards};
}

function compareNative(want,got) {
  const expected = structuredClone(want);
  const actual = structuredClone(got);
  for (const group of ['custom','editorDownloads']) {
    for (const [name,e] of Object.entries(expected[group])) {
      const a = actual[group][name];
      assert(a,'missing '+group+'.'+name);
      const [saved,captured] = browserResult(e,a);
      for (const [raw,rounded] of [['frameSha256','canonicalFrameSha256'],['connectionsSha256','canonicalConnectionsSha256']]) {
        // Do not accept a digest mismatch unless the full canonical data
        // (stable key order, nine significant digits) still has the recorded hash.
        assert.match(saved[raw],/^[a-f0-9]{64}$/);
        assert.match(captured[raw],/^[a-f0-9]{64}$/);
        assert.match(saved[rounded],/^[a-f0-9]{64}$/);
        assert.equal(captured[rounded],saved[rounded],group+'.'+name+'.'+rounded);
        delete saved[raw];
        delete captured[raw];
      }
      expected[group][name] = saved;
      actual[group][name] = captured;
    }
  }
  equivalent(expected,actual,'native');
}

async function main(options) {
  if (options.length && (options.length!==2 || options[0]!=='--module-dir' || !options[1] || options[1].startsWith('--')))
    throw Error('Use node scripts/verify-snow-v64-public-model.js [--module-dir DIRECTORY]');
  const sources = await loadSources(options[1]);
  assert.equal(sources.size,19);
  console.log('Verified SHA-256 of all 19 modules from '+(options.length?'local cache':'public HTTPS'));
  await checkCore(sources);
  const electric = await json(path.join(base,'electrical-reference.json'));
  assert.deepEqual(electric.sourceSha256,pins);
  const electrical = await runInEditor(sources,electricalExamples,null);
  equivalent(...browserResult(electric,{schema:'snow.electrical-reference/1',origin:'https://power.snowpod.eu/',
    model:'PINNED_PUBLIC_EDUCATIONAL_SOLVER',sourceSha256:pins,physicalWrites:0,...electrical}),'electrical');
  console.log('PASS '+Object.keys(electrical.grids).length+' grid states, '+Object.keys(electrical.faults).length+
    ' electrical fault/bond examples and '+electrical.overloads.length+' overload traces');
  const service = await json(path.resolve(__dirname,'../runtime/snow-v6/xs-service-reference.json'));
  const xs = await runInEditor(sources,xsServiceReference);
  equivalent(...browserResult(service,{scope:'PUBLIC_EDITOR_SIMULATION_ONLY',...xs}),'xsService');
  console.log('PASS XS lighting, socket load, heating and ventilation observations');
  const saved = await json(path.join(base,'native-replay.json'));
  const seeds = await json(path.join(base,'native-export-checkpoints.json'));
  const layouts = await runInEditor(sources,rebuildDownloads,seeds);
  const rawBoards = layouts.boards.map(board => {
    const inputSha256 = sha(JSON.stringify(board,null,2));
    const profile = board.meta.pod==='40'?'P40':'XS';
    assert.equal(inputSha256,seeds[board.meta.pod].inputSha256);
    assert.equal(inputSha256,saved.editorDownloads[profile].inputSha256,'original native input '+profile);
    return {board,inputSha256};
  });
  native.negatives();
  const replay = await native.capture(sources,rawBoards);
  native.verify(replay);
  compareNative(saved,replay);
  console.log('PASS both byte-identical restored exports, six custom native board scenarios and five rejected browser inputs');
}
module.exports = {equivalent,compareNative,main};
if (require.main === module) main(process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1;});
