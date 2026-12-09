'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.join(__dirname, '..');
const ledger = require('../docs/snow-v64-manual-clauses.json');
const source = require('../docs/snow-v64-source-audit.json');
const normative = require('../docs/snow-v62-requirements.json').requirements;
const rules = require('../runtime/snow-v6/alarm-source-catalog.json').rules;
const sha = text => crypto.createHash('sha256').update(text).digest('hex');

function verify(staged = ledger) {
  const validRows = new Set(normative.map(row=>row.id));
  const sources = new Map(source.manual.rows.map(article => [article.id,article]));
  assert.equal(staged.articles.length,sources.size);
  assert.equal(new Set(staged.articles.map(a=>a.id)).size,sources.size);
  const counts={}, alarmGroups=new Set();
  for(const a of staged.articles) {
    const s = sources.get(a.id);
    assert.deepEqual(a.candidateRows,s.requirementIds);
    assert.equal(a.articleSha256,s.sha256);
    const cells = new Set();
    for(const [tag,hash,kind,...links] of a.blocks) {
      assert.match(tag,/^(P|LI|T[DH]|H[23]|DIV|BUTTON)$/);
      assert.match(hash,/^[0-9a-f]{64}$/);
      assert.ok(Object.hasOwn(staged.classes,kind));
      counts[kind]=(counts[kind]||0)+1;
      const coords=links.filter(link=>/^\d+\.\d+\.\d+$/.test(link));
      assert.equal(coords.length,Number(tag==='TD'||tag==='TH'));
      if(coords.length){assert.ok(!cells.has(coords[0]));cells.add(coords[0]);}
      const refs=links.filter(x=>x.startsWith('@'));
      assert.equal(refs.length,Number(kind==='S'));
      if(refs.length) {
        const witness=staged.witnesses[refs[0].slice(1)];
        assert.ok(witness && witness.rows.length && witness.testFiles.length);
        for(const row of witness.rows)assert.ok(validRows.has(row));
        for(const file of witness.testFiles)assert.ok(fs.statSync(path.join(root,file)).isFile());
      }
      for(const row of links.filter(x=>x.startsWith('ALARM-'))) {
        assert.ok(validRows.has(row));
        if(kind==='S')alarmGroups.add(row);
      }
    }
  }
  assert.deepEqual([...alarmGroups].sort(),rules.map(r=>'ALARM-'+r.id).sort());
  assert.deepEqual(counts,staged.counts);
  assert.equal(Object.values(counts).reduce((a,b)=>a+b,0),staged.totalBlocks);
  for(const conflict of staged.conflicts)for(const locator of conflict.blocks){
    const [id,n]=locator.split('#');
    assert.equal(staged.articles.find(a=>a.id===id).blocks[Number(n)-1][2],'X');
  }
  return staged.totalBlocks;
}

function checkRendered(visible, reference=ledger) {
  assert.equal(visible.length,reference.articles.length);
  for(const [i,a] of visible.entries()) {
    const reviewed=reference.articles[i];
    assert.equal(a.id,reviewed.id);
    assert.equal(sha(a.text),reviewed.articleSha256,'Visible article changed: '+a.id);
    assert.equal(a.blocks.length,reviewed.blocks.length);
    a.blocks.forEach((v,j)=>{
      const [tag,hash,,...links]=reviewed.blocks[j];
      assert.equal(v.tag,tag);
      assert.equal(sha(v.raw),hash,'Visible block changed: '+a.id+'#'+(j+1));
      if(v.tableCell)assert.ok(links.includes(v.tableCell.join('.')));
    });
  }
}

if(require.main===module) {
  const blocks=verify();
  const tampered=structuredClone(ledger);
  tampered.articles.at(-1).blocks.pop();
  assert.throws(()=>verify(tampered));
  console.log('PASS '+blocks+' visible blocks in '+ledger.articles.length+' articles: row links, witnesses, table coordinates, 42 alarm predicates, conflicts and negative removal check');
}
module.exports={verify,checkRendered};
