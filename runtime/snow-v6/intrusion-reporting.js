'use strict';

// Snow Power part-ids: IDS reports to the control room over its own path AND
// to BMS-01. This is a read-only, signed loopback fixture of those two paths.
// It is not the installed IDS protocol, an independent carrier, or an alarm
// delivery service. No set/unset, reset, actuator or outbound notification API.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {createHash,createPrivateKey,createPublicKey,KeyObject,randomUUID,sign,verify}=require('node:crypto');
const {checkpoint}=require('./recovery');
const SCHEMA='snow.ids-report/1',CAPTURE_SCHEMA='snow.ids-capture/1',HOST='127.0.0.1';
const ROLES=Object.freeze(['NOC_DIRECT','BMS_LOCAL']);
const LIMITS=Object.freeze({captures:256,unacknowledgedPerRoute:128,receipts:32,bodyBytes:16384,timeoutMs:1000});
const QUALITY=new Set(['GOOD','SIMULATED','MISSING','UNAVAILABLE','INVALID','STALE','SUSPECT']);
const GOOD=new Set(['GOOD','SIMULATED']),clone=x=>structuredClone(x);
const hash=x=>createHash('sha256').update(x).digest('hex');
const time=x=>Number.isSafeInteger(x)&&x>=0;
const id=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,48}$/.test(x)&&!['constructor','prototype','__proto__'].includes(x);
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(x);
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(',')===[...keys].sort().join(',');
function fail(message){throw Error('IDS_'+message);}
function key(value,secret=false){
  const k=value instanceof KeyObject?value:secret?createPrivateKey(value):createPublicKey(value);
  if(k.asymmetricKeyType!=='ed25519'||secret&&k.type!=='private')fail('ED25519_KEY');
  return secret?k:k.type==='public'?k:createPublicKey(k);
}
const fingerprint=k=>hash(key(k).export({format:'der',type:'spki'}));
function signed(body,k){const payload=JSON.stringify(body);return {payload,signature:sign(null,Buffer.from(payload),k).toString('base64')};}
function checked(packet,k){
  if(!exact(packet,['payload','signature'])||typeof packet.payload!=='string'||Buffer.byteLength(packet.payload)>LIMITS.bodyBytes||
    typeof packet.signature!=='string'||!/^[A-Za-z0-9+/]{86}==$/.test(packet.signature)||
    !verify(null,Buffer.from(packet.payload),k,Buffer.from(packet.signature,'base64')))fail('SIGNATURE');
  return JSON.parse(packet.payload);
}
function identity({pod,profile,origin}){
  if(typeof pod!=='string'||!/^[A-Z0-9-]{1,32}$/.test(pod)||!['XS','P40'].includes(profile)||!uuid(origin))fail('IDENTITY');
  return {pod,profile,origin,device:'IDS-01'};
}
function sameIdentity(value,want){return ['pod','profile','origin','device'].every(k=>value[k]===want[k]);}
function captureValid(c,want){
  if(!exact(c,['schema','mode','pod','profile','origin','device','sequence','sampleId','observedAtMs','producedAtMs','quality','armed','triggered'])||
    c.schema!==CAPTURE_SCHEMA||c.mode!=='SIMULATION_ONLY'||!sameIdentity(c,want)||!time(c.sequence)||c.sequence<1||c.sequence>LIMITS.captures||
    !id(c.sampleId)||!time(c.observedAtMs)||!time(c.producedAtMs)||c.observedAtMs>c.producedAtMs||!QUALITY.has(c.quality)||
    (GOOD.has(c.quality)?typeof c.armed!=='boolean'||typeof c.triggered!=='boolean':c.armed!==null||c.triggered!==null))fail('CAPTURE');
}
function store(filename,owner,initial){
  if(typeof filename!=='string'||!path.isAbsolute(filename))fail('STATE_PATH');
  fs.mkdirSync(path.dirname(filename),{recursive:true,mode:0o700});
  const db=checkpoint(filename,JSON.stringify(owner),initial);fs.chmodSync(filename,0o600);return db;
}
function endpoint(value){
  const u=new URL(value);
  if(u.protocol!=='http:'||u.hostname!==HOST||u.username||u.password||!u.port||u.pathname!=='/intrusion-report'||u.search||u.hash)fail('LOOPBACK_ONLY');
  return u.href;
}
function nextClock(state,clock){const now=clock();if(!time(now)||state.lastClockMs!==null&&now<state.lastClockMs)fail('CLOCK');return now;}
function captureDigest(c){return hash(JSON.stringify(c));}
function captureInput(c){return JSON.stringify([c.sampleId,c.observedAtMs,c.quality,c.armed,c.triggered]);}
function receiptValid(r,want,role){
  if(!exact(r,['schema','kind','mode','pod','profile','origin','device','role','deliverySequence','sequence','captureHash','requestHash','head','receivedAtMs'])||
    r.schema!==SCHEMA||r.kind!=='IDS_RECEIPT'||r.mode!=='SIMULATION_ONLY'||!sameIdentity(r,want)||r.role!==role||
    !time(r.deliverySequence)||r.deliverySequence<1||!time(r.sequence)||r.sequence<1||r.sequence>LIMITS.captures||
    !time(r.head)||r.head<r.sequence||r.head>LIMITS.captures||!time(r.receivedAtMs)||
    !/^[a-f0-9]{64}$/.test(r.captureHash)||!/^[a-f0-9]{64}$/.test(r.requestHash))fail('RECEIPT');
}
function readBody(req){
  return new Promise((resolve,reject)=>{
    const chunks=[];let n=0,done=false;
    req.on('data',part=>{if(done)return;n+=part.length;if(n>LIMITS.bodyBytes){done=true;reject(Error('IDS_BODY_LIMIT'));return;}chunks.push(part);});
    req.on('end',()=>{if(!done){done=true;try{resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));}catch{reject(Error('IDS_JSON'));}}});
    req.on('error',e=>{if(!done){done=true;reject(e);}});
  });
}
function post(url,packet){
  return new Promise((resolve,reject)=>{
    const body=JSON.stringify(packet),req=http.request(url,{method:'POST',agent:false,
      headers:{'content-type':'application/json','content-length':Buffer.byteLength(body)}},res=>{
      const chunks=[];let n=0;
      res.on('data',p=>{n+=p.length;if(n>LIMITS.bodyBytes)req.destroy(Error('IDS_RESPONSE_LIMIT'));else chunks.push(p);});
      res.on('end',()=>{try{const result=JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if(res.statusCode!==200)return reject(Error('IDS_HTTP_'+res.statusCode+':'+String(result.error||'REJECTED')));resolve(result);
      }catch{reject(Error('IDS_RESPONSE_JSON'));}});res.on('error',reject);
    });
    req.setTimeout(LIMITS.timeoutMs,()=>req.destroy(Error('IDS_TIMEOUT')));req.on('error',reject);req.end(body);
  });
}

