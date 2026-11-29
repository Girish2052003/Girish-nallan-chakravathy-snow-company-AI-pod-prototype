'use strict';
// Actual TLS 1.3 regional network bench. The parent provisions ephemeral, per-site leaf identities.
// This listener binds only loopback; signed envelopes, site fences and tenant policy remain mandatory.
const https=require('node:https'),{checkServerIdentity}=require('node:tls'),{X509Certificate}=require('node:crypto');
const HOST='127.0.0.1', LIMIT=65536, PATH='/regional/v1/command';
const fingerprint=cert=>new X509Certificate(cert).fingerprint256;
const TLS={minVersion:'TLSv1.3',maxVersion:'TLSv1.3'};
function issueRegional(sites){
  const ids=sites.map(s=>s.id);
  if(ids.length!==new Set(ids).size||!ids.every(id=>/^[A-Za-z0-9][A-Za-z0-9-]{0,42}$/.test(id)))throw Error('REGIONAL_SITE_ID');
  const {issueIdentities}=require('./mtls'),pki=issueIdentities(ids.map(id=>'controller-'+id),ids.map(id=>'region-'+id));
  return Object.fromEntries(ids.map(id=>{
    const server=pki.servers['region-'+id],client=pki.clients['controller-'+id];
    return [id,{server:{...server,peerFingerprint:fingerprint(client.cert)},client:{...client,peerFingerprint:fingerprint(server.cert)}}];
  }));
}
async function startRegionalEndpoint(identity,handle){
  const server=https.createServer({...TLS,ca:identity.ca,key:identity.key,cert:identity.cert,requestCert:true,rejectUnauthorized:true,handshakeTimeout:3000},async(req,res)=>{
    const send=(status,body)=>{if(!res.destroyed&&!res.headersSent){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(body));}};
    try{
      if(!req.socket.authorized||req.socket.getPeerX509Certificate()?.fingerprint256!==identity.peerFingerprint)return send(403,{error:'REGIONAL_CERTIFICATE_SCOPE'});
      if(req.headers.host!==HOST+':'+server.address().port||req.method!=='POST'||req.url!==PATH)return send(404,{error:'REGIONAL_ROUTE'});
      if(req.headers.origin!==undefined||!/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type']||''))return send(415,{error:'REGIONAL_CONTENT'});
      if(Number(req.headers['content-length'])>LIMIT)return send(413,{error:'REGIONAL_SIZE'});
      let length=0;const chunks=[];for await(const c of req){length+=c.length;if(length>LIMIT)return send(413,{error:'REGIONAL_SIZE'});chunks.push(c);}
      let msg;try{msg=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return send(400,{error:'REGIONAL_JSON'});}
      if(!msg||typeof msg!=='object'||Array.isArray(msg))return send(400,{error:'REGIONAL_SHAPE'});
      send(200,await handle(msg)); // worker signs accepted and rejected command receipts
    }catch{send(503,{error:'REGIONAL_UNAVAILABLE'});}
  });
  server.maxConnections=32;server.requestTimeout=12000;server.headersTimeout=5000;
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,HOST,resolve);});
  let closing;return {url:'https://'+HOST+':'+server.address().port+PATH,close(){if(!closing)closing=new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});return closing;}};
}
function requestRegional(endpoint,identity,msg,{signal=AbortSignal.timeout(10000)}={}){
  const url=new URL(endpoint);if(url.protocol!=='https:'||url.hostname!==HOST||url.pathname!==PATH||url.search||url.hash||url.username||url.password||!url.port)throw Error('REGIONAL_ENDPOINT');
  const body=Buffer.from(JSON.stringify(msg));if(body.length>LIMIT)throw Error('REGIONAL_SIZE');
  return new Promise((resolve,reject)=>{
    const req=https.request(url,{...TLS,ca:identity.ca,cert:identity.cert,key:identity.key,rejectUnauthorized:true,agent:false,signal,method:'POST',headers:{'Content-Type':'application/json','Content-Length':body.length},
      checkServerIdentity(host,cert){const failure=checkServerIdentity(host,cert);if(failure)return failure;if(cert.fingerprint256!==identity.peerFingerprint)return Error('REGIONAL_SERVER_PIN');}
    },res=>{
      const chunks=[];let size=0;
      res.on('data',chunk=>{size+=chunk.length;if(size>LIMIT)res.destroy(Error('REGIONAL_REPLY_SIZE'));else chunks.push(chunk);});
      res.on('error',reject);res.on('end',()=>{try{const value=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(res.statusCode!==200)throw Error(value.error||'REGIONAL_HTTP_'+res.statusCode);resolve(value);}catch(e){reject(e);}});
    });
    req.on('error',reject);req.end(body);
  });
}
module.exports={issueRegional,startRegionalEndpoint,requestRegional};
