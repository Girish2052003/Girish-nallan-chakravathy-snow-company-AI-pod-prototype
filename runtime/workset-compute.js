'use strict';
// Optional local CPU execution of existing synthetic fleet worksets. No physical actuator or GPU interface.
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
const crypto=require('node:crypto');
const hash=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
const valid=x=>typeof x==='string'&&/^J-[0-9A-Z-]+$/.test(x)&&x.length<=80;
function calculate(job){
 if(!valid(job))throw Error('INVALID_JOB');
 const seed=crypto.createHash('sha256').update(job).digest().readUInt32LE();let s=seed;
 const next=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return (s%31)-15;};
 const size=32,a=Array.from({length:size*size},next),b=Array.from({length:size*size},next),out=new Int32Array(size*size);
 for(let i=0;i<size;i++)for(let j=0;j<size;j++){let sum=0;for(let k=0;k<size;k++)sum+=a[i*size+k]*b[k*size+j];out[i*size+j]=sum;}
 return {job,digest:hash(Array.from(out)),multiplyAccumulates:size**3};
}
if(!isMainThread&&workerData?.scope==='NEXUS_CPU_WORKSET_V1'){
 const start=process.hrtime.bigint();const results=workerData.jobs.map(calculate);parentPort.postMessage({results,elapsedMs:Number(process.hrtime.bigint()-start)/1e6});
}
function createComputeExecutor({monotonic=()=>performance.now()}={}){
 let current=null,pendingStop=Promise.resolve(),activeLease=null,latest=null,completedBatches=0,completedJobs=0,cancelledBatches=0,lastError=null,terminating=0;
 function stop(){const old=current;current=null;activeLease=null;if(old){if(old.running)cancelledBatches++;old.running=false;terminating++;const termination=old.thread.terminate().finally(()=>{terminating--;});pendingStop=Promise.all([pendingStop,termination]).then(()=>{});pendingStop.catch(e=>{lastError='CPU_TERMINATION_FAILED: '+e.message;});}return pendingStop;}
 function start({podId,generation,revision,jobs,leaseUntil,expiresAt}){
  if(current||activeLease||terminating)throw Error('PREVIOUS_LEASE_NOT_STOPPED');
  if(!Array.isArray(jobs)||jobs.length>256||jobs.some(j=>!valid(j))||new Set(jobs).size!==jobs.length||!Number.isFinite(leaseUntil)||monotonic()>=leaseUntil)throw Error('INVALID_CPU_LEASE');
  if(!jobs.length)return;
  const attempt=crypto.randomUUID(),startedAt=new Date().toISOString();activeLease={podId,generation,revision,attempt,expiresAt,jobs:[...jobs]};lastError=null;
  const thread=new Worker(__filename,{workerData:{scope:'NEXUS_CPU_WORKSET_V1',jobs},resourceLimits:{maxOldGenerationSizeMb:32}});const record={thread,running:true,attempt};current=record;
  thread.on('message',m=>{if(current!==record||monotonic()>=leaseUntil)return;const results=m?.results;if(!Array.isArray(results)||results.length!==jobs.length||results.some((r,i)=>r.job!==jobs[i]||!/^[a-f0-9]{64}$/.test(r.digest)||r.multiplyAccumulates!==32768)||!Number.isFinite(m.elapsedMs)||m.elapsedMs<0){lastError='INVALID_COMPUTE_RECEIPT';stop();return;}record.running=false;completedBatches++;completedJobs+=results.length;latest={podId,generation,revision,attempt,startedAt,finishedAt:new Date().toISOString(),jobs:results.length,elapsedMs:m.elapsedMs,multiplyAccumulates:results.reduce((n,r)=>n+r.multiplyAccumulates,0),digest:hash(results),results};});
  thread.on('error',e=>{if(current===record){lastError=e.message;record.running=false;}});
  thread.on('exit',code=>{if(current===record){if(record.running)lastError='CPU_THREAD_EXIT_WITHOUT_RECEIPT_'+code;record.running=false;current=null;}});
 }
 function snapshot(){return {mode:'LOCAL_CPU_SYNTHETIC_WORKSET',activeLease:activeLease?{...activeLease,jobs:[...activeLease.jobs]}:null,running:!!current?.running,terminationPending:terminating>0,completedBatches,completedJobs,cancelledBatches,latest:latest?JSON.parse(JSON.stringify(latest)):null,lastError};}
 return {start,stop,snapshot};
}
module.exports={createComputeExecutor,calculate};
