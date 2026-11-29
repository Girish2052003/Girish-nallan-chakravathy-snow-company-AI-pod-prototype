'use strict';
// Offline local company-state backup. Contains private keys/tokens. Never publish or expose it.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {DatabaseSync}=require('node:sqlite'),{acquireState}=require('./state-lock');
const MAX_FILES=6000,MAX_BYTES=256*1024*1024,MAX_MANIFEST=2*1024*1024;
const UUID='[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}';
const regional=new RegExp('^regions/[A-Za-z0-9][A-Za-z0-9_.-]{0,95}/(?:worker-key\\.json|active\\.json|controller-trust\\.json|(?:dataset-)?'+UUID+'\\.json)$');
const allowed=p=>['company.sqlite','demo-access.json','controller-state.json','evidence-key.json'].includes(p)||regional.test(p);
const need=(c,m)=>{if(!c)throw Error(m);};
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const hash=v=>sha(JSON.stringify(v));
function fileBytes(file,limit=MAX_BYTES){
 const st=fs.lstatSync(file);need(st.isFile()&&!st.isSymbolicLink()&&st.size<=limit,'BACKUP_FILE_TYPE_OR_SIZE');
 return fs.readFileSync(file);
}
function assertDir(dir){const st=fs.lstatSync(dir);need(st.isDirectory()&&!st.isSymbolicLink(),'BACKUP_DIRECTORY');}
function below(a,b){const rel=path.relative(a,b);return !rel||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel));}
function newDestination(dst,src){
 dst=path.resolve(dst);const parent=fs.realpathSync(path.dirname(dst));dst=path.join(parent,path.basename(dst));need(!fs.existsSync(dst),'DESTINATION_EXISTS');
 if(src){const source=fs.realpathSync(src);need(!below(source,dst)&&!below(dst,source),'BACKUP_PATH_OVERLAP');}
 return dst;
}
function verifyDatabase(dir,checkpoint=false){
 const file=path.join(dir,'company.sqlite');fileBytes(file);
 const db=new DatabaseSync(file,{readOnly:!checkpoint});
 try{
   if(checkpoint){const r=db.prepare('PRAGMA wal_checkpoint(TRUNCATE)').get();need(r.busy===0,'BACKUP_DB_BUSY');}
   const check=db.prepare('PRAGMA quick_check').all();need(check.length===1&&Object.values(check[0])[0]==='ok','BACKUP_DB_INTEGRITY');
   let previous='GENESIS';for(const row of db.prepare('SELECT * FROM audit ORDER BY seq').iterate()){need(row.previous===previous&&hash([previous,row.body])===row.digest,'BACKUP_AUDIT_INTEGRITY');previous=row.digest;}
 }finally{db.close();}
}
function scan(dir,{source=false}={}){
 assertDir(dir);const names=[];
 for(const entry of fs.readdirSync(dir).sort()){
   if(entry==='regions'){
     const regions=path.join(dir,entry);assertDir(regions);
     for(const site of fs.readdirSync(regions).sort()){
       need(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,95}$/.test(site)&&!['.','..'].includes(site),'BACKUP_SITE');
       const sd=path.join(regions,site);assertDir(sd);
       for(const n of fs.readdirSync(sd).sort()){
         if(source&&n.endsWith('.tmp'))continue;const relative='regions/'+site+'/'+n;need(allowed(relative),'BACKUP_UNEXPECTED_FILE: '+relative);names.push(relative);
       }
     }
   }else if(source&&['.company-state.lock','company.sqlite-wal','company.sqlite-shm'].includes(entry))continue;
   else if(source&&entry.endsWith('.tmp'))continue;
   else{need(allowed(entry),'BACKUP_UNEXPECTED_FILE: '+entry);names.push(entry);}
 }
 need(names.length<=MAX_FILES&&names.includes('company.sqlite')&&names.includes('demo-access.json')&&names.includes('controller-state.json'),'BACKUP_REQUIRED_FILES');
 return names.sort();
}
function entries(dir,names){
 let bytes=0;
 return names.map(p=>{const b=fileBytes(path.join(dir,p));bytes+=b.length;need(bytes<=MAX_BYTES,'BACKUP_SIZE_LIMIT');return {path:p,bytes:b.length,sha256:sha(b)};});
}
function writeCopy(from,to,relative){
 const source=path.join(from,relative),dest=path.join(to,relative);fs.mkdirSync(path.dirname(dest),{recursive:true,mode:0o700});
 const data=fileBytes(source);fs.writeFileSync(dest,data,{flag:'wx',mode:0o600});
}
function stage(dst,fn){
 const temp=fs.mkdtempSync(path.join(path.dirname(dst),'.nexus-backup-stage-'));
 try{const result=fn(temp);need(!fs.existsSync(dst),'DESTINATION_EXISTS');fs.renameSync(temp,dst);return result;}
 catch(e){fs.rmSync(temp,{recursive:true,force:true});throw e;}
}
function exportBackup(source,destination){
 source=path.resolve(source);assertDir(source);const dst=newDestination(destination,source),lock=acquireState(source);
 try{
   verifyDatabase(source,true);
   const names=scan(source,{source:true}),manifest={version:1,scope:'LOCAL_COMPANY_PRIVATE_KEYS_INCLUDED',createdAt:new Date().toISOString(),files:entries(source,names)};
   stage(dst,temp=>{const data=path.join(temp,'data');fs.mkdirSync(data,{mode:0o700});for(const n of names)writeCopy(source,data,n);need(JSON.stringify(entries(data,scan(data)))===JSON.stringify(manifest.files),'BACKUP_COPY_INTEGRITY');fs.writeFileSync(path.join(temp,'backup-manifest.json'),JSON.stringify(manifest,null,2),{flag:'wx',mode:0o600});});
   return {destination:dst,files:manifest.files.length,scope:manifest.scope};
 }finally{lock.release();}
}
function verifyBackup(dir){
 dir=path.resolve(dir);assertDir(dir);need(JSON.stringify(fs.readdirSync(dir).sort())===JSON.stringify(['backup-manifest.json','data']),'BACKUP_LAYOUT');
 const m=JSON.parse(fileBytes(path.join(dir,'backup-manifest.json'),MAX_MANIFEST));
 need(m.version===1&&m.scope==='LOCAL_COMPANY_PRIVATE_KEYS_INCLUDED'&&Array.isArray(m.files)&&m.files.length<=MAX_FILES&&m.files.every(r=>r&&allowed(r.path)&&Number.isSafeInteger(r.bytes)&&r.bytes>=0&&/^[a-f0-9]{64}$/.test(r.sha256)),'BACKUP_MANIFEST');
 need(new Set(m.files.map(r=>r.path)).size===m.files.length,'BACKUP_DUPLICATE_PATH');
 const data=path.join(dir,'data'),actual=entries(data,scan(data));need(JSON.stringify(actual)===JSON.stringify(m.files),'BACKUP_CONTENT_INTEGRITY');return m;
}
function restoreBackup(backup,destination){
 backup=path.resolve(backup);const m=verifyBackup(backup),dst=newDestination(destination,backup);
 stage(dst,temp=>{for(const r of m.files)writeCopy(path.join(backup,'data'),temp,r.path);need(JSON.stringify(entries(temp,scan(temp)))===JSON.stringify(m.files),'RESTORE_CONTENT_INTEGRITY');verifyDatabase(temp,false);});
 return {destination:dst,files:m.files.length,scope:m.scope};
}
if(require.main===module){
 try{
  const [action,a,b,...rest]=process.argv.slice(2);need(!rest.length,'USAGE');
  let result;if(action==='export'&&a&&b)result=exportBackup(a,b);else if(action==='verify'&&a&&!b){const m=verifyBackup(a);result={verified:true,files:m.files.length,scope:m.scope};}else if(action==='restore'&&a&&b)result=restoreBackup(a,b);else throw Error('Usage: node runtime/backup.js export COMPANY_DIR NEW_PRIVATE_BACKUP_DIR | verify BACKUP_DIR | restore BACKUP_DIR NEW_COMPANY_DIR');
  console.log(JSON.stringify(result,null,2));console.log('Private local state only; do not upload the backup, credentials or keys.');
 }catch(e){console.error(e.message);process.exitCode=1;}
}
module.exports={exportBackup,verifyBackup,restoreBackup};
