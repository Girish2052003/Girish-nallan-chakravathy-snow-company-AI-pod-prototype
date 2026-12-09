'use strict';

const http = require('node:http');
const {randomBytes, timingSafeEqual} = require('node:crypto');
const {readFile} = require('node:fs/promises');
const {tmpdir} = require('node:os');
const {join, extname} = require('node:path');
const {PODS} = require('./devices');
const {openState} = require('./store');
const {ProtocolError, requireThat} = require('./protocol');
const {createDispatch} = require('./dispatch');
const {createHazardReader} = require('./hazards');
const {createWarnings} = require('./warnings');

const ROOT = join(__dirname,'..');
const STATIC = new Set(['/index.html','/engine.js','/model/scheduling.js','/model/exposure.js','/model/network.js','/dashboard.js','/dashboard.css','/README.md','/PLAN.md',
  '/docs/wire.md','/docs/source-register.md','/docs/progress.md','/AGENTS.md',
  '/evidence/snow-v64/showcase/report.html','/evidence/snow-v64/showcase/report.json','/reference.html','/reference.js','/model/editor-observations.js','/operator.html','/operator.js','/operator.css','/company.html','/company-ui.js','/model/snow-power.js','/model/public-compute-quote.js','/model/company.js','/tests/company.js','/docs/company-platform.md','/docs/company-coverage.md']);
const MIME = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.md':'text/plain','.json':'application/json'};
const MAX_BODY = 65536;

function tokenIdentity(request, tokens) {
  const auth = request.headers.authorization || '';
  if (/^Bearer [a-f\d]{64}$/.test(auth)) {
    const presented = Buffer.from(auth.slice(7));
    for (const [pod, token] of Object.entries(tokens)) {
      if (timingSafeEqual(presented,Buffer.from(token))) return pod;
    }
  }
  throw new ProtocolError(401, 'A gateway credential is required');
}
function writeJson(res, status, body) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});
  res.end(JSON.stringify(body));
}
async function bodyJson(req) {
  requireThat(/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers['content-type'] || ''), 'JSON content type required', 415);
  requireThat(Number(req.headers['content-length'] || 0) <= MAX_BODY,'Request too large',413);
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    requireThat(size <= MAX_BODY,'Request too large',413);
    chunks.push(chunk);
  }
  let value;
  try { value = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new ProtocolError(400,'Malformed JSON'); }
  requireThat(value && typeof value === 'object' && !Array.isArray(value),'Expected JSON object',400);
  return value;
}
function parsePort(value) {
  const number = Number(value);
  requireThat(Number.isInteger(number) && number >= 0 && number <= 65535,'Invalid local port');
  return number;
}

