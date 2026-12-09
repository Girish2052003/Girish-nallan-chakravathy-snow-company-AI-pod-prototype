'use strict';
const assert=require('node:assert/strict');
const net=require('node:net');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {once}=require('node:events');
const {setTimeout:delay}=require('node:timers/promises');
const {startFleet}=require('/workspace/scratch/ebd431242791/snow-nexus/runtime/server');

async function run(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-browser-close-'));
  const service=await startFleet({port:0,stateDir:dir});
  const origin=new URL(service.url),body=JSON.stringify({id:'cold'});
  const socket=net.connect(Number(origin.port),'127.0.0.1');
  let bytes='',closeResolved=false,poller;
  socket.on('data',chunk=>{bytes+=chunk.toString();});
  socket.on('error',()=>{});
  try{
    await once(socket,'connect');
    // Deliberately put graceful close inside an active HTTP request, then keep
    // the same client connection in use after the response has completed.
    socket.write('POST /api/scenario HTTP/1.1\r\nHost: '+origin.host+'\r\nOrigin: '+origin.origin+'\r\nContent-Type: application/json\r\nContent-Length: '+body.length+'\r\nConnection: keep-alive\r\n\r\n'+body[0]);
    await delay(25);
    const closing=service.close().then(()=>{closeResolved=true;});
    await delay(25);
    socket.write(body.slice(1));
    const get=()=>socket.write('GET /api/fleet HTTP/1.1\r\nHost: '+origin.host+'\r\nConnection: keep-alive\r\n\r\n');
    poller=setInterval(get,25);
    await delay(250);
    assert.ok((bytes.match(/HTTP\/1\.1 200/g)||[]).length>=2,'active connection continues serving after graceful close starts');
    assert.equal(closeResolved,false,'graceful close waits while the same client keeps its connection active');
    console.log('REPRODUCED: graceful fleet close remains pending with the existing HTTP client polling after close starts.');
    clearInterval(poller);poller=null;
    socket.destroy();
    await Promise.race([closing,delay(1000).then(()=>{throw Error('close did not finish after releasing client');})]);
    assert.equal(closeResolved,true);
    console.log('PASS: releasing the owned client lets the unchanged fleet runtime finish graceful shutdown.');
  }finally{
    clearInterval(poller);
    socket.destroy();
    await service.close();
    fs.rmSync(dir,{recursive:true,force:true});
  }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
