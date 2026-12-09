'use strict';

const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {randomUUID, timingSafeEqual, X509Certificate} = require('node:crypto');
const {PODS} = require('./devices');

const LOOPBACK = '127.0.0.1';
const MAX_BODY = 65536;
const TLS13 = {minVersion:'TLSv1.3', maxVersion:'TLSv1.3'};

// The ephemeral directory is private even while OpenSSL creates its key files.
function issueIdentities(clientNames=PODS.map(p=>p.id), serverNames=['nexus-server'], {ed25519Leaves=false,serverKeys={}}={}) {
  if(!Array.isArray(clientNames)||!Array.isArray(serverNames)||!clientNames.length||!serverNames.length||clientNames.length+serverNames.length>64||new Set([...clientNames,...serverNames]).size!==clientNames.length+serverNames.length||![...clientNames,...serverNames].every(n=>typeof n==='string'&&/^[A-Za-z0-9][A-Za-z0-9-]{0,60}$/.test(n)))throw Error('Invalid demo certificate names');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'snow-sim-pki-'));
  try {
    fs.chmodSync(dir, 0o700);
    function run(args) {
      execFileSync('openssl', args, {cwd:dir, stdio:'pipe', timeout:8000});
    }
    const read = name => fs.readFileSync(path.join(dir, name), 'utf8');
    const keyOptions = ['-newkey','ec','-pkeyopt','ec_paramgen_curve:prime256v1','-nodes'];
    run(['req','-x509','-sha256','-days','1',...keyOptions,'-keyout','ca.key','-out','ca.pem',
      '-subj','/CN=Snow simulation '+randomUUID(),'-addext','basicConstraints=critical,CA:TRUE,pathlen:0',
      '-addext','keyUsage=critical,keyCertSign,cRLSign']);
    const ca = read('ca.pem');
    function issue(name, serial, extensions) {
      let requestKey=[...(ed25519Leaves?['-newkey','ed25519','-nodes']:keyOptions),'-keyout',name+'.key'];
      if(serverNames.includes(name)&&Object.hasOwn(serverKeys,name)){
        const key=serverKeys[name];
        if(key?.type!=='private'||key.asymmetricKeyType!=='ed25519')throw Error('Expected fixture Ed25519 device key');
        fs.writeFileSync(path.join(dir,name+'.key'),key.export({type:'pkcs8',format:'pem'}),{mode:0o600});
        requestKey=['-key',name+'.key'];
      }
      run(['req','-new','-sha256',...requestKey,'-out',name+'.csr','-subj','/CN='+name]);
      fs.writeFileSync(path.join(dir,'leaf.ext'), [
        'basicConstraints=critical,CA:FALSE','keyUsage=critical,digitalSignature',...extensions,''
      ].join('\n'), {mode:0o600});
      run(['x509','-req','-in',name+'.csr','-CA','ca.pem','-CAkey','ca.key','-set_serial',String(serial),
        '-sha256','-days','1','-extfile','leaf.ext','-out',name+'.pem']);
      return {ca, key:read(name+'.key'), cert:read(name+'.pem')};
    }
    const servers=Object.fromEntries(serverNames.map((name,i)=>[name,issue(name,i+1,['extendedKeyUsage=serverAuth','subjectAltName=IP:'+LOOPBACK])]));
    const clients=Object.fromEntries(clientNames.map((name,i)=>[name,issue(name,i+serverNames.length+1,['extendedKeyUsage=clientAuth'])]));
    return {server:servers[serverNames[0]],servers,clients};
  } catch (error) {
    if (error.code === 'ENOENT') throw Error('The --mtls demo requires openssl in PATH');
    throw error;
  } finally {
    fs.rmSync(dir, {recursive:true,force:true});
  }
}

