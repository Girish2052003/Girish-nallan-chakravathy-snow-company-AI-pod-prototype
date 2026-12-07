'use strict';
// Actual socket reads of synthetic devices. No endpoint can be configured outside
// loopback; no physical write client exists. Addresses/OIDs/fields are fixtures,
// NOT Snow/vendor device maps. SNMPv2c/HTTP below are NOT secure field transports.
const net=require('node:net'),http=require('node:http'),udp=require('node:dgram');
const {randomInt,randomUUID}=require('node:crypto');
const {createNormalizer}=require('./telemetry');
const HOST='127.0.0.1',OID=Buffer.from('2b0601040181fd590100','hex'),COMMUNITY=Buffer.from('fixture-only');
const DEFINITIONS=Object.freeze([
  // Bounds describe this synthetic import-meter/current fixture, not protection
  // settings or commissioned device ranges. SNMP is the bounded 7-bit INTEGER.
  Object.freeze({protocol:'modbus',quantity:'pm01Power',unit:'kW',type:'number',min:0,max:1000}),
  Object.freeze({protocol:'snmp',quantity:'pduPhaseA',unit:'A',type:'number',min:0,max:127}),
  Object.freeze({protocol:'redfish',quantity:'bmcHealth',unit:'bool',type:'boolean'})
]);
const MODES=['ok','missing','corrupt','invalid','nan','stale'];
const sample=(d,quality,value=null,reason)=>({quantity:d.quantity,unit:d.unit,quality,value,reason});
const tlv=(tag,payload)=>{if(payload.length>127)throw Error('BER_LENGTH');return Buffer.concat([Buffer.from([tag,payload.length]),payload]);};
const join=(tag,...xs)=>tlv(tag,Buffer.concat(xs)),integer=n=>tlv(2,Buffer.from([n]));
function snmpPacket(id,response,value=25,invalidValue=false){
  return join(0x30,integer(1),tlv(4,COMMUNITY),
    join(response?0xa2:0xa0,integer(id),integer(0),integer(0),
      join(0x30,join(0x30,tlv(6,OID),response?(invalidValue?tlv(4,Buffer.from('NaN')):integer(value)):tlv(5,Buffer.alloc(0))))));
}
function modbusRequest(id){
  const b=Buffer.alloc(12);b.writeUInt16BE(id,0);b.writeUInt16BE(6,4);b[6]=1;b[7]=4;b.writeUInt16BE(2,10);return b;
}
function modbusResponse(id,value){
  const b=Buffer.alloc(13);b.writeUInt16BE(id,0);b.writeUInt16BE(7,4);b[6]=1;b[7]=4;b[8]=4;b.writeFloatBE(value,9);return b;
}
async function createTelemetryBench(options={}){
  if(options.host!==undefined&&options.host!==HOST)throw Error('LOOPBACK_ONLY');
  const timeout=options.timeoutMs??150,clock=options.clock??Date.now,staleMs=options.staleMs??30000;
  if(!Number.isSafeInteger(timeout)||timeout<10||timeout>2000)throw Error('BENCH_TIMEOUT');
  const modes=Object.fromEntries(DEFINITIONS.map(d=>[d.protocol,options.modes?.[d.protocol]??options.mode??'ok']));
  if(Object.values(modes).some(m=>!MODES.includes(m)))throw Error('BENCH_MODE');
  const values={modbus:126,snmp:25,redfish:true,...options.values};
  if(!Number.isFinite(values.modbus)||!Number.isInteger(values.snmp)||values.snmp<0||values.snmp>127||typeof values.redfish!=='boolean')throw Error('BENCH_VALUES');
  const normalizer=createNormalizer({clock,staleMs}),sequence={modbus:0,snmp:0,redfish:0};
  const tcpSockets=new Set(),webSockets=new Set(),snmpRequests=new Map();
  let closed=false;
  const tcp=net.createServer(socket=>{
    tcpSockets.add(socket);socket.once('close',()=>tcpSockets.delete(socket));socket.on('error',()=>socket.destroy());
    socket.setTimeout(timeout*2,()=>socket.destroy());let buffer=Buffer.alloc(0),sent=false;
    socket.on('data',chunk=>{
      if(sent||buffer.length+chunk.length>12)return socket.destroy();
      buffer=Buffer.concat([buffer,chunk]);if(buffer.length<12)return;
      // Only a two-register FC04 read of fictional address zero is supported.
      if(buffer.readUInt16BE(2)!==0||buffer.readUInt16BE(4)!==6||buffer[6]!==1||buffer[7]!==4||buffer.readUInt16BE(8)!==0||buffer.readUInt16BE(10)!==2)return socket.destroy();
      sent=true;const m=modes.modbus;if(m==='missing')return;
      const tx=buffer.readUInt16BE(0),reply=modbusResponse(m==='corrupt'?(tx+1)&65535:tx,m==='nan'?NaN:values.modbus);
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
  const web=http.createServer((req,res)=>{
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
  async function close(){if(!closed){closed=true;await Promise.all([shutdownTCP(tcp,tcpSockets),shutdownTCP(web,webSockets),shutdownUDP(datagram)]);}}
  let ports;
  try{ports={modbus:await listen(tcp),snmp:await bind(datagram),redfish:await listen(web)};}catch(e){await close();throw e;}
  function readModbus(def){
    return new Promise(resolve=>{
      const tx=randomInt(0,65536),socket=net.createConnection({host:HOST,port:ports.modbus});let buffer=Buffer.alloc(0),done=false;
      const timer=setTimeout(()=>finish(sample(def,'UNAVAILABLE')),timeout);
      function finish(v){if(done)return;done=true;clearTimeout(timer);socket.destroy();resolve(v);}
      socket.once('connect',()=>socket.write(modbusRequest(tx)));
      socket.on('data',chunk=>{
        if(buffer.length+chunk.length>13)return finish(sample(def,'INVALID',null,'MODBUS_LENGTH'));
        buffer=Buffer.concat([buffer,chunk]);if(buffer.length<6)return;
        if(buffer.readUInt16BE(4)!==7)return finish(sample(def,'INVALID',null,'MODBUS_LENGTH'));
        if(buffer.length<13)return;
        if(buffer.readUInt16BE(0)!==tx||buffer.readUInt16BE(2)!==0||buffer[6]!==1||buffer[7]!==4||buffer[8]!==4)return finish(sample(def,'INVALID',null,'MODBUS_CORRELATION_OR_SHAPE'));
        finish(sample(def,'SIMULATED',buffer.readFloatBE(9)));
      });
      socket.on('error',()=>finish(sample(def,'UNAVAILABLE')));
      socket.on('close',()=>finish(sample(def,buffer.length?'INVALID':'UNAVAILABLE')));
    });
  }
  async function readSnmp(def){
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
    const correlation=randomUUID();
    try{
      const response=await fetch('http://'+HOST+':'+ports.redfish+'/redfish/v1/Systems/bmcHealth',{
        method:'GET',redirect:'error',headers:{'X-Fixture-Request-Id':correlation},signal:AbortSignal.timeout(timeout)});
      if(!response.ok)return sample(def,'UNAVAILABLE');
      if(response.headers.get('x-fixture-request-id')!==correlation||!/^application\/json/i.test(response.headers.get('content-type')||''))return sample(def,'INVALID',null,'REDFISH_CORRELATION_OR_TYPE');
      let size=0;const chunks=[];for await(const chunk of response.body){size+=chunk.length;if(size>4096)return sample(def,'INVALID',null,'REDFISH_LENGTH');chunks.push(Buffer.from(chunk));}
      let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return sample(def,'INVALID',null,'REDFISH_JSON');}
      if(body.Id!==def.quantity||!['OK','Warning','Critical'].includes(body.Status?.Health))return sample(def,'INVALID',null,'REDFISH_IDENTITY_OR_VALUE');
      return sample(def,'SIMULATED',body.Status.Health==='OK');
    }catch{return sample(def,'UNAVAILABLE');}
  }
  const readers={modbus:readModbus,snmp:readSnmp,redfish:readRedfish};
  async function readProtocol(protocol){
    if(closed)throw Error('BENCH_CLOSED');
    const def=DEFINITIONS.find(d=>d.protocol===protocol);if(!def)throw Error('BENCH_PROTOCOL');
    const raw=await readers[protocol](def),receivedAtMs=clock(),stale=modes[protocol]==='stale';
    const result=normalizer.normalize(def,raw,{sequence:++sequence[protocol],receivedAtMs,observedAtMs:stale?receivedAtMs-staleMs-1:receivedAtMs,
      timestampOrigin:stale?'SIMULATED_CAPTURE_TIMESTAMP':'COLLECTOR_RECEIPT'});
    return {...result,transport:'REAL_LOOPBACK_SOCKET',
      transportSecurity:protocol==='snmp'?'SNMPv2c_FIXTURE_NOT_SECURE_FIELD_TRANSPORT':protocol==='redfish'?'HTTP_LOOPBACK_FIXTURE_NOT_FIELD_TLS':'MODBUS_TCP_LOOPBACK_FIXTURE'};
  }
  return {host:HOST,ports,definitions:DEFINITIONS,readProtocol,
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
if(require.main===module)bench().then(x=>console.log(JSON.stringify(x,null,2)),e=>{console.error(e);process.exitCode=1;});
module.exports={bench,snmpFixture,createTelemetryBench,DEFINITIONS,modbusRequest,snmpPacket};
