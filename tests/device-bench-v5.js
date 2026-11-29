'use strict';
const assert=require('node:assert/strict'),net=require('node:net');
const {devicesFor,PODS}=require('../runtime/devices'),{readFixture}=require('../runtime/connectors');
const {createDeviceBench,requestFrame,readRegister,decodeFrame}=require('../runtime/device-bench');
async function raw(port,frame){return new Promise((resolve,reject)=>{const s=net.createConnection({host:'127.0.0.1',port});const chunks=[];s.setTimeout(1500,()=>s.destroy());s.once('connect',()=>s.write(frame));s.on('data',c=>chunks.push(c));s.on('error',reject);s.on('close',()=>resolve(Buffer.concat(chunks)));});}
async function run(){
 let points=0;
 for(const pod of PODS){
  const defs=devicesFor(pod.id),bench=await createDeviceBench(defs);
  try{
   const readings=defs.map(d=>readFixture(d,d.quantity==='grid_frequency'?49.9:d.quantity==='intake_temperature'?-12.3:d.fixtureValue,false));
   const result=await bench.readAll(readings);
   const expected=defs.filter(d=>['modbus','redfish'].includes(d.adapter));
   assert.equal(Object.keys(result).length,expected.length);points+=expected.length;
   for(const d of expected)assert.deepEqual(result[d.quantity],readings.find(r=>r.quantity===d.quantity));
   assert.equal(result.grid_frequency.value,49.9);
   if(pod.kind==='air')assert.equal(result.intake_temperature.value,-12.3);
   const bad=readings.map(r=>r.quantity==='grid_frequency'?{...r,value:null,quality:'INVALID'}:r.quantity==='server_healthy'?{...r,value:false}:r);
   const failed=await bench.readAll(bad);assert.equal(failed.grid_frequency.value,null);assert.equal(failed.grid_frequency.quality,'UNAVAILABLE');assert.equal(failed.server_healthy.value,false);
   const write=requestFrame(1,0);write[7]=6;assert.equal((await raw(bench.ports.modbus,write)).length,0);
   const post=await fetch('http://127.0.0.1:'+bench.ports.redfish+'/redfish/v1/Systems/server_healthy',{method:'POST'});assert.equal(post.status,405);
   const d=defs.find(x=>x.quantity==='grid_frequency');assert.equal((await readRegister(bench.ports.modbus,22,65535,d)).quality,'UNAVAILABLE');assert.equal(decodeFrame(d,1,Buffer.alloc(3)).quality,'INVALID');
  }finally{await bench.close();}
 }
 assert.ok(points>5);
 console.log('PASS actual read-only TCP Modbus and HTTP Redfish fixture transport for '+points+' registered pod-point bindings; signed scaling, quality, invalid frames and write denial');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
