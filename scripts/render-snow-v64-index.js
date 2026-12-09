'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = name => JSON.parse(fs.readFileSync(path.join(root, 'docs', name), 'utf8'));

const alarmCatalog = require('../runtime/snow-v6/alarm-source-catalog.json');
const alarmRules = new Map([...alarmCatalog.rules, ...alarmCatalog.supplemental].map(rule => [rule.id, rule]));
const comparisons = {eq:'is', gt:'is above', lt:'is below', gte:'is at least'};
const timerNames = {
  lowAir:'time with less air than the servers need',
  upsBattery:'time on backup power',
  pcpAvailable:'time the pump controller has been available'
};
const names = {
  pm01_supply_live:'PM-01 sees incoming power', incomer_trip:'incoming switch has tripped',
  protective_earth_present:'protective earth connection is present', noc_reporting_transport:'link to the control room',
  rack_inlet_c:'rack inlet temperature', server_room_c:'server room temperature',
  tcs_supply_c:'coolant supply temperature', glycol_supply_c:'glycol supply temperature',
  pdu_phase_max_a:'highest current on a power-strip phase', intake_dp_pa:'pressure drop across the intake',
  transformer_load_pct:'transformer load', coolant_flow_l_min:'coolant flow', glycol_flow_l_min:'glycol flow'
};

function alarmCondition(condition) {
  if (condition.all || condition.any) {
    const parts = (condition.all || condition.any).map(alarmCondition);
    return '(' + parts.join(condition.all ? ' and ' : ' or ') + ')';
  }
  const comparison = comparisons[condition.op];
  if (!comparison) throw new Error('Describe alarm comparison ' + condition.op);
  if (condition.timer) {
    if (!timerNames[condition.timer]) throw new Error('Describe alarm timer ' + condition.timer);
    return timerNames[condition.timer] + ' ' + comparison + ' ' + condition.seconds + ' seconds';
  }
  const definition = alarmCatalog.points[condition.point];
  if (!definition) throw new Error('Unknown alarm point ' + condition.point);
  const label = names[condition.point] || condition.point.replace(/_/g, ' ');
  if (typeof condition.value === 'boolean') return '“' + label + '” reads ' + (condition.value ? 'yes' : 'no');
  const unit = {Cel:'°C', count:''}[definition.unit] ?? definition.unit ?? '';
  return [label, comparison, condition.value, unit].filter(value => value !== '').join(' ');
}

function describeRow(row) {
  if (!row.id.startsWith('ALARM-')) return row.exactRequirement;
  const rule = alarmRules.get(row.id.slice(6));
  const alternatives = JSON.parse(row.exactRequirement).map(clause => {
    const scope = clause.profiles ? 'For ' + clause.profiles.join(' or ') + ', ' : '';
    return scope + alarmCondition(clause.predicate);
  });
  return 'P' + rule.priority + ' · ' + rule.profiles.join(' / ') + '. Raise when ' + alternatives.join(' OR ') + '.';
}

function render() {
  const obligations = read('snow-v64-evidence-map.json');
  const {requirements} = read('snow-v62-requirements.json');
  const lines = ['# Snow requirement index', '',
    'Pick a row to see what the project asks for. Click a test name to read the test itself. To see the result for your run, open the coverage file in the software test download. It shows the command, its log and a fingerprint that lets you check the file.', '',
    'Use the [acceptance guide](snow-v64-acceptance.md), [detailed inherited requirements and limits](snow-v62-requirements.json), [new obligations and limits](snow-v64-evidence-map.json), and [manual block ledger](snow-v64-manual-clauses.json) to understand what a pass covers.', ''];
  const kinds = new Map();
  const cell = s => s.replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
  for (const row of requirements) {
    if (!kinds.has(row.classification)) kinds.set(row.classification, []);
    kinds.get(row.classification).push(row);
  }
  for (const [kind, rows] of kinds) {
    lines.push('## ' + kind.replace(/_/g, ' ').toLowerCase(), '', '| ID | Requirement | Checks | New evidence groups |', '|---|---|---|---|');
    for (const row of rows) {
      const groups = obligations.groups.filter(g => g.extends.includes(row.id));
      const suites = [...new Set([...row.tests, ...groups.flatMap(g => g.tests)])];
      const links = suites.map(test => {
        if (!fs.existsSync(path.join(root, test))) throw new Error('Missing ' + test);
        return '[' + path.basename(test, '.js').replace(/^snow-v\d+-/, '') + '](../' + test + ')';
      });
      lines.push('| ' + [row.id, cell(describeRow(row)), links.join(' · '), groups.map(g => g.id).join(', ') || '—'].join(' | ') + ' |');
    }
    lines.push('');
  }
  return lines.join('\n') + '\n';
}
if (require.main === module) {
  const file = path.join(root, 'docs/snow-v64-requirement-index.md');
  if (process.argv[2] === '--check') {
    if (fs.readFileSync(file, 'utf8') !== render()) throw new Error('Requirement index differs. Run node scripts/render-snow-v64-index.js');
  } else fs.writeFileSync(file, render());
}
module.exports = {render};
