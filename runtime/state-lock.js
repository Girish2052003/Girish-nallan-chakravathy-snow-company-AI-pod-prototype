'use strict';
// Exclusive ownership for the local company state directory. Never automatically remove an orphan lock.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
function acquireState(dir,name='.company-state.lock'){
  if(!['.company-state.lock','.fleet-db.lock','.fleet-supervisor.lock'].includes(name))throw Error('STATE_LOCK_NAME');
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const file=path.join(dir,name),token=crypto.randomUUID();
  let fd;
  try{fd=fs.openSync(file,'wx',0o600);}catch(e){if(e.code==='EEXIST')throw Object.assign(Error('STATE_DIR_LOCKED: stop the owner or inspect the orphan lock before recovery'),{status:409});throw e;}
  try{fs.writeFileSync(fd,JSON.stringify({pid:process.pid,token,createdAt:new Date().toISOString()}));fs.fsyncSync(fd);}
  catch(e){fs.closeSync(fd);fs.unlinkSync(file);throw e;}
  fs.closeSync(fd);let released=false;
  return {release(){
    if(released)return;
    const current=JSON.parse(fs.readFileSync(file,'utf8'));
    if(current.token!==token)throw Error('STATE_LOCK_OWNERSHIP_CHANGED');
    fs.unlinkSync(file);released=true;
  }};
}
module.exports={acquireState};
