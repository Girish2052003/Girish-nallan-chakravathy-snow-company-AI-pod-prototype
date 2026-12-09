'use strict';

// Isolated V6 -> V5 workset integration. Real loopback HTTP, SQLite reservations
// and bounded local CPU worker threads; physical power, GPU and checkpoint data
// remain fixtures. The original V5 offer/result bodies are unchanged.
//
// Trust/bounds: at most 8 locally provisioned sites and 128 immutable fixture jobs;
// honest local workers, trusted loopback responses, one SQLite coordinator writer,
// fresh signed observations (5 s), original 5 s worker leases. A private-key holder
// can lie about its own hardware: this is not attestation or production PKI.
// Site authority is a local model observation. No NOC route changes local safety
// state. A desired move never releases a reservation; only the V5 current-revision
// readback does, after createWorker has awaited actual CPU thread termination.

const http = require('node:http');
const crypto = require('node:crypto');
const {DatabaseSync} = require('node:sqlite');
const {createDispatch} = require('../dispatch');
const {createWorker} = require('../worker');
const {createComputeExecutor} = require('../workset-compute');
const {checkPlacement} = require('../../model/scheduling');
const {snapshot:plantSnapshot, PROFILES} = require('./model');
const validation = require('./validation');
const {checkpointExchange, leaseLimit} = require('./checkpoint');

const HOST = '127.0.0.1';
const MAX_BODY = 128 * 1024;
const FRESH_MS = 5000;
const JOB = /^J-[0-9A-Z-]{1,78}$/;
const POD = /^[A-Z0-9-]{1,32}$/;
const LABEL = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,47}$/;
const OWNERS = new Set(['LOCAL','HELD','THROTTLED','UNCERTAIN','RELEASED_TO_NOC']);
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
function requireThat(condition, reason, status=409) {
  if (!condition) throw Object.assign(new Error(reason), {status});
}
function signedBytes(method, route, pod, boot, body) {
  return Buffer.from(JSON.stringify(['SNOW_LOCAL_WORKSET_BRIDGE_1',method,route,pod,boot,body]));
}
function fixtureIdentity(pod) {
  requireThat(typeof pod==='string' && POD.test(pod),'POD_ID');
  const pair = crypto.generateKeyPairSync('ed25519');
  return {pod, token:crypto.randomBytes(32).toString('hex'),
    publicKey:pair.publicKey.export({type:'spki',format:'pem'}), privateKey:pair.privateKey};
}
function validateSnapshot(s, site) {
  try { validation.snapshot(s,site.pod,s?.at); }
  catch { throw Object.assign(new Error('MODEL_SNAPSHOT'),{status:409}); }
  const profile = PROFILES[site.profile];
  requireThat(s && s.pod===site.pod && s.profile===site.profile &&
    Number.isSafeInteger(s.at) && s.at>=0 && s.at<=1e9 &&
    typeof s.trip==='boolean' && typeof s.management==='boolean' &&
    ['DOWN','FIBRE','4G'].includes(s.transport) &&
    Array.isArray(s.servers) && s.servers.length===profile.servers &&
    s.servers.every((x,i) => x.id===i+1 && typeof x.on==='boolean' &&
      (x.capW===null || Number.isSafeInteger(x.capW) && x.capW>0)) &&
    s.running===s.servers.filter(x=>x.on).length &&
    (!s.trip || s.running===0) && (!s.running || s.management) &&
    Array.isArray(s.jobs) && s.jobs.length<=128 &&
    new Set(s.jobs.map(j=>j.id)).size===s.jobs.length,'MODEL_SNAPSHOT');
  const occupied = new Set();
  for (const j of s.jobs) {
    requireThat(typeof j.id==='string' && JOB.test(j.id) && OWNERS.has(j.owner) &&
      typeof j.portable==='boolean' && typeof j.checkpoint==='boolean' &&
      Number.isSafeInteger(j.watts) && j.watts>0 && j.watts<=profile.fixtureMaxJobW,
      'MODEL_JOB');
    if (j.owner==='LOCAL') {
      const server = s.servers.find(x=>x.id===j.server);
      requireThat(server?.on && !s.powerHold && !s.observationHold && !s.observationHoldLatched &&
        !occupied.has(j.server) &&
        (server.capW===null || j.watts<=server.capW),'MODEL_LOCAL_AUTHORITY');
      occupied.add(j.server);
    } else requireThat(j.server===null,'MODEL_NONLOCAL_SERVER');
  }
  return s;
}
function ashBlocks(s) {return s.profile==='XS' && (s.localAsh || s.ashRecovery?.held);}
function permittedJobs(s) {
  return new Set(!s || ashBlocks(s) || s.trip || !s.management || s.powerHold || s.observationHold || s.observationHoldLatched ? [] :
    s.jobs.filter(j=>j.owner==='LOCAL').map(j=>j.id));
}
function policy(job, site) {
  return checkPlacement({tenant:job.tenant,optIn:true,allowedCountries:job.allowedCountries,
    gpus:1,mode:'WHOLE_SERVER',coupling:'INDEPENDENT',
    mobility:job.portable?'CHECKPOINT':'PINNED',homeSite:job.originPod},
  {id:site.pod,country:site.country,eea:true,
    servers:[{id:'fixture-policy-slot',slots:1,used:0,tenant:site.tenant}]},
  {step:0,utcHour:0});
}

