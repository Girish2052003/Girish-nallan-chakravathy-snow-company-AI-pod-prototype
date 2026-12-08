'use strict';
// Dedicated transport adapter, not a generic proxy. Existing push/workload APIs
// keep their loopback-only contract. Only the pinned fixture NOC service is a
// remote target; only four signed protocol routes cross the fixture network.
const http=require('node:http'),https=require('node:https');
const {timingSafeEqual}=require('node:crypto');
const {SERVICE}=require('./deployment-config');
const MAX_BODY=512*1024,TLS={minVersion:'TLSv1.3',maxVersion:'TLSv1.3'};
const routes=new Set(['POST /report','POST /bridge/observation','GET /api/dispatch','POST /api/result']);
const allowed=req=>routes.has(req.method+' '+req.url)&&req.headers.origin===undefined;
const constant=(a,b)=>{const x=Buffer.from(a||''),y=Buffer.from(b||'');return x.length===y.length&&timingSafeEqual(x,y);};
async function body(req){const chunks=[];let n=0;for await(const c of req){n+=c.length;if(n>MAX_BODY)throw Error('BODY_LIMIT');chunks.push(c);}return Buffer.concat(chunks);}
function send(res,status,value){if(!res.destroyed){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','Connection':'close'});res.end(Buffer.isBuffer(value)?value:JSON.stringify(value));}}
function limit(server){server.requestTimeout=2000;server.headersTimeout=2000;server.maxConnections=16;}
async function listen(server,host,port){await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,host,()=>{server.off('error',reject);resolve();});});}
const close=server=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});
function headers(req){return Object.fromEntries(['authorization','content-type','x-nexus-boot','x-snow-bridge-signature',
  ...(req.url==='/report'?['x-snow-frontier']:[])]
  .filter(k=>req.headers[k]!==undefined).map(k=>[k,req.headers[k]]));}
async function localFetch(url,req,bytes){
  const u=new URL(url);if(u.protocol!=='http:'||u.hostname!=='127.0.0.1')throw Error('LOCAL_CORE_REQUIRED');
  const r=await fetch(url,{method:req.method,headers:headers(req),body:req.method==='POST'?bytes:undefined,
    redirect:'error',signal:AbortSignal.timeout(1500)});
  const chunks=[];let n=0;for await(const c of r.body){n+=c.length;if(n>MAX_BODY)throw Error('RESPONSE_LIMIT');chunks.push(c);}
  return {status:r.status,bytes:Buffer.concat(chunks)};
}
async function startNocAdapter({config,reportUrl,bridgeUrl}){
  const byFingerprint=new Map(config.identities.map(i=>[i.tlsFingerprint,i]));
  const metrics={accepted:0,denied:0,failed:0};
  const server=https.createServer({...config.tls,...TLS,requestCert:true,rejectUnauthorized:true,handshakeTimeout:1500},async(req,res)=>{
    try{
      const peer=req.socket.authorized&&req.socket.getPeerX509Certificate(),identity=peer&&byFingerprint.get(peer.fingerprint256);
      if(!identity){metrics.denied++;return send(res,403,{error:'PINNED_FIXTURE_EDGE_REQUIRED'});}
      if(!allowed(req)){metrics.denied++;return send(res,404,{error:'SIGNED_PROTOCOL_ROUTES_ONLY'});}
      const bytes=await body(req);
      if(req.method==='GET'&&bytes.length)throw Error('GET_BODY');
      if(req.url==='/report'){
        const packet=JSON.parse(bytes.toString('utf8')),locator=JSON.parse(packet.payload);
        if(locator.pod!==identity.pod)throw Error('TLS_SOURCE_BINDING');
      }else if(!constant(req.headers.authorization,'Bearer '+identity.token))throw Error('TLS_WORKER_BINDING');
      const result=await localFetch(req.url==='/report'?reportUrl:bridgeUrl+req.url,req,bytes);
      metrics.accepted++;send(res,result.status,result.bytes);
    }catch(e){metrics.failed++;send(res,e.message==='BODY_LIMIT'?413:503,{error:e.message});}
  });
  limit(server);await listen(server,config.transport.mode==='CLUSTER_FIXTURE'?'0.0.0.0':'127.0.0.1',config.transport.port);
  return {port:server.address().port,metrics,close:()=>close(server)};
}
async function startEdgeAdapter({config}){
  const t=config.transport;
  if(!(t.mode==='LOOPBACK_TEST'&&t.host==='127.0.0.1'||t.mode==='CLUSTER_FIXTURE'&&t.host===SERVICE&&t.port===8443)||
    !Number.isInteger(t.port)||t.port<1||t.port>65535)throw Error('PINNED_FIXTURE_TARGET_REQUIRED');
  let blocked=false;const metrics={forwarded:0,denied:0,failed:0};
  function remote(req,bytes){return new Promise((resolve,reject)=>{
    const request=https.request({hostname:t.host,port:t.port,path:req.url,method:req.method,
      ...config.tls,...TLS,rejectUnauthorized:true,agent:false,servername:'snow-v62-noc',
      // CA/time/key validation remains enabled. Identity is the exact pinned
      // fixture leaf, so cluster DNS cannot substitute another CA-issued leaf.
      checkServerIdentity(_host,cert){if(cert.fingerprint256!==config.nocTlsFingerprint)return Error('PINNED_NOC_CERTIFICATE');},
      headers:{...headers(req),Connection:'close'},timeout:1500},response=>{
      let n=0;const chunks=[];
      response.on('data',c=>{n+=c.length;if(n>MAX_BODY)response.destroy(Error('RESPONSE_LIMIT'));else chunks.push(c);});
      response.on('error',reject);response.on('end',()=>resolve({status:response.statusCode,bytes:Buffer.concat(chunks)}));
    });
    request.on('timeout',()=>request.destroy(Error('FIXTURE_TRANSPORT_TIMEOUT')));request.on('error',reject);request.end(bytes);
  });}
  const server=http.createServer(async(req,res)=>{
    try{
      if(!['127.0.0.1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)||req.headers.host!=='127.0.0.1:'+server.address().port||!allowed(req)){
        metrics.denied++;return send(res,404,{error:'LOCAL_SIGNED_PROTOCOL_ONLY'});
      }
      if(blocked)return send(res,503,{error:'ISOLATED_TRANSPORT_CUT'});
      const bytes=await body(req);if(req.method==='GET'&&bytes.length)throw Error('GET_BODY');
      const result=await remote(req,bytes);metrics.forwarded++;send(res,result.status,result.bytes);
    }catch(e){metrics.failed++;send(res,e.message==='BODY_LIMIT'?413:503,{error:e.message});}
  });
  limit(server);await listen(server,'127.0.0.1',0);
  return {url:'http://127.0.0.1:'+server.address().port,metrics,
    setBlocked(value){if(config.transport.mode!=='LOOPBACK_TEST'||typeof value!=='boolean')throw Error('LOCAL_TEST_ONLY');blocked=value;},
    close:()=>close(server)};
}
module.exports={startNocAdapter,startEdgeAdapter,MAX_BODY};