async function startFleet(options={}) {
  const stateDir=options.stateDir??join(tmpdir(),'snow-nexus-fleet'),lock=require('./state-lock').acquireState(stateDir,'.fleet-db.lock');
  try{const service=await startFleetCore({...options,stateDir});let closing;return {...service,close(){if(!closing)closing=service.close().then(()=>lock.release());return closing;}};}catch(e){lock.release();throw e;}
}
async function startFleetCore({port=0, stateDir=join(tmpdir(),'snow-nexus-fleet'), clock=Date.now,
  staleMs=30_000, liveHazards=false, hazardPollMs=300_000, hazardOptions={}, onGatewayAction} = {}) {
  const listenPort = parsePort(port);
  requireThat(Number.isFinite(staleMs) && staleMs > 0, 'Invalid freshness window');
  requireThat(Number.isSafeInteger(hazardPollMs) && hazardPollMs > 0 && hazardPollMs <= 2_147_483_647,'Invalid advisory polling interval');
  const state = openState(stateDir,clock,staleMs);
  const tokens = Object.fromEntries(PODS.map(p => [p.id,randomBytes(32).toString('hex')]));
  let dispatch, advisories, warnings;
  try {
    dispatch = createDispatch({db:state.db});
    advisories = createHazardReader({...hazardOptions,live:liveHazards,clock});
    warnings = createWarnings(state.db,clock);
    state.expire();
  } catch (error) {
    state.db.close();
    throw error;
  }
  const snapshot = () => ({...state.fleet(),warnings:warnings.snapshot(),advisories:advisories.snapshot(),dispatch:dispatch.snapshot(),
    gatewayControls:typeof onGatewayAction === 'function'});
  let fatal = false, closing = false, activePoll;
  let operatorTrends;
  function refreshAdvisories() {
    if (closing) return Promise.resolve();
    if (!activePoll) {
      activePoll = advisories.refresh().then(feed => {
        if (!closing) warnings.observe(feed);
      }).finally(() => { activePoll = null; });
    }
    return activePoll;
  }
  const server = http.createServer(async (req,res) => {
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Frame-Options','DENY');
    // Graceful listener shutdown leaves an admitted request's connection alive.
    // A polling client must not keep that connection (and the database owner)
    // open indefinitely by sending new requests while the service is draining.
    if (closing) {
      res.setHeader('Connection','close');
      return writeJson(res,503,{error:'Central service closing'});
    }
    try {
      const portNumber = req.socket.localPort;
      const authority = req.headers.host;
      requireThat(authority === '127.0.0.1:'+portNumber || authority === 'localhost:'+portNumber,'Loopback Host required',403);
      if (req.headers.origin !== undefined) {
        requireThat(req.headers.origin === 'http://'+authority,'Cross-origin request refused',403);
      }
      const url = new URL(req.url, 'http://'+authority);
      const path = url.pathname;
      if (req.method === 'GET' && (path === '/' || STATIC.has(path))) {
        const file = path === '/' ? '/index.html' : path;
        let data;
        try { data = await readFile(join(ROOT,file)); }
        catch (error) { if (error.code === 'ENOENT') throw new ProtocolError(404,'Asset unavailable'); throw error; }
        res.writeHead(200,{'Content-Type':MIME[extname(file)]+'; charset=utf-8'});
        res.end(data);
        return;
      }
      if (fatal) throw new ProtocolError(503,'Storage error; restart to replay durable state');
      if (req.method === 'GET' && path === '/api/editor-observations') {
        const {layouts,checked}=require('../model/editor-observations');
        const layout=url.searchParams.get('layout');
        requireThat(Object.hasOwn(layouts,layout),'Unknown public editor layout',400);
        const file=join(ROOT,'evidence','snow-v64','editor-frames',layout+'.json');
        return writeJson(res,200,checked(JSON.parse(await readFile(file,'utf8')),layouts[layout]));
      }
      if (req.method === 'GET' && path === '/api/operator-trends') {
        operatorTrends ??= require('./snow-v6/operator-trend').buildOperatorTrends();
        return writeJson(res,200,operatorTrends);
      }
      if (req.method === 'GET' && path === '/api/fleet') {
        state.expire();
        return writeJson(res,200,snapshot());
      }
      if (path === '/api/warnings' && req.method === 'GET') {
        const before = url.searchParams.get('before');
        return writeJson(res,200,{warnings:warnings.snapshot(before === null ? null : Number(before))});
      }
      if (path === '/api/dispatch' && req.method === 'GET') {
        const identity = tokenIdentity(req,tokens);
        state.expire();
        state.requireCurrentBoot(identity,req.headers['x-nexus-boot']);
        return writeJson(res,200,dispatch.offer(identity,state.engine.snapshot()));
      }
      if (req.method !== 'POST') throw new ProtocolError(404,'Unknown endpoint');
      if (path === '/api/telemetry' || path === '/api/result') {
        const identity = tokenIdentity(req,tokens);
        const value = await bodyJson(req);
        state.expire();
        if (path === '/api/telemetry') {
          const receipt = state.ingest(value,identity,dispatch.hasOutstanding,warnings.recordDelivery);
          return writeJson(res,200,{...receipt,cabinet_warnings:warnings.mailbox(identity)});
        }
        state.requireCurrentBoot(identity,req.headers['x-nexus-boot']);
        requireThat(value.pod_id === identity,'Credential scope mismatch',403);
        return writeJson(res,200,dispatch.result(identity,value,state.engine.snapshot()));
      }
      requireThat(req.headers.origin === 'http://'+authority,'Same-origin operator request required',403);
      const value = await bodyJson(req);
      state.expire();
      if (path === '/api/scenario') {
        state.scenario(value.id,warnings.exercise);
      } else if (path === '/api/warnings/ack') {
        warnings.acknowledge(value.id);
      } else if (path === '/api/advisories/refresh') {
        await refreshAdvisories();
      } else if (path === '/api/gateway') {
        requireThat(typeof onGatewayAction === 'function','Gateway launcher is unavailable',409);
        requireThat(Object.hasOwn(tokens,value.pod_id) &&
          ['fault','repair','disconnect','reconnect'].includes(value.action),'Unknown gateway or demo action');
        await onGatewayAction(value.pod_id, value.action);
      } else throw new ProtocolError(404,'Unknown endpoint');
      return writeJson(res,200,snapshot());
    } catch (error) {
      if (error.unrecoverable) fatal = true;
      const status = Number.isInteger(error.status) ? error.status : 500;
      if (!res.destroyed && !res.headersSent) writeJson(res,status,{error:status >= 500 && status !== 503 ? 'Internal service error' : error.message});
      if (status >= 500) console.error('Fleet request failed:',error.message);
    }
  });
  server.requestTimeout = 10_000;
  server.headersTimeout = 10_000;
  try {
    await new Promise((resolve,reject) => {
      server.once('error',reject);
      server.listen(listenPort,'127.0.0.1',resolve);
    });
  } catch (error) {
    state.db.close();
    throw error;
  }
  const timer = setInterval(() => {
    if (fatal) return;
    try { state.expire(); } catch (error) { fatal = true; console.error('Fleet freshness check failed:',error.message); }
  },Math.min(1000,staleMs)).unref();
  function poll() {
    if (!fatal && !closing) refreshAdvisories().catch(error => {
      fatal = true;
      console.error('Advisory journal failed:',error.message);
    });
  }
  const hazardTimer = liveHazards ? setInterval(poll,hazardPollMs).unref() : null;
  if (liveHazards) poll();
  let closed;
  return {url:'http://127.0.0.1:'+server.address().port,tokens,close() {
    if (!closed) {
      closing = true;
      clearInterval(timer);
      clearInterval(hazardTimer);
      closed = new Promise(resolve => {
        server.close(() => { state.db.close(); resolve(); });
        server.closeIdleConnections();
      });
    }
    return closed;
  }};
}

module.exports = {startFleet};
if (require.main === module) {
  const flags = process.argv.slice(2);
  const flag = name => flags.includes(name) ? flags[flags.indexOf(name)+1] : undefined;
  startFleet({port:flag('--port') ?? 8000,stateDir:flag('--state-dir'),liveHazards:flags.includes('--live-hazards')})
    .then(service => {
      console.log('Central simulation listening on '+service.url+'; use the demo launcher to attach gateways.');
      for (const signal of ['SIGINT','SIGTERM']) process.once(signal,() => service.close().catch(console.error));
    }).catch(error => { console.error(error.message); process.exitCode = 1; });
}
