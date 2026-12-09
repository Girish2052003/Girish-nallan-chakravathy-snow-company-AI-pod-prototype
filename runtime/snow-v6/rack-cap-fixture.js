'use strict';
// In-memory BMCs behind a simulated R1-MGMT switch. The caller cannot supply a
// host, port, path, credential or device URL. No external Redfish write adapter.
const http = require('node:http');
const {randomUUID} = require('node:crypto');
const {performance} = require('node:perf_hooks');
const {LIMITS, PROFILES} = require('./model');
const modes = new Set(['normal','missing','incorrect','old-command','wrong-server','read-denied']);
const ids = Array.from({length:PROFILES.XS.servers}, (_,i)=>i+1);
const resource = id => '/exercise/redfish/v1/Chassis/BMC-'+id+'/Power';
function receiptStatus(body, id, operation, limit, startAt, readAt) {
  if (![startAt,readAt].every(Number.isSafeInteger) || startAt<0 || readAt<startAt) return 'UNCONFIRMED';
  if (!body || body.server !== id || body.operation !== operation ||
      body.PowerControl?.[0]?.PowerLimit?.LimitInWatts !== limit) return 'UNCONFIRMED';
  if (!Number.isSafeInteger(body.appliedAt) || body.appliedAt < startAt ||
      body.appliedAt > readAt || readAt-startAt > LIMITS.capDeadlineS) return 'UNCONFIRMED';
  return 'CONFIRMED';
}
async function endpoint(handle) {
  const credential=randomUUID();
  const server=http.createServer((req,res)=>{
    const respond=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json','Connection':'close'});res.end(JSON.stringify(value));};
    if(req.headers['x-snow-fixture']!==credential || req.headers.host!=='127.0.0.1:'+server.address().port ||
        req.headers.origin!==undefined)return respond(403,{});
    Promise.resolve(handle(req)).then(([status,obj])=>respond(status,obj),()=>respond(503,{}));
  });
  server.headersTimeout=2000;server.requestTimeout=2000;
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
  return {
    async read(method,path,body) {
      const url='http://127.0.0.1:'+server.address().port+path;
      const res=await fetch(url,{method,headers:{'x-snow-fixture':credential,'content-type':'application/json'},
        body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(2000)});
      return [res.status,await res.json()];
    },
    close:()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();})
  };
}
async function payload(req) {
  let data='';
  for await(const chunk of req){data+=chunk;if(data.length>512)throw Error('FIXTURE_PACKET_SIZE');}
  return JSON.parse(data);
}
// A deterministic clock models device apply latency. A separate real stopwatch
// measures the two local socket hops. A successful request alone grants no work.
function rackOptions({profile='XS',limit=LIMITS.feedCapW,at=0,switchUp=true,devices={}}={}) {
  if (!Object.hasOwn(PROFILES,profile) || ![null,LIMITS.feedCapW,LIMITS.fanCapW].includes(limit) ||
      !Number.isSafeInteger(at)||at<0||at>1e9 || typeof switchUp!=='boolean')throw Error('CAP_EXERCISE_INPUT');
  const data=new Map();
  for(const [key,d] of Object.entries(devices)){
    if(!ids.some(i=>String(i)===key) || !d || !modes.has(d.mode??'normal') ||
      !Number.isSafeInteger(d.delay??0) || (d.delay??0)<0 || (d.delay??0)>3600)throw Error('CAP_FIXTURE_DEVICE');
    data.set(Number(key),d);
  }
  return {profile,limit,at,switchUp,data};
}

