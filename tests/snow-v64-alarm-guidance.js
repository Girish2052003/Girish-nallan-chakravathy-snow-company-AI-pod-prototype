'use strict';

const assert = require('node:assert/strict');
const {test} = require('node:test');
const {articles} = require('../docs/snow-v64-manual-clauses.json');
const summaries = require('../runtime/snow-v6/alarm-guidance.json');
const {manualReference, operatorGuidance, publishedAlarmGuide} = require('../runtime/snow-v6/alarm-order');
const {buildOperatorTrends} = require('../runtime/snow-v6/operator-trend');

test('all published first-action and meaning summaries map to exact rendered source cells in reading order', () => {
  const article = articles.find(a => a.id === 'field-alarms');
  const guide = publishedAlarmGuide();
  const cells = article.blocks.filter(b => b[0] === 'TD').filter(b => {
    const [table,,column] = b[3].split('.').map(Number);
    return column === (table === 1 ? 3 : 2);
  });
  assert.equal(guide.length,42);
  assert.equal(cells.length,guide.length);
  assert.equal(Object.keys(summaries).length,guide.length);
  assert.equal(new Set(guide.map(g => g.guidance)).size,guide.length);
  assert.deepEqual([1,2,3].map(p => guide.filter(g => g.priority === p).length),[21,18,3]);
  for (const [i, cell] of cells.entries()) {
    const id = cell.find(field => field.startsWith('ALARM-')).slice('ALARM-'.length);
    const [priority,row] = cell[3].split('.').map(Number);
    const column = priority === 1 ? 'First action' : 'Means';
    assert.deepEqual(manualReference(id),{article:'field-alarms',priority,row:row-1,column});
    assert.deepEqual([guide[i].id,guide[i].priority,guide[i].guidance],[id,priority,operatorGuidance(id)]);
    assert.equal(guide[i].manualRow,'field-alarms · P'+priority+' row '+(row-1)+' · '+column);
    assert.equal(summaries[id].sourceCellSha256,cell[1],id+' source cell changed; review the interpretation');
    assert(guide[i].guidance.length >= 40,id);
  }
  assert.equal(operatorGuidance('irc-unavailable'),null);
  assert.equal(operatorGuidance('constructor'),null);
});

test('operator replay exposes the catalog separately from the active capture and preserves the manual’s profile distinctions', () => {
  const history = buildOperatorTrends();
  assert.deepEqual(history.alarmGuide,publishedAlarmGuide());
  const p40 = history.profiles.find(p => p.profile === 'P40');
  const frame = p40.frames.find(f => f.at === 2700);
  assert(frame.alarm.active.some(a => a.id === 'coolant-hot'));
  assert.match(operatorGuidance('coolant-hot'),/glycol loop, the dry cooler and greenhouse heat delivery/);
  assert.match(operatorGuidance('feed-lost'),/XS.*cap within 10 seconds.*40 ft.*surviving feed/);
  assert.match(operatorGuidance('server-capped'),/Feed loss alone does not cap a 40 ft pod/);
  assert.match(operatorGuidance('cellular'),/4G with slower delivery/);
});
