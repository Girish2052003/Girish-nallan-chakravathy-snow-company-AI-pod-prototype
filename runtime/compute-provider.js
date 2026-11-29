'use strict';
// Host-backed capacity and optional authorized local CUDA provider. No implicit GPU emulation.
const os=require('node:os'),path=require('node:path'),fs=require('node:fs'),{spawnSync}=require('node:child_process');
const {acquireState}=require('./state-lock');
const GPU_UUID=/^GPU-[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}$/;
const need=(c,m)=>{if(!c)throw Error(m);};
function parseInventory(output){
  need(typeof output==='string'&&output.length<=65536,'GPU_INVENTORY_SIZE');
  const rows=output.trim()?output.trim().split(/\r?\n/).map(line=>{
    const fields=line.split(',').map(s=>s.trim());need(fields.length===4,'GPU_INVENTORY_FORMAT');
    const [uuid,name,memory,driver]=fields;const memoryMiB=Number(memory);
    need(GPU_UUID.test(uuid)&&name.length>0&&name.length<=160&&Number.isSafeInteger(memoryMiB)&&memoryMiB>0&&/^[0-9][0-9.]{0,31}$/.test(driver),'GPU_INVENTORY_FIELD');
    return {uuid,name,memoryMiB,driver};
  }):[];
  need(rows.length<=64&&new Set(rows.map(r=>r.uuid)).size===rows.length,'GPU_INVENTORY_DUPLICATE');return rows;
}
function probeGpu(){
  const r=spawnSync('nvidia-smi',['--query-gpu=uuid,name,memory.total,driver_version','--format=csv,noheader,nounits'],{encoding:'utf8',timeout:5000,maxBuffer:65536,windowsHide:true});
  if(r.error||r.status!==0)return {status:'UNAVAILABLE',devices:[],reason:r.error?.code||'DRIVER_QUERY_FAILED'};
  try{return {status:'OBSERVED',devices:parseInventory(r.stdout)};}catch(e){return {status:'INVALID',devices:[],reason:e.message};}
}
function hostCapacity(requested){
  const parallelism=os.availableParallelism(),defaultLimit=Math.max(1,Math.min(parallelism,7));
  if(requested!==undefined)need(Number.isSafeInteger(requested)&&requested>=1&&requested<=defaultLimit,'CPU_CAPACITY_LIMIT');
  return {scope:'ACTUAL_LOCAL_HOST_NOT_SEVEN_PHYSICAL_SITES',logicalProcessors:os.cpus().length,availableParallelism:parallelism,physicalMemoryBytes:os.totalmem(),maxActiveSites:requested??defaultLimit};
}
function occupiedSites(state,workers,activeStates,{reserve=true}={}){
  const occupied=new Set(state.jobs.filter(j=>activeStates.has(j.state)).map(j=>j.site));
  for(const [site,w] of workers)if(w.health().busy)occupied.add(site);
  if(reserve)for(const c of state.contracts)if(c.state==='APPROVED'&&['DEDICATED','COLOCATION'].includes(c.kind))occupied.add(c.site);
  return occupied;
}
function capacityPermit(state,workers,activeStates,site,limit){
  const busy=occupiedSites(state,workers,activeStates,{reserve:false});
  if(busy.has(site))return false;
  const occupied=occupiedSites(state,workers,activeStates);
  return occupied.has(site)?occupied.size<=limit:occupied.size<limit;
}
function cudaExec(config,args,input,timeout){
  need(config&&GPU_UUID.test(config.uuid)&&typeof config.python==='string'&&(config.python==='python3'||config.python==='python'||path.isAbsolute(config.python)),'CUDA_CONFIG');
  const r=spawnSync(config.python,[path.join(__dirname,'cuda-train.py'),...args],{input,encoding:'utf8',timeout,maxBuffer:65536,windowsHide:true,
    env:{...process.env,CUDA_VISIBLE_DEVICES:config.uuid,CUDA_DEVICE_ORDER:'PCI_BUS_ID',PYTHONNOUSERSITE:'1'}});
  if(r.error||r.status!==0)throw Error('CUDA_PROVIDER_FAILED: '+(r.error?.code||'EXIT_'+r.status));
  let v;try{v=JSON.parse(r.stdout);}catch{throw Error('CUDA_PROVIDER_OUTPUT');}
  need(v.backend==='CUDA'&&v.deviceCount===1&&typeof v.deviceName==='string','CUDA_PROVIDER_UNVERIFIED');return v;
}
function configureProvider({cudaDevice,cudaSite,cudaPython='python3',maxCpuSlots,probeGpuInventory=false}={},sites){
  const cpu=hostCapacity(maxCpuSlots),gpu=cudaDevice||probeGpuInventory?probeGpu():{status:'NOT_PROBED',devices:[]};
  need((cudaDevice===undefined)===(cudaSite===undefined),'CUDA_DEVICE_AND_SITE_REQUIRED');
  if(cudaDevice===undefined)return {cpu,gpu,cuda:null,close(){}};
  need(GPU_UUID.test(cudaDevice)&&sites.some(s=>s.id===cudaSite)&&gpu.status==='OBSERVED'&&gpu.devices.some(d=>d.uuid===cudaDevice),'CUDA_DEVICE_NOT_OBSERVED');
  const lockDir=path.join(os.tmpdir(),'snow-nexus-cuda-'+cudaDevice.toLowerCase());fs.mkdirSync(lockDir,{recursive:true,mode:0o700});
  const st=fs.lstatSync(lockDir);need(st.isDirectory()&&!st.isSymbolicLink()&&(process.getuid===undefined||st.uid===process.getuid()),'CUDA_LOCK_DIR');
  const lock=acquireState(lockDir),config={site:cudaSite,uuid:cudaDevice,python:cudaPython};
  try{const evidence=cudaExec(config,['--probe'],undefined,30000);need(evidence.check===true,'CUDA_PROBE_FAILED');return {cpu,gpu,cuda:{...config,deviceName:evidence.deviceName},close(){lock.release();}};}
  catch(e){lock.release();throw e;}
}
function trainCuda(config,rows){
  const r=cudaExec(config,['--train'],JSON.stringify({rows}),8000);
  need(Array.isArray(r.weights)&&r.weights.length===3&&r.weights.every(Number.isFinite)&&r.epochs===200,'CUDA_TRAIN_RESULT');
  return r;
}
module.exports={parseInventory,probeGpu,hostCapacity,occupiedSites,capacityPermit,configureProvider,trainCuda};
if(require.main===module){const command=process.argv[2];if(command!=='inventory'){console.error('Usage: node runtime/compute-provider.js inventory');process.exitCode=2;}else console.log(JSON.stringify({cpu:hostCapacity(),gpu:probeGpu()},null,2));}
