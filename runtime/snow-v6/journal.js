'use strict';
// Single-writer fixture journal; fail closed on partial records and unrelated files.
// Test directory must be private. No real device credentials or telemetry.
const fs=require('node:fs');
const {join}=require('node:path');
const {createHash}=require('node:crypto');
const {create,step}=require('./model');
const LIMIT=2**20;
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
function openJournal(dir,profile,pod){
  const lock=join(dir,'owner.lock'), journal=join(dir,'scenario.ndjson');
  const initial=create(profile,pod);
  const lockfd=fs.openSync(lock,'wx',0o600);
  let fd,state=initial, head=null,size=0,closed=false;
  try{
    fd=fs.openSync(journal,fs.constants.O_APPEND|fs.constants.O_RDWR|fs.constants.O_CREAT|fs.constants.O_NOFOLLOW,0o600);
    size=fs.fstatSync(fd).size;
    if(size>LIMIT)throw Error('JOURNAL_SIZE');
    const raw=fs.readFileSync(fd,'utf8');
    if(raw&&!raw.endsWith('\n'))throw Error('JOURNAL_TORN_WRITE');
    for(const line of raw.split('\n').slice(0,-1)){
      const {record,digest}=JSON.parse(line);
      if(digest!==hash(record)||record.previous!==head||record.profile!==profile||record.pod!==pod)throw Error('JOURNAL_CHAIN');
      state=step(state,record.event);head=digest;
    }
  }catch(e){if(fd!==undefined)fs.closeSync(fd);fs.closeSync(lockfd);fs.unlinkSync(lock);throw e;}
  function close(){
    if(!closed){closed=true;try{fs.closeSync(fd);}finally{fs.closeSync(lockfd);fs.unlinkSync(lock);}}
  }
  return {state:()=>structuredClone(state),apply(event){
    if(closed)throw Error('JOURNAL_CLOSED');
    const next=step(state,event), record={profile,pod,previous:head,event}, digest=hash(record);
    const line=Buffer.from(JSON.stringify({record,digest})+'\n');
    if(size+line.length>LIMIT)throw Error('JOURNAL_SIZE');
    try{
      if(fs.writeSync(fd,line)!==line.length)throw Error('JOURNAL_TORN_WRITE');
      fs.fsyncSync(fd);
    }catch(e){close();throw e;}
    size+=line.length;head=digest;state=next;return structuredClone(state);
  },close};
}
module.exports={openJournal};
