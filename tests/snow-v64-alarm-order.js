'use strict';

const assert = require('node:assert/strict');
const {test} = require('node:test');
const {createHash,generateKeyPairSync} = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {manualReference,referenceLabel} = require('../runtime/snow-v6/alarm-order');
const {alarmHeader,createAlarmReporter} = require('../runtime/snow-v6/reporting');
const {openEdge,startNoc} = require('../runtime/snow-v6/push-sync');
const {initial,evaluate} = require('../runtime/snow-v6/alarm-observations');
const {buildOperatorTrends} = require('../runtime/snow-v6/operator-trend');
const {articles} = require('../docs/snow-v64-manual-clauses.json');

const cells = articles.find(article => article.id === 'field-alarms').blocks.filter(block => block[0] === 'TD');
const cellByAddress = new Map(cells.map(cell => [cell[3],cell]));
const rows = cells.filter(cell => cell[3].endsWith('.1')).map(cell => {
  const [priority,rowWithHeader] = cell[3].split('.').map(Number);
  return {id:cell.find(value => value.startsWith('ALARM-')).slice(6),priority,row:rowWithHeader-1};
});
const ids = list => list.map(item => item.id);
const fixture = (at,alarms,alarmUnknown=[]) => ({pod:'XS-01',profile:'XS',at,alarms,alarmUnknown});
const row = id => {
  const src = rows.find(item => item.id === id);
  return {id,priority:src.priority};
};

test('every field-alarms table row maps to its exact source cell for meaning or first action', () => {
  assert.deepEqual([1,2,3].map(priority => rows.filter(r => r.priority === priority).length),[21,18,3]);
  for (const r of rows) {
    const firstAction = r.priority===1;
    const address = r.priority + '.' + (r.row+1) + '.';
    const target = cellByAddress.get(address+(firstAction ? 3 : 2));
    assert(target.includes('ALARM-'+r.id),r.id);
    assert.equal(cellByAddress.has(address+'3'),firstAction);
    assert.deepEqual(manualReference(r.id),{article:'field-alarms',priority:r.priority,row:r.row,column:firstAction?'First action':'Means'});
    assert.match(referenceLabel(r.id),new RegExp('P'+r.priority+' row '+r.row+' · '));
  }
  assert.deepEqual(manualReference('irc-unavailable'),{article:'p40-05-air',priority:1,row:null,column:null});
  assert.equal(manualReference('leak-detected'),null);
});

test('disordered inputs yield canonical rows in active and unknown lists, with supplemental P1 after published P1s', () => {
  const published = rows.map(({id,priority}) => ({id,priority}));
  const supplemental = {id:'irc-unavailable',priority:1};
  const withExtra = [...published.filter(r=>r.priority===1), supplemental, ...published.filter(r=>r.priority!==1)];
  const reversed = [...withExtra].reverse();
  const h = alarmHeader(fixture(2,reversed,reversed));
  assert.deepEqual(ids(h.alarms),ids(withExtra));
  assert.deepEqual(ids(h.unknown),ids(withExtra));
  assert(h.alarms.every(a => a.manualReference.article===manualReference(a.id).article));
  const missing = evaluate(initial('P40'),0,'P40').unknown;
  const unknownIds = new Set(ids(missing));
  assert.deepEqual(ids(missing),ids(withExtra.filter(r=>unknownIds.has(r.id))));
});

test('same-scan raises and mixed clears use published priority and table order, while later scans retain timestamp and sequence', () => {
  const reporter = createAlarmReporter();
  const first = reporter.observe(fixture(10,[row('cellular'),row('bms-unavailable'),row('storm'),row('grid-lost')]),{sequence:1});
  assert.deepEqual(ids(first.events),['grid-lost','bms-unavailable','storm','cellular']);
  assert(first.events.every(e=>e.at===10 && e.manualReference.row===manualReference(e.id).row));
  const second = reporter.observe(fixture(10,[row('incomer-trip'),row('branch-trip')]),{sequence:2});
  assert.deepEqual(second.events.map(e=>[e.kind,e.id]),[
    ['CLEARED','grid-lost'],['RAISED','incomer-trip'],['CLEARED','bms-unavailable'],
    ['RAISED','branch-trip'],['CLEARED','storm'],['CLEARED','cellular']
  ]);
  const third = reporter.observe(fixture(11,[row('grid-lost')]),{sequence:3});
  assert.deepEqual(third.events.map(e=>[e.at,e.id]),[[11,'grid-lost'],[11,'incomer-trip'],[11,'branch-trip']]);
  const phased = createAlarmReporter();
  phased.observe(fixture(20,[row('ups-initial')]));
  const escalated = phased.observe(fixture(21,[row('ups-prolonged'),row('server-trip')]));
  assert.deepEqual(ids(escalated.events),['ups-battery','server-trip']);
  assert.deepEqual(escalated.events[0].manualReference,manualReference('ups-prolonged'));
});

