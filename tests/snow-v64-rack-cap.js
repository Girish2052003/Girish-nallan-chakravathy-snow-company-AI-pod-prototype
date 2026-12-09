'use strict';
const assert=require('node:assert/strict');
const {exerciseRackCap,receiptStatus}=require('../runtime/snow-v6/rack-cap-fixture');
const {LIMITS}=require('../runtime/snow-v6/model');

async function run(){
  const limit=LIMITS.feedCapW, start=120, id=1, request='fixture-command';
  let cases=0;
  for(const server of [1,2])for(const operation of [request,'old'])for(const watts of [limit,limit-1])
    for(const appliedAt of [119,120,125,130,131])for(const readAt of [119,120,125,130,131]){
      const body={server,operation,appliedAt,PowerControl:[{PowerLimit:{LimitInWatts:watts}}]};
      const expected=server===id&&operation===request&&watts===limit&&appliedAt>=120&&appliedAt<=readAt&&readAt<=130;
      assert.equal(receiptStatus(body,id,request,limit,start,readAt)==='CONFIRMED',expected);
      cases++;
    }
  for(const w of [limit,LIMITS.fanCapW,null]){
    const all=await exerciseRackCap({at:start,limit:w,devices:{1:{delay:10}}});
    assert.equal(all.status,'CONFIRMED');assert.equal(all.receipts[0].readAt,130);
    assert(all.receipts.every(row=>row.appliedW===w&&row.elapsedSocketMs!==null));assert.equal(all.hardwareTimingMeasured,false);
  }
  const fails=await exerciseRackCap({devices:{1:{delay:11},2:{mode:'old-command'},3:{mode:'missing'},4:{mode:'wrong-server'},5:{mode:'incorrect'},6:{mode:'read-denied'}}});
  assert.equal(fails.status,'HOLD');assert(fails.receipts.every((r,i)=>r.accepted && (r.status==='CONFIRMED')===(i>=6)));
  const lost=await exerciseRackCap({switchUp:false});assert.equal(lost.status,'HOLD');assert.equal(lost.bmcReads,0);
  assert(lost.receipts.every(r=>!r.accepted&&r.appliedW===null));
  assert.equal((await exerciseRackCap({profile:'P40'})).switchRequests,0);
  await assert.rejects(exerciseRackCap({devices:{10:{delay:1}}}),/DEVICE/);
  console.log('PASS '+cases+' bounded cap receipt identity/value/time cases, nine loopback BMCs, switch loss, delayed, rejected, missing and stale readbacks; P40 exempt.');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