async function openCoordinator({filename,sites,identities,port=0,clock=Date.now}) {
  requireThat(typeof filename==='string' && filename!==':memory:','PERSISTENT_DB_REQUIRED');
  requireThat(typeof clock==='function','BRIDGE_CLOCK');
  requireThat(Array.isArray(sites) && sites.length>0 && sites.length<=8 &&
    sites.every(s=>s && typeof s.pod==='string' && POD.test(s.pod) &&
      Object.hasOwn(PROFILES,s.profile) && typeof s.tenant==='string' &&
      LABEL.test(s.tenant) && typeof s.country==='string' && /^[A-Z]{2}$/.test(s.country)) &&
    new Set(sites.map(s=>s.pod)).size===sites.length && Array.isArray(identities) &&
    identities.length===sites.length,'BRIDGE_SITES');
  const siteMap = new Map(sites.map(s=>[s.pod,{...s}]));
  const trusted = new Map();
  for (const id of identities) {
    requireThat(siteMap.has(id.pod) && !trusted.has(id.pod) &&
      typeof id.token==='string' && /^[a-f0-9]{64}$/.test(id.token),'BRIDGE_IDENTITY');
    const key = crypto.createPublicKey(id.publicKey);
    requireThat(key.asymmetricKeyType==='ed25519','BRIDGE_KEY');
    trusted.set(id.pod,{token:id.token,key,
      publicKey:key.export({type:'spki',format:'pem'})});
  }
  const db = new DatabaseSync(filename);
  let server;
  try {
    db.exec(`PRAGMA busy_timeout=1000; PRAGMA locking_mode=EXCLUSIVE; PRAGMA synchronous=FULL;
      CREATE TABLE IF NOT EXISTS bridge_config(id INTEGER PRIMARY KEY CHECK(id=1), body TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS bridge_jobs(id TEXT PRIMARY KEY, body TEXT NOT NULL, desired TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS bridge_sessions(pod TEXT PRIMARY KEY, boot TEXT NOT NULL,
        seq INTEGER NOT NULL, digest TEXT NOT NULL, body TEXT NOT NULL, received INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS bridge_boots(pod TEXT NOT NULL, boot TEXT NOT NULL, PRIMARY KEY(pod,boot));
      INSERT OR IGNORE INTO bridge_boots SELECT pod,boot FROM bridge_sessions;
      CREATE TABLE IF NOT EXISTS bridge_clock(id INTEGER PRIMARY KEY CHECK(id=1),
        high_water INTEGER NOT NULL CHECK(high_water>=0)) STRICT;
      CREATE TABLE IF NOT EXISTS bridge_audit(seq INTEGER PRIMARY KEY, kind TEXT NOT NULL, body TEXT NOT NULL);`);
    const definition = JSON.stringify(sites.map(s=>({...s,
      publicKey:trusted.get(s.pod).publicKey,tokenHash:hash(trusted.get(s.pod).token)})));
    db.prepare('INSERT OR IGNORE INTO bridge_config VALUES(1,?)').run(definition);
    requireThat(db.prepare('SELECT body FROM bridge_config WHERE id=1').get().body===definition,
      'BRIDGE_TRUST_OR_PROFILE_CHANGED');
    const saveClock=db.prepare(`INSERT INTO bridge_clock VALUES(1,?) ON CONFLICT(id)
      DO UPDATE SET high_water=MAX(bridge_clock.high_water,excluded.high_water)`);
    const readClock=db.prepare('SELECT high_water FROM bridge_clock WHERE id=1');
    // Older checkpoints have no clock row. Every durable session receipt is a
    // known receiver time, including one from a different pod.
    const inherited=db.prepare('SELECT MAX(received) AS at FROM bridge_sessions').get().at;
    if(inherited!==null){requireThat(Number.isSafeInteger(inherited)&&inherited>=0,'BRIDGE_CLOCK');saveClock.run(inherited);}
    function recordClock(){
      const now=clock(),previous=readClock.get()?.high_water;
      requireThat(Number.isSafeInteger(now)&&now>=0&&(previous===undefined||now>=previous),'BRIDGE_CLOCK');
      if(now!==previous)saveClock.run(now);
      return now;
    }
    const dispatch = createDispatch({db});
    const connected = new Set();
    const audit = (kind,body) => db.prepare('INSERT INTO bridge_audit(kind,body) VALUES(?,?)')
      .run(kind,JSON.stringify(body));
    const jobs = () => db.prepare('SELECT * FROM bridge_jobs ORDER BY id').all()
      .map(r=>({...JSON.parse(r.body),desired:r.desired}));
    const session = pod => db.prepare('SELECT * FROM bridge_sessions WHERE pod=?').get(pod);
    function fresh(row,now) {
      const age = row ? now-row.received : -1;
      return row && connected.has(row.pod) && age>=0 && age<=FRESH_MS;
    }
    function fleet(now) {
      const all = jobs();
      return {central:true,pods:sites.map(site=>{
        const row = session(site.pod), s = row && JSON.parse(row.body);
        const allowed = permittedJobs(s);
        return {id:site.pod,trip:s?.trip===true,links:[Boolean(fresh(row,now) && s.transport!=='DOWN')],
          edgeHealth:fresh(row,now)?'HEALTHY':'UNKNOWN',hazard:'CLEAR',
          alloc:all.filter(j=>j.desired===site.pod && allowed.has(j.id) &&
            s.jobs.some(observed=>observed.id===j.id && observed.watts===j.watts &&
              observed.portable===j.portable && observed.checkpoint===j.checkpoint) &&
            policy(j,site).ok).map(j=>j.id)};
      })};
    }
    function current(pod,boot,now) {
      const row = session(pod);
      requireThat(fresh(row,now) && row.boot===boot,'FRESH_EDGE_SESSION_REQUIRED');
    }
    function authenticate(req,body) {
      const token = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization||'')?.[1];
      requireThat(token,'BRIDGE_CREDENTIAL',401);
      const entry = [...trusted].find(([,id])=>crypto.timingSafeEqual(Buffer.from(id.token),Buffer.from(token)));
      requireThat(entry,'BRIDGE_CREDENTIAL',401);
      const [pod,id] = entry, boot = req.headers['x-nexus-boot'], signature=req.headers['x-snow-bridge-signature'];
      requireThat(typeof boot==='string' && /^[0-9a-f-]{36}$/.test(boot) &&
        typeof signature==='string' && /^[A-Za-z0-9+/]{86}==$/.test(signature) &&
        crypto.verify(null,signedBytes(req.method,req.url,pod,boot,body),id.key,Buffer.from(signature,'base64')),
        'BRIDGE_SIGNATURE',403);
      return {pod,boot};
    }
    const privateCheckpoint = checkpointExchange(db, q => {
      const job = jobs().find(j => j.id === q.job);
      requireThat(job?.portable && job.checkpoint && job.tenant === q.tenant &&
        job.allowedPods.includes(q.source) && job.allowedPods.includes(q.destination) &&
        policy(job, siteMap.get(q.source)).ok && policy(job, siteMap.get(q.destination)).ok,
        'CHECKPOINT_JOB_POLICY');
      current(q.pod, q.boot, recordClock());
      const row = db.prepare('SELECT * FROM dispatch_edges WHERE pod=?').get(q.pod);
      const local = JSON.parse(session(q.pod).body);
      requireThat(job.desired === q.pod && row?.generation === q.generation && row.rev === q.revision &&
        row.pending === null && row.last_result === 'APPLIED' && JSON.parse(row.applied).includes(q.job) &&
        local.transport !== 'DOWN' && permittedJobs(local).has(q.job), 'CHECKPOINT_CURRENT_OWNER');
      const latestOffer = db.prepare(`SELECT body FROM bridge_audit WHERE kind='WORKSET_OFFER'
        AND json_extract(body,'$.pod')=? ORDER BY seq DESC LIMIT 1`).get(q.pod);
      leaseLimit(db, q, latestOffer && JSON.parse(latestOffer.body));
    }, pod => trusted.get(pod)?.key);
    server = http.createServer(async(req,res)=>{
      const send = (status,value)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
      try {
        requireThat(req.headers.host===HOST+':'+server.address().port &&
          req.headers.origin===undefined,'BRIDGE_ORIGIN',403);
        requireThat(['GET','POST'].includes(req.method),'BRIDGE_ROUTE',404);
        let body='';
        for await (const chunk of req) {
          body+=chunk.toString('utf8');
          requireThat(Buffer.byteLength(body)<=MAX_BODY,'BRIDGE_SIZE',413);
        }
        const {pod,boot} = authenticate(req,body);
        if (req.method==='POST') requireThat(req.headers['content-type']==='application/json','BRIDGE_CONTENT',415);
        const value = body ? JSON.parse(body) : null;
        if (req.method==='POST' && req.url==='/bridge/observation') {
          requireThat(value?.mode==='SIMULATION_ONLY' && value.pod===pod &&
            Number.isSafeInteger(value.sequence) && value.sequence>0,'BRIDGE_OBSERVATION');
          const s = validateSnapshot(value.snapshot,siteMap.get(pod));
          const previous = session(pod), digest=hash(body);
          if (previous?.boot===boot && previous.seq===value.sequence) {
            requireThat(previous.digest===digest,'OBSERVATION_REPLAY_CONFLICT');
            return send(200,{accepted:true,duplicate:true});
          }
          const sameBoot = previous?.boot===boot;
          requireThat(!previous ? value.sequence===1 : sameBoot ? value.sequence>previous.seq :
            value.sequence===1 && !dispatch.hasOutstanding(pod),'OBSERVATION_SEQUENCE_OR_OWNER');
          if (!sameBoot) {
            requireThat(!db.prepare('SELECT 1 FROM bridge_boots WHERE pod=? AND boot=?').get(pod,boot),
              'OBSERVATION_RETIRED_BOOT');
            requireThat(db.prepare('SELECT COUNT(*) AS n FROM bridge_boots WHERE pod=?').get(pod).n<128,
              'OBSERVATION_BOOT_LIMIT');
          }
          requireThat(!previous || s.at>=JSON.parse(previous.body).at,'OBSERVATION_CLOCK');
          const now=recordClock();
          db.prepare(`INSERT INTO bridge_sessions VALUES(?,?,?,?,?,?) ON CONFLICT(pod) DO UPDATE SET
            boot=excluded.boot,seq=excluded.seq,digest=excluded.digest,body=excluded.body,received=excluded.received`)
            .run(pod,boot,value.sequence,digest,JSON.stringify(s),now);
          db.prepare('INSERT OR IGNORE INTO bridge_boots VALUES(?,?)').run(pod,boot);
          connected.add(pod);
          audit('OBSERVATION_ACCEPTED',{pod,sequence:value.sequence,at:s.at,running:s.running});
          return send(200,{accepted:true,duplicate:false});
        }
        // Retain age-evaluating reads as well as receipts. An old observation
        // cannot regain dispatch/result authority after a clock rollback. All
        // pods in this request use this single checked epoch; V5 leases remain
        // unchanged. The exact duplicate-observation path above stays read-only.
        const now=recordClock();current(pod,boot,now);
        if (req.method==='GET' && req.url==='/api/dispatch') {
          const offer = dispatch.offer(pod,fleet(now));
          audit('WORKSET_OFFER',{pod,generation:offer.generation,revision:offer.revision,work:offer.work,boot,expiresAt:offer.expires_at});
          return send(200,offer);
        }
        if (req.method==='POST' && req.url==='/api/result') {
          requireThat(value?.pod_id===pod,'BRIDGE_POD_SCOPE',403);
          const receipt = dispatch.result(pod,value,fleet(now));
          audit('STOP_OR_WORK_READBACK_ACCEPTED',{pod,generation:value.generation,
            revision:value.revision,outcome:value.outcome,applied:value.applied,duplicate:receipt.duplicate});
          return send(200,receipt);
        }
        throw Object.assign(new Error('BRIDGE_ROUTE'),{status:404});
      } catch(e) { send(e.status||400,{error:e.message}); }
    });
    server.requestTimeout=1500;server.headersTimeout=1500;server.maxConnections=32;
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,HOST,resolve);});
    let closed;
    return {
      url:'http://'+HOST+':'+server.address().port,
      privateCheckpoint,
      registerJob(job) {
        requireThat(job && typeof job.id==='string' && JOB.test(job.id) && siteMap.has(job.originPod) &&
          typeof job.portable==='boolean' && typeof job.checkpoint==='boolean' &&
          typeof job.tenant==='string' && LABEL.test(job.tenant) &&
          Number.isSafeInteger(job.watts) && job.watts>0 && job.watts<=14500 &&
          Array.isArray(job.allowedPods) && job.allowedPods.length>0 && job.allowedPods.every(p=>siteMap.has(p)) &&
          new Set(job.allowedPods).size===job.allowedPods.length && job.allowedPods.includes(job.originPod) &&
          Array.isArray(job.allowedCountries) && job.allowedCountries.every(c=>/^[A-Z]{2}$/.test(c)),
          'BRIDGE_JOB');
        const fixed = {id:job.id,originPod:job.originPod,portable:job.portable,checkpoint:job.checkpoint,
          tenant:job.tenant,watts:job.watts,allowedPods:[...job.allowedPods],allowedCountries:[...job.allowedCountries]};
        requireThat(policy(fixed,siteMap.get(job.originPod)).ok,'BRIDGE_JOB_POLICY');
        const old = jobs().find(j=>j.id===fixed.id);
        if (old) { const {desired,...body}=old; requireThat(JSON.stringify(body)===JSON.stringify(fixed),'IMMUTABLE_JOB'); return; }
        requireThat(jobs().length<128,'BRIDGE_JOB_LIMIT');
        db.prepare('INSERT INTO bridge_jobs VALUES(?,?,?)').run(fixed.id,JSON.stringify(fixed),fixed.originPod);
        audit('JOB_REGISTERED',{id:fixed.id,originPod:fixed.originPod});
      },
      requestMove(id,pod) {
        const job = jobs().find(j=>j.id===id);
        requireThat(job && job.portable && job.checkpoint && job.allowedPods.includes(pod) &&
          siteMap.has(pod) && policy(job,siteMap.get(pod)).ok,'MOVE_POLICY');
        db.prepare('UPDATE bridge_jobs SET desired=? WHERE id=?').run(pod,id);
        audit('DESIRED_MOVE_ONLY',{id,from:job.desired,to:pod});
      },
      snapshot() {
        const reservations = db.prepare('SELECT pod,applied,pending FROM dispatch_edges ORDER BY pod').all()
          .map(row=>({pod:row.pod,jobs:[...new Set([...JSON.parse(row.applied),
            ...(row.pending ? JSON.parse(row.pending).possible : [])])]}));
        return {scope:'LOCAL_CPU_FIXTURE_NOT_GPU_OR_HARDWARE',jobs:jobs(),
          dispatch:dispatch.snapshot(),reservations,
          events:db.prepare('SELECT seq,kind,body FROM bridge_audit ORDER BY seq DESC LIMIT 256').all()
            .reverse().map(e=>({...e,body:JSON.parse(e.body)}))};
      },
      close() {
        if (!closed) closed = new Promise(resolve=>{server.close(()=>{db.close();resolve();});server.closeAllConnections();});
        return closed;
      }
    };
  } catch(e) { server?.close();db.close();throw e; }
}

