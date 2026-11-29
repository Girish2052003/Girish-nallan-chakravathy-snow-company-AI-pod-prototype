'use strict';
// Accounting is based only on explicit committed model ticks, never on polling frequency.
// Units: kWh for energy, hours for the model interval. This is not a physical meter.
const {createHash}=require('node:crypto');
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const FIELDS=['inputKWh','generatedKWh','directKWh','storeChargeKWh','storeDischargeKWh','backupKWh','unmetKWh','rejectedKWh','demandKWh'];
const need=(c,m)=>{if(!c)throw Error(m);};
const finite=x=>typeof x==='number'&&Number.isFinite(x)&&x>=-1e-7;
function rowsFor(snapshot,eventId,tick){
  const hours=snapshot.elapsedHours;
  need(Number.isSafeInteger(eventId)&&eventId>0&&Number.isSafeInteger(tick)&&tick>=1&&hours===snapshot.dtHours&&hours>0&&hours<=1,'ENERGY_INTERVAL');
  need(Array.isArray(snapshot.pods)&&snapshot.pods.length>0&&snapshot.pods.length<=10000,'ENERGY_PODS');
  return snapshot.pods.map(p=>{
    const h=p.heat,v=[p.power,h.generated,h.direct,h.charge,h.discharge,h.backup,h.unmet,h.rejected,h.need];
    need(v.every(finite),'ENERGY_VALUE');const r=Object.fromEntries(FIELDS.map((f,i)=>[f,Math.max(0,v[i])*hours]));
    const tol=1e-6*Math.max(1,r.generatedKWh,r.demandKWh);
    need(Math.abs(r.generatedKWh-r.directKWh-r.storeChargeKWh-r.rejectedKWh)<=tol,'ENERGY_GENERATION_BALANCE');
    need(Math.abs(r.demandKWh-r.directKWh-r.storeDischargeKWh-r.backupKWh-r.unmetKWh)<=tol,'ENERGY_DEMAND_BALANCE');
    return {eventId,tick,pod:p.id,modelStep:snapshot.step,hours,...r};
  });
}
function openEnergyLedger(db){
  db.exec('CREATE TABLE IF NOT EXISTS modeled_energy(event_id INTEGER NOT NULL,tick INTEGER NOT NULL,pod TEXT NOT NULL,body TEXT NOT NULL,digest TEXT NOT NULL,PRIMARY KEY(event_id,tick,pod))');
  const add=db.prepare('INSERT INTO modeled_energy VALUES (?,?,?,?,?)');
  return {record(snapshot,eventId,tick){
    for(const row of rowsFor(snapshot,eventId,tick))add.run(eventId,tick,row.pod,JSON.stringify(row),hash(row));
  },summary(){
    const rows=db.prepare('SELECT * FROM modeled_energy ORDER BY event_id,tick,pod').iterate(),perPod=new Map(),ticks=new Map();let firstEvent=null,lastEvent=null;
    for(const item of rows){
      const r=JSON.parse(item.body);need(hash(r)===item.digest&&r.eventId===item.event_id&&r.tick===item.tick&&r.pod===item.pod,'ENERGY_LEDGER_INTEGRITY');
      need(FIELDS.every(k=>finite(r[k]))&&r.hours>0&&r.hours<=1,'ENERGY_LEDGER_VALUE');
      const prev=perPod.get(r.pod)||{pod:r.pod,intervals:0,...Object.fromEntries(FIELDS.map(k=>[k,0]))};prev.intervals++;for(const k of FIELDS)prev[k]+=r[k];perPod.set(r.pod,prev);
      const key=r.eventId+':'+r.tick;if(ticks.has(key))need(ticks.get(key)===r.hours,'ENERGY_TICK_HOURS');else ticks.set(key,r.hours);
      firstEvent??=r.eventId;lastEvent=r.eventId;
    }
    const pods=[...perPod.values()],totals=Object.fromEntries(FIELDS.map(k=>[k,pods.reduce((n,p)=>n+p[k],0)]));
    return {scope:'MODELED_EXERCISE_ENERGY_NOT_METERED',coverage:'committed ticks after V5 migration; resets retain historical energy',firstEvent,lastEvent,intervals:ticks.size,exerciseHours:[...ticks.values()].reduce((a,b)=>a+b,0),totals,pods};
  }};
}
module.exports={rowsFor,openEnergyLedger};
