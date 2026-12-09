'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {equivalent,compareNative} = require('../scripts/verify-snow-v64-public-model');
const {loadSources,pins} = require('../scripts/snow-v64-editor-reference');
const original = require('../evidence/snow-v64/native-replay.json');

async function main() {
  equivalent({fraction:1.23456789123,enabled:false},{fraction:1.23456789124,enabled:false},'stable');
  for (const [saved,actual] of [[0,1],[1.23,1.2301],[true,false],['TRIP','CLEAR'],[[1,2],[2,1]],
    [{value:5},{value:5,extra:null}],[{value:5},{}],[null,false],[100000000000,100000000001]])
    assert.throws(()=>equivalent(saved,actual,'outcome'),/outcome/);
  function change(fn) {
    const result = structuredClone(original);
    fn(result);
    return result;
  }
  const later = change(r=>{
    r.custom.baseline.browser = '160.0.9.8';
    r.custom.baseline.frameSha256 = 'f'.repeat(64);
    r.custom.baseline.meter.phaseA[0] += 1e-12;
  });
  compareNative(original,later);
  for (const alter of [
    r=>{r.approvedModuleHashes['pod/solver.js']='f'.repeat(64);},
    r=>{r.custom.baseline.canonicalFrameSha256='f'.repeat(64);},
    r=>{r.custom.baseline.canonicalConnectionsSha256='0'.repeat(64);},
    r=>{r.custom.timed.socketLive=!r.custom.timed.socketLive;},
    r=>{r.custom.short.events=[];},
    r=>{r.custom.baseline.browserExternalRequests=1;},
    r=>{r.custom.baseline.physicalWrites=1;},
    r=>{r.editorDownloads.XS.inputSha256='0'.repeat(64);},
    r=>{delete r.custom.longThin;}
  ]) assert.throws(()=>compareNative(original,change(alter)));
  // Feed a deliberately different file at the first allowlisted path. A pin
  // rejection precedes browser execution and every subsequent module read.
  const temp = await fs.mkdtemp(path.join(os.tmpdir(),'snow-public-verifier-'));
  try {
    const first = Object.keys(pins)[0];
    const file = path.join(temp,first);
    await fs.mkdir(path.dirname(file),{recursive:true});
    await fs.writeFile(file,'// intentionally different fixture');
    await assert.rejects(()=>loadSources(temp),/Unreviewed source/);
  } finally { await fs.rm(temp,{recursive:true,force:true}); }
  console.log('PASS tolerance, browser metadata, source drift, canonical frame/connection digests, native input identity and incorrect outcomes');
}
if (require.main === module) main().catch(error=>{console.error(error);process.exitCode=1;});
