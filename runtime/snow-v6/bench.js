'use strict';
// Actual socket reads of synthetic devices. No endpoint can be configured outside
// loopback; no physical write client exists. Addresses/OIDs/fields are fixtures,
// not Snow/vendor device maps. Select the authPriv and mutually pinned TLS profiles
// for protected fixtures. The existing v2c/HTTP profile remains loopback-only.
const net=require('node:net'),http=require('node:http'),udp=require('node:dgram');
const {randomInt,randomUUID}=require('node:crypto');
const {createNormalizer,DEFINITIONS,DEVICE_IDS}=require('./telemetry');
const {ELECTRICAL,HEAT}=require('./meter-schema');
const {createSnmpV3Fixture}=require('./snmpv3-transport');
const {issueRedfishFixtureIdentities,readOnlyServer,readSystemHealth}=require('./redfish-transport');
const HOST='127.0.0.1',OID=Buffer.from('2b0601040181fd590100','hex'),COMMUNITY=Buffer.from('fixture-only');
const MODES=['ok','missing','corrupt','invalid','nan','stale'];
const sample=(d,quality,value=null,reason)=>({quantity:d.quantity,unit:d.unit,quality,value,reason});
const tlv=(tag,payload)=>{if(payload.length>127)throw Error('BER_LENGTH');return Buffer.concat([Buffer.from([tag,payload.length]),payload]);};
const join=(tag,...xs)=>tlv(tag,Buffer.concat(xs)),integer=n=>tlv(2,Buffer.from([n]));
function snmpPacket(id,response,value=25,invalidValue=false){
  return join(0x30,integer(1),tlv(4,COMMUNITY),
    join(response?0xa2:0xa0,integer(id),integer(0),integer(0),
      join(0x30,join(0x30,tlv(6,OID),response?(invalidValue?tlv(4,Buffer.from('NaN')):integer(value)):tlv(5,Buffer.alloc(0))))));
}
// Each simulated unit has its own read-only FC04 block starting at address zero.
// Units and channels reuse the meter contract. Addresses are simulator-only.
const pm01Fields=Object.entries(ELECTRICAL).flatMap(([quantity,definition])=>
  (definition.channels??[null]).map(channel=>({quantity,channel,key:[quantity,channel].filter(Boolean).join('.'),definition})));
const heatFields=Object.entries(HEAT).map(([quantity,definition])=>({quantity,channel:null,key:quantity,definition}));
const defaultHeat={power:180,energy:500,flow:6.2,supplyTemperature:53,returnTemperature:28};
const defaultElectrical={energy:4096,apparentPower:144,powerFactor:0.875,
  'voltage.L1':230,'voltage.L2':231,'voltage.L3':229,
  'current.L1':201,'current.L2':207,'current.L3':209,'current.N':5};
