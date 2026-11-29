'use strict';
// Local supervised process recovery. This is not cross-host replication or consensus.
const fs=require('node:fs'),path=require('node:path'),{fork}=require('node:child_process'),{randomUUID}=require('node:crypto');
const need=(c,m)=>{if(!c)throw Error(m);};
async function startFleetProcess({port,stateDir,liveHazards,onGatewayAction},onLost){
 const child=fork(__filename,['--child'],{stdio:['ignore','inherit','inherit','ipc'],env:{PATH:process.env.PATH||''}});
 let service,expected=false,exited=false,exitInfo=null,owner=null,closing,startResolve,startReject;
 const ready=new Promise((resolve,reject)=>{startResolve=resolve;startReject=reject;});
 const timer=setTimeout(()=>{startReject(Error('CENTRAL_PROCESS_START_TIMEOUT'));expected=true;child.kill();},15000);
 const termination=new Promise(resolve=>child.once('exit',(code,signal)=>{
   exited=true;exitInfo={code,signal};clearTimeout(timer);
   if(!service)startReject(Error('CENTRAL_PROCESS_EXIT_BEFORE_READY'));
   resolve(exitInfo);
   if(service&&!expected)Promise.resolve().then(()=>onLost(service)).catch(e=>console.error('Central recovery blocked:',e.message));
 }));
 child.on('error',e=>{clearTimeout(timer);if(!service)startReject(e);else console.error('Central process:',e.message);});
 function clearKnownOrphan(){
   need(exited&&owner,'CENTRAL_OWNER_NOT_PROVEN');
   const file=path.join(stateDir,'.fleet-db.lock');if(!fs.existsSync(file))return;
   const st=fs.lstatSync(file);need(st.isFile()&&!st.isSymbolicLink()&&st.size<4096,'CENTRAL_LOCK_FILE');
   const actual=fs.readFileSync(file,'utf8');need(actual===owner.raw&&JSON.parse(actual).pid===child.pid,'CENTRAL_LOCK_OWNER_CHANGED');
   // Only a positively identified, terminated child owned by this supervisor can be recovered automatically.
   fs.unlinkSync(file);
 }
 child.on('message',async msg=>{
   if(msg.type==='ready'&&!service){
     try{
       const raw=fs.readFileSync(path.join(stateDir,'.fleet-db.lock'),'utf8'),record=JSON.parse(raw);need(record.pid===child.pid&&typeof record.token==='string','CENTRAL_LOCK_OWNER');
       const url=new URL(msg.url);need(url.protocol==='http:'&&url.hostname==='127.0.0.1'&&url.port,'CENTRAL_PROCESS_URL');
       owner={raw,pid:record.pid};clearTimeout(timer);
       service={url:msg.url,tokens:msg.tokens,pid:child.pid,exited:()=>exited,clearKnownOrphan,exitInfo:()=>exitInfo,
         async crash(){need(!exited,'CENTRAL_ALREADY_EXITED');child.kill('SIGKILL');return termination;},
         close(){if(!closing){expected=true;closing=(async()=>{if(!exited){child.send({type:'shutdown'},()=>{});const killTimer=setTimeout(()=>{if(!exited)child.kill('SIGKILL');},10000);await termination;clearTimeout(killTimer);}clearKnownOrphan();})();}return closing;}};
       startResolve(service);
     }catch(e){expected=true;startReject(e);child.kill();}
   }else if(msg.type==='gateway-action'&&service&&!expected&&!exited){
     try{const result=await onGatewayAction(msg.pod,msg.action);if(child.connected)child.send({type:'gateway-result',requestId:msg.requestId,result},()=>{});}
     catch(e){if(child.connected)child.send({type:'gateway-result',requestId:msg.requestId,error:e.message},()=>{});}
   }else if(msg.type==='startup-error'&&!service){clearTimeout(timer);startReject(Error(msg.error));}
 });
 child.send({type:'start',config:{port,stateDir,liveHazards}},e=>{if(e){clearTimeout(timer);startReject(e);}});
 try{return await ready;}catch(e){expected=true;if(!exited)child.kill();await termination;throw e;}
}
async function childMain(){
 let service,starting=false,closing=false;const pending=new Map();
 function gatewayAction(pod,action){
   if(closing||!process.connected)return Promise.reject(Error('SUPERVISOR_UNAVAILABLE'));
   const requestId=randomUUID();
   return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pending.delete(requestId);reject(Error('GATEWAY_ACTION_TIMEOUT'));},10000);pending.set(requestId,{resolve,reject,timer});process.send({type:'gateway-action',requestId,pod,action});});
 }
 async function shutdown(){if(closing)return;closing=true;for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error('CENTRAL_SHUTDOWN'));}pending.clear();try{await service?.close();}finally{process.exit(0);}}
 process.on('message',async msg=>{
   if(msg.type==='start'&&!starting){starting=true;try{service=await require('./server').startFleet({...msg.config,onGatewayAction:gatewayAction});process.send({type:'ready',url:service.url,tokens:service.tokens});}catch(e){process.send({type:'startup-error',error:e.message},()=>process.exit(1));}}
   else if(msg.type==='shutdown')await shutdown();
   else if(msg.type==='gateway-result'){const p=pending.get(msg.requestId);if(p){pending.delete(msg.requestId);clearTimeout(p.timer);msg.error?p.reject(Error(msg.error)):p.resolve(msg.result);}}
 });
 process.on('disconnect',shutdown);process.once('SIGTERM',shutdown);process.once('SIGINT',shutdown);
}
if(require.main===module&&process.argv.includes('--child')&&process.send)childMain();
module.exports={startFleetProcess};
