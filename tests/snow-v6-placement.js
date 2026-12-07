'use strict';
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {setTimeout:sleep}=require('node:timers/promises');
const {service}=require('../runtime/snow-v6/placement');
const close=server=>new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()));
const state=async port=>(await fetch('http://127.0.0.1:'+port+'/state')).json();
async function until(fn){
  for(let i=0;i<80;i++){const value=await fn();if(value)return value;await sleep(25);}
  throw Error('TIMEOUT');
}
async function test(){
  let edge=service({role:'edge',interval:30});await once(edge,'listening');
  const port=edge.address().port;
  const noc=service({role:'noc',edgeUrl:'http://127.0.0.1:'+port+'/state',interval:30});await once(noc,'listening');
  try{
    const nocPort=noc.address().port;
    const active=await until(async()=>{const x=await state(nocPort);return x.quality==='FIXTURE'&&x.snapshot.at>0?x:null;});
    const write=await fetch('http://127.0.0.1:'+port+'/state',{method:'POST'});assert.equal(write.status,404);
    await close(edge);edge=null;
    const stale=await until(async()=>{const x=await state(nocPort);return x.quality==='STALE_OR_UNAVAILABLE'?x:null;});
    assert.equal(stale.snapshot.revision,active.snapshot.revision);
    edge=service({role:'edge',port,interval:30});await once(edge,'listening');
    await until(async()=>{const x=await state(nocPort);return x.quality==='FIXTURE';});
    console.log('PASS isolated loopback edge/NOC HTTP, write rejection, stale view, reconnect (not Kubernetes)');
  }finally{if(edge)await close(edge);await close(noc);}
}
test().catch(e=>{console.error(e);process.exitCode=1;});
