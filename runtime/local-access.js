'use strict';
// Offline local credential lifecycle. Secrets stay in the private file; no token is printed.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{acquireState}=require('./state-lock');
const need=(c,m)=>{if(!c)throw Error(m);};
function expectedActors(tenants){
 const roster={operator:{role:'OPERATOR',tenant:null},engineering:{role:'ENGINEER',tenant:null},viewer:{role:'VIEWER',tenant:null}};
 for(const t of tenants)for(const role of ['OWNER','REVIEWER','APPROVER','CONTRACT'])roster[t.id+':'+role.toLowerCase()]={role,tenant:t.id};
 return roster;
}
function validateTokens(tokens,tenants){
 const expected=expectedActors(tenants);
 need(tokens&&typeof tokens==='object'&&!Array.isArray(tokens)&&Object.keys(tokens).length===Object.keys(expected).length,'ACCESS_ROSTER');
 const seen=new Set();
 for(const [name,rule] of Object.entries(expected)){
   const a=tokens[name];need(a&&a.role===rule.role&&a.tenant===rule.tenant&&typeof a.token==='string'&&/^[a-f0-9]{64}$/.test(a.token)&&!seen.has(a.token)&&(a.enabled===undefined||typeof a.enabled==='boolean')&&(a.revision===undefined||Number.isSafeInteger(a.revision)&&a.revision>=1),'ACCESS_RECORD');
   seen.add(a.token);
 }
 return tokens;
}
function readTokens(file,tenants){
 const st=fs.lstatSync(file);need(st.isFile()&&!st.isSymbolicLink()&&st.size<128*1024,'ACCESS_FILE');
 if(process.platform!=='win32')need((st.mode&0o077)===0,'ACCESS_FILE_PERMISSIONS');
 return validateTokens(JSON.parse(fs.readFileSync(file,'utf8')),tenants);
}
function manage(dir,operation,actor,tenants=require('../model/company').tenants){
 const lock=acquireState(dir),file=path.join(dir,'demo-access.json');
 try{
   const tokens=readTokens(file,tenants);
   if(operation==='list')return Object.entries(tokens).map(([name,a])=>({name,role:a.role,tenant:a.tenant,enabled:a.enabled!==false,revision:a.revision||1}));
   need(['rotate','revoke'].includes(operation)&&Object.hasOwn(tokens,actor),'ACCESS_OPERATION');
   const a=tokens[actor];a.token=crypto.randomBytes(32).toString('hex');a.enabled=operation==='rotate';a.revision=(a.revision||1)+1;a.updatedAt=new Date().toISOString();
   const temp=file+'.'+crypto.randomUUID()+'.tmp';const fd=fs.openSync(temp,'wx',0o600);
   try{fs.writeFileSync(fd,JSON.stringify(tokens,null,2));fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
   try{fs.renameSync(temp,file);}catch(e){fs.rmSync(temp,{force:true});throw e;}
   return {name:actor,enabled:a.enabled,revision:a.revision,scope:'OFFLINE_LOCAL_CREDENTIAL_CHANGE',tokenPrinted:false};
 }finally{lock.release();}
}
module.exports={expectedActors,validateTokens,readTokens,manage};
if(require.main===module){try{const [dir,op,actor,...rest]=process.argv.slice(2);need(dir&&op&&!rest.length&&(op==='list'?actor===undefined:!!actor),'Usage: node runtime/local-access.js COMPANY_DIR list | rotate ACTOR | revoke ACTOR');console.log(JSON.stringify(manage(dir,op,actor),null,2));console.log('Read any replacement token only from the private access file; never commit it.');}catch(e){console.error(e.message);process.exitCode=1;}}
