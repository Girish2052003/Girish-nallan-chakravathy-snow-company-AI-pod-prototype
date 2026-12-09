'use strict';

const {rules, supplemental} = require('./alarm-source-catalog.json');
const guidance = require('./alarm-guidance.json');

// The English field-alarms article contains three distinct tables. Data-row
// numbers exclude the header. Only P1 has the manual's First action column.
const positions = new Map(), references = new Map(), perPriority = new Map();
for (const rule of rules) {
  const row = (perPriority.get(rule.priority) ?? 0) + 1;
  perPriority.set(rule.priority, row);
  positions.set(rule.id, positions.size);
  references.set(rule.id, Object.freeze({article: rule.source.article, priority: rule.priority,
    row, column: rule.priority === 1 ? 'First action' : 'Means'}));
}
for (const rule of supplemental) {
  references.set(rule.id, Object.freeze({article: rule.source.article, priority: rule.priority, row: null, column: null}));
}

const manualReference = id => references.get(id) ?? null;
function compareAlarmRows(a, b) {
  return a.priority - b.priority ||
    (positions.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (positions.get(b.id) ?? Number.MAX_SAFE_INTEGER) ||
    a.id.localeCompare(b.id);
}
function compareSimultaneousEvents(a, b) {
  function row(event) {
    return {id: event.alarmIds[0], priority: event.priorityAfter ?? event.priorityBefore};
  }
  return compareAlarmRows(row(a), row(b));
}
function referenceLabel(id) {
  const ref = manualReference(id);
  if (!ref) return 'No public table row mapped';
  return ref.row === null ? ref.article + ' · supplemental condition'
    : ref.article + ' · P' + ref.priority + ' row ' + ref.row + ' · ' + ref.column;
}

function operatorGuidance(id) {
  return Object.hasOwn(guidance, id) ? guidance[id].guidance : null;
}

function publishedAlarmGuide() {
  return rules.map(({id, priority}) => ({
    id, priority, manualRow: referenceLabel(id), guidance: operatorGuidance(id)
  }));
}

module.exports = {compareAlarmRows, compareSimultaneousEvents, manualReference, referenceLabel, operatorGuidance, publishedAlarmGuide};
