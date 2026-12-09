'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const {review} = require('../model/snow-power');
const company = require('../model/company');

function example() {
  return {
    version: 3, app: 'snow-silicon', savedAt: '2026-12-09T12:00:00.000Z',
    meta: {title: 'Local classroom board', pod: 'xs'},
    placed: [
      {id: 'G1', kind: 'PLANT_GEO', x: -40, y: 0, rotation: 0, s: {tag: 'demo-generation'}},
      {id: 'L1', kind: 'LINE_HV', x: 80, y: 0, rotation: 0, s: {tag: 'demo-line'}},
      {id: 'TXT1', kind: 'TEXT', x: -40, y: -40, text: 'Exercise'},
    ],
    wires: [{id: 'W1', from: {comp: 'G1', pin: 'out'}, to: {comp: 'L1', pin: 'in'}, route: 'auto'}],
  };
}

function contracts() {
  const b = example();
  const expected = {format: 'SNOW_POWER_EDITOR_V3', profile: 'xs', parts: 2, annotations: 1,
    wires: 1, state: 'REVIEW_REQUIRED', writesAllowed: false, fieldAccepted: false};
  const source = JSON.stringify(b);
  assert.deepEqual(review(b), expected);
  assert.equal(JSON.stringify(b), source);
  assert.equal(review({...b, placed: [], wires: []}).parts, 0);
  assert.equal(review({...b, meta: {title: 'Unspecified'}}).profile, null);
  const changes = [
    [d=>{d.version=4;}, /VERSION/], [d=>{d.app='different';}, /VERSION/],
    [d=>{d.wires=null;}, /ARRAYS/], [d=>{delete d.savedAt;}, /HEADER/],
    [d=>{d.placed[1].id='G1';}, /PART_ID/], [d=>{d.placed[1].x=null;}, /POSITION/],
    [d=>{d.placed[1].kind='UNKNOWN';}, /KIND/], [d=>{d.wires.push(d.wires[0]);}, /WIRE_ID/],
    [d=>{d.wires[0].waypoints=[{x:0,y:null}];}, /WAYPOINT/],
  ];
  for (const [change, error] of changes) {
    const d = example();
    change(d);
    assert.throws(()=>review(d), error);
  }
  let cases = 0;
  for (const side of ['from','to']) for (const comp of ['G1','L1','TXT1','missing']) {
    for (const pin of ['in','out','invented']) {
      const d = example();
      d.wires[0][side] = {comp, pin};
      const exists = comp==='G1' ? pin==='out' : comp==='L1' && (pin==='in' || pin==='out');
      if (exists) assert.equal(review(d).wires, 1);
      else assert.throws(()=>review(d), /ENDPOINT|PIN/);
      cases++;
    }
  }
  const platform=company.createPlatform();
  assert.throws(()=>platform.importCircuit(company.principal('engineering-fixture','VIEWER'),b));
  assert.equal(platform.operatorView().circuits.length,0);
  const summary=platform.importCircuit(company.principal('engineering-fixture','ELECTRICAL_REVIEWER'),b);
  assert.equal(summary.parts,expected.parts);
  assert.equal(Object.hasOwn(platform.operatorView().circuits[0], 'placed'),false);
  console.log('PASS editor v3 read-only topology, '+cases+' endpoint combinations, nine malformed boards, review scope and metadata isolation');
}

async function api(call) {
  const board = example();
  // A normal formatted full 40-foot editor export exceeds the old global 64 KiB limit.
  board.placed.at(-1).text = 'x'.repeat(70000);
  const summary = await call('engineering','circuits',board);
  assert.equal(summary.format,'SNOW_POWER_EDITOR_V3');
  assert.equal(summary.parts,2);
  assert.equal(summary.fieldAccepted,false);
  assert.equal((await call('engineering','circuits',board)).id,summary.id);
  assert.ok(!JSON.stringify(summary).includes('xxxx'));
  await call('viewer','circuits',example(),403);
  const malformed=example();malformed.wires[0].from.comp='unknown';
  await call('engineering','circuits',malformed,400);
  const current=(await call('engineering','overview')).circuits.filter(c=>c.format===summary.format);
  assert.equal(current.length,1);
  console.log('PASS authenticated native board review, oversize-for-neutral example, repeated import, role and invalid topology checks');
  return summary.digest;
}

async function browser(page, url) {
  await page.goto(url + '/company.html');
  const bytes = Buffer.from(JSON.stringify(example(), null, 2)+'\n');
  const upload = page.locator('#native-circuit'), link = page.locator('#native-download');
  await upload.setInputFiles({name:'board.json',mimeType:'application/json',buffer:bytes});
  await link.waitFor({state:'visible'});
  assert.match(await page.locator('#review-table').innerText(),/2 parts, 1 annotations, 1 wires/);
  const [download]=await Promise.all([page.waitForEvent('download'),link.click()]);
  assert.deepEqual(await fs.readFile(await download.path()),bytes);
  const invalid=example();invalid.wires[0].from.pin='unknown';
  await upload.setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(invalid))});
  await page.waitForFunction(()=>document.querySelector('#company-message').textContent.includes('SNOW_POWER_PIN'));
  assert.equal(await link.isVisible(),false);
  console.log('PASS Chromium imports and byte-preserving download of a v3 board; invalid replacement clears the download');
}

if(require.main===module) {
  contracts();
  for (const file of process.argv.slice(2)) {
    const board=JSON.parse(require('node:fs').readFileSync(file,'utf8'));
    console.log(JSON.stringify(review(board)));
  }
}
module.exports={contracts,api,browser};
