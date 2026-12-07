'use strict';
const assert=require('node:assert/strict');
const net=require('node:net'),udp=require('node:dgram');
const {bench,createTelemetryBench,DEFINITIONS,modbusRequest,snmpPacket}=require('../runtime/snow-v6/bench');
const {createNormalizer}=require('../runtime/snow-v6/telemetry');
async function rejectedTCP(port,request){
  return new Promise((resolve,reject)=>{
    const socket=net.createConnection({host:'127.0.0.1',port});let chunks=[];
    socket.setTimeout(400,()=>{socket.destroy();reject(Error('Expected denied TCP request to close'));});
    socket.on('error',reject);socket.on('connect',()=>socket.write(request));
    socket.on('data',x=>chunks.push(x));socket.on('close',()=>resolve(Buffer.concat(chunks)));
  });
}
async function rejectedUDP(port,request){
  const socket=udp.createSocket('udp4');
  try{
    await new Promise(resolve=>socket.bind(0,'127.0.0.1',resolve));
    return await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>resolve(true),200);
      socket.on('error',e=>{clearTimeout(timer);reject(e);});
      socket.on('message',()=>{clearTimeout(timer);resolve(false);});socket.send(request,port,'127.0.0.1');
    });
  }finally{socket.close();}
}
async function main(){
  for(const def of DEFINITIONS)for(const unusable of ['UNAVAILABLE','INVALID','BAD_VALUE']){
    const n=createNormalizer(),raw={quantity:def.quantity,unit:def.unit,quality:'SIMULATED',value:def.type==='boolean'?true:25};
    assert(n.normalize(def,raw,{sequence:1,observedAtMs:1000,receivedAtMs:1000}).usable);
    const adverse=unusable==='BAD_VALUE'?{...raw,value:NaN}:{...raw,quality:unusable,value:null};
    assert(!n.normalize(def,adverse,{sequence:3,observedAtMs:1100,receivedAtMs:1100}).usable);
    assert.equal(n.normalize(def,raw,{sequence:2,observedAtMs:1050,receivedAtMs:1050}).reason,'OUT_OF_ORDER');
    assert.equal(n.normalize(def,raw,{sequence:3,observedAtMs:1100,receivedAtMs:1100}).reason,'OUT_OF_ORDER');
    assert(n.normalize(def,raw,{sequence:4,observedAtMs:1200,receivedAtMs:1200}).usable);
  }
  console.log('PASS T02 newer missing, invalid and malformed-value observations fence old good readings for all three protocols; only a newer valid observation recovers');
  await assert.rejects(()=>createTelemetryBench({host:'192.0.2.1'}),/LOOPBACK_ONLY/);
  await assert.rejects(()=>createTelemetryBench({host:'0.0.0.0'}),/LOOPBACK_ONLY/);
  await assert.rejects(()=>createTelemetryBench({mode:'production'}),/BENCH_MODE/);
  const modes={ok:['SIMULATED','FRESH'],stale:['STALE','STALE'],missing:['UNAVAILABLE','MISSING'],corrupt:['INVALID','INVALID'],invalid:['INVALID','INVALID'],nan:['INVALID','INVALID']};
  for(const [mode,[quality,freshness]] of Object.entries(modes)){
    const readings=await bench(mode,{clock:()=>100000,modes:Object.fromEntries(DEFINITIONS.map(d=>[d.protocol,mode]))});
    for(const def of DEFINITIONS){
      const r=readings[def.quantity];
      assert.equal(r.quality,quality,mode+':'+def.protocol+':quality');
      assert.equal(r.freshness,freshness,mode+':'+def.protocol+':freshness');
      assert.equal(r.transport,'REAL_LOOPBACK_SOCKET');assert(r.simulation);
      assert.equal(r.usable,mode==='ok');assert.equal(r.protocol,def.protocol);
      if(mode==='ok')assert.equal(typeof r.value,def.type);else assert.equal(r.value,null);
      if(mode==='stale'){assert.equal(r.ageMs,30001);assert.equal(r.timestampOrigin,'SIMULATED_CAPTURE_TIMESTAMP');assert.equal(typeof r.lastObservedValue,def.type);}
      if(def.protocol==='snmp')assert.equal(r.transportSecurity,'SNMPv2c_FIXTURE_NOT_SECURE_FIELD_TRANSPORT');
    }
    console.log('PASS T02 actual Modbus TCP/SNMP UDP/Redfish HTTP loopback reads: '+mode+' -> '+quality+' / '+freshness);
  }
  for(const def of DEFINITIONS){
    const norm=createNormalizer({clock:()=>100000}),raw={quantity:def.quantity,unit:def.unit,quality:'SIMULATED',value:def.type==='boolean'?true:25};
    const read=(rawOverride={},metaOverride={})=>norm.normalize(def,{...raw,...rawOverride},{sequence:1,observedAtMs:100000,receivedAtMs:100000,...metaOverride});
    // Each malformed-value predicate gets an independent input envelope. A
    // rejected value still advances ordering when its collector envelope is valid.
    const bad=(rawOverride={},metaOverride={})=>createNormalizer().normalize(def,{...raw,...rawOverride},{sequence:3,observedAtMs:100002,receivedAtMs:100002,...metaOverride});
    assert.equal(read().freshness,'FRESH');
    assert.equal(read().reason,'OUT_OF_ORDER'); // duplicate must not refresh knowledge
    assert.equal(read({},{sequence:2,observedAtMs:99999,receivedAtMs:100001}).reason,'OUT_OF_ORDER');
    assert.equal(read({},{sequence:2,observedAtMs:100001,receivedAtMs:100001}).freshness,'FRESH');
    assert.equal(bad({value:NaN}).reason,'INVALID_VALUE');
    assert.equal(bad({value:Infinity}).reason,'INVALID_VALUE');
    if(def.type==='number'){
      assert.equal(bad({value:-1}).reason,'OUT_OF_RANGE');
      assert.equal(bad({value:def.max+1}).reason,'OUT_OF_RANGE');
    }
    assert.equal(read({unit:'wrong'},{sequence:3,observedAtMs:100002,receivedAtMs:100002}).reason,'IDENTITY_OR_UNIT');
    assert.equal(read({quantity:'another-device'},{sequence:3,observedAtMs:100002,receivedAtMs:100002}).reason,'IDENTITY_OR_UNIT');
    assert.equal(read({},{sequence:3,correlation:2,expectedCorrelation:3,observedAtMs:100002,receivedAtMs:100002}).reason,'CORRELATION');
    assert.equal(read({},{sequence:3,observedAtMs:100100,receivedAtMs:100002}).reason,'FUTURE_OBSERVATION');
    assert.equal(read({},{sequence:3,observedAtMs:100001,receivedAtMs:100000}).reason,'FUTURE_OBSERVATION');
    assert.equal(read({},{sequence:3,observedAtMs:100000,receivedAtMs:100000}).reason,'OUT_OF_ORDER');
    const stale=read({},{sequence:3,observedAtMs:100002,receivedAtMs:130003});
    assert.equal(stale.quality,'STALE');assert(!stale.usable);assert.equal(stale.value,null);
    assert.equal(stale.lastObservedValue,raw.value);
    const zero=read({value:def.type==='boolean'?false:0},{sequence:4,observedAtMs:130004,receivedAtMs:130004});
    assert.equal(zero.value,def.type==='boolean'?false:0);assert(zero.usable);
    assert.equal(read({quality:'UNAVAILABLE',value:null},{sequence:5,observedAtMs:130005,receivedAtMs:130005}).freshness,'MISSING');
    assert.equal(read({},{sequence:NaN}).reason,'INVALID_METADATA');
    console.log('PASS T02 '+def.protocol+' normalization: replay, observation/receipt ordering, NaN/infinity, unit/device/correlation, future time, stale late arrival, missing and valid zero');
  }
  for(const def of DEFINITIONS){
    const normalizer=createNormalizer({clock:()=>100000}),raw={quantity:def.quantity,unit:def.unit,quality:'SIMULATED',value:def.type==='boolean'?true:25};
    const a={...def,podId:'XS-A',deviceId:'device-1'},b={...def,podId:'XS-B',deviceId:'device-1'},c={...def,podId:'XS-A',deviceId:'device-2'};
    assert.equal(normalizer.normalize(a,raw,{sequence:1}).freshness,'FRESH');
    assert.equal(normalizer.normalize(b,raw,{sequence:1}).freshness,'FRESH');
    assert.equal(normalizer.normalize(c,raw,{sequence:1}).freshness,'FRESH');
    assert.equal(normalizer.normalize(a,raw,{sequence:1}).reason,'OUT_OF_ORDER');
    assert.equal(normalizer.normalize(a,raw,{sequence:2,podId:'XS-B',deviceId:'device-1'}).reason,'IDENTITY_OR_UNIT');
    assert.equal(normalizer.normalize(a,raw,{sequence:2,podId:'XS-A'}).reason,'IDENTITY_OR_UNIT');
    assert.equal(normalizer.normalize(a,{...raw,podId:'XS-A',deviceId:'device-2'},{sequence:2}).reason,'IDENTITY_OR_UNIT');
    assert.equal(normalizer.normalize(a,raw,{sequence:2,podId:'XS-A',deviceId:'device-1'}).freshness,'FRESH');
    assert.throws(()=>normalizer.normalize({...def,podId:'XS-A'},raw),/TELEMETRY_DEFINITION/);
    assert.throws(()=>normalizer.normalize({...def,podId:'XS-A',deviceId:'bad/device'},raw),/TELEMETRY_DEFINITION/);
    assert.equal(normalizer.normalize(def,raw,{podId:'XS-A',deviceId:'device-1'}).reason,'IDENTITY_OR_UNIT');
  }
  const negative=await bench('ok',{values:{modbus:-1}});
  assert.equal(negative.pm01Power.reason,'OUT_OF_RANGE');assert(!negative.pm01Power.usable);
  console.log('PASS T02 fleet history is scoped per pod/device/protocol/quantity; same-sequence independent devices accepted, identity substitution denied; synthetic numeric ranges enforced');
  const fixture=await createTelemetryBench();
  try{
    const before=await fixture.readAll();
    const write=modbusRequest(7);write[7]=6;
    assert.equal((await rejectedTCP(fixture.ports.modbus,write)).length,0);
    const wrongAddress=modbusRequest(7);wrongAddress.writeUInt16BE(65535,8);
    assert.equal((await rejectedTCP(fixture.ports.modbus,wrongAddress)).length,0);
    const set=snmpPacket(7,false);set[set.indexOf(0xa0)]=0xa3;
    assert(await rejectedUDP(fixture.ports.snmp,set));
    const patch=await fetch('http://127.0.0.1:'+fixture.ports.redfish+'/redfish/v1/Systems/bmcHealth',{method:'PATCH',headers:{'Content-Type':'application/json'},body:'{"PowerState":"Off"}'});
    assert.equal(patch.status,405);
    const reset=await fetch('http://127.0.0.1:'+fixture.ports.redfish+'/redfish/v1/Systems/bmcHealth/Actions/ComputerSystem.Reset',{method:'POST'});
    assert.equal(reset.status,405);
    const after=await fixture.readAll();
    for(const def of DEFINITIONS){assert.equal(before[def.quantity].value,after[def.quantity].value);assert.equal(after[def.quantity].freshness,'FRESH');assert.equal(after[def.quantity].sequence,2);}
    assert(!('write' in fixture));assert(!('set' in fixture));
    console.log('PASS T02 real-socket negative operations: Modbus write/address denial, SNMP SET ignored, Redfish PATCH/reset denied; reads unchanged; external targets rejected');
  }finally{await fixture.close();}
  await assert.rejects(()=>fixture.readAll(),/BENCH_CLOSED/);
  console.log('VERIFIED IN SIMULATION: real loopback protocol I/O and negative quality behavior. Actual Snow device maps, calibration, SNMPv3, Redfish TLS/auth and authorized hardware remain open.');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
