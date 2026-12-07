'use strict';
// Separate process boundaries for packaging only. Simulation results, no real control API.
const http=require('node:http');
const {create,step,snapshot}=require('./model');
const fixedPort=8080, maxBytes=65536;
function service({role,profile='XS',pod='XS-01',edgeUrl,host='127.0.0.1',port=0,interval=1000}){
  if(!['edge','noc'].includes(role))throw Error('ROLE');
  if(role==='noc'){
    const u=new URL(edgeUrl);
    if(u.protocol!=='http:'||!['127.0.0.1','snow-v6-edge'].includes(u.hostname)||u.username||u.password||u.pathname!=='/state'||u.search||u.hash)throw Error('FIXTURE_URL');
  }
  let edge=role==='edge'?step(create(profile,pod),{at:0,kind:'clock'}):null;
  let latest=null,error=true,busy=false;
  async function poll(){
    if(role!=='noc'||busy)return;
    busy=true;
    try{
      const res=await fetch(edgeUrl,{redirect:'error',signal:AbortSignal.timeout(600)});
      if(!res.ok)throw Error('EDGE');
      let size=0; const chunks=[];
      for await(const c of res.body){size+=c.length;if(size>maxBytes)throw Error('SIZE');chunks.push(Buffer.from(c));}
      const next=JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if(next.mode!=='SIMULATION_ONLY'||next.role!=='edge'||!next.snapshot||!Number.isSafeInteger(next.snapshot.at))throw Error('STATE');
      latest=next.snapshot;error=false;
    }catch{error=true;} finally{busy=false;}
  }
  const timer=setInterval(()=>{
    if(edge) edge=step(edge,{at:edge.now+1,kind:'clock'});
    else void poll();
  },interval);
  const srv=http.createServer((req,res)=>{
    if(req.method!=='GET'||!['/state','/health'].includes(req.url)){res.writeHead(404);res.end();return;}
    res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});
    res.end(JSON.stringify(req.url==='/health'?{ok:true,mode:'SIMULATION_ONLY'}:
      role==='edge'?{role,mode:'SIMULATION_ONLY',snapshot:snapshot(edge)}:
        {role,mode:'SIMULATION_ONLY',quality:error?'STALE_OR_UNAVAILABLE':'FIXTURE',snapshot:latest}));
  });
  srv.requestTimeout=1000;srv.headersTimeout=1000;srv.maxConnections=16;
  srv.on('close',()=>clearInterval(timer));
  srv.once('error',()=>clearInterval(timer));
  return srv.listen(port,host);
}
if(require.main===module){
  // Binding beyond loopback is opt-in and intended only inside isolated fixture containers.
  const role=process.argv[2];service({role,profile:process.env.SNOW_PROFILE||'XS',pod:process.env.SNOW_POD||'XS-01',
    edgeUrl:process.env.SNOW_EDGE_URL,port:fixedPort,host:process.env.SNOW_FIXTURE_CONTAINER==='yes'?'0.0.0.0':'127.0.0.1'});
}
module.exports={service};
