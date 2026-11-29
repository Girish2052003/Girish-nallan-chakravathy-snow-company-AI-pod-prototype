'use strict';
// Full OFFLINE fleet state backup (central DB and all five gateway state files).
// The V4 company backup is separate. Never copy a running fleet or bypass orphan lock review.
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto'),{DatabaseSync}=require('node:sqlite');
const {PODS}=require('./devices'),{acquireState}=require('./state-lock'),{openEnergyLedger}=require('./energy-ledger');
const EXPECTED=['fleet.sqlite',...PODS.map(p=>'gateways/'+p.id+'.json')].sort(),LIMIT=256*1024*1024;
const need=(c,m)=>{if(!c)throw Error(m);};
function dir(p){const st=fs.lstatSync(p);need(st.isDirectory()&&!st.isSymbolicLink(),'FLEET_BACKUP_DIR');}
function read(p){const st=fs.lstatSync(p);need(st.isFile()&&!st.isSymbolicLink()&&st.size<=LIMIT,'FLEET_BACKUP_FILE');return fs.readFileSync(p);}
const digest=b=>createHash('sha256').update(b).digest('hex');
function entries(root,source=false){
  dir(root);dir(path.join(root,'gateways'));
  const rootNames=fs.readdirSync(root).filter(n=>source&&['.fleet-db.lock','.fleet-supervisor.lock','fleet.sqlite-wal','fleet.sqlite-shm'].includes(n)?false:true).sort();
  need(JSON.stringify(rootNames)===JSON.stringify(['fleet.sqlite','gateways']),'FLEET_BACKUP_LAYOUT');
  const names=fs.readdirSync(path.join(root,'gateways')).filter(n=>source&&PODS.some(p=>n===p.id+'.json.tmp')?false:true).sort();
  need(JSON.stringify(names)===JSON.stringify(PODS.map(p=>p.id+'.json').sort()),'FLEET_GATEWAY_INVENTORY');
  let bytes=0;return EXPECTED.map(p=>{const b=read(path.join(root,p));bytes+=b.length;need(bytes<=LIMIT,'FLEET_BACKUP_LIMIT');if(p.endsWith('.json')){const s=JSON.parse(b.toString('utf8'));need(s.version===1&&p==='gateways/'+s.pod+'.json'&&typeof s.boot==='string'&&Number.isSafeInteger(s.sequence)&&s.sequence>=0&&typeof s.held==='boolean'&&Array.isArray(s.pending),'FLEET_GATEWAY_STATE');}return {path:p,bytes:b.length,sha256:digest(b)};});
}
function checkDB(root,checkpoint){
  const db=new DatabaseSync(path.join(root,'fleet.sqlite'),{readOnly:!checkpoint});
  try{if(checkpoint)need(db.prepare('PRAGMA wal_checkpoint(TRUNCATE)').get().busy===0,'FLEET_DB_BUSY');need(db.prepare('PRAGMA quick_check').all().every(r=>Object.values(r)[0]==='ok'),'FLEET_DB_INTEGRITY');
    for(const t of ['receipts','gateways','model_events','dispatch_edges','warnings','modeled_energy'])need(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(t),'FLEET_DB_TABLE_'+t);
    // Verify the recorded energy ledger, not re-executing field operations.
    if(checkpoint)openEnergyLedger(db).summary();else{const rows=db.prepare('SELECT body,digest FROM modeled_energy').iterate();for(const r of rows)need(digest(Buffer.from(JSON.stringify(JSON.parse(r.body))))===r.digest,'ENERGY_LEDGER_INTEGRITY');}
  }finally{db.close();}
}
function destination(src,dst){const source=fs.realpathSync(src),target=path.join(fs.realpathSync(path.dirname(path.resolve(dst))),path.basename(dst));need(!fs.existsSync(target),'DESTINATION_EXISTS');const rel=(a,b)=>{const r=path.relative(a,b);return !r||(!r.startsWith('..'+path.sep)&&r!=='..'&&!path.isAbsolute(r));};need(!rel(source,target)&&!rel(target,source),'FLEET_BACKUP_OVERLAP');return target;}
function stage(dst,action){const temp=fs.mkdtempSync(path.join(path.dirname(dst),'.fleet-backup-stage-'));try{action(temp);need(!fs.existsSync(dst),'DESTINATION_EXISTS');fs.renameSync(temp,dst);}catch(e){fs.rmSync(temp,{recursive:true,force:true});throw e;}}
function copy(root,out){fs.mkdirSync(path.join(out,'gateways'),{mode:0o700});for(const p of EXPECTED)fs.writeFileSync(path.join(out,p),read(path.join(root,p)),{flag:'wx',mode:0o600});}
function exportFleet(source,dst){
  source=path.resolve(source);dir(source);dst=destination(source,dst);const supervisor=acquireState(source,'.fleet-supervisor.lock');let database;
  try{database=acquireState(source,'.fleet-db.lock');checkDB(source,true);const files=entries(source,true),manifest={version:1,scope:'OFFLINE_LOCAL_FLEET_SYNTHETIC_STATE',createdAt:new Date().toISOString(),files};
    stage(dst,temp=>{const data=path.join(temp,'data');fs.mkdirSync(data,{mode:0o700});copy(source,data);need(JSON.stringify(entries(data))===JSON.stringify(files),'FLEET_COPY_INTEGRITY');fs.writeFileSync(path.join(temp,'manifest.json'),JSON.stringify(manifest,null,2),{flag:'wx',mode:0o600});});return {destination:dst,files:files.length,scope:manifest.scope};
  }finally{try{database?.release();}finally{supervisor.release();}}
}
function verifyFleet(backup){dir(backup);need(JSON.stringify(fs.readdirSync(backup).sort())===JSON.stringify(['data','manifest.json']),'FLEET_BACKUP_LAYOUT');const m=JSON.parse(read(path.join(backup,'manifest.json')).toString('utf8'));need(m.version===1&&m.scope==='OFFLINE_LOCAL_FLEET_SYNTHETIC_STATE'&&Array.isArray(m.files),'FLEET_BACKUP_MANIFEST');need(JSON.stringify(entries(path.join(backup,'data')))===JSON.stringify(m.files),'FLEET_BACKUP_CONTENT');return m;}
function restoreFleet(backup,dst){const m=verifyFleet(backup);dst=destination(backup,dst);stage(dst,temp=>{copy(path.join(backup,'data'),temp);need(JSON.stringify(entries(temp))===JSON.stringify(m.files),'FLEET_RESTORE_CONTENT');checkDB(temp,false);});return {destination:dst,files:m.files.length,scope:m.scope};}
module.exports={exportFleet,verifyFleet,restoreFleet};
if(require.main===module){try{const [op,a,b,...rest]=process.argv.slice(2);need(!rest.length,'USAGE');const v=op==='export'&&a&&b?exportFleet(a,b):op==='verify'&&a&&!b?{verified:true,...verifyFleet(a)}:op==='restore'&&a&&b?restoreFleet(a,b):null;need(v,'Usage: node runtime/fleet-backup.js export FLEET_DIR NEW_PRIVATE_DIR | verify BACKUP_DIR | restore BACKUP_DIR NEW_FLEET_DIR');console.log(JSON.stringify(v,null,2));}catch(e){console.error(e.message);process.exitCode=1;}}
