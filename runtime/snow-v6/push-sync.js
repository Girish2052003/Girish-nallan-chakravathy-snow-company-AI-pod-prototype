'use strict';
// Signed, outbound-only loopback reporting fixture. This is not a VPN, TLS,
// SNMP/Redfish management channel or field transport. Edge has NO HTTP listener.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {randomUUID,createHash,createPublicKey,createPrivateKey,sign,verify,KeyObject}=require('node:crypto');
const {checkpoint,applyFixture,acceptPage,projectionQuality,SCHEMA}=require('./recovery');
const {create,snapshot:plantSnapshot}=require('./model');
const HOST='127.0.0.1',PUSH_SCHEMA='snow-signed-push-1',PAGE=8,MAX_BODY=512*1024,MAX_QUEUE=128,RECEIPTS=64;
const FRONTIER_SCHEMA='snow-signed-frontier-1',FRONTIER_HEADER='x-snow-frontier',MAX_FRONTIER=4096;
const seq=x=>Number.isSafeInteger(x)&&x>=0,podOk=x=>typeof x==='string'&&/^[A-Z0-9-]{1,32}$/.test(x);
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(x);
const hash=x=>createHash('sha256').update(x).digest('hex');
function privateKey(key){
  const k=key instanceof KeyObject?key:createPrivateKey(key);
  if(k.type!=='private'||k.asymmetricKeyType!=='ed25519')throw Error('ED25519_PRIVATE_KEY_REQUIRED');return k;
}
function publicKey(key){
  const k=key instanceof KeyObject?(key.type==='public'?key:createPublicKey(key)):createPublicKey(key);
  if(k.asymmetricKeyType!=='ed25519')throw Error('ED25519_PUBLIC_KEY_REQUIRED');return k;
}
const encodeKey=k=>publicKey(k).export({format:'der',type:'spki'}).toString('base64');
const decodeKey=k=>createPublicKey({key:Buffer.from(k,'base64'),format:'der',type:'spki'});
function signed(body,key){const payload=JSON.stringify(body);return {payload,signature:sign(null,Buffer.from(payload),key).toString('base64')};}
function checked(packet,key){
  if(!packet||Object.keys(packet).length!==2||typeof packet.payload!=='string'||Buffer.byteLength(packet.payload)>MAX_BODY||
    typeof packet.signature!=='string'||!/^[A-Za-z0-9+/]{86}==$/.test(packet.signature))throw Error('SIGNATURE');
  const signature=Buffer.from(packet.signature,'base64');
  if(signature.length!==64||!verify(null,Buffer.from(packet.payload),key,signature))throw Error('SIGNATURE');
  return JSON.parse(packet.payload);
}
function readFrontier(header,key){
  if(typeof header!=='string'||header.length>MAX_FRONTIER||header.length%4!==0||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(header))throw Error('FRONTIER_REQUIRED');
  const bytes=Buffer.from(header,'base64');
  if(bytes.toString('base64')!==header)throw Error('FRONTIER_ENCODING');
  const packet=JSON.parse(bytes.toString('utf8'));
  return {value:checked(packet,key),hash:hash(packet.payload)};
}
function sourceClock(state,clock){
  const at=clock();
  if(!seq(at)||state.lastSourceClockMs!==undefined&&at<state.lastSourceClockMs)throw Error('SOURCE_CLOCK');
  return at;
}
function openStore(filename,owner,initial){
  if(typeof filename!=='string'||!path.isAbsolute(filename))throw Error('STATE_PATH');
  fs.mkdirSync(path.dirname(filename),{recursive:true,mode:0o700});
  const db=checkpoint(filename,owner,initial);fs.chmodSync(filename,0o600);return db;
}
function endpoint(value){
  const u=new URL(value);
  if(u.protocol!=='http:'||u.hostname!==HOST||u.username||u.password||u.pathname!=='/report'||u.search||u.hash||!u.port)throw Error('LOOPBACK_ONLY');
  return u.href;
}
function projection(){return {stream:null,cursor:0,latest:null,gaps:0,saved:[],head:0,meters:{},snapshotReceivedAt:null};}
function nocClockHighWater(state){
  // The receiver clock is global, including reads that have aged another pod's
  // projection. Old checkpoints inherit any known accepted receipt frontier.
  if(seq(state.lastNocClockMs))return state.lastNocClockMs;
  if(state.lastNocClockMs!=null)throw Error('NOC_CLOCK_STATE');
  const known=Object.values(state.sources).flatMap(s=>[s.frontier?.receivedAtMs,s.projection.snapshotReceivedAt,
    ...(s.receipts||[]).map(r=>{
      // A legacy page can end on a meter without a new state snapshot. Its
      // immutable accepted page ACK still proves the later receiver time.
      let ack;try{ack=JSON.parse(r.packet.payload);}catch{throw Error('NOC_CLOCK_STATE');}
      if(ack.schema!==PUSH_SCHEMA||ack.kind!=='NOC_RECEIPT'||!seq(ack.receivedAt))throw Error('NOC_CLOCK_STATE');
      return ack.receivedAt;
    })]).filter(seq);
  return known.length?Math.max(...known):null;
}
function readBody(req){
  return new Promise((resolve,reject)=>{
    let n=0,done=false;const chunks=[];
    req.on('data',part=>{if(done)return;n+=part.length;if(n>MAX_BODY){done=true;reject(Error('PAGE_LIMIT'));return;}chunks.push(part);});
    req.on('end',()=>{if(!done){done=true;try{resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));}catch{reject(Error('JSON'));}}});
    req.on('error',e=>{if(!done){done=true;reject(e);}});
  });
}
async function startNoc({filename,privateKey:secret,host=HOST,port=0,clock=Date.now,staleAfterMs=30000}){
  if(host!==HOST||!Number.isInteger(port)||port<0||port>65535||typeof clock!=='function'||!Number.isSafeInteger(staleAfterMs)||staleAfterMs<1)throw Error('NOC_OPTIONS');
  const key=privateKey(secret),identity=hash(encodeKey(key)),bootId=randomUUID();
  const db=openStore(filename,JSON.stringify({schema:PUSH_SCHEMA,role:'noc',identity}),{schema:PUSH_SCHEMA,sources:{},lastNocClockMs:null});
  let closed=false;
  function addSource({pod,profile,origin,publicKey:sourceKey}){
    if(closed)throw Error('NOC_CLOSED');
    if(!podOk(pod)||!['XS','P40'].includes(profile)||!uuid(origin))throw Error('SOURCE_IDENTITY');
    const encoded=encodeKey(sourceKey),state=structuredClone(db.read()),old=state.sources[pod];
    if(old){if(old.profile!==profile||old.origin!==origin||old.key!==encoded)throw Error('SOURCE_REPLACED');return;}
    if(Object.keys(state.sources).length>=64)throw Error('SOURCE_LIMIT');
    state.sources[pod]={profile,origin,key:encoded,projection:projection(),receipts:[],lastPath:null,frontier:null,deliveries:[]};
    db.write(state);
  }
  function accept(packet,header){
    // Decode only the bounded locator before verification; no state mutation.
    if(!packet||typeof packet.payload!=='string'||Buffer.byteLength(packet.payload)>MAX_BODY)throw Error('SOURCE_PAGE');
    const locator=JSON.parse(packet.payload),source=db.read().sources[locator?.pod];
    if(!source)throw Error('SOURCE_IDENTITY');
    const sourceKey=decodeKey(source.key),msg=checked(packet,sourceKey);
    if(msg.schema!==PUSH_SCHEMA||msg.kind!=='SOURCE_PAGE'||msg.pod!==locator.pod||msg.profile!==source.profile||
      msg.origin!==source.origin||msg.page?.stream!==source.origin||msg.page?.pod!==msg.pod||
      !uuid(msg.requestId)||!uuid(msg.bootId)||!seq(msg.from)||!['FIBRE','4G'].includes(msg.path)||
      msg.trafficClass!==(msg.path==='4G'?'STATUS_ALARM_METER_TELEMETRY':'FULL_FIXTURE_TELEMETRY'))throw Error('SOURCE_IDENTITY');
    const requestHash=hash(packet.payload),f=readFrontier(header,sourceKey),frontier=f.value;
    if(frontier.schema!==FRONTIER_SCHEMA||frontier.kind!=='SOURCE_FRONTIER'||frontier.pod!==msg.pod||
      frontier.profile!==source.profile||frontier.origin!==source.origin||frontier.pageHash!==requestHash||
      !seq(frontier.deliverySequence)||frontier.deliverySequence<1||!seq(frontier.sentAtMs)||
      !seq(frontier.head)||frontier.head<msg.page.head||frontier.stateSequence!==frontier.head||frontier.head<1||
      frontier.stateProducedAtMs!==null&&(!seq(frontier.stateProducedAtMs)||frontier.stateProducedAtMs>frontier.sentAtMs)||
      !['FIBRE','4G'].includes(frontier.path)||frontier.trafficClass!==(frontier.path==='4G'?'STATUS_ALARM_METER_TELEMETRY':'FULL_FIXTURE_TELEMETRY'))throw Error('FRONTIER_BINDING');
    const replay=(source.deliveries||[]).find(r=>r.sequence===frontier.deliverySequence);
    if(replay){if(replay.hash!==f.hash)throw Error('FRONTIER_REPLAY_CONFLICT');return replay.packet;}
    const prior=source.frontier;
    if(prior&&(frontier.deliverySequence<=prior.deliverySequence||frontier.head<prior.head||
      frontier.sentAtMs<prior.sentAtMs))throw Error('FRONTIER_ROLLBACK');
    if(prior&&(frontier.head===prior.head&&frontier.stateProducedAtMs!==prior.stateProducedAtMs||
      prior.stateProducedAtMs!==null&&frontier.stateProducedAtMs!==null&&frontier.stateProducedAtMs<prior.stateProducedAtMs))throw Error('FRONTIER_CAPTURE_CONFLICT');
    const receivedAt=clock(),clockHighWater=nocClockHighWater(db.read());
    if(!seq(receivedAt)||clockHighWater!==null&&receivedAt<clockHighWater||
      source.projection.snapshotReceivedAt!==null&&receivedAt<source.projection.snapshotReceivedAt||
      prior&&receivedAt<prior.receivedAtMs)throw Error('CLOCK');
    if(frontier.sentAtMs>receivedAt)throw Error('FRONTIER_FUTURE');
    const known=source.receipts.find(r=>r.hash===requestHash);
    let next=source.projection,pageReceipt=known?.packet;
    if(!known){
      if(source.receipts.some(r=>r.requestId===msg.requestId))throw Error('REQUEST_CONFLICT');
      if(msg.page.head<source.projection.head)throw Error('SOURCE_ROLLBACK');
      if(msg.from!==source.projection.cursor)throw Error('REPLAY_OR_CURSOR');
      next=acceptPage(source.projection,msg.page,msg.pod,{profile:source.profile,receivedAt});
      pageReceipt=signed({schema:PUSH_SCHEMA,kind:'NOC_RECEIPT',pod:msg.pod,origin:msg.origin,requestId:msg.requestId,
        requestHash,from:msg.from,cursor:next.cursor,head:next.head,receivedAt},key);
    }
    if(frontier.head<next.head)throw Error('FRONTIER_ROLLBACK');
    if(frontier.stateProducedAtMs!==null&&next.lastProducedAtMs!==null&&
      next.lastProducedAtMs>frontier.stateProducedAtMs)throw Error('FRONTIER_CAPTURE_CONFLICT');
    const stateSequence=next.latestStateSequence??next.saved.findLast(r=>r.kind==='state')?.seq??null;
    if(frontier.head===next.cursor&&(stateSequence!==frontier.stateSequence||
      (next.latestProducedAtMs??null)!==frontier.stateProducedAtMs))throw Error('FRONTIER_STATE_BINDING');
    const receipt=signed({schema:FRONTIER_SCHEMA,kind:'FRONTIER_RECEIPT',pod:msg.pod,origin:msg.origin,
      deliverySequence:frontier.deliverySequence,frontierHash:f.hash,pageHash:requestHash,receivedAt,pageReceipt},key);
    const state=structuredClone(db.read()),target=state.sources[msg.pod];
    state.lastNocClockMs=receivedAt;
    target.projection=next;target.lastPath=frontier.path;
    target.lastDelivery={createdOn:msg.path,carriedOn:frontier.path,records:msg.page.events.length};
    target.frontier={...frontier,receivedAtMs:receivedAt};
    target.deliveries=[...(target.deliveries||[]),{sequence:frontier.deliverySequence,hash:f.hash,packet:receipt}].slice(-RECEIPTS);
    if(!known)target.receipts=[...target.receipts,{hash:requestHash,requestId:msg.requestId,packet:pageReceipt}].slice(-RECEIPTS);
    db.write(state);return receipt;
  }
  function snapshot(pod){
    if(closed)throw Error('NOC_CLOSED');
    const state=db.read(),s=state.sources[pod];if(!s)return null;
    const now=clock(),previousClock=nocClockHighWater(state),clockUncertain=!seq(now)||previousClock!==null&&now<previousClock;
    // Persist read-time high water separately from observation and receipt
    // timestamps. A later rollback, even across restart, cannot resurrect data
    // already observed to be stale. Invalid/reversed reads never lower it.
    if(!clockUncertain&&state.lastNocClockMs!==now)db.write({...state,lastNocClockMs:now});
    const clockHighWater=clockUncertain?previousClock:now;
    const p=s.projection;
    return structuredClone({pod,profile:s.profile,origin:s.origin,bootId,cursor:p.cursor,head:p.head,gaps:p.gaps,
      quality:clockUncertain?'CLOCK_UNCERTAIN':projectionQuality(p,{connected:Boolean(p.latest),now,staleAfterMs,frontier:s.frontier,requireFrontier:true}),
      clockHighWaterMs:clockHighWater,
      snapshotReceivedAt:p.snapshotReceivedAt,lastKnownPath:s.lastPath,pathBasis:'SIMULATED_LINK_STATE',
      snapshot:p.latest,saved:p.saved,acceptedPages:s.receipts.length,mode:'SIMULATION_ONLY',
      lastDelivery:s.lastDelivery??null,sequenceLag:s.frontier?Math.max(0,s.frontier.head-p.cursor):null,
      freshness:s.frontier?{schema:FRONTIER_SCHEMA,deliverySequence:s.frontier.deliverySequence,head:s.frontier.head,
        stateSequence:s.frontier.stateSequence,stateProducedAtMs:s.frontier.stateProducedAtMs,
        sentAtMs:s.frontier.sentAtMs,receivedAtMs:s.frontier.receivedAtMs,basis:'SHARED_NONREGRESSING_FIXTURE_CLOCKS'}:null});
  }
  const server=http.createServer(async(req,res)=>{
    const send=(status,body)=>{if(!res.destroyed){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','Connection':'close'});res.end(JSON.stringify(body));}};
    if(req.socket.remoteAddress!==HOST&&req.socket.remoteAddress!=='::ffff:'+HOST)return send(403,{error:'LOOPBACK_ONLY'});
    if(req.headers.host!==HOST+':'+server.address().port||req.method!=='POST'||req.url!=='/report')return send(404,{error:'REPORT_ONLY'});
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'JSON_REQUIRED'});
    try{send(200,accept(await readBody(req),req.headers[FRONTIER_HEADER]));}catch(e){send(e.message==='PAGE_LIMIT'?413:409,{error:e.message});}
  });
  const sockets=new Set();server.on('connection',s=>{sockets.add(s);s.on('close',()=>sockets.delete(s));});
  server.maxConnections=16;server.requestTimeout=1000;server.headersTimeout=1000;
  try{await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,HOST,()=>{server.off('error',reject);resolve();});});}
  catch(e){db.close();throw e;}
  return {url:'http://'+HOST+':'+server.address().port+'/report',bootId,addSource,snapshot,
    async close(){if(!closed){closed=true;await new Promise(resolve=>{server.close(resolve);for(const socket of sockets)socket.destroy();});db.close();}}};
}
function openEdge({filename,pod='XS-01',profile='XS',privateKey:secret,nocPublicKey,nocUrl,clock=Date.now,origin,cellularPageRecords=2}){
  if(!podOk(pod)||!['XS','P40'].includes(profile)||typeof clock!=='function')throw Error('EDGE_OPTIONS');
  if(origin!==undefined&&!uuid(origin))throw Error('SOURCE_ORIGIN');
  if(!Number.isInteger(cellularPageRecords)||cellularPageRecords<1||cellularPageRecords>PAGE)throw Error('CELLULAR_PAGE_RECORDS');
  const url=endpoint(nocUrl),key=privateKey(secret),nocKey=publicKey(nocPublicKey),bootId=randomUUID();
  const owner=JSON.stringify({schema:PUSH_SCHEMA,role:'edge',pod,profile,identity:hash(encodeKey(key)),noc:hash(encodeKey(nocKey))});
  const db=openStore(filename,owner,{schema:PUSH_SCHEMA,origin:origin??randomUUID(),index:0,model:create(profile,pod),cursor:0,queue:[],pending:null,outboxEvictions:0});
  if(origin!==undefined&&db.read().origin!==origin){db.close();throw Error('SOURCE_ORIGIN_MISMATCH');}
  let closed=false,busy=false;
  const read=()=>{if(closed)throw Error('EDGE_CLOSED');return db.read();};
  function apply(event){
    const old=read(),producedAtMs=sourceClock(old,clock);
    if(event?.kind==='instrument'&&event.reading?.receivedAtMs>producedAtMs)throw Error('INSTRUMENT_RECEIPT');
    const next=applyFixture(old,event);
    const generated=[...next.model.noc.receipts,...next.model.outbox].filter(r=>r.seq>old.model.seq)
      .sort((a,b)=>a.seq-b.seq).map(r=>({...r,producedAtMs}));
    const rows=[...old.queue,...generated],overflow=Math.max(0,rows.length-MAX_QUEUE);
    db.write({...next,queue:rows.slice(-MAX_QUEUE),outboxEvictions:old.outboxEvictions+overflow,
      lastProducedAtMs:producedAtMs,lastSourceClockMs:producedAtMs});
    return snapshot();
  }
  function prepare(){
    const state=read();if(state.model.transport==='DOWN')return null;
    if(state.pending)return state.pending.packet;
    // Budget newly constructed pages by record count. Preserve an outstanding
    // signed page byte-for-byte across a link change until its ACK arrives.
    const limit=state.model.transport==='4G'?cellularPageRecords:PAGE;
    const events=state.queue.filter(r=>r.seq>state.cursor).slice(0,limit);
    if(!events.length)return null;
    let packet;
    do{
      const body={schema:PUSH_SCHEMA,kind:'SOURCE_PAGE',pod,profile,origin:state.origin,bootId,from:state.cursor,requestId:randomUUID(),
        path:state.model.transport,trafficClass:state.model.transport==='4G'?'STATUS_ALARM_METER_TELEMETRY':'FULL_FIXTURE_TELEMETRY',
        page:{schema:SCHEMA,mode:'SIMULATION_ONLY',stream:state.origin,head:state.model.seq,pod,events}};
      packet=signed(body,key);
      if(Buffer.byteLength(JSON.stringify(packet))<=MAX_BODY)break;
      events.pop();
    }while(events.length);
    if(!events.length)throw Error('PAGE_LIMIT');
    db.write({...state,pending:{packet}});return packet;
  }
  async function sync({dropAck=false}={}){
    if(busy)throw Error('SYNC_BUSY');const old=read();
    if(old.model.transport==='DOWN')return {sent:false,acknowledged:false,reason:'WAN_DOWN',cursor:old.cursor,remaining:old.queue.length};
    const sentAtMs=sourceClock(old,clock);
    const packet=prepare();
    if(!packet)return {sent:false,acknowledged:false,reason:'NO_PENDING_DATA',cursor:old.cursor,remaining:old.queue.length};
    const state=read(),deliverySequence=(state.deliverySequence??0)+1;
    if(!seq(deliverySequence))throw Error('DELIVERY_SEQUENCE_EXHAUSTED');
    const frontier={schema:FRONTIER_SCHEMA,kind:'SOURCE_FRONTIER',pod,profile,origin:state.origin,
      pageHash:hash(packet.payload),deliverySequence,sentAtMs,head:state.model.seq,stateSequence:state.model.seq,
      stateProducedAtMs:state.lastProducedAtMs??null,path:state.model.transport,
      trafficClass:state.model.transport==='4G'?'STATUS_ALARM_METER_TELEMETRY':'FULL_FIXTURE_TELEMETRY'};
    const frontierPacket=signed(frontier,key),header=Buffer.from(JSON.stringify(frontierPacket)).toString('base64');
    if(header.length>MAX_FRONTIER)throw Error('FRONTIER_LIMIT');
    db.write({...state,deliverySequence,lastSourceClockMs:sentAtMs});
    busy=true;
    try{
      const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','Connection':'close',[FRONTIER_HEADER]:header},
        body:JSON.stringify(packet),redirect:'error',signal:AbortSignal.timeout(1500)});
      let size=0;const chunks=[];for await(const chunk of response.body){size+=chunk.length;if(size>MAX_BODY)throw Error('RECEIPT_LIMIT');chunks.push(Buffer.from(chunk));}
      const ackPacket=JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if(!response.ok)throw Error('NOC_REJECTED:'+ackPacket.error);
      if(dropAck)return {sent:true,acknowledged:false,reason:'DROPPED_ACK_FIXTURE',cursor:read().cursor,remaining:read().queue.length};
      const deliveryAck=checked(ackPacket,nocKey);
      if(deliveryAck.schema!==FRONTIER_SCHEMA||deliveryAck.kind!=='FRONTIER_RECEIPT'||deliveryAck.pod!==pod||
        deliveryAck.origin!==state.origin||deliveryAck.deliverySequence!==deliverySequence||
        deliveryAck.frontierHash!==hash(frontierPacket.payload)||deliveryAck.pageHash!==hash(packet.payload)||
        !seq(deliveryAck.receivedAt)||deliveryAck.receivedAt<sentAtMs)throw Error('FRONTIER_RECEIPT_BINDING');
      const ack=checked(deliveryAck.pageReceipt,nocKey),msg=JSON.parse(packet.payload),expected=msg.page.events.at(-1)?.seq??msg.from;
      if(ack.schema!==PUSH_SCHEMA||ack.kind!=='NOC_RECEIPT'||ack.pod!==pod||ack.origin!==msg.origin||
        ack.requestId!==msg.requestId||ack.requestHash!==hash(packet.payload)||ack.from!==msg.from||
        ack.cursor!==expected||ack.head!==msg.page.head||!seq(ack.receivedAt)||ack.receivedAt>deliveryAck.receivedAt)throw Error('RECEIPT_BINDING');
      const current=read();
      if(current.cursor!==msg.from||current.pending?.packet.payload!==packet.payload)throw Error('EDGE_CURSOR_CHANGED');
      const next={...current,cursor:ack.cursor,pending:null,queue:current.queue.filter(r=>r.seq>ack.cursor)};
      db.write(next);
      return {sent:true,acknowledged:true,cursor:next.cursor,remaining:next.queue.length,path:frontier.path,
        trafficClass:frontier.trafficClass,records:msg.page.events.length,pageCreatedOn:msg.path};
    }finally{busy=false;}
  }
  function snapshot(){
    const s=read();return structuredClone({pod,profile,origin:s.origin,bootId,local:plantSnapshot(s.model),cursor:s.cursor,
      queued:s.queue.length,pending:Boolean(s.pending),outboxEvictions:s.outboxEvictions,mode:'SIMULATION_ONLY',
      newPageRecordLimits:{FIBRE:PAGE,'4G':cellularPageRecords}});
  }
  return {origin:db.read().origin,bootId,apply,sync,snapshot,
    modelState(){return structuredClone(read().model);},
    close(){if(!closed){closed=true;db.close();}}};
}
// Local test-driver IPC is not an edge network control route. Private key PEM
// files are caller-created temporary files; no key is printed or placed in git.
async function cli(){
  if(!process.send)throw Error('LOCAL_TEST_IPC_REQUIRED');
  const role=process.argv[2],filename=process.env.SNOW_PUSH_DB,secret=fs.readFileSync(process.env.SNOW_PUSH_PRIVATE_KEY);
  const component=role==='noc'?await startNoc({filename,privateKey:secret,port:Number(process.env.SNOW_PUSH_PORT??0)}):
    role==='edge'?openEdge({filename,privateKey:secret,nocPublicKey:fs.readFileSync(process.env.SNOW_PUSH_NOC_PUBLIC_KEY),
      nocUrl:process.env.SNOW_PUSH_NOC_URL,pod:process.env.SNOW_PUSH_POD||'XS-01',profile:process.env.SNOW_PUSH_PROFILE||'XS'}):null;
  if(!component)throw Error('ROLE');
  process.send({ready:true,role,url:component.url,origin:component.origin,bootId:component.bootId});
  let chain=Promise.resolve();
  process.on('message',msg=>{chain=chain.then(async()=>{
    try{
      let result;
      if(role==='noc'&&msg.action==='addSource')result=component.addSource(msg.value);
      else if(msg.action==='snapshot')result=component.snapshot(msg.pod);
      else if(role==='edge'&&msg.action==='apply')result=component.apply(msg.event);
      else if(role==='edge'&&msg.action==='sync')result=await component.sync(msg.options);
      else if(msg.action==='close')result=await component.close();
      else throw Error('ACTION');
      process.send({id:msg.id,result:result??null});
      if(msg.action==='close')process.disconnect();
    }catch(e){process.send({id:msg.id,error:e.message});}
  });});
}
if(require.main===module)cli().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={startNoc,openEdge,PUSH_SCHEMA,FRONTIER_SCHEMA,FRONTIER_HEADER,MAX_FRONTIER,MAX_BODY,MAX_QUEUE};