function createLocalEdge({site,identity,model,executionFactory=createComputeExecutor}) {
  requireThat(identity?.pod===site.pod,'EDGE_IDENTITY');
  let local = validateSnapshot(plantSnapshot(model),site), online=true, url=null,
    sequence=0, pendingObservation=null, offerWork=[], syncing=false, closed=false;
  const boot = crypto.randomUUID();
  const execution = executionFactory({boot,site});
  const history=[];
  function localHold() {
    const allowed = permittedJobs(local);
    return closed || !online || ashBlocks(local) || local.transport==='DOWN' || local.trip || !local.management ||
      local.powerHold || local.observationHold || local.observationHoldLatched ||
      offerWork.some(j=>!allowed.has(j));
  }
  async function signedFetch(input,options={}) {
    requireThat(online && local.transport!=='DOWN' && !closed,'EDGE_LINK_DOWN');
    const target = new URL(input);
    requireThat(url && target.origin===url && !target.search && !target.hash,'EDGE_TARGET');
    const method=options.method||'GET',body=options.body||'';
    const signature=crypto.sign(null,signedBytes(method,target.pathname,site.pod,boot,body),identity.privateKey).toString('base64');
    const response=await fetch(input,{...options,redirect:'error',signal:options.signal||AbortSignal.timeout(1500),
      headers:{...options.headers,Authorization:'Bearer '+identity.token,'X-Nexus-Boot':boot,
        'X-Snow-Bridge-Signature':signature}});
    if (method==='GET' && target.pathname==='/api/dispatch' && response.ok) {
      const intent=await response.clone().json();
      offerWork=Array.isArray(intent.work)?intent.work:[];
    }
    if (method==='POST' && target.pathname==='/api/result' && response.ok) {
      history.push({kind:'ACK_AFTER_CPU_STOP',body:JSON.parse(body),execution:execution.snapshot()});
      if(history.length>128)history.shift();
    }
    return response;
  }
  const worker = createWorker({fetchImpl:signedFetch,execution});
  async function publishObservation() {
    // Keep the exact bytes until an acknowledgment: the first send may never
    // reach the coordinator, or the coordinator may commit before its reply is
    // lost. Advancing early loses the first session; rebuilding the same
    // sequence with a newer snapshot conflicts with an already committed send.
    if (!pendingObservation) pendingObservation={sequence:sequence+1,snapshot:JSON.stringify(local),
      body:JSON.stringify({mode:'SIMULATION_ONLY',pod:site.pod,sequence:sequence+1,snapshot:local})};
    const response=await signedFetch(url+'/bridge/observation',{method:'POST',
      headers:{'Content-Type':'application/json'},body:pendingObservation.body});
    requireThat(response.ok,'OBSERVATION_REJECTED_'+response.status);
    const receipt=await response.json();
    requireThat(receipt?.accepted===true && typeof receipt.duplicate==='boolean','OBSERVATION_ACK');
    const accepted={...pendingObservation,duplicate:receipt.duplicate};
    sequence=accepted.sequence;pendingObservation=null;
    return accepted;
  }
  return {
    get boot() { return boot; },
    connect(origin) {
      const target = new URL(origin);
      requireThat(target.protocol==='http:' && target.hostname===HOST && target.port &&
        target.pathname==='/' && !target.search && !target.hash && !target.username && !target.password,'EDGE_ORIGIN');
      url=target.origin;
    },
    setOnline(value) { requireThat(typeof value==='boolean','EDGE_ONLINE');online=value; },
    async observe(state) {
      const next = validateSnapshot(plantSnapshot(state),site);
      requireThat(next.at>=local.at,'LOCAL_CLOCK');
      local=structuredClone(next);
      const allowed=permittedJobs(local),current=worker.snapshot();
      if (ashBlocks(local) || local.trip || !local.management || local.powerHold || local.observationHold ||
          local.observationHoldLatched || current.work.some(id=>!allowed.has(id))) {
        worker.protect();
        await execution.stop();
        history.push({kind:'LOCAL_CPU_STOP_CONFIRMED',at:local.at,execution:execution.snapshot()});
      }
    },
    async sync() {
      requireThat(url && !syncing && !closed,'EDGE_SYNC_STATE');syncing=true;
      try {
        const retry=pendingObservation!==null;
        let accepted=await publishObservation();
        // An identical replay is idempotent and does not refresh server-side
        // observation age or reconnect authority. Publish CURRENT local safety
        // state under a new sequence before requesting any work after a retry.
        if (retry || accepted.duplicate || accepted.snapshot!==JSON.stringify(local))
          accepted=await publishObservation();
        // Bound each cycle to two sends. Concurrent local changes that outpace
        // them stop CPU work and require a later fresh cycle, never stale work.
        requireThat(!accepted.duplicate && accepted.snapshot===JSON.stringify(local),'LOCAL_OBSERVATION_CHANGED');
        await worker.sync({url,token:identity.token,pod_id:site.pod,boot_id:boot,
          locallyHeld:false,isLocallyHeld:localHold});
      } catch(e) { worker.protect();await execution.stop();throw e; }
      finally { syncing=false; }
    },
    snapshot() { return {pod:site.pod,local:structuredClone(local),worker:worker.snapshot(),history:structuredClone(history)}; },
    async close() { closed=true;worker.protect();await execution.stop(); }
  };
}

module.exports={openCoordinator,createLocalEdge,fixtureIdentity,signedBytes,FRESH_MS};
