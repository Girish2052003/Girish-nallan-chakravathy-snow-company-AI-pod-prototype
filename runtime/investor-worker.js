'use strict';
// Real CPU learning on generated data only. Separate process and directory per fictional site.
const fs=require('node:fs'); const path=require('node:path'); const crypto=require('node:crypto');
const hash=v=>crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex');
function assert(c,m){if(!c)throw Error(m);}
function rng(seed){let x=seed>>>0;return ()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296;};}
function dataset(seed,n){const random=rng(seed), rows=[];for(let i=0;i<n;i++){const x=2*random()-1,y=2*random()-1;rows.push([x,y,1.8*x-1.2*y+0.12>0?1:0]);}return rows;}
const sigmoid=z=>1/(1+Math.exp(-z));
function predict(w,x,y){return sigmoid(w[0]*x+w[1]*y+w[2]);}
function measure(w,rows){let correct=0,loss=0;for(const [x,y,label] of rows){const p=Math.max(1e-9,Math.min(1-1e-9,predict(w,x,y)));correct+=(p>=.5?1:0)===label?1:0;loss-=label*Math.log(p)+(1-label)*Math.log(1-p);}return {accuracy:correct/rows.length,loss:loss/rows.length,count:rows.length};}
function train(seed){const rows=dataset(seed,512),test=dataset(seed^0x6a09e667,192),w=[0,0,0];const initial=measure(w,test);for(let epoch=0;epoch<200;epoch++){const grad=[0,0,0];for(const [x,y,label] of rows){const e=predict(w,x,y)-label;grad[0]+=e*x;grad[1]+=e*y;grad[2]+=e;}for(let j=0;j<3;j++)w[j]-=.7*grad[j]/rows.length;}return {algorithm:'logistic-regression-v1',weights:w,trainHash:hash(rows),testHash:hash(test),initial,metrics:measure(w,test),epochs:200};}
function atomic(file,data){const tmp=file+'.'+crypto.randomUUID()+'.tmp';const fd=fs.openSync(tmp,'wx',0o600);try{fs.writeFileSync(fd,JSON.stringify(data));fs.fsyncSync(fd);}finally{fs.closeSync(fd);}fs.renameSync(tmp,file);}
function openWorker({site,dir,allowed,privateKey}){fs.mkdirSync(dir,{recursive:true,mode:0o700});const key=crypto.createPrivateKey(privateKey);const activeFile=path.join(dir,'active.json');const active=()=>fs.existsSync(activeFile)?JSON.parse(fs.readFileSync(activeFile,'utf8')):{};
 const validId=id=>typeof id==='string'&&/^[0-9a-f-]{36}$/.test(id);const file=id=>{assert(validId(id),'INVALID_ID');return path.join(dir,id+'.json');};
 const allowedJob=j=>{assert(j&&validId(j.id)&&j.site===site&&allowed[j.tenant]?.includes(j.profile)&&Number.isInteger(j.seed),'WORKER_SCOPE');};
 function load(j,digest){allowedJob(j);const a=JSON.parse(fs.readFileSync(file(j.id),'utf8'));assert(a.job.id===j.id&&a.job.tenant===j.tenant&&a.job.profile===j.profile&&a.job.site===site&&a.job.seed===j.seed&&hash(a)===digest,'ARTIFACT_INTEGRITY');return a;}
 function execute(op,j,args={}){allowedJob(j);if(op==='train'){assert(!fs.existsSync(file(j.id)),'ARTIFACT_EXISTS');const start=process.hrtime.bigint();const model=train(j.seed);const artifact={job:j,model};atomic(file(j.id),artifact);return {digest:hash(artifact),trainHash:model.trainHash,testHash:model.testHash,metrics:model.metrics,initial:model.initial,epochs:model.epochs,elapsedMs:Number(process.hrtime.bigint()-start)/1e6,algorithm:model.algorithm};}
 const a=load(j,args.digest);if(op==='validate'){const rows=dataset(j.seed^0x6a09e667,192);assert(hash(rows)===a.model.testHash,'DATASET_INTEGRITY');const metrics=measure(a.model.weights,rows);return {digest:args.digest,metrics,passed:metrics.accuracy>=.90&&metrics.loss<a.model.initial.loss};}
 if(op==='deploy'){const registry=active();registry[j.tenant+':'+j.profile]={id:j.id,digest:args.digest};atomic(activeFile,registry);return {digest:args.digest,activeId:j.id};}
 if(op==='infer'){const ref=active()[j.tenant+':'+j.profile];assert(ref?.id===j.id&&ref.digest===args.digest,'NOT_ACTIVE');assert(Array.isArray(args.features)&&args.features.length===2&&args.features.every(x=>Number.isFinite(x)&&Math.abs(x)<=1),'FEATURE_RANGE');const probability=predict(a.model.weights,...args.features);return {digest:args.digest,probability,class:probability>=.5?1:0,synthetic:true};}throw Error('UNKNOWN_WORKER_OP');}
 return msg=>{const data={nonce:msg.nonce,site,op:msg.op,id:msg.job?.id};try{data.result=execute(msg.op,msg.job,msg.args);}catch(e){data.error=e.message;}return {data,signature:crypto.sign(null,Buffer.from(JSON.stringify(data)),key).toString('base64')};};}
if(require.main===module){let handle;process.on('message',msg=>{if(msg.type==='init'&&!handle){handle=openWorker(msg.config);process.send({ready:true});}else if(handle&&msg.type==='request')process.send(handle(msg));});process.on('disconnect',()=>process.exit(0));}
module.exports={train,measure,dataset,hash,openWorker};
