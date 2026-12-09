'use strict';

const assert = require('node:assert/strict');
const {test} = require('node:test');
const {articles} = require('../docs/snow-v64-manual-clauses.json');
const {runAlarmDelivery} = require('../runtime/snow-v6/alarm-delivery');

test('the control room receives and clears each published alarm in table order', async () => {
  const manual = articles.find(article => article.id === 'field-alarms');
  const expected = manual.blocks
    .filter(cell => cell[0] === 'TD' && cell[3].endsWith('.1'))
    .map(cell => ({
      id: cell.find(value => value.startsWith('ALARM-')).slice(6),
      priority: Number(cell[3].split('.')[0])
    }));
  assert.equal(expected.length, 42);
  expected.push({id:'irc-unavailable', priority:1});

  const report = await runAlarmDelivery();
  assert.equal(report.scope, 'SIGNED_LOOPBACK_ALARM_DELIVERY');
  assert.equal(report.fieldAccepted, false);
  assert.deepEqual(report.rows.map(({id, priority}) => ({id, priority})), expected);
  const lastReceipt = new Map();
  for (const row of report.rows) {
    assert.equal(row.pod, {XS:'XS-01', P40:'L-02'}[row.profile]);
    assert(row.raisedSequence > (lastReceipt.get(row.pod) || 0), row.id);
    assert(row.clearedSequence > row.raisedSequence && row.clearAt > row.raisedAt, row.id);
    lastReceipt.set(row.pod, row.clearedSequence);
  }
  assert.equal(lastReceipt.size, 2);
});
