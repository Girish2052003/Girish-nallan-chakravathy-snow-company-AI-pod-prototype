'use strict';

const http=require('node:http');
const {snapshot,create}=require('../../runtime/snow-v6/model');
const [action,address,portString,expectedPeer]=process.argv.slice(2);
const port=Number(portString);
const addresses=['10.64.110.2','10.77.0.2','127.0.0.1'];
if (!addresses.includes(address) || !Number.isInteger(port) || port<1024 || port>65535) throw Error('FIXTURE_ADDRESS');
if(action==='serve') {
  http.createServer((req,res)=>{
    if(req.method!=='GET'||req.url!=='/fixture/snapshot'){
      res.writeHead(404,{'Connection':'close'});res.end();return;
    }
    const s=snapshot(create('XS','XS-NETWORK'));
    res.writeHead(200,{'Content-Type':'application/json','Connection':'close'});
    res.end(JSON.stringify({scope:'ISOLATED_NETWORK_FIXTURE',peer:req.socket.remoteAddress,
      pod:s.pod,profile:s.profile,revision:s.revision,reportedServers:s.servers.length,
      captureTime:s.at,physicalWrites:0}));
  }).listen(port,address);
} else if(action==='verify') {
  let input='';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data',s=>{input+=s;if(input.length>4096)throw Error('READBACK_SIZE');});
  process.stdin.on('end',()=>{
    const r=JSON.parse(input);
    if(r.scope!=='ISOLATED_NETWORK_FIXTURE'||r.peer!==expectedPeer||r.pod!=='XS-NETWORK'||
      r.profile!=='XS'||r.reportedServers!==9||r.captureTime!==0||r.physicalWrites!==0) throw Error('READBACK_MISMATCH');
    console.log(JSON.stringify(r));
  });
} else throw Error('FIXTURE_ACTION');
