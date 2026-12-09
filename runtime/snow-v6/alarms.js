'use strict';
const {compareAlarmRows}=require('./alarm-order');
// Stable simulator IDs, from the public Snow Power field-alarms list.
const groups = [
  'grid-lost incomer-trip inlet-hot inlet-cold sustained-low-air supply-fan-failed feed-lost ups-prolonged ups-output-off server-trip room-hot coolant-hot coolant-flow-or-level glycol-flow bms-unavailable transformer-overload no-protective-earth touch-hazard intrusion fire-escalation suppression-depleted',
  'branch-trip inlet-warning fan-signal ups-initial ups-bypass server-capped thermal-warning liquid-redundancy dry-cooler-fault pcp-unavailable server-single-feed pdu-current blocked-intake ash-mode controller-battery transformer-warning fire-panel-absent smoke-prealarm',
  'storm cellular source-offline'
];
const liquid = new Set('room-hot coolant-hot coolant-flow-or-level glycol-flow liquid-redundancy dry-cooler-fault pcp-unavailable'.split(' '));
const air = new Set('inlet-hot inlet-cold sustained-low-air supply-fan-failed inlet-warning fan-signal blocked-intake ash-mode storm'.split(' '));
const catalog = Object.freeze(Object.fromEntries(groups.flatMap((group,i)=>group.split(' ').map(id=>[id,Object.freeze({id,priority:i+1,profile:liquid.has(id)?'P40':air.has(id)?'XS':'both'})]))));
const derived = new Set(['grid-lost','supply-fan-failed','feed-lost','ups-prolonged','ups-output-off','ups-initial','server-capped','ash-mode','controller-battery','cellular']);
function alarms(s) {
  const ids = new Set(s.observed);
  const a=(id,condition)=>{if(condition) ids.add(id);};
  const lost=s.downAt!==null, elapsed=s.now-s.downAt;
  a('grid-lost',lost); a('ups-initial',lost&&elapsed<120);
  a('ups-prolonged',lost&&elapsed>=120);
  a('controller-battery',lost);
  a('ups-output-off',s.trip||lost&&elapsed>=480);
  a('feed-lost',!lost&&s.feeds===1);
  a('supply-fan-failed',s.profile==='XS'&&s.fanFailed);
  a('server-capped',s.servers.some(x=>x.on&&x.capW!==null));
  a('ash-mode',s.profile==='XS'&&s.ash); a('cellular',s.transport==='4G');
  const result=new Map([...ids].map(id=>[id,{...catalog[id],basis:derived.has(id)?'SCENARIO_DERIVED':'INJECTED_ALARM',evidenceScope:'SIMULATION_ONLY'}]));
  if(s.alarmObservations){
    for(const row of require('./alarm-observations').evaluate(s.alarmObservations,s.now,s.profile).alarms)
      result.set(row.id,{...catalog[row.id],...row});
  }
  if(s.manualSensors){
    for(const row of require('./manual-sensors').view(s.manualSensors,s.now).alarms)
      result.set(row.id,{...catalog[row.id],...row});
  }
  return [...result.values()].sort(compareAlarmRows);
}
module.exports={catalog,derived,alarms};