function openIntrusionSource({filename,pod,profile,origin,privateKey,destinations,clock=Date.now}){
  const secret=key(privateKey,true),initialIdentity=identity({pod,profile,origin:origin??randomUUID()});
  if(typeof clock!=='function'||!exact(destinations,ROLES))fail('SOURCE_OPTIONS');
  const peers=Object.fromEntries(ROLES.map(role=>{
    const peer=destinations[role];if(!exact(peer,['url','publicKey']))fail('DESTINATION');
    return [role,{url:endpoint(peer.url),key:key(peer.publicKey)}];
  }));
  if(fingerprint(peers.NOC_DIRECT.key)===fingerprint(peers.BMS_LOCAL.key))fail('DISTINCT_RECIPIENT_KEYS');
  const owner={schema:SCHEMA,role:'IDS_SOURCE',pod,profile,sourceKey:fingerprint(secret),
    recipients:Object.fromEntries(ROLES.map(r=>[r,fingerprint(peers[r].key)]))};
  const db=store(filename,owner,{schema:SCHEMA,identity:initialIdentity,lastClockMs:null,captures:[],
    routes:Object.fromEntries(ROLES.map(r=>[r,{cursor:0,deliverySequence:0,lastAck:null}]))});
  let closed=false;const busy=new Set();
  function validate(){
    const s=db.read();
    if(!exact(s,['schema','identity','lastClockMs','captures','routes'])||s.schema!==SCHEMA||
      !exact(s.identity,['pod','profile','origin','device'])||s.identity.pod!==pod||s.identity.profile!==profile||s.identity.device!=='IDS-01'||
      !uuid(s.identity.origin)||origin!==undefined&&s.identity.origin!==origin||
      s.lastClockMs!==null&&!time(s.lastClockMs)||!Array.isArray(s.captures)||s.captures.length>LIMITS.captures||!exact(s.routes,ROLES))fail('SOURCE_STATE');
    const ids=new Set();let previous=null;
    for(let i=0;i<s.captures.length;i++){
      const c=s.captures[i];captureValid(c,s.identity);
      if(c.sequence!==i+1||ids.has(c.sampleId)||s.lastClockMs===null||c.producedAtMs>s.lastClockMs||previous&&
        (c.producedAtMs<previous.producedAtMs||c.observedAtMs<previous.observedAtMs||c.observedAtMs===previous.observedAtMs&&
          JSON.stringify([c.quality,c.armed,c.triggered])!==JSON.stringify([previous.quality,previous.armed,previous.triggered])))fail('SOURCE_STATE');
      ids.add(c.sampleId);previous=c;
    }
    for(const role of ROLES){const r=s.routes[role];
      if(!exact(r,['cursor','deliverySequence','lastAck'])||!time(r.cursor)||r.cursor>s.captures.length||
        s.captures.length-r.cursor>LIMITS.unacknowledgedPerRoute||!time(r.deliverySequence)||r.deliverySequence<r.cursor||
        (r.cursor===0?r.lastAck!==null:r.lastAck===null))fail('SOURCE_STATE');
      if(r.lastAck){const ack=checked(r.lastAck,peers[role].key);receiptValid(ack,s.identity,role);
        if(ack.sequence!==r.cursor||ack.deliverySequence>r.deliverySequence||ack.captureHash!==captureDigest(s.captures[r.cursor-1])||
          ack.head>s.captures.length||ack.receivedAtMs>s.lastClockMs)fail('SOURCE_STATE');}
    }
    return s;
  }
  try{validate();}catch(e){db.close();throw e;}
  function live(){if(closed)fail('SOURCE_CLOSED');}
  return {
    identity(){live();return clone(db.read().identity);},
    observe(input){
      live();if(!exact(input,['sampleId','observedAtMs','quality','armed','triggered']))fail('INPUT');
      const s=db.read(),now=nextClock(s,clock),c={schema:CAPTURE_SCHEMA,mode:'SIMULATION_ONLY',...s.identity,
        sequence:s.captures.length+1,sampleId:input.sampleId,observedAtMs:input.observedAtMs,producedAtMs:now,
        quality:input.quality,armed:GOOD.has(input.quality)?input.armed:null,triggered:GOOD.has(input.quality)?input.triggered:null};
      // Check duplicates before the finite-episode limit, without refreshing
      // the original capture or freeing either destination's unacknowledged data.
      const old=s.captures.find(x=>x.sampleId===input.sampleId);
      if(old){if(captureInput(c)!==captureInput(old))fail('CAPTURE_CONFLICT');
        db.write({...s,lastClockMs:now});return {sequence:old.sequence,duplicate:true};}
      if(s.captures.length>=LIMITS.captures)fail('CAPTURE_LIMIT');
      captureValid(c,s.identity);
      const last=s.captures.at(-1);
      if(last&&(c.observedAtMs<last.observedAtMs||c.observedAtMs===last.observedAtMs&&
        JSON.stringify([c.quality,c.armed,c.triggered])!==JSON.stringify([last.quality,last.armed,last.triggered])))fail('CAPTURE_ORDER_OR_CONFLICT');
      if(ROLES.some(r=>s.captures.length-s.routes[r].cursor>=LIMITS.unacknowledgedPerRoute))fail('BACKPRESSURE');
      db.write({...s,lastClockMs:now,captures:[...s.captures,c]});return {sequence:c.sequence,duplicate:false};
    },
    async deliver(role){
      live();if(!ROLES.includes(role))fail('ROLE');if(busy.has(role))fail('DELIVERY_BUSY');busy.add(role);
      try{
        const state=db.read(),now=nextClock(state,clock);
        const cursor=state.routes[role].cursor;
        const capture=state.captures[cursor];
        if(!capture){db.write({...state,lastClockMs:now});return {role,delivered:false,cursor};}
        const head=state.captures.at(-1),deliverySequence=state.routes[role].deliverySequence+1;
        if(!Number.isSafeInteger(deliverySequence))fail('DELIVERY_LIMIT');
        const msg={schema:SCHEMA,kind:'IDS_REPORT',mode:'SIMULATION_ONLY',...state.identity,role,deliverySequence,
          sentAtMs:now,head:head.sequence,headObservedAtMs:head.observedAtMs,headProducedAtMs:head.producedAtMs,capture};
        const packet=signed(msg,secret);
        // A retry gets a new signed current frontier. The capture remains
        // immutable, and receipt time never becomes observation time.
        const updated=clone(state);updated.lastClockMs=now;updated.routes[role].deliverySequence=deliverySequence;db.write(updated);
        const reply=await post(peers[role].url,packet);live();
        const ack=checked(reply,peers[role].key);receiptValid(ack,state.identity,role);
        const current=db.read(),receivedNow=nextClock(current,clock);
        if(ack.sequence!==capture.sequence||ack.deliverySequence!==deliverySequence||ack.captureHash!==captureDigest(capture)||
          ack.requestHash!==hash(packet.payload)||ack.head!==head.sequence||ack.receivedAtMs<now||ack.receivedAtMs>receivedNow)fail('ACK_BINDING');
        if(current.routes[role].cursor!==cursor)fail('CURSOR_CONFLICT');
        const next=clone(current);next.lastClockMs=receivedNow;next.routes[role].cursor=capture.sequence;next.routes[role].lastAck=reply;db.write(next);
        return {role,delivered:true,cursor:capture.sequence,head:head.sequence,receivedAtMs:ack.receivedAtMs};
      }finally{busy.delete(role);}
    },
    snapshot(){
      live();const s=db.read(),now=nextClock(s,clock);if(s.lastClockMs!==now)db.write({...s,lastClockMs:now});
      return {schema:SCHEMA,mode:'SIMULATION_ONLY',...s.identity,head:s.captures.length,latest:clone(s.captures.at(-1)??null),
        routes:Object.fromEntries(ROLES.map(r=>[r,{cursor:s.routes[r].cursor,pending:s.captures.length-s.routes[r].cursor,
          deliverySequence:s.routes[r].deliverySequence}])),limits:LIMITS,noActuation:true};
    },
    close(){if(!closed){closed=true;db.close();}}
  };
}