function modbusRequest(id,registers=2,unitId=1){
  const b=Buffer.alloc(12);b.writeUInt16BE(id,0);b.writeUInt16BE(6,4);b[6]=unitId;b[7]=4;b.writeUInt16BE(registers,10);return b;
}
function modbusResponse(id,unitId,floats){
  const bytes=4*floats.length,b=Buffer.alloc(9+bytes);b.writeUInt16BE(id,0);b.writeUInt16BE(3+bytes,4);
  b[6]=unitId;b[7]=4;b[8]=bytes;floats.forEach((v,i)=>b.writeFloatBE(v,9+4*i));return b;
}
async function createTelemetryBench(options={}){
  if(options.host!==undefined&&options.host!==HOST)throw Error('LOOPBACK_ONLY');
  const snmpSecurity=Object.hasOwn(options,'snmpSecurity')?options.snmpSecurity:'v2c';
  if(Object.hasOwn(options,'redfishIdentity')&&(!options.redfishIdentity?.server||!options.redfishIdentity?.client))throw Error('REDFISH_IDENTITY');
  if(!['v2c','authPriv'].includes(snmpSecurity))throw Error('SNMP_SECURITY_PROFILE');
  if(options.snmpCredentialCase!==undefined&&snmpSecurity!=='authPriv')throw Error('SNMP_CREDENTIAL_CASE');
  const timeout=options.timeoutMs??150,clock=options.clock??Date.now,staleMs=options.staleMs??30000;
  if(!Number.isSafeInteger(timeout)||timeout<10||timeout>2000)throw Error('BENCH_TIMEOUT');
  const modes=Object.fromEntries(DEFINITIONS.map(d=>[d.protocol,options.modes?.[d.protocol]??options.mode??'ok']));
  if(Object.values(modes).some(m=>!MODES.includes(m)))throw Error('BENCH_MODE');
  const values={modbus:126,snmp:25,redfish:true,...options.values};
  if(!Number.isFinite(values.modbus)||!Number.isInteger(values.snmp)||values.snmp<0||values.snmp>127||typeof values.redfish!=='boolean')throw Error('BENCH_VALUES');
  const profile=options.profile??'XS';
  if(!['XS','P40'].includes(profile))throw Error('METER_FIXTURE_PROFILE');
  const podId=options.podId===undefined?profile:options.podId;
  if(typeof podId!=='string'||!/^[\w.-]{1,64}$/.test(podId))throw Error('METER_FIXTURE_POD');
  if(profile==='XS'&&options.heatValues!==undefined)throw Error('HM_FARM_REQUIRES_P40');
  const heat={...defaultHeat,...options.heatValues};
  if(Object.keys(heat).length!==heatFields.length||
    heatFields.some(f=>!Number.isFinite(heat[f.key])||!Number.isFinite(Math.fround(heat[f.key]))))throw Error('HM_FARM_FIXTURE_VALUES');
  const electrical={...defaultElectrical,power:values.modbus,...options.electricalValues};
  if(Object.keys(electrical).length!==pm01Fields.length||
    pm01Fields.some(f=>!Number.isFinite(electrical[f.key])||!Number.isFinite(Math.fround(electrical[f.key]))))throw Error('PM01_FIXTURE_VALUES');
  const meterUnits={
    1:{id:'PM-01',fields:pm01Fields,values:electrical,sizes:[2,2*pm01Fields.length]},
    ...(profile==='P40'?{2:{id:'HM-FARM',fields:heatFields,values:heat,sizes:[2*heatFields.length]}}:{})
  };
  const normalizer=createNormalizer({clock,staleMs}),sequence={modbus:0,snmp:0,redfish:0};
  let v3;
  const tcpSockets=new Set(),webSockets=new Set(),snmpRequests=new Map();
  let closed=false;
  const tcp=net.createServer(socket=>{
    tcpSockets.add(socket);socket.once('close',()=>tcpSockets.delete(socket));socket.on('error',()=>socket.destroy());
    socket.setTimeout(timeout*2,()=>socket.destroy());let buffer=Buffer.alloc(0),sent=false;
    socket.on('data',chunk=>{
      if(sent||buffer.length+chunk.length>12)return socket.destroy();
      buffer=Buffer.concat([buffer,chunk]);if(buffer.length<12)return;
      const registers=buffer.readUInt16BE(10),unitId=buffer[6],meter=meterUnits[unitId];
      if(buffer.readUInt16BE(2)!==0||buffer.readUInt16BE(4)!==6||!meter||buffer[7]!==4||
        buffer.readUInt16BE(8)!==0||!meter.sizes.includes(registers))return socket.destroy();
      sent=true;const m=modes.modbus;if(m==='missing')return;
      const tx=buffer.readUInt16BE(0),floats=meter.fields.slice(0,registers/2).map(f=>meter.values[f.key]);
      if(m==='nan')floats[0]=NaN;
      const reply=modbusResponse(m==='corrupt'?(tx+1)&65535:tx,unitId,floats);
      if(m==='invalid')reply[8]=3;socket.end(reply);
    });
  });
  const datagram=udp.createSocket('udp4');
  datagram.on('message',(buf,src)=>{
    if(src.address!==HOST)return;
    const pending=snmpRequests.get(src.port);
    if(!pending||!buf.equals(pending.request)||modes.snmp==='missing')return;
    const m=modes.snmp,id=m==='corrupt'?(pending.id===127?1:pending.id+1):pending.id;
    let reply=snmpPacket(id,true,values.snmp,m==='nan');
    if(m==='invalid'){reply=Buffer.from(reply);reply[1]--;}
    datagram.send(reply,src.port,HOST,()=>{});
  });
  const redfish=options.redfishIdentity;
  const web=redfish ? readOnlyServer(redfish,modes.redfish,values.redfish) : http.createServer((req,res)=>{
    if(req.method!=='GET'||req.headers.host!==HOST+':'+web.address().port){res.writeHead(405);return res.end();}
    if(req.url!=='/redfish/v1/Systems/bmcHealth'){res.writeHead(404);return res.end();}
    const m=modes.redfish;if(m==='missing')return;
    const correlation=req.headers['x-fixture-request-id'];
    res.writeHead(200,{'Content-Type':'application/json','X-Fixture-Request-Id':m==='corrupt'?'wrong-request':correlation??''});
    if(m==='invalid')return res.end('{malformed');
    res.end(JSON.stringify({Id:m==='corrupt'?'other-bmc':'bmcHealth',Status:{Health:m==='nan'?null:values.redfish?'OK':'Critical'}}));
  });
  tcp.maxConnections=64;web.maxConnections=64;web.requestTimeout=timeout*2;web.headersTimeout=timeout*2;
  web.on('connection',s=>{webSockets.add(s);s.once('close',()=>webSockets.delete(s));});
  const listen=s=>new Promise((resolve,reject)=>{s.once('error',reject);s.listen(0,HOST,()=>{s.off('error',reject);resolve(s.address().port);});});
  const bind=s=>new Promise((resolve,reject)=>{s.once('error',reject);s.bind(0,HOST,()=>{s.off('error',reject);resolve(s.address().port);});});
  const shutdownUDP=s=>new Promise(resolve=>{try{s.close(resolve);}catch{resolve();}});
  const shutdownTCP=(s,sockets)=>new Promise(resolve=>{if(!s.listening)return resolve();s.close(resolve);for(const socket of sockets)socket.destroy();});
  async function close(){if(!closed){closed=true;await Promise.all([shutdownTCP(tcp,tcpSockets),shutdownTCP(web,webSockets),v3?v3.close():shutdownUDP(datagram)]);}}
  let ports;
  try{
    if(snmpSecurity==='authPriv')v3=await createSnmpV3Fixture(values.snmp,modes.snmp,timeout,options.snmpCredentialCase);
    ports={modbus:await listen(tcp),snmp:v3?v3.port:await bind(datagram),redfish:await listen(web)};
  }catch(e){await close();throw e;}
  function readModbusFrame(count,unitId=1){
    const bytes=4*count;
    return new Promise(resolve=>{
      const tx=randomInt(0,65536),socket=net.createConnection({host:HOST,port:ports.modbus});let buffer=Buffer.alloc(0),done=false;
      const timer=setTimeout(()=>finish({quality:'UNAVAILABLE'}),timeout);
      function finish(v){if(done)return;done=true;clearTimeout(timer);socket.destroy();resolve(v);}
      socket.once('connect',()=>socket.write(modbusRequest(tx,2*count,unitId)));
      socket.on('data',chunk=>{
        if(buffer.length+chunk.length>9+bytes)return finish({quality:'INVALID',reason:'MODBUS_LENGTH'});
        buffer=Buffer.concat([buffer,chunk]);if(buffer.length<6)return;
        if(buffer.readUInt16BE(4)!==3+bytes)return finish({quality:'INVALID',reason:'MODBUS_LENGTH'});
        if(buffer.length<9+bytes)return;
        if(buffer.readUInt16BE(0)!==tx||buffer.readUInt16BE(2)!==0||buffer[6]!==unitId||buffer[7]!==4||buffer[8]!==bytes)return finish({quality:'INVALID',reason:'MODBUS_CORRELATION_OR_SHAPE'});
        finish({quality:'SIMULATED',values:Array.from({length:count},(_,i)=>buffer.readFloatBE(9+4*i))});
      });
      socket.on('error',()=>finish({quality:'UNAVAILABLE'}));
      socket.on('close',()=>finish({quality:buffer.length?'INVALID':'UNAVAILABLE'}));
    });
  }
  async function readModbus(def){
    const frame=await readModbusFrame(1);
    return sample(def,frame.quality,frame.values?.[0],frame.reason);
  }
  async function readMeter(unitId){
    if(closed)throw Error('BENCH_CLOSED');
    const meter=meterUnits[unitId];
    if(!meter)throw Error('HM_FARM_REQUIRES_P40');
    const order=++sequence.modbus;
    const frame=await readModbusFrame(meter.fields.length,unitId),receivedAtMs=clock(),stale=modes.modbus==='stale';
    const meta={sequence:order,receivedAtMs,observedAtMs:stale?receivedAtMs-staleMs-1:receivedAtMs,
      timestampOrigin:stale?'SIMULATED_CAPTURE_TIMESTAMP':'COLLECTOR_RECEIPT'};
    return meter.fields.map((f,i)=>{
      const def={...f.definition,type:'number',protocol:'modbus',quantity:f.key,podId,deviceId:meter.id};
      const raw=sample(def,frame.quality,frame.values?.[i],frame.reason);
      return {...normalizer.normalize(def,raw,meta),id:meter.id,quantity:f.quantity,channel:f.channel,
        transport:'REAL_LOOPBACK_SOCKET',fixtureUnit:unitId,fixtureRegister:2*i};
    });
  }
  async function readSnmp(def){
    if(v3){
      const raw=await v3.read();
      return sample(def,raw.quality,raw.value,raw.reason);
    }
    const client=udp.createSocket('udp4');let clientPort;
    try{
      clientPort=await bind(client);
      const id=randomInt(1,128),request=snmpPacket(id,false),expected=snmpPacket(id,true,values.snmp);
      snmpRequests.set(clientPort,{id,request});
      return await new Promise(resolve=>{
        let done=false;const timer=setTimeout(()=>finish(sample(def,'UNAVAILABLE')),timeout);
        function finish(v){if(done)return;done=true;clearTimeout(timer);resolve(v);}
        client.on('error',()=>finish(sample(def,'UNAVAILABLE')));
        client.on('message',(buf,src)=>{
          if(src.address!==HOST||src.port!==ports.snmp)return;
          if(buf.length!==expected.length||!buf.subarray(0,-1).equals(expected.subarray(0,-1))||buf.at(-1)>127)return finish(sample(def,'INVALID',null,'SNMP_CORRELATION_OR_SHAPE'));
          finish(sample(def,'SIMULATED',buf.at(-1)));
        });
        client.send(request,ports.snmp,HOST,e=>{if(e)finish(sample(def,'UNAVAILABLE'));});
      });
    }finally{if(clientPort)snmpRequests.delete(clientPort);await shutdownUDP(client);}
  }
  async function readRedfish(def){
    if(redfish){
      const raw=await readSystemHealth(ports.redfish,redfish.systemId,redfish.client,timeout);
      return sample(def,raw.quality,raw.value,raw.reason);
    }
    const correlation=randomUUID();
    try{
      const response=await fetch('http://'+HOST+':'+ports.redfish+'/redfish/v1/Systems/bmcHealth',{
        method:'GET',redirect:'error',headers:{'X-Fixture-Request-Id':correlation},signal:AbortSignal.timeout(timeout)});
      if(!response.ok)return sample(def,'UNAVAILABLE');
      if(response.headers.get('x-fixture-request-id')!==correlation||!/^application\/json/i.test(response.headers.get('content-type')||''))return sample(def,'INVALID',null,'REDFISH_CORRELATION_OR_TYPE');
      let size=0;const chunks=[];for await(const chunk of response.body){size+=chunk.length;if(size>4096)return sample(def,'INVALID',null,'REDFISH_LENGTH');chunks.push(Buffer.from(chunk));}
      let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return sample(def,'INVALID',null,'REDFISH_JSON');}
      if(body?.Id!==def.quantity||!['OK','Warning','Critical'].includes(body.Status?.Health))return sample(def,'INVALID',null,'REDFISH_IDENTITY_OR_VALUE');
      return sample(def,'SIMULATED',body.Status.Health==='OK');
    }catch{return sample(def,'UNAVAILABLE');}
  }
  const readers={modbus:readModbus,snmp:readSnmp,redfish:readRedfish};
  const security={modbus:'MODBUS_TCP_LOOPBACK_FIXTURE',
    snmp:v3?'SNMPv3_AUTHPRIV_SHA256_AES128':'SNMPv2c_FIXTURE_NOT_SECURE_FIELD_TRANSPORT',
    redfish:redfish?'REDFISH_MUTUALLY_PINNED_TLS_1_3':'HTTP_LOOPBACK_FIXTURE_NOT_FIELD_TLS'};
  async function readProtocol(protocol){
    if(closed)throw Error('BENCH_CLOSED');
    const definition=DEFINITIONS.find(d=>d.protocol===protocol);if(!definition)throw Error('BENCH_PROTOCOL');
    const def={...definition,podId:protocol==='redfish'&&redfish?redfish.podId:podId,
      deviceId:protocol==='redfish'&&redfish?redfish.systemId:DEVICE_IDS[protocol]};
    const requestSequence=++sequence[protocol];
    const raw=await readers[protocol](def),receivedAtMs=clock(),stale=modes[protocol]==='stale';
    const result=normalizer.normalize(def,raw,{sequence:requestSequence,receivedAtMs,observedAtMs:stale?receivedAtMs-staleMs-1:receivedAtMs,
      timestampOrigin:stale?'SIMULATED_CAPTURE_TIMESTAMP':'COLLECTOR_RECEIPT'});
    return {...result,transport:'REAL_LOOPBACK_SOCKET',transportSecurity:security[protocol],
      ...(protocol==='redfish'&&redfish?{fixtureSystem:redfish.systemId}:{})};
  }
  return {host:HOST,ports,definitions:DEFINITIONS,readProtocol,readElectricalMeter:()=>readMeter(1),readHeatMeter:()=>readMeter(2),
    async readAll(){const result=await Promise.all(DEFINITIONS.map(d=>readProtocol(d.protocol)));return Object.fromEntries(result.map(r=>[r.quantity,r]));},
    close};
}
async function bench(mode='ok',options={}){
  // Keep the original V6 shorthand and result order: 'corrupt' historically
  // corrupted SNMP while the other two fixture samples were absent. Explicit
  // per-protocol modes (or createTelemetryBench) exercise corruption of all three.
  const legacy=mode==='corrupt'?{modbus:'missing',redfish:'missing',snmp:'corrupt'}:{};
  const fixture=await createTelemetryBench({...options,mode,modes:{...legacy,...options.modes}});
  try{const r=await fixture.readAll();return {pm01Power:r.pm01Power,bmcHealth:r.bmcHealth,pduPhaseA:r.pduPhaseA};}finally{await fixture.close();}
}
async function snmpFixture(mode='ok',options={}){
  const fixture=await createTelemetryBench({...options,mode});
  try{return await fixture.readProtocol('snmp');}finally{await fixture.close();}
}
if(require.main===module){
  async function main(){
    const args=process.argv.slice(2);
    if(args.length>1||args.length===1&&args[0]!=='--protected')throw Error('Usage: node runtime/snow-v6/bench.js [--protected]');
    const options={};
    if(args.length){
      options.redfishIdentity=issueRedfishFixtureIdentities(['XS-01-BMC-01'],{podId:'XS-01'})['XS-01-BMC-01'];
      options.snmpSecurity='authPriv';
      options.timeoutMs=1000;
    }
    const results=await bench('ok',options);
    console.log(JSON.stringify(results,null,2));
    if(Object.values(results).some(r=>!r.usable))process.exitCode=1;
  }
  main().catch(error=>{console.error(error.message);process.exitCode=1;});
}
module.exports={bench,snmpFixture,issueRedfishFixtureIdentities,createTelemetryBench,DEFINITIONS,modbusRequest,snmpPacket};
