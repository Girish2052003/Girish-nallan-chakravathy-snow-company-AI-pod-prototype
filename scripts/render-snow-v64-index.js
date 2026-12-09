'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = name => JSON.parse(fs.readFileSync(path.join(root, 'docs', name), 'utf8'));

function render() {
  const obligations = read('snow-v64-evidence-map.json');
  const {requirements} = read('snow-v62-requirements.json');
  const lines = ['# Snow requirement index', '',
    'Read a row for its normalized requirement, the suites that exercise it, and its newer evidence groups. The suite links open the executable checks. A passing suite establishes the behavior asserted by that suite. The dated CI artifact resolves every link to its actual command and log digest.', '',
    'Use the [acceptance guide](snow-v64-acceptance.md), [detailed inherited requirements and limits](snow-v62-requirements.json), [new obligations and limits](snow-v64-evidence-map.json), and [manual block ledger](snow-v64-manual-clauses.json) when evaluating the result.', ''];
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
      lines.push('| ' + [row.id, cell(row.exactRequirement), links.join(' · '), groups.map(g => g.id).join(', ') || '—'].join(' | ') + ' |');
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
