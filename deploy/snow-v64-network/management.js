'use strict';

// Preserve the product collector's fixed loopback TLS identity. A transparent
// local TCP relay carries the TLS records over the private management VLAN.
const fs=require('node:fs'),path=require('node:path'),net=require('node:net');
const {controller}=require('../../runtime/snow-v6/identity');
const {issueRedfishFixtureIdentities,readOnlyServer,readSystemHealth}=require('../../runtime/snow-v6/redfish-transport');
const [action,dir,expected]=process.argv.slice(2);
const pod='XS-NETWORK',id='XS-NETWORK-BMC-01',port=18444,managementAddress='10.64.110.2';
const serverFile=path.join(dir,'server.json'),clientFile=path.join(dir,'client.json'),stateFile=path.join(dir,'authority.sqlite');
async function run(){
  if(!path.isAbsolute(dir))throw Error('PRIVATE_FIXTURE_DIRECTORY_REQUIRED');
  if(action==='prepare'){
    const authority=controller({stateFile});
    try{
      authority.approvePod(pod,'XS');
      const fixture=issueRedfishFixtureIdentities([id],{authority,podId:pod})[id];
      fs.writeFileSync(serverFile,JSON.stringify({systemId:id,server:fixture.server}),{flag:'wx',mode:0o600});
      fs.writeFileSync(clientFile,JSON.stringify(fixture.client),{flag:'wx',mode:0o600});
    }finally{authority.close();}
  }else if(action==='serve'||action==='loopback-serve'){
    const fixture=JSON.parse(fs.readFileSync(serverFile,'utf8'));
    readOnlyServer(fixture,'ok',true).listen(port,action==='serve'?managementAddress:'127.0.0.1');
  }else if(action==='relay'){
    net.createServer(local=>{
      const remote=net.connect({host:managementAddress,port});
      const close=()=>{local.destroy();remote.destroy();};
      local.on('error',close);local.on('close',close);remote.on('error',close);remote.on('close',close);
      remote.setTimeout(1800,close);
      local.pipe(remote);remote.pipe(local);
    }).listen(port,'127.0.0.1');
  }else if(action==='read'){
    if(!['SIMULATED','UNAVAILABLE'].includes(expected))throw Error('EXPECTED_QUALITY');
    const authority=controller({stateFile});
    try{
      const client=JSON.parse(fs.readFileSync(clientFile,'utf8'));
      client.enrolled=key=>authority.acceptsPeer(pod,id,'bmc','telemetry:health',key);
      const result=await readSystemHealth(port,id,client,1000);
      if(result.quality!==expected || (expected==='SIMULATED' && result.value!==true))throw Error('MANAGEMENT_READBACK_'+result.quality);
      console.log('PASS enrolled Redfish mTLS application read '+result.quality);
    }finally{authority.close();}
  }else throw Error('FIXTURE_ACTION');
}
run().catch(e=>{console.error(e.message);process.exitCode=1;});