async function startIntrusionReceiver({filename,role,pod,profile,origin,sourcePublicKey,privateKey,clock=Date.now,staleAfterMs=30000,host=HOST,port=0}){
  const expected=identity({pod,profile,origin}),sourceKey=key(sourcePublicKey),secret=key(privateKey,true);
  if(!ROLES.includes(role)||typeof clock!=='function'||!time(staleAfterMs)||staleAfterMs<1||staleAfterMs>86400000||
    host!==HOST||!Number.isInteger(port)||port<0||port>65535)fail('RECEIVER_OPTIONS');
  const owner={schema:SCHEMA,role,...expected,sourceKey:fingerprint(sourceKey),receiverKey:fingerprint(secret)};
  const db=store(filename,owner,{schema:SCHEMA,cursor:0,lastClockMs:null,captures:[],frontier:null,receipts:[]});
  let closed=false;
  function validate(){
    const s=db.read();if(!exact(s,['schema','cursor','lastClockMs','captures','frontier','receipts'])||s.schema!==SCHEMA||
      !time(s.cursor)||s.cursor>LIMITS.captures||s.lastClockMs!==null&&!time(s.lastClockMs)||
      !Array.isArray(s.captures)||s.captures.length!==s.cursor||!Array.isArray(s.receipts)||s.receipts.length>LIMITS.receipts)fail('RECEIVER_STATE');
    for(let i=0;i<s.captures.length;i++){
      const v=s.captures[i];if(!exact(v,['capture','hash','receivedAtMs']))fail('RECEIVER_STATE');captureValid(v.capture,expected);
      if(v.capture.sequence!==i+1||captureDigest(v.capture)!==v.hash||!time(v.receivedAtMs)||v.receivedAtMs<v.capture.producedAtMs||v.receivedAtMs>s.lastClockMs||
        i&&(v.capture.observedAtMs<s.captures[i-1].capture.observedAtMs||v.capture.producedAtMs<s.captures[i-1].capture.producedAtMs))fail('RECEIVER_STATE');
    }
    const f=s.frontier;
    if(s.cursor===0?(f!==null||s.receipts.length!==0):!f)fail('RECEIVER_STATE');
    if(f&&(!exact(f,['deliverySequence','head','headObservedAtMs','headProducedAtMs','sentAtMs','receivedAtMs'])||
      !time(f.deliverySequence)||f.deliverySequence<1||!time(f.head)||f.head<s.cursor||f.head>LIMITS.captures||
      !time(f.headObservedAtMs)||!time(f.headProducedAtMs)||f.headObservedAtMs>f.headProducedAtMs||
      !time(f.sentAtMs)||f.headProducedAtMs>f.sentAtMs||!time(f.receivedAtMs)||f.sentAtMs>f.receivedAtMs||f.receivedAtMs>s.lastClockMs))fail('RECEIVER_STATE');
    for(const item of s.receipts){
      if(!exact(item,['deliverySequence','requestHash','packet']))fail('RECEIVER_STATE');
      const r=checked(item.packet,key(secret));receiptValid(r,expected,role);
      if(item.deliverySequence!==r.deliverySequence||item.requestHash!==r.requestHash||r.sequence>s.cursor||
        r.deliverySequence>f.deliverySequence||r.receivedAtMs>s.lastClockMs||r.captureHash!==s.captures[r.sequence-1].hash)fail('RECEIVER_STATE');
    }
  }
  try{validate();}catch(e){db.close();throw e;}
  function accept(packet){
    const msg=checked(packet,sourceKey);
    if(!exact(msg,['schema','kind','mode','pod','profile','origin','device','role','deliverySequence','sentAtMs','head','headObservedAtMs','headProducedAtMs','capture'])||
      msg.schema!==SCHEMA||msg.kind!=='IDS_REPORT'||msg.mode!=='SIMULATION_ONLY'||!sameIdentity(msg,expected)||msg.role!==role||
      !time(msg.deliverySequence)||msg.deliverySequence<1||!time(msg.sentAtMs)||!time(msg.head)||msg.head<1||msg.head>LIMITS.captures||
      !time(msg.headObservedAtMs)||!time(msg.headProducedAtMs)||msg.headObservedAtMs>msg.headProducedAtMs||msg.headProducedAtMs>msg.sentAtMs)fail('REPORT_BINDING');
    captureValid(msg.capture,expected);const c=msg.capture,requestHash=hash(packet.payload),captureHash=captureDigest(c);
    if(c.sequence>msg.head||c.observedAtMs>msg.headObservedAtMs||c.producedAtMs>msg.headProducedAtMs||
      c.sequence===msg.head&&(c.observedAtMs!==msg.headObservedAtMs||c.producedAtMs!==msg.headProducedAtMs))fail('FRONTIER_BINDING');
    const s=db.read(),known=s.receipts.find(x=>x.deliverySequence===msg.deliverySequence);
    if(known){if(known.requestHash!==requestHash)fail('DELIVERY_CONFLICT');return known.packet;}
    const now=nextClock(s,clock),f=s.frontier;
    if(msg.sentAtMs>now)fail('FUTURE');
    if(f&&(msg.deliverySequence<=f.deliverySequence||msg.head<f.head||msg.sentAtMs<f.sentAtMs||
      msg.headObservedAtMs<f.headObservedAtMs||msg.headProducedAtMs<f.headProducedAtMs))fail('FRONTIER_ROLLBACK');
    if(f&&msg.head===f.head&&(msg.headObservedAtMs!==f.headObservedAtMs||msg.headProducedAtMs!==f.headProducedAtMs))fail('FRONTIER_CONFLICT');
    if(c.sequence<s.cursor||c.sequence>s.cursor+1)fail('SEQUENCE');
    const duplicate=c.sequence===s.cursor;
    if(duplicate&&s.captures[c.sequence-1].hash!==captureHash)fail('CAPTURE_CONFLICT');
    const previous=s.captures.at(-1)?.capture;
    if(!duplicate&&previous&&(c.observedAtMs<previous.observedAtMs||c.producedAtMs<previous.producedAtMs||c.sampleId===previous.sampleId||
      c.observedAtMs===previous.observedAtMs&&JSON.stringify([c.quality,c.armed,c.triggered])!==JSON.stringify([previous.quality,previous.armed,previous.triggered])))fail('CAPTURE_ORDER_OR_CONFLICT');
    if(!duplicate&&s.captures.some(x=>x.capture.sampleId===c.sampleId))fail('SAMPLE_REUSE');
    const reply=signed({schema:SCHEMA,kind:'IDS_RECEIPT',mode:'SIMULATION_ONLY',...expected,role,
      deliverySequence:msg.deliverySequence,sequence:c.sequence,captureHash,requestHash,head:msg.head,receivedAtMs:now},secret);
    db.write({schema:SCHEMA,cursor:Math.max(s.cursor,c.sequence),lastClockMs:now,
      captures:duplicate?s.captures:[...s.captures,{capture:c,hash:captureHash,receivedAtMs:now}],
      frontier:{deliverySequence:msg.deliverySequence,head:msg.head,headObservedAtMs:msg.headObservedAtMs,
        headProducedAtMs:msg.headProducedAtMs,sentAtMs:msg.sentAtMs,receivedAtMs:now},
      receipts:[...s.receipts,{deliverySequence:msg.deliverySequence,requestHash,packet:reply}].slice(-LIMITS.receipts)});
    return reply;
  }
  function snapshot(){
    if(closed)fail('RECEIVER_CLOSED');const state=db.read(),now=clock();
    const uncertain=!time(now)||state.lastClockMs!==null&&now<state.lastClockMs;
    if(!uncertain&&state.lastClockMs!==now)db.write({...state,lastClockMs:now});
    const latest=state.captures.at(-1)?.capture??null,backlog=state.frontier?state.frontier.head-state.cursor:0;
    const quality=uncertain?'CLOCK_UNCERTAIN':!latest?'MISSING':backlog?'BACKLOG':
      now-latest.observedAtMs>staleAfterMs?'STALE':!GOOD.has(latest.quality)?latest.quality:'FRESH';
    const known=state.captures.findLast(x=>GOOD.has(x.capture.quality))?.capture;
    const active=quality==='FRESH'?latest.armed&&latest.triggered:null;
    return {schema:SCHEMA,mode:'SIMULATION_ONLY',...expected,role,cursor:state.cursor,head:state.frontier?.head??0,backlog,quality,
      atMs:time(now)?now:null,observation:clone(latest),
      observedAtMs:latest?.observedAtMs??null,firstReceivedAtMs:state.captures.at(-1)?.receivedAtMs??null,
      lastDeliveryAtMs:state.frontier?.receivedAtMs??null,clockHighWaterMs:uncertain?state.lastClockMs:now,
      alarm:{id:'intrusion',status:active===null?'UNKNOWN':active?'ACTIVE':'INACTIVE',priority:active===true?1:null,
        lastKnownStatus:known?(known.armed&&known.triggered?'ACTIVE':'INACTIVE'):'UNKNOWN',lastKnownObservedAtMs:known?.observedAtMs??null,
        basis:'OBSERVATION_DERIVED_NORMALIZED_IDS_FIXTURE'},
      source:{url:'https://power.snowpod.eu/',article:'part-ids'},noActuation:true,
      freshnessPolicy:{staleAfterMs,basis:'SHARED_NONREGRESSING_FIXTURE_CLOCK_NOT_COMMISSIONED_DEVICE_TIME'},
      boundary:'Separate loopback receivers and signed recipient identities; no physical carrier diversity or actual alarm delivery verified'};
  }
  const server=http.createServer(async(req,res)=>{
    const send=(status,body)=>{if(!res.destroyed){res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','connection':'close'});res.end(JSON.stringify(body));}};
    if(req.socket.remoteAddress!==HOST&&req.socket.remoteAddress!=='::ffff:'+HOST)return send(403,{error:'IDS_LOOPBACK_ONLY'});
    if(req.headers.host!==HOST+':'+server.address().port||req.method!=='POST'||req.url!=='/intrusion-report')return send(404,{error:'IDS_REPORT_ONLY'});
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'IDS_JSON_REQUIRED'});
    try{send(200,accept(await readBody(req)));}catch(e){send(e.message==='IDS_BODY_LIMIT'?413:409,{error:e.message});}
  });
  const sockets=new Set();server.on('connection',s=>{sockets.add(s);s.on('close',()=>sockets.delete(s));});
  server.maxConnections=8;server.requestTimeout=LIMITS.timeoutMs;server.headersTimeout=LIMITS.timeoutMs;
  try{await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,HOST,()=>{server.off('error',reject);resolve();});});}
  catch(e){db.close();throw e;}
  return {url:'http://'+HOST+':'+server.address().port+'/intrusion-report',snapshot,
    async close(){if(!closed){closed=true;await new Promise(resolve=>{server.close(resolve);for(const socket of sockets)socket.destroy();});db.close();}}};
}
module.exports={openIntrusionSource,startIntrusionReceiver,ROLES,LIMITS,SCHEMA,CAPTURE_SCHEMA};
