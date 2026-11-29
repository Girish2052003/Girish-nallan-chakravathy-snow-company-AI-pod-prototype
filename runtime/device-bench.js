'use strict';
// A private, read-only, loopback peripheral for the synthetic Modbus/Redfish bindings.
// Register addresses and Redfish fields are fixture data, NOT Snow/vendor maps.
const net=require('node:net'),http=require('node:http');
const {decode}=require('./connectors');
const HOST='127.0.0.1',DEADLINE=500,MAX_HTTP=4096,UNIT=1,FUNC=4;
const sample=(def,quality,value=null)=>({quantity:def.quantity,unit:def.unit,value,quality});
function requestFrame(transaction,address){
  const b=Buffer.alloc(12);b.writeUInt16BE(transaction,0);b.writeUInt16BE(6,4);b[6]=UNIT;b[7]=FUNC;b.writeUInt16BE(address,8);b.writeUInt16BE(1,10);return b;
}
function responseFrame(tx,raw){
  const b=Buffer.alloc(raw===null?9:11);b.writeUInt16BE(tx,0);b.writeUInt16BE(b.length-6,4);b[6]=UNIT;
  if(raw===null){b[7]=FUNC|0x80;b[8]=4;}else{b[7]=FUNC;b[8]=2;b.writeInt16BE(raw,9);}return b;
}
function decodeFrame(def,tx,b){
  if(!Buffer.isBuffer(b)||b.length<9||b.readUInt16BE(0)!==tx||b.readUInt16BE(2)!==0||b.readUInt16BE(4)!==b.length-6||b[6]!==UNIT)return sample(def,'INVALID');
  if(b.length===9&&b[7]===(FUNC|0x80)&&b[8]>0)return sample(def,'UNAVAILABLE');
  if(b.length!==11||b[7]!==FUNC||b[8]!==2)return sample(def,'INVALID');
  return sample(def,'SIMULATED',b.readInt16BE(9)/10);
}
function readRegister(port,transaction,address,def,timeout=DEADLINE){
  if(!Number.isInteger(port)||port<1||port>65535||!Number.isInteger(transaction)||transaction<0||transaction>65535||!Number.isInteger(address)||address<0||address>65535)throw Error('REGISTER_ARGUMENT');
  return new Promise(resolve=>{
    const socket=net.createConnection({host:HOST,port});let buffer=Buffer.alloc(0),done=false;
    const timer=setTimeout(()=>finish(sample(def,'UNAVAILABLE')),timeout);
    function finish(value){if(done)return;done=true;clearTimeout(timer);socket.destroy();resolve(value);}
    socket.once('connect',()=>socket.write(requestFrame(transaction,address)));
    socket.on('data',chunk=>{if(buffer.length+chunk.length>11)return finish(sample(def,'INVALID'));buffer=Buffer.concat([buffer,chunk]);if(buffer.length<6)return;
      const size=buffer.readUInt16BE(4)+6;if(![9,11].includes(size)||buffer.length>size)return finish(sample(def,'INVALID'));
      if(buffer.length===size)finish(decodeFrame(def,transaction,buffer));});
    socket.on('error',()=>finish(sample(def,'UNAVAILABLE')));
    socket.on('close',()=>finish(sample(def,buffer.length?'INVALID':'UNAVAILABLE')));
  });
}
async function listen(server){await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,HOST,resolve);});return server.address().port;}
function close(server,sockets){return new Promise(resolve=>{server.close(resolve);for(const socket of sockets)socket.destroy();});}
async function createDeviceBench(defs){
  const registers=defs.filter(d=>d.adapter==='modbus'&&typeof d.fixtureValue==='number');
  const redfish=defs.filter(d=>d.adapter==='redfish'&&typeof d.fixtureValue==='boolean');
  if(registers.length>125||redfish.length>32||new Set(defs.map(d=>d.quantity)).size!==defs.length)throw Error('BENCH_INVENTORY');
  const maps=new Map(registers.map((d,i)=>[i,d])),values=new Map(),tcpSockets=new Set(),httpSockets=new Set();
  let closing,tx=0;
  const tcp=net.createServer(socket=>{
    tcpSockets.add(socket);socket.once('close',()=>tcpSockets.delete(socket));socket.on('error',()=>socket.destroy());
    const timeout=setTimeout(()=>socket.destroy(),1000);socket.once('close',()=>clearTimeout(timeout));
    let buffer=Buffer.alloc(0),sent=false;
    socket.on('data',chunk=>{
      if(sent||buffer.length+chunk.length>12)return socket.destroy();
      buffer=Buffer.concat([buffer,chunk]);if(buffer.length<12)return;
      // Deny all writes and unrecognized read operations before looking at values.
      if(buffer.readUInt16BE(2)!==0||buffer.readUInt16BE(4)!==6||buffer[6]!==UNIT||buffer[7]!==FUNC||buffer.readUInt16BE(10)!==1)return socket.destroy();
      const address=buffer.readUInt16BE(8),def=maps.get(address),v=def&&values.get(def.quantity);
      const raw=v?.quality==='SIMULATED'&&Number.isFinite(v.value)?Math.round(v.value*10):null;
      sent=true;socket.end(responseFrame(buffer.readUInt16BE(0),raw!==null&&raw>=-32768&&raw<=32767?raw:null));
    });
  });
  tcp.maxConnections=128;
  const web=http.createServer((req,res)=>{
    if(req.method!=='GET'||req.headers.host!==HOST+':'+web.address().port){res.writeHead(405);return res.end();}
    const prefix='/redfish/v1/Systems/';if(!req.url.startsWith(prefix)){res.writeHead(404);return res.end();}
    const def=redfish.find(d=>req.url===prefix+encodeURIComponent(d.quantity));
    if(!def){res.writeHead(404);return res.end();}
    const v=values.get(def.quantity);
    if(v?.quality!=='SIMULATED'||typeof v.value!=='boolean'){res.writeHead(503);return res.end();}
    res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({Id:def.quantity,Status:{Health:v.value?'OK':'Critical'}}));
  });
  web.maxConnections=64;web.requestTimeout=1000;web.headersTimeout=1000;web.on('connection',s=>{httpSockets.add(s);s.once('close',()=>httpSockets.delete(s));});
  let port,webPort;
  try{port=await listen(tcp);webPort=await listen(web);}catch(e){if(tcp.listening)await close(tcp,tcpSockets);if(web.listening)await close(web,httpSockets);throw e;}
  async function readRedfish(def){
    try{
      const r=await fetch('http://'+HOST+':'+webPort+'/redfish/v1/Systems/'+encodeURIComponent(def.quantity),{redirect:'error',signal:AbortSignal.timeout(DEADLINE)});
      if(!r.ok)return sample(def,'UNAVAILABLE');
      if(!/^application\/json/i.test(r.headers.get('content-type')||''))return sample(def,'INVALID');
      let size=0;const chunks=[];for await(const c of r.body){size+=c.length;if(size>MAX_HTTP)return sample(def,'INVALID');chunks.push(Buffer.from(c));}
      const v=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(v.Id!==def.quantity)return sample(def,'INVALID');
      return decode(def,v);
    }catch{return sample(def,'UNAVAILABLE');}
  }
  return {inventory:registers.map((d,address)=>({quantity:d.quantity,unit:d.unit,address,scale:0.1,signed:true,access:'FC04_READ_ONLY_FIXTURE'})),
    ports:{modbus:port,redfish:webPort},async readAll(readings){
      if(closing)throw Error('BENCH_CLOSED');
      values.clear();for(const r of readings){if(r&&typeof r.quantity==='string')values.set(r.quantity,r);}
      const results=await Promise.all([...registers.map((d,i)=>readRegister(port,tx=(tx+1)&65535,i,d)),...redfish.map(readRedfish)]);
      return Object.fromEntries(results.map(v=>[v.quantity,v]));
    },close(){if(!closing)closing=Promise.all([close(tcp,tcpSockets),close(web,httpSockets)]);return closing;}};
}
module.exports={createDeviceBench,readRegister,requestFrame,decodeFrame};
