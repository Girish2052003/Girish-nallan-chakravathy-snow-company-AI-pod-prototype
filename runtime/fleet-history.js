'use strict';
// Durable history of observed simulation snapshots, never a physical electricity meter.
const {createHash}=require('node:crypto');
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const numeric=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
function summary(f,at,error){
  if(!f)return {scope:'MODELED_SNAPSHOT_NOT_METERED',available:false,step:null,pods:0,healthy:0,held:0,powerKW:null,usefulHeatKW:null,backupKW:null,unmetHeatKW:null,bufferKWh:null,reason:String(error||'unavailable').slice(0,160)};
  if(f.mode!=='distributed-simulation'||!Array.isArray(f.pods)||f.pods.length<1||f.pods.length>10000||!Array.isArray(f.gateways))throw Error('HISTORY_SHAPE');
  const sum=fn=>{const values=f.pods.map(fn);if(values.some(v=>numeric(v)===null))return null;return numeric(values.reduce((a,b)=>a+b,0));};
  const fresh=g=>{const t=Date.parse(g.received_at_utc),age=at-t;return Number.isFinite(t)&&age>=0&&age<=30000;};
  return {scope:'MODELED_SNAPSHOT_NOT_METERED',available:f.central===true,step:Number.isSafeInteger(f.step)?f.step:null,pods:f.pods.length,healthy:f.pods.filter(p=>p.edgeHealth==='HEALTHY'&&f.gateways.some(g=>g.pod_id===p.id&&fresh(g))).length,held:f.pods.filter(p=>p.trip===true).length,powerKW:sum(p=>p.power),usefulHeatKW:sum(p=>p.heat?.direct),backupKW:sum(p=>p.heat?.backup),unmetHeatKW:sum(p=>p.heat?.unmet),bufferKWh:sum(p=>p.store),reason:null};
}
function openHistory(db,{maxRows=2000,intervalMs=5000}={}){
  db.exec('CREATE TABLE IF NOT EXISTS fleet_observations(id INTEGER PRIMARY KEY AUTOINCREMENT, captured INTEGER NOT NULL, digest TEXT NOT NULL, body TEXT NOT NULL)');
  const recent=db.prepare('SELECT * FROM fleet_observations ORDER BY id DESC LIMIT 1');
  const add=db.prepare('INSERT INTO fleet_observations(captured,digest,body) VALUES(?,?,?)');
  const trim=db.prepare('DELETE FROM fleet_observations WHERE id <= (SELECT MAX(id) FROM fleet_observations)-?');
  const list=db.prepare('SELECT * FROM fleet_observations ORDER BY id DESC LIMIT ?');
  return {observe(f,at,error){
    if(!Number.isSafeInteger(at)||at<0)throw Error('HISTORY_CLOCK');
    const body=summary(f,at,error),hash=digest(body),last=recent.get();
    if(last&&last.digest===hash&&at>=last.captured&&at-last.captured<intervalMs)return false;
    db.exec('BEGIN IMMEDIATE');try{add.run(at,hash,JSON.stringify(body));trim.run(maxRows);db.exec('COMMIT');return true;}catch(e){db.exec('ROLLBACK');throw e;}
  },list(limit=20){
    if(!Number.isSafeInteger(limit)||limit<1||limit>200)throw Error('HISTORY_LIMIT');
    return list.all(limit).map(row=>{const body=JSON.parse(row.body);if(digest(body)!==row.digest)throw Error('HISTORY_INTEGRITY');return {id:row.id,capturedAt:row.captured,...body,digest:row.digest};});
  }};
}
module.exports={summary,openHistory};