// fetch-compatible subset used by gateway telemetry and synthetic worker dispatch.
function createSecureFetch({ca, cert, key}) {
  return async function secureFetch(input, options = {}) {
    const url = new URL(input);
    if (url.protocol !== 'https:' || url.hostname !== LOOPBACK || url.username || url.password) {
      throw Error('mTLS bench accepts only loopback HTTPS');
    }
    return new Promise((resolve,reject) => {
      const request = https.request(url,{ca,cert,key,...TLS13,rejectUnauthorized:true,agent:false,
        method:options.method || 'GET',headers:options.headers,signal:options.signal},response => {
        const chunks = [];
        let size = 0;
        response.on('data',chunk => {
          size += chunk.length;
          if (size > MAX_BODY) { response.destroy(new Error('Relay response too large')); return; }
          chunks.push(chunk);
        });
        response.on('error',reject);
        response.on('end',() => resolve(new Response(Buffer.concat(chunks),{
          status:response.statusCode,headers:{'content-type':response.headers['content-type'] || 'application/json'}
        })));
      });
      request.on('error',reject);
      request.end(options.body);
    });
  };
}

async function startSecureRelay(service) {
  const upstream = new URL(service.url);
  if (upstream.protocol !== 'http:' || upstream.hostname !== LOOPBACK || upstream.username || upstream.password) {
    throw Error('Expected a loopback fleet service');
  }
  const {server:identity,clients} = issueIdentities();
  const byFingerprint = new Map(Object.entries(clients).map(([pod,leaf]) =>
    [new X509Certificate(leaf.cert).fingerprint256,pod]));
  const server = https.createServer({...identity,...TLS13,requestCert:true,rejectUnauthorized:true,
    handshakeTimeout:3000}, async (request,response) => {
    function reply(status, body) {
      response.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});
      response.end(body);
    }
    try {
      const peer = request.socket.getPeerX509Certificate();
      const pod = request.socket.authorized && peer ? byFingerprint.get(peer.fingerprint256) : null;
      if (!pod) return reply(403,'{"error":"Unregistered gateway certificate"}');
      const expected = Buffer.from('Bearer '+service.tokens[pod]);
      const supplied = Buffer.from(request.headers.authorization || '');
      if (supplied.length !== expected.length || !timingSafeEqual(supplied,expected)) {
        return reply(403,'{"error":"Gateway certificate and bearer must match"}');
      }
      const reading = request.method === 'GET' && request.url === '/api/dispatch';
      const writing = request.method === 'POST' && ['/api/telemetry','/api/result'].includes(request.url);
      if (!(reading || writing)) return reply(404,'{"error":"Unknown gateway endpoint"}');
      const headers = {Authorization:'Bearer '+service.tokens[pod]};
      if (request.headers['x-nexus-boot']) headers['X-Nexus-Boot'] = request.headers['x-nexus-boot'];
      if (writing) headers['Content-Type'] = request.headers['content-type'] || '';
      if (Number(request.headers['content-length']) > MAX_BODY) return reply(413,'{"error":"Request too large"}');
      let size = 0;
      const chunks = [];
      for await (const chunk of request) {
        size += chunk.length;
        if (size > MAX_BODY) return reply(413,'{"error":"Request too large"}');
        chunks.push(chunk);
      }
      if (reading && size) return reply(400,'{"error":"Unexpected request body"}');
      const result = await fetch(upstream.origin+request.url, {method:request.method,headers,
        body:writing?Buffer.concat(chunks):undefined,redirect:'error',signal:AbortSignal.timeout(3000)});
      reply(result.status,await result.text());
    } catch {
      if (!response.headersSent && !response.destroyed) reply(503,'{"error":"Gateway relay unavailable"}');
    }
  });
  server.requestTimeout = 10000;
  server.headersTimeout = 10000;
  await new Promise((resolve,reject) => {
    server.once('error',reject);
    server.listen(0,LOOPBACK,resolve);
  });
  let closed;
  return {url:'https://'+LOOPBACK+':'+server.address().port, clients,
    close() {
      if (!closed) closed = new Promise(resolve => { server.close(resolve); server.closeAllConnections(); });
      return closed;
    }};
}

module.exports = {startSecureRelay,createSecureFetch,issueIdentities};
