'use strict';
const assert = require('node:assert/strict');
const {DatabaseSync} = require('node:sqlite');
const {createDispatch} = require('../runtime/dispatch');
const {createWorker} = require('../runtime/worker');
const {test} = require('node:test');

function rig() {
  const db=new DatabaseSync(':memory:');
  const fleet={central:true,pods:['A','B'].map(id=>({id,links:[true,true],alloc:[],hazard:'CLEAR',edgeHealth:'HEALTHY'}))};
  const dispatch=createDispatch({db});
  function report(intent,outcome='APPLIED') {
    return dispatch.result(intent.pod_id,{...intent,applied:outcome==='APPLIED'?intent.work:[],outcome});
  }
  return {db,fleet,dispatch,report};
}

test('Lost delivery, missing receipt and central module restart preserve exclusive reservation',()=>{
  const {db,fleet,dispatch,report}=rig();
  const [a,b]=fleet.pods;
  a.alloc=['J-1'];
  const first=dispatch.offer('A',fleet);
  a.alloc=[];b.alloc=['J-1'];
  assert.deepEqual(dispatch.offer('B',fleet).work,[]);
  const stop=dispatch.offer('A',fleet);
  assert.ok(stop.revision>first.revision);
  assert.deepEqual(createDispatch({db}).offer('B',fleet).work,[]);
  assert.throws(()=>report(first),/Stale/);
  report(stop);
  const move=dispatch.offer('B',fleet);
  assert.deepEqual(move.work,['J-1']);
  assert.equal(report(move).duplicate,false);
  assert.equal(report(move).duplicate,true);
  assert.throws(()=>report({...move,generation:'obsolete'}),/Stale/);
  db.close();
});

test('Readback mismatch, local protective stop and loss of authority',()=>{
  const {db,fleet,dispatch,report}=rig();
  fleet.pods[0].alloc=['J-1'];
  const msg=dispatch.offer('A',fleet);
  assert.throws(()=>report({...msg,work:['J-2']}),/differs/);
  assert.throws(()=>dispatch.result('B',{...msg,applied:[],outcome:'APPLIED'}),/Invalid/);
  report(msg,'LOCAL_HOLD');
  assert.deepEqual(dispatch.snapshot()[0].applied,[]);
  fleet.pods[0].trip=true;
  assert.deepEqual(dispatch.offer('A',fleet).work,[]);
  fleet.central=false;
  fleet.pods[1].alloc=['J-2'];
  assert.deepEqual(dispatch.offer('B',fleet).work,[]);
  db.close();
});

test('Interleaved local trip wins before an async grant is applied',async()=>{
  const {db,fleet,dispatch}=rig();
  fleet.pods[0].alloc=['J-1'];
  const worker=createWorker();
  const http=require('node:http');
  const server=http.createServer(async(req,res)=>{
    res.setHeader('content-type','application/json');
    if(req.url==='/api/dispatch'){
      worker.protect();
      res.end(JSON.stringify(dispatch.offer('A',fleet)));
    } else {
      let body='';for await(const chunk of req)body+=chunk;
      res.end(JSON.stringify(dispatch.result('A',JSON.parse(body))));
    }
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  try {
    await worker.sync({url:'http://127.0.0.1:'+server.address().port,token:'demo',pod_id:'A',boot_id:'boot-A',locallyHeld:false});
    assert.deepEqual(worker.snapshot().work,[]);
    assert.equal(dispatch.snapshot()[0].outcome,'LOCAL_HOLD');
  } finally { await new Promise(r=>server.close(r)); db.close(); }
});

test('An unsafe offer superseded before readback retains its reservation until release',()=>{
  const {db,fleet,dispatch}=rig();
  const [a,b]=fleet.pods;
  a.alloc=['J-1'];
  const old=dispatch.offer('A',fleet);
  a.trip=true;
  a.alloc=[];
  b.alloc=['J-1'];
  const ack={...old,applied:old.work,outcome:'APPLIED'};
  assert.throws(()=>dispatch.result('A',ack,fleet),/superseded/);
  assert.equal(dispatch.snapshot()[0].confirmed,false);
  assert.deepEqual(dispatch.offer('B',fleet).work,[]);
  const stop=dispatch.offer('A',fleet);
  dispatch.result('A',{...stop,applied:[],outcome:'APPLIED'},fleet);
  assert.deepEqual(dispatch.offer('B',fleet).work,['J-1']);
  db.close();
});

test('Offline worker locally expires its grant while central retains ownership until a release receipt',async()=>{
  const {db,fleet,dispatch,report}=rig();fleet.pods[0].alloc=['J-1'];
  let monotonic=100, clock=()=>monotonic;
  const worker=createWorker({monotonic:clock, fetchImpl:async(url,request)=>{
    if(url.endsWith('/dispatch')) return {ok:true,json:async()=>dispatch.offer('A',fleet)};
    const body=JSON.parse(request.body);report({...body,work:body.applied});return {ok:true};
  }});
  await worker.sync({url:'http://127.0.0.1',token:'demo',pod_id:'A',boot_id:'boot-A',locallyHeld:false});
  assert.deepEqual(worker.snapshot().work,['J-1']);
  monotonic+=6000;
  assert.deepEqual(worker.snapshot().work,[]);
  assert.ok(dispatch.hasOutstanding('A'));
  db.close();
});