test('signed pod reports carry the earlier fault first and show source order in later snapshots after reconnect', async () => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-order-'));
  const site=generateKeyPairSync('ed25519'), center=generateKeyPairSync('ed25519');
  const clock=()=>100000;
  let noc,edge;
  try {
    noc=await startNoc({filename:path.join(dir,'noc.sqlite'),privateKey:center.privateKey,clock});
    edge=openEdge({filename:path.join(dir,'edge.sqlite'),privateKey:site.privateKey,
      nocPublicKey:center.publicKey,nocUrl:noc.url,clock});
    noc.addSource({pod:'XS-01',profile:'XS',origin:edge.origin,publicKey:site.publicKey});
    const apply=(kind,at,data)=>edge.apply({kind,at,...data});
    apply('wan',1,{fibre:false,cellular:false});
    apply('observation',2,{point:'bms_available',value:false,quality:'SIMULATED',observedAt:2});
    apply('observation',3,{point:'pm01_supply_live',value:false,quality:'SIMULATED',observedAt:3});
    assert.deepEqual(ids(edge.snapshot().local.alarms).slice(0,2),['grid-lost','bms-unavailable']);
    assert.equal((await edge.sync()).reason,'WAN_DOWN');
    apply('wan',4,{fibre:true,cellular:true});
    while (edge.snapshot().queued) assert((await edge.sync()).acknowledged);
    const projected=noc.snapshot('XS-01');
    const snapshots=projected.saved.filter(r=>r.kind==='state' && [2,3].includes(r.at));
    assert.deepEqual(snapshots.map(r=>[r.at,ids(r.value.alarms)]),[[2,['bms-unavailable']],[3,['grid-lost','bms-unavailable']]]);
    assert.deepEqual(ids(projected.snapshot.alarms).slice(0,2),['grid-lost','bms-unavailable']);
  } finally {
    edge?.close(); await noc?.close(); fs.rmSync(dir,{recursive:true,force:true});
  }
});

test('pre-update schema-1 checkpoint deduplicates replay with its original wire digest', () => {
  const reporter=createAlarmReporter();
  const v=fixture(30,[row('grid-lost'),row('bms-unavailable')],[row('incomer-trip'),row('branch-trip')]);
  reporter.observe(v,{sequence:8});
  const stored=reporter.snapshot();
  const legacyBody={pod:v.pod,profile:v.profile,at:v.at,quality:'FRESH',
    alarms:[row('bms-unavailable'),row('grid-lost')],unknown:[row('branch-trip'),row('incomer-trip')],
    unclassified:null,protectiveHold:false};
  const legacyHash=createHash('sha256').update(JSON.stringify(legacyBody)).digest('hex');
  assert.equal(stored.lastHash,legacyHash);
  const restored=createAlarmReporter({state:{...stored,lastHash:legacyHash}});
  const replay=restored.observe({...v,alarms:[...v.alarms].reverse()},{sequence:8});
  assert(replay.duplicate);assert.deepEqual(replay.events,[]);
  assert.deepEqual(ids(replay.header.alarms),['grid-lost','bms-unavailable']);
  assert.throws(()=>restored.observe({...v,alarms:[]},{sequence:8}),/REPORT_SNAPSHOT_CONFLICT/);
});

test('operator replay shows public row references for both pod models and preserves event-timestamp order', () => {
  let active=0;
  for (const pod of buildOperatorTrends().profiles) {
    assert(pod.events.every((e,i)=>i===0||pod.events[i-1].at<=e.at));
    for (const frame of pod.frames) {
      const shown=frame.alarm.active;
      const observedIds=new Set(ids(shown));
      assert.deepEqual(ids(shown),ids(rows.filter(r=>observedIds.has(r.id))));
      for (const r of shown) { assert.equal(r.manualRow,referenceLabel(r.id)); active++; }
    }
  }
  assert(active>0);
});
