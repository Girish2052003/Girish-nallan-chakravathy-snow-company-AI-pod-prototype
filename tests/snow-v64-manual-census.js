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
  const counts={}, alarmGroups=new Set(), triagedCounts={}, triagedLocators=[];
  assert.equal(staged.totalBlocks,1999);
  assert.equal(staged.articles.length,121);
  for(const a of staged.articles) {
    const s = sources.get(a.id);
    assert.deepEqual(a.candidateRows,s.requirementIds);
    assert.equal(a.articleSha256,s.sha256);
    const cells = new Set();
    for(const [index,block] of a.blocks.entries()) {
      const [tag,hash,kind,...links]=block;
      assert.match(tag,/^(P|LI|T[DH]|H[23]|DIV|BUTTON)$/);
      assert.match(hash,/^[0-9a-f]{64}$/);
      assert.ok(Object.hasOwn(staged.classes,kind));
      counts[kind]=(counts[kind]||0)+1;
      assert.notEqual(kind,'A','Undisposed source block '+a.id+'#'+(index+1));
      const notes=links.filter(link=>link.startsWith('!'));
      assert(notes.length<=1);
      for(const note of notes) {
        const entry=staged.dispositions[note.slice(1)];
        assert(entry?.kind && entry?.scope,'Missing block disposition '+note);
      }
      if(kind==='U')assert.equal(staged.dispositions[notes[0]?.slice(1)]?.kind,'OPEN_EDITOR_VALIDATION');
      if(links.includes('~')){
        assert(notes.length || kind==='S','Unexplained article-only reassessment');
        triagedCounts[kind]=(triagedCounts[kind]||0)+1;
        triagedLocators.push(a.id+'#'+(index+1));
      }
      const coords=links.filter(link=>/^\d+\.\d+\.\d+$/.test(link));
      assert.equal(coords.length,Number(tag==='TD'||tag==='TH'));
      if(coords.length){assert.ok(!cells.has(coords[0]));cells.add(coords[0]);}
      const refs=links.filter(x=>x.startsWith('@'));
      assert.equal(refs.length,Number(kind==='S'));
      for(const reference of [...refs,...links.filter(link=>link.startsWith('+'))]) {
        const witness=staged.witnesses[reference.slice(1)];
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
  assert.equal(staged.articleOnlyTriage.count,387);
  assert.equal(staged.articleOnlyTriage.locatorSha256,'35e43082390108f687d31081a032afe3a78d23cc3c5c4912b7036c5100578299');
  assert.equal(triagedLocators.length,staged.articleOnlyTriage.count);
  assert.equal(sha(triagedLocators.sort().join('\n')),staged.articleOnlyTriage.locatorSha256);
  assert.deepEqual(triagedCounts,staged.articleOnlyTriage.dispositions);
  assert.equal(Object.values(counts).reduce((a,b)=>a+b,0),staged.totalBlocks);
  for(const conflict of staged.conflicts)for(const locator of conflict.blocks){
    const [id,n]=locator.split('#');
    assert.equal(staged.articles.find(a=>a.id===id).blocks[Number(n)-1][2],'X');
  }
  for(const variance of staged.sourceModelVariances){
    assert(variance.difference.length>0 && variance.basis.length>0);
    for(const file of variance.basis)assert(fs.statSync(path.join(root,file)).isFile());
    for(const locator of variance.blocks){
      const [id,n]=locator.split('#');
      assert(staged.articles.find(a=>a.id===id)?.blocks[Number(n)-1],locator);
    }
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
  const partial=structuredClone(ledger);
  const firstAction=partial.articles.flatMap(article=>article.blocks).find(block=>block.includes('+guidance'));
  firstAction[firstAction.indexOf('+guidance')]='+unreviewed';
  assert.throws(()=>verify(partial));
  const missing=structuredClone(ledger);
  const triaged=missing.articles.flatMap(article=>article.blocks).find(block=>block.includes('~'));
  triaged.splice(triaged.indexOf('~'),1);
  assert.throws(()=>verify(missing));
  const hidden=structuredClone(ledger);
  const open=hidden.articles.flatMap(article=>article.blocks).find(block=>block[2]==='U');
  if(open){
    open.splice(open.findIndex(link=>link.startsWith('!')),1);
    assert.throws(()=>verify(hidden));
  }
  console.log('PASS '+blocks+' visible blocks in '+ledger.articles.length+' articles: row links, witnesses, table coordinates, 42 alarm predicates, conflicts and complete triage of all 387 prior article-only blocks; negative removal checks');
}
module.exports={verify,checkRendered};