// Reuse the same nine logical BMCs and switch for consecutive requests.
// Each BMC remembers its last applied limit, including while its link is down.
async function openRackCapFixture(){
  let active=null,closed=false,relay;
  const devices=new Map(ids.map(id=>[id,{appliedW:null,pending:null}]));
  const bmc=await endpoint(async req=>{
    const id=ids.find(i=>resource(i)===req.url);if(!active||!id)return [404,{}];
    const {at,command,data,limit,now}=active;
    const d=data.get(id)||{},device=devices.get(id);
    if(device.pending&&device.pending.appliedAt<=now)device.appliedW=device.pending.value;
    if(req.method==='PATCH'){
      const request=await payload(req);
      if(request.Oem?.SnowNexusFixture?.operation!==command || request.PowerControl?.[0]?.PowerLimit?.LimitInWatts!==limit)return [422,{}];
      device.pending={operation:command,appliedAt:at+(d.delay||0),previousW:device.appliedW,
        value:d.mode==='incorrect'?(limit??0)+1:limit};
      return [202,{accepted:true}];
    }
    if(req.method!=='GET')return [405,{}];
    active.bmcReads++;const record=device.pending;
    if(!record || d.mode==='read-denied')return [503,{}];
    if(record.appliedAt>now || d.mode==='missing')return [200,{pending:true}];
    return [200,{server:d.mode==='wrong-server'?id+1:id,operation:d.mode==='old-command'?'prior':record.operation,
      appliedAt:record.appliedAt,previousW:record.previousW,PowerControl:[{PowerLimit:{LimitInWatts:device.appliedW}}]}];
  });
  try{
    relay=await endpoint(async req=>{
      if(!active)return [503,{}];
      active.switchRequests++;
      if(!active.switchUp)return [503,{}];
      if(!ids.some(i=>resource(i)===req.url)||!['PATCH','GET'].includes(req.method))return [404,{}];
      return bmc.read(req.method,req.url,req.method==='PATCH'?await payload(req):undefined);
    });
  }catch(error){await bmc.close();throw error;}
  let lastTime=-1;
  async function apply(options={}){
    const settings=rackOptions(options);
    if(closed||active)throw Error('CAP_FIXTURE_BUSY_OR_CLOSED');
    if(settings.at<lastTime)throw Error('CAP_FIXTURE_CLOCK');
    if(settings.profile==='P40')return {profile:settings.profile,status:'NOT_APPLICABLE',switchRequests:0,receipts:[]};
    const {profile,limit,at}=settings,command=randomUUID();
    active={...settings,command,now:at,switchRequests:0,bmcReads:0};
    try{
      const started=performance.now();
      const rows=await Promise.all(ids.map(async server=>{
        let status;try{[status]=await relay.read('PATCH',resource(server),{PowerControl:[{PowerLimit:{LimitInWatts:limit}}],Oem:{SnowNexusFixture:{operation:command}}});}catch{status=503;}
        return {server,requestedW:limit,accepted:status===202,status:'UNCONFIRMED',readAt:null,elapsedSocketMs:null,appliedW:null};
      }));
      // All BMCs see the same fault time and deadline, including unresponsive ones.
      // Read once per simulated second rather than accepting a retrospective timestamp.
      for(let offset=0;offset<=LIMITS.capDeadlineS;offset++){
        const outstanding=rows.filter(r=>r.accepted && r.status!=='CONFIRMED');
        if(!outstanding.length)break;
        active.now=at+offset;
        await Promise.all(outstanding.map(async row=>{
          let code,body;
          try{[code,body]=await relay.read('GET',resource(row.server));}catch{return;}
          if(code!==200 || receiptStatus(body,row.server,command,limit,at,active.now)!=='CONFIRMED')return;
          const elapsed=performance.now()-started;
          if(elapsed>LIMITS.capDeadlineS*1000)return;
          Object.assign(row,{status:'CONFIRMED',readAt:active.now,elapsedSocketMs:Math.round(elapsed),appliedW:limit,previousW:body.previousW});
        }));
      }
      return {profile,route:['BMS-01','R1-MGMT','simulated BMCs'],purpose:'LOOPBACK_REDFISH_SHAPED_EXERCISE',
        status:rows.every(r=>r.status==='CONFIRMED')?'CONFIRMED':'HOLD',receipts:rows,switchRequests:active.switchRequests,bmcReads:active.bmcReads,
        deadlineSeconds:LIMITS.capDeadlineS,hardwareTimingMeasured:false,physicalWrites:0};
    }finally{lastTime=active.now;active=null;}
  }
  async function close(){
    if(active)throw Error('CAP_FIXTURE_BUSY_OR_CLOSED');
    if(!closed){closed=true;await relay.close();await bmc.close();}
  }
  return {apply,close};
}

async function exerciseRackCap(options={}){
  const settings=rackOptions(options);
  if(settings.profile==='P40')return {profile:settings.profile,status:'NOT_APPLICABLE',switchRequests:0,receipts:[]};
  const fixture=await openRackCapFixture();
  try{return await fixture.apply(options);}finally{await fixture.close();}
}
module.exports={openRackCapFixture,exerciseRackCap,receiptStatus};
