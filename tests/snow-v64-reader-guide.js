'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {test} = require('node:test');
const root = path.resolve(__dirname, '..');

function localTargets(document) {
  const page = fs.readFileSync(document, 'utf8').replace(/^```[^\n]*[\s\S]*?^```\s*$/gm, '');
  return [...page.matchAll(/!?\[[^\]\n]+\]\(([^\s)]+)\)/g)]
    .map(match => match[1].split('#')[0])
    .filter(target => target && !/^[a-z][a-z\d+.-]*:/i.test(target))
    .map(target => path.resolve(path.dirname(document), decodeURIComponent(target)));
}

test('a reader can open every local link in the README and its linked guides', () => {
  const readme = path.join(root, 'README.md');
  const frontDoors = localTargets(readme);
  assert(frontDoors.includes(path.join(root, 'docs/full-test.md')));
  assert(frontDoors.includes(path.join(root, 'docs/snow-v64-acceptance.md')));
  assert(frontDoors.includes(path.join(root, 'docs/outbox.md')));
  for (const page of new Set([readme, ...frontDoors.filter(f => f.endsWith('.md'))])) {
    for (const file of localTargets(page)) {
      assert(fs.existsSync(file), path.relative(root, page) + ' links to missing ' + path.relative(root, file));
    }
  }
});
