'use strict';
// Recoverable simulation path: one durable SQLite checkpoint per state change.
const http=require('node:http');
const {checkInstrumentReading}=require('./telemetry');
const {DatabaseSync}=require('node:sqlite');
const {createHash,randomUUID}=require('node:crypto');
const {create,step,snapshot}=require('./model');
const {fixtureSnapshot}=require('../hazards');
const {view:advisoryView}=require('./advisories');
const validation=require('./validation');
const PAGE=8, MAX_BODY=512*1024, RETAIN=64;
const SCHEMA='snow-fixture-sync-2';
const digest=s=>createHash('sha256').update(s).digest('hex');
const isSeq=n=>Number.isSafeInteger(n)&&n>=0;
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(s);
const loopError = e=>String(e?.message||e);
const DEFAULT_SCENARIO=[
  {at:0,kind:'clock'},
  {at:1,kind:'wan',fibre:false,cellular:true},
  {at:2,kind:'wan',fibre:false,cellular:false},
  {at:3,kind:'ash',active:true},
  {at:4,kind:'clock'},
  {at:5,kind:'wan',fibre:true,cellular:true},
  {at:10,kind:'grid',up:false},
  {at:130,kind:'clock'},
  {at:490,kind:'clock'},
  {at:500,kind:'grid',up:true},
  {at:620,kind:'clock'},
  {at:650,kind:'clock'},
  {at:860,kind:'clock'}
];
function checkpoint(filename,owner,initial){
  if(typeof filename!=='string'||filename===':memory:')throw Error('PERSISTENT_DB_REQUIRED');
  const db=new DatabaseSync(filename);
  try{
    db.exec('PRAGMA busy_timeout=1000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS fixture_checkpoint (id INTEGER PRIMARY KEY CHECK(id=1), owner TEXT NOT NULL, rev INTEGER NOT NULL, hash TEXT NOT NULL, body TEXT NOT NULL) STRICT;');
    const body=JSON.stringify(initial);
    db.prepare('INSERT OR IGNORE INTO fixture_checkpoint VALUES(1,?,0,?,?)').run(owner,digest(body),body);
    const row=db.prepare('SELECT owner,rev,hash,body FROM fixture_checkpoint WHERE id=1').get();
    if(row.owner!==owner||!isSeq(row.rev)||digest(row.body)!==row.hash)throw Error('CHECKPOINT_IDENTITY_OR_INTEGRITY');
    let rev=row.rev,value=JSON.parse(row.body),closed=false;
    const update=db.prepare('UPDATE fixture_checkpoint SET rev=rev+1,hash=?,body=? WHERE id=1 AND rev=? AND owner=?');
    return {read:()=>value,write(next){
      const encoded=JSON.stringify(next);
      if(Buffer.byteLength(encoded)>8*1024*1024)throw Error('CHECKPOINT_LIMIT');
      if(update.run(digest(encoded),encoded,rev,owner).changes!==1)throw Error('CHECKPOINT_WRITER_CONFLICT');
      rev++;value=next;
    },close(){if(!closed){closed=true;db.close();}}};
  }catch(e){db.close();throw e;}
}
function applyFixture(v,event){
  let meters=v.meters||{};
  const model=step(v.model,event);
  if(event?.kind==='meter'){
    if(typeof event.sampleId!=='string'||!/^[A-Za-z0-9._-]{1,48}$/.test(event.sampleId))throw Error('METER_SAMPLE_ID');
    const row=[...model.noc.receipts,...model.outbox].findLast(r=>r.kind==='meter'&&r.value.sampleId===event.sampleId&&r.value.id===event.id&&r.value.quantity===(event.quantity??'power')&&(r.value.channel??null)===(event.channel??null));
    if(!row)throw Error('METER_CAPTURE');
    validation.meter(row.value,row.at);
    const key=validation.meterIdentity(row.value);
    const canonical=validation.meterCanonical(row.value);
    if(Object.hasOwn(meters,key)){
      if(meters[key]!==canonical)throw Error('METER_SAMPLE_CONFLICT');
      // Identical transport retry is not a new reading; advance scenario time.
      return {...v,index:v.index+1,model:step(v.model,{kind:'clock',at:event.at})};
    }
    meters={...meters,[key]:canonical};
  }
  model.noc.receipts=model.noc.receipts.slice(-256);
  return {...v,model,meters,index:v.index+1};
}
function pageFor(state,after){
  if(!isSeq(after))throw Error('CURSOR');
  const events=state.model.noc.receipts.filter(r=>r.seq>after).slice(0,PAGE);
  return {schema:SCHEMA,mode:'SIMULATION_ONLY',stream:state.stream,head:state.model.seq,
    pod:state.model.pod,events};
}
function acceptPage(prev,msg,pod,{profile,receivedAt=Date.now()}={}){
  if(msg?.schema!==SCHEMA||msg.mode!=='SIMULATION_ONLY'||msg.pod!==pod||!uuid(msg.stream)||
     !isSeq(msg.head)||!Array.isArray(msg.events)||msg.events.length>PAGE)throw Error('SOURCE_PAGE');
  if(prev.stream&&prev.stream!==msg.stream)throw Error('STREAM_REPLACED');
  if(msg.head<prev.head||msg.head<prev.cursor)throw Error('SOURCE_ROLLBACK');
  if(!isSeq(receivedAt))throw Error('RECEIVED_TIME');
  let cursor=prev.cursor,latest=prev.latest, gaps=prev.gaps, saved=prev.saved, head=msg.head;
  let snapshotReceivedAt=prev.snapshotReceivedAt??null;
  let lastReceiptAt=prev.lastReceiptAt??prev.saved.at(-1)?.at??null;
  let latestStateSequence=prev.latestStateSequence??prev.saved.findLast(r=>r.kind==='state')?.seq??null;
  let latestProducedAtMs=prev.latestProducedAtMs??null,lastProducedAtMs=prev.lastProducedAtMs??null;
  const meters={...(prev.meters||{})};
  const configurations=structuredClone(prev.configurations||{});
  // A meter can arrive before the first snapshot. Its validated configuration
  // already binds the pod profile, including after a checkpoint restart.
  let sourceProfile=profile??latest?.profile;
  for(const known of Object.values(configurations)){
    const capturedProfile=known.definition?.profile;
    if(!['XS','P40'].includes(capturedProfile)||sourceProfile!==undefined&&capturedProfile!==sourceProfile)throw Error('SOURCE_PROFILE_CONFLICT');
    sourceProfile=capturedProfile;
  }
  function learnConfiguration(definition,activeAt){
    if(sourceProfile!==undefined&&definition.profile!==sourceProfile)throw Error('SOURCE_PROFILE_CONFLICT');
    sourceProfile=definition.profile;
    const version=definition.version,known=configurations[version];
    if(known&&(known.hash!==definition.hash||known.activeAt!==activeAt))throw Error('CONFIGURATION_HISTORY_CONFLICT');
    if(!known&&Object.keys(configurations).length>=256)throw Error('CONFIGURATION_HISTORY_LIMIT');
    for(const [key,c] of Object.entries(configurations)){
      if((Number(key)<version&&c.activeAt>activeAt)||(Number(key)>version&&c.activeAt<activeAt))throw Error('CONFIGURATION_HISTORY_ORDER');
      if(Number(key)<version&&c.maxTaggedObservedAt!=null&&c.maxTaggedObservedAt>activeAt)throw Error('SENSOR_CONFIGURATION_HISTORY');
    }
    configurations[version]={...known,hash:definition.hash,activeAt,definition};
    // A subsequently learned transition must not silently relabel an already
    // accepted sample. Stop ingestion on a contradiction and retain the evidence.
    for(const encoded of Object.values(meters)){
      const capture=JSON.parse(encoded),observedAt=capture[5],captureVersion=capture[6];
      if(captureVersion<version&&observedAt>activeAt)throw Error('METER_CONFIGURATION_HISTORY');
    }
  }
  if(!msg.events.length&&head!==cursor)throw Error('EMPTY_PAGE');
  for(const row of msg.events){
    if(row?.pod!==pod||!isSeq(row.seq)||!(row.seq>cursor&&row.seq<=head)||!isSeq(row.at)||
      !['state','meter','instrument'].includes(row.kind)||row.value===null||typeof row.value!=='object')throw Error('RECEIPT');
    if(lastReceiptAt!==null&&row.at<lastReceiptAt)throw Error('CLOCK_REGRESSION');
    // This optional clock belongs to production of a fixture record, separately
    // from the model timeline and meter capture time. Legacy absence is unknown.
    if(row.producedAtMs!==undefined&&(!isSeq(row.producedAtMs)||row.producedAtMs>receivedAt||
      lastProducedAtMs!==null&&row.producedAtMs<lastProducedAtMs))throw Error('PRODUCTION_CLOCK');
    if(row.producedAtMs!==undefined)lastProducedAtMs=row.producedAtMs;
    let duplicate=false;
    if(row.kind==='state'){
      validation.snapshot(row.value,pod,row.at);
      if((profile&&row.value.profile!==profile)||(latest&&row.value.profile!==latest.profile)||
        (latest&&row.value.configuration.version<latest.configuration.version)||
        Object.keys(configurations).some(version=>Number(version)>row.value.configuration.version))throw Error('SNAPSHOT_PROFILE_OR_CONFIG_ROLLBACK');
      learnConfiguration(row.value.configuration,row.value.configurationActiveAt);
      for(const point of row.value.manualSensors?.readings??[]){
        if(!point.captureConfiguration)continue;
        learnConfiguration(point.captureConfiguration,point.configurationActiveAt);
        if(Object.entries(configurations).some(([version,known])=>Number(version)>point.configuration.version&&point.observedAt>known.activeAt))throw Error('SENSOR_CONFIGURATION_HISTORY');
        const binding=configurations[point.configuration.version];
        binding.maxTaggedObservedAt=Math.max(binding.maxTaggedObservedAt??0,point.observedAt);
      }
    }else if(row.kind==='instrument'){
      checkInstrumentReading(row.value,pod,row.producedAtMs??receivedAt);
    }else{
      validation.meter(row.value,row.at);
      if((profile&&row.value.profile!==profile)||(latest&&row.value.profile!==latest.profile))throw Error('METER_PROVENANCE');
      learnConfiguration(row.value.configuration,row.value.configurationActiveAt);
      const nextVersions=Object.entries(configurations).filter(([version])=>Number(version)>row.value.configVersion);
      if(nextVersions.some(([,c])=>row.value.observedAt>c.activeAt))throw Error('METER_CONFIGURATION_HISTORY');
      const immediate=configurations[row.value.configVersion+1];
      if(immediate&&row.value.configurationSupersededAt!==null&&row.value.configurationSupersededAt!==immediate.activeAt)throw Error('METER_CONFIGURATION_HISTORY');
      const key=validation.meterIdentity(row.value),canonical=validation.meterCanonical(row.value);
      if(Object.hasOwn(meters,key)){
        if(meters[key]!==canonical)throw Error('METER_SAMPLE_CONFLICT');
        duplicate=true;
      }else{
        if(Object.keys(meters).length>=4096)throw Error('METER_HISTORY_LIMIT');
        meters[key]=canonical;
      }
    }
    gaps+=row.seq-cursor-1;
    cursor=row.seq;lastReceiptAt=row.at;if(row.kind==='state'){
      latest=row.value;snapshotReceivedAt=receivedAt;latestStateSequence=row.seq;latestProducedAtMs=row.producedAtMs??null;
    }
    if(!duplicate)saved=[...saved,row].slice(-RETAIN);
  }
  return {stream:msg.stream,cursor,latest,gaps,saved,head,meters,configurations,snapshotReceivedAt,lastReceiptAt,
    latestStateSequence,latestProducedAtMs,lastProducedAtMs};
}
function projectionQuality(v,{connected,error,now=Date.now(),staleAfterMs=30000,frontier,requireFrontier=false}={}){
  if(error==='STREAM_REPLACED')return 'SOURCE_REPLACED';
  if(!connected)return 'STALE_OR_UNAVAILABLE';
  if(v.gaps)return 'HISTORY_GAP';
  if(requireFrontier){
    if(!frontier||![frontier.head,frontier.stateSequence,frontier.sentAtMs,frontier.receivedAtMs].every(isSeq))return 'STALE_OR_UNAVAILABLE';
    const stateSequence=v.latestStateSequence??v.saved.findLast(r=>r.kind==='state')?.seq??null;
    if(frontier.head!==v.cursor||frontier.stateSequence!==stateSequence)return 'CATCHING_UP';
    if(!isSeq(v.latestProducedAtMs)||frontier.stateProducedAtMs!==v.latestProducedAtMs)return 'STALE_OR_UNAVAILABLE';
    if(!isSeq(now)||now<frontier.sentAtMs||now<frontier.receivedAtMs||now<v.latestProducedAtMs)return 'CLOCK_UNCERTAIN';
    if(now-v.latestProducedAtMs>staleAfterMs||now-frontier.receivedAtMs>staleAfterMs)return 'STALE_OBSERVATION';
  }
  if(v.head>v.cursor)return 'CATCHING_UP';
  if(!v.latest||!isSeq(v.snapshotReceivedAt))return 'STALE_OR_UNAVAILABLE';
  if(now<v.snapshotReceivedAt)return 'CLOCK_UNCERTAIN';
  if(now-v.snapshotReceivedAt>staleAfterMs||(v.lastReceiptAt??v.saved.at(-1)?.at)>v.latest.at)return 'STALE_OBSERVATION';
  return 'FIXTURE';
}
async function fetchPage(url,cursor,portAllowed=true){
  const u=new URL(url);
  if(u.protocol!=='http:'||!['127.0.0.1','snow-v61-edge'].includes(u.hostname)||u.username||u.password||
    u.pathname!=='/sync'||u.search||u.hash||(!portAllowed&&u.port))throw Error('FIXTURE_URL');
  u.searchParams.set('after',String(cursor));
  const res=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(900),headers:{Connection:'close'}});
  if(!res.ok){await res.body?.cancel();throw Error('EDGE_UNAVAILABLE');}
  let size=0;const chunks=[];for await(const c of res.body){
    size+=c.length;if(size>MAX_BODY)throw Error('PAGE_LIMIT');chunks.push(Buffer.from(c));
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
function start({role,filename,edgeUrl,pod='XS-01',profile='XS',scenario=DEFAULT_SCENARIO,
  host='127.0.0.1',port=0,interval=1000,staleAfterMs=30000}){
  if(!['edge','noc'].includes(role)||typeof pod!=='string'||!/^[A-Z0-9-]{1,32}$/.test(pod)||
    !Number.isInteger(interval)||interval<10||interval>60000||
    !Number.isInteger(staleAfterMs)||staleAfterMs<1||staleAfterMs>3600000||
    !Array.isArray(scenario)||scenario.length>2048)throw Error('FIXTURE_OPTIONS');
  const fixture=structuredClone(scenario);
  const stage=role==='edge'?{stream:randomUUID(),index:0,model:create(profile,pod)}:
    {stream:null,cursor:0,latest:null,gaps:0,saved:[],head:0};
  const owner=JSON.stringify({schema:SCHEMA,role,pod,scope:role==='edge'?digest(JSON.stringify({profile,fixture})):edgeUrl});
  const db=checkpoint(filename,owner,stage);
  let busy=false,closed=false,healthy=true,connected=false,lastErr=null;
  function tick(){
    if(!healthy||closed)return;
    const v=db.read();if(v.index===fixture.length)return;
    try{
      db.write(applyFixture(v,fixture[v.index]));
    }catch(e){healthy=false;lastErr=loopError(e);}
  }
  async function poll(){
    if(busy||closed||!healthy)return;
    busy=true;
    try{
      const old=db.read();
      const page=await fetchPage(edgeUrl,old.cursor);
      if(closed)return;
      const next=acceptPage(old,page,pod,{profile});
      if(next.cursor!==old.cursor||next.stream!==old.stream||next.head!==old.head){
        try{db.write(next);}catch(e){healthy=false;throw e;}
      }
      connected=true;lastErr=null;
    }catch(e){connected=false;lastErr=loopError(e);}finally{busy=false;}
  }
  const timer=setInterval(role==='edge'?tick:()=>void poll(),interval);
  const server=http.createServer((req,res)=>{
    const send=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(body));};
    const v=db.read();
    if(req.method!=='GET')return send(404,{error:'READ_ONLY'});
    if(req.url==='/health')return send(healthy?200:503,{ok:healthy,mode:'SIMULATION_ONLY'});
    const quality=role==='noc'?projectionQuality(v,{connected,error:lastErr,staleAfterMs}):null;
    if(req.url==='/advisories'&&role==='noc')return send(200,advisoryView(fixtureSnapshot(),{snapshot:v.latest,fresh:quality==='FIXTURE'}));
    if(req.url==='/state'){
      if(role==='edge'){
        // A loopback-only local inspection endpoint; never expose the WAN-disconnected
        // live state to a remote NOC caller.
        if(!['127.0.0.1','::ffff:127.0.0.1','::1'].includes(req.socket.remoteAddress))return send(404,{error:'LOCAL_ONLY'});
        return send(healthy?200:503,{role,mode:'SIMULATION_ONLY',index:v.index,snapshot:v.index>0?snapshot(v.model):null,error:lastErr});
      }
      return send(healthy?200:503,{role,mode:'SIMULATION_ONLY',quality,
      transportConnected:connected,snapshotReceivedAt:v.snapshotReceivedAt??null,
      stream:v.stream,snapshot:v.latest,cursor:v.cursor,head:v.head,gaps:v.gaps,saved:v.saved,error:lastErr});
    }
    const match=/^\/sync\?after=(0|[1-9][0-9]{0,15})$/.exec(req.url);
    if(role!=='edge'||!match)return send(404,{error:'ROUTE'});
    if(!healthy||v.index===0||v.model.transport==='DOWN')return send(503,{error:'EDGE_UNAVAILABLE'});
    try{return send(200,pageFor(v,Number(match[1])));}catch{return send(409,{error:'CURSOR'});}
  });
  server.requestTimeout=1000;server.headersTimeout=1000;server.maxConnections=16;
  const cleanup=()=>{closed=true;clearInterval(timer);db.close();};
  server.on('close',cleanup);server.once('error',cleanup);
  return server.listen(port,host);
}
if(require.main===module){
  const role=process.argv[2];
  const server=start({role,filename:process.env.SNOW_FIXTURE_DB,edgeUrl:process.env.SNOW_EDGE_URL,
    pod:process.env.SNOW_POD||'XS-01',profile:process.env.SNOW_PROFILE||'XS',
    port:Number(process.env.SNOW_FIXTURE_PORT??8080),
    host:process.env.SNOW_FIXTURE_CONTAINER==='yes'?'0.0.0.0':'127.0.0.1',
    interval:Number(process.env.SNOW_FIXTURE_INTERVAL??1000)});
  server.on('listening',()=>console.log(JSON.stringify({role,port:server.address().port})));
  for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close());
}
module.exports={start,acceptPage,checkpoint,applyFixture,projectionQuality,SCHEMA};
