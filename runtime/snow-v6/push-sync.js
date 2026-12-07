'use strict';
// Signed, outbound-only loopback reporting fixture. This is not a VPN, TLS,
// SNMP/Redfish management channel or field transport. Edge has NO HTTP listener.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {randomUUID,createHash,createPublicKey,createPrivateKey,sign,verify,KeyObject}=require('node:crypto');
const {checkpoint,applyFixture,acceptPage,projectionQuality,SCHEMA}=require('./recovery');
const {create,snapshot:plantSnapshot}=require('./model');
const HOST='127.0.0.1',PUSH_SCHEMA='snow-signed-push-1',PAGE=8,MAX_BODY=512*1024,MAX_QUEUE=128,RECEIPTS=64;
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
  const db=openStore(filename,JSON.stringify({schema:PUSH_SCHEMA,role:'noc',identity}),{schema:PUSH_SCHEMA,sources:{}});
  let closed=false;
  function addSource({pod,profile,origin,publicKey:sourceKey}){
    if(closed)throw Error('NOC_CLOSED');
    if(!podOk(pod)||!['XS','P40'].includes(profile)||!uuid(origin))throw Error('SOURCE_IDENTITY');
    const encoded=encodeKey(sourceKey),state=structuredClone(db.read()),old=state.sources[pod];
    if(old){if(old.profile!==profile||old.origin!==origin||old.key!==encoded)throw Error('SOURCE_REPLACED');return;}
    if(Object.keys(state.sources).length>=64)throw Error('SOURCE_LIMIT');
    state.sources[pod]={profile,origin,key:encoded,projection:projection(),receipts:[],lastPath:null};
    db.write(state);
  }
  function accept(packet){
    // Decode only the bounded locator before verification; no state mutation.
    if(!packet||typeof packet.payload!=='string'||Buffer.byteLength(packet.payload)>MAX_BODY)throw Error('SOURCE_PAGE');
    const locator=JSON.parse(packet.payload),source=db.read().sources[locator?.pod];
    if(!source)throw Error('SOURCE_IDENTITY');
    const msg=checked(packet,decodeKey(source.key));
    if(msg.schema!==PUSH_SCHEMA||msg.kind!=='SOURCE_PAGE'||msg.pod!==locator.pod||msg.profile!==source.profile||
      msg.origin!==source.origin||msg.page?.stream!==source.origin||msg.page?.pod!==msg.pod||
      !uuid(msg.requestId)||!uuid(msg.bootId)||!seq(msg.from)||!['FIBRE','4G'].includes(msg.path)||
      msg.trafficClass!==(msg.path==='4G'?'STATUS_ALARM_METER_TELEMETRY':'FULL_FIXTURE_TELEMETRY'))throw Error('SOURCE_IDENTITY');
    const requestHash=hash(packet.payload),known=source.receipts.find(r=>r.hash===requestHash);
    // Exact retransmission returns the original persisted receipt and does not
    // refresh observation time, append events or advance the projection.
    if(known)return known.packet;
    if(source.receipts.some(r=>r.requestId===msg.requestId))throw Error('REQUEST_CONFLICT');
    if(msg.page.head<source.projection.head)throw Error('SOURCE_ROLLBACK');
    if(msg.from!==source.projection.cursor)throw Error('REPLAY_OR_CURSOR');
    const receivedAt=clock();
    if(!seq(receivedAt)||source.projection.snapshotReceivedAt!==null&&receivedAt<source.projection.snapshotReceivedAt)throw Error('CLOCK');
    const next=acceptPage(source.projection,msg.page,msg.pod,{profile:source.profile,receivedAt});
    const receipt=signed({schema:PUSH_SCHEMA,kind:'NOC_RECEIPT',pod:msg.pod,origin:msg.origin,requestId:msg.requestId,
      requestHash,from:msg.from,cursor:next.cursor,head:next.head,receivedAt},key);
    const state=structuredClone(db.read()),target=state.sources[msg.pod];
    target.projection=next;target.lastPath=msg.path;
    target.receipts=[...target.receipts,{hash:requestHash,requestId:msg.requestId,packet:receipt}].slice(-RECEIPTS);
    db.write(state);return receipt;
  }
  function snapshot(pod){
    if(closed)throw Error('NOC_CLOSED');
    const s=db.read().sources[pod];if(!s)return null;
    const p=s.projection;
    return structuredClone({pod,profile:s.profile,origin:s.origin,bootId,cursor:p.cursor,head:p.head,gaps:p.gaps,
      quality:projectionQuality(p,{connected:Boolean(p.latest),now:clock(),staleAfterMs}),
      snapshotReceivedAt:p.snapshotReceivedAt,lastKnownPath:s.lastPath,pathBasis:'SIMULATED_LINK_STATE',
      snapshot:p.latest,saved:p.saved,acceptedPages:s.receipts.length,mode:'SIMULATION_ONLY'});
  }
  const server=http.createServer(async(req,res)=>{
    const send=(status,body)=>{if(!res.destroyed){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','Connection':'close'});res.end(JSON.stringify(body));}};
    if(req.socket.remoteAddress!==HOST&&req.socket.remoteAddress!=='::ffff:'+HOST)return send(403,{error:'LOOPBACK_ONLY'});
    if(req.headers.host!==HOST+':'+server.address().port||req.method!=='POST'||req.url!=='/report')return send(404,{error:'REPORT_ONLY'});
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'JSON_REQUIRED'});
    try{send(200,accept(await readBody(req)));}catch(e){send(e.message==='PAGE_LIMIT'?413:409,{error:e.message});}
  });
  const sockets=new Set();server.on('connection',s=>{sockets.add(s);s.on('close',()=>sockets.delete(s));});
  server.maxConnections=16;server.requestTimeout=1000;server.headersTimeout=1000;
  try{await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,HOST,()=>{server.off('error',reject);resolve();});});}
  catch(e){db.close();throw e;}
  return {url:'http://'+HOST+':'+server.address().port+'/report',bootId,addSource,snapshot,
    async close(){if(!closed){closed=true;await new Promise(resolve=>{server.close(resolve);for(const socket of sockets)socket.destroy();});db.close();}}};
}
function openEdge({filename,pod='XS-01',profile='XS',privateKey:secret,nocPublicKey,nocUrl,clock=Date.now,origin}){
  if(!podOk(pod)||!['XS','P40'].includes(profile)||typeof clock!=='function')throw Error('EDGE_OPTIONS');
  if(origin!==undefined&&!uuid(origin))throw Error('SOURCE_ORIGIN');
  const url=endpoint(nocUrl),key=privateKey(secret),nocKey=publicKey(nocPublicKey),bootId=randomUUID();
  const owner=JSON.stringify({schema:PUSH_SCHEMA,role:'edge',pod,profile,identity:hash(encodeKey(key)),noc:hash(encodeKey(nocKey))});
  const db=openStore(filename,owner,{schema:PUSH_SCHEMA,origin:origin??randomUUID(),index:0,model:create(profile,pod),cursor:0,queue:[],pending:null,outboxEvictions:0});
  if(origin!==undefined&&db.read().origin!==origin){db.close();throw Error('SOURCE_ORIGIN_MISMATCH');}
  let closed=false,busy=false;
  const read=()=>{if(closed)throw Error('EDGE_CLOSED');return db.read();};
  function apply(event){
    const old=read(),next=applyFixture(old,event);
    const generated=[...next.model.noc.receipts,...next.model.outbox].filter(r=>r.seq>old.model.seq).sort((a,b)=>a.seq-b.seq);
    const rows=[...old.queue,...generated],overflow=Math.max(0,rows.length-MAX_QUEUE);
    db.write({...next,queue:rows.slice(-MAX_QUEUE),outboxEvictions:old.outboxEvictions+overflow});
    return snapshot();
  }
  function prepare(){
    const state=read();if(state.model.transport==='DOWN')return null;
    if(state.pending)return state.pending.packet;
    const events=state.queue.filter(r=>r.seq>state.cursor).slice(0,PAGE);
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
    const packet=prepare();
    if(!packet)return {sent:false,acknowledged:false,reason:'NO_PENDING_DATA',cursor:old.cursor,remaining:old.queue.length};
    busy=true;
    try{
      const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','Connection':'close'},
        body:JSON.stringify(packet),redirect:'error',signal:AbortSignal.timeout(1500)});
      let size=0;const chunks=[];for await(const chunk of response.body){size+=chunk.length;if(size>MAX_BODY)throw Error('RECEIPT_LIMIT');chunks.push(Buffer.from(chunk));}
      const ackPacket=JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if(!response.ok)throw Error('NOC_REJECTED:'+ackPacket.error);
      if(dropAck)return {sent:true,acknowledged:false,reason:'DROPPED_ACK_FIXTURE',cursor:read().cursor,remaining:read().queue.length};
      const ack=checked(ackPacket,nocKey),msg=JSON.parse(packet.payload),expected=msg.page.events.at(-1)?.seq??msg.from;
      if(ack.schema!==PUSH_SCHEMA||ack.kind!=='NOC_RECEIPT'||ack.pod!==pod||ack.origin!==msg.origin||
        ack.requestId!==msg.requestId||ack.requestHash!==hash(packet.payload)||ack.from!==msg.from||
        ack.cursor!==expected||ack.head!==msg.page.head||!seq(ack.receivedAt))throw Error('RECEIPT_BINDING');
      const current=read();
      if(current.cursor!==msg.from||current.pending?.packet.payload!==packet.payload)throw Error('EDGE_CURSOR_CHANGED');
      const next={...current,cursor:ack.cursor,pending:null,queue:current.queue.filter(r=>r.seq>ack.cursor)};
      db.write(next);
      return {sent:true,acknowledged:true,cursor:next.cursor,remaining:next.queue.length,path:msg.path,trafficClass:msg.trafficClass};
    }finally{busy=false;}
  }
  function snapshot(){
    const s=read();return structuredClone({pod,profile,origin:s.origin,bootId,local:plantSnapshot(s.model),cursor:s.cursor,
      queued:s.queue.length,pending:Boolean(s.pending),outboxEvictions:s.outboxEvictions,mode:'SIMULATION_ONLY'});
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
module.exports={startNoc,openEdge,PUSH_SCHEMA,MAX_BODY,MAX_QUEUE};
