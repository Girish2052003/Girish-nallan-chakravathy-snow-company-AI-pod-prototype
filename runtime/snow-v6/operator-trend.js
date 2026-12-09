'use strict';
const {compareAlarmRows,referenceLabel,publishedAlarmGuide}=require('./alarm-order');

const {createHash}=require('node:crypto');
const {PROFILES, LATCHING_INDICATIONS}=require('./model');
const {initial,observe,evaluate,POINTS}=require('./alarm-observations');
const {NOMINAL}=require('./review-demo-fixtures');
const {rules}=require('./alarm-source-catalog.json');
const {createAlarmReporter,powerWindow,pue}=require('./reporting');

const {synchronizedPower}=require('./xs-service');
const stagedHeater=require('./xs-service-reference.json').observations.heater;

const CHANNELS={
  facility:{device:'PM-01',kind:'FACILITY_TOTAL',label:'Utility',unit:'kW'},
  it:{device:'IT-NET-FIXTURE',kind:'IT_NETWORK',label:'IT + network',unit:'kW'},
  cooling:{device:'COOLING-FIXTURE',kind:'COOLING',label:'Cooling and heaters',unit:'kW'},
  heat:{device:'FARM-HEAT-FIXTURE',kind:'HEAT_RECOVERY',label:'Heat delivered',unit:'kWth'}
};
const TEMPERATURES={
  XS:[{point:'rack_inlet_c',label:'Rack inlet',limits:[10,18,27,30,32],bands:'Low 10 · recommended 18–27 · warning 30 · alarm 32 °C'}],
  P40:[{point:'tcs_supply_c',label:'Coolant supply',limits:[45,50,55],bands:'Setpoint 45 · cap 50 · throttle 55 °C'},
    {point:'server_room_c',label:'Server room',limits:[29,32],bands:'Warning 29 · alarm 32 °C'}]
};
const alarmPoint=new Map(rules.flatMap(rule=>rule.clauses.filter(c=>c.predicate.point)
  .map(c=>[rule.id+'/'+c.id,c.predicate.point])));
const RATING={XS:250,P40:315};
const DURATIONS=[120,600,3600];
const END=3600,MAX_HOLD=60,MIN_IT=1;
function instantRatio(facility,it) {
  if(facility===null||it===null)return {value:null,reason:'Missing electrical boundary'};
  if(!Number.isFinite(facility)||!Number.isFinite(it)||it<0||facility<it)return {value:null,reason:'Inconsistent electrical boundaries'};
  if(it<=MIN_IT)return {value:null,reason:'IT load below fixture minimum'};
  return {value:facility/it,reason:null};
}
// Samples deliberately include irregular spacing, missing channels, separate heat
// and electricity boundaries, a period of low IT load and a change of feed.
// The series describe a historical script, independent of the live fleet service.
function fixtureFrame(profile,at){
  const xs=profile==='XS',lostFeed=at>=3000&&at<3240,peak=at>=2700&&at<2940,low=at>=1800&&at<1980;
  const count=PROFILES[profile].servers,base=xs?12:10;
  // A short high-resolution segment remains visible in the two-minute view.
  const syncKW=xs&&at>=3540&&at<3556?synchronizedPower(at,at+1).perServerKW:null;
  const storm=at>=2400&&at<3000;
  const heater=xs&&storm?at<2580?stagedHeater.first:at<2760?stagedHeater.second:stagedHeater.third:null;
  const servers=Array.from({length:count},(_,i)=>({id:i+1,kW:syncKW??(low?0:Math.min(base+(i%3)*0.1-(at%120===0?1:0),xs&&lostFeed?11.7:Infinity)),
    a:!lostFeed,b:true}));
  const itKW=servers.reduce((n,r)=>n+r.kW,low?0.4:2);
  const cooling=xs?7+(heater?.elementKW??0):(peak?18:13);
  const power={facility:itKW+cooling+3,it:itKW,cooling,heat:low?1:xs?64:148};
  if(at>=1440&&at<1560)power.cooling=null;
  if(at>=660&&at<720)power.facility=null;
  const temperatures=xs?{rack_inlet_c:peak?33:lostFeed?30.5:24}:
    {server_room_c:peak?33:24,tcs_supply_c:peak?56:lostFeed?51:45};
  if(at===2220)temperatures[xs?'rack_inlet_c':'server_room_c']=null;
  return {at,weather:storm?'Blizzard fixture':'Calm fixture',
    loadMode:syncKW===null?'Independent fixture loads':'Synchronized training',
    heaterStages:xs?heater?.stages??0:null,louvreHeaterKW:xs?heater?.elementKW??0:null,power,temperatures,
    powerFactor:at===660?null:0.96,servers,connectedFeedA:!lostFeed,connectedFeedB:true};
}

function profileHistory(profile){
  const pod=profile==='XS'?'XS-01':'L-02',frames=[],events=[],reporter=createAlarmReporter();
  let state=initial(profile),latched=false;
  const captureTimes=new Set();
  for(let at=0;at<=END;at+=at%60===0?20:40)captureTimes.add(at);
  if(profile==='XS')for(let at=3540;at<=3556;at++)captureTimes.add(at);
  for(const at of [...captureTimes].sort((a,b)=>a-b)){
    const frame=fixtureFrame(profile,at);
    const observations={...NOMINAL,...frame.temperatures,busway_a_live:frame.connectedFeedA,
      server_single_feed:!frame.connectedFeedA,storm_mode:frame.weather==='Blizzard fixture'};
    for(const [point,value] of Object.entries(observations)){
      if(!POINTS[point]?.profiles.includes(profile))continue;
      state=observe(state,{point,at,observedAt:at,value,quality:value===null?'MISSING':'SIMULATED'},profile);
    }
    const result=evaluate(state,at,profile);
    if(result.alarms.some(a=>LATCHING_INDICATIONS.has(a.id)))latched=true;
    const {header,events:changes}=reporter.observe({pod,profile,at,alarms:result.alarms,alarmUnknown:result.unknown,
      alarmUnclassified:result.unclassified,observationHold:latched});
    frame.alarm={status:header.status,counts:header.counts,hold:header.protectiveHold,uncertain:header.uncertain,
      unknown:header.unknown.map(a=>a.id),active:header.alarms.map(a=>({id:a.id,priority:a.priority,manualRow:referenceLabel(a.id)}))};
    frame.temperatureAlarms={};
    for(const t of TEMPERATURES[profile]){
      frame.temperatureAlarms[t.point]=result.details.filter(d=>d.status==='ACTIVE'&&d.clauses.some(c=>
        c.status==='ACTIVE'&&alarmPoint.get(d.id+'/'+c.id)===t.point)).map(d=>({id:d.id,priority:d.priority})).sort(compareAlarmRows);
    }
    frame.transformerLimitKW=frame.powerFactor===null?null:RATING[profile]*frame.powerFactor;
    frame.pue=instantRatio(frame.power.facility,frame.power.it);
    frames.push(frame);
    for(const e of changes)events.push({at:e.at,id:e.id,kind:e.kind,priority:e.priorityAfter??e.priorityBefore});
  }
  const definition={profile,pod,revision:'operator-replay/1',channels:CHANNELS,holdSeconds:MAX_HOLD};
  const hash=createHash('sha256').update(JSON.stringify(definition)).digest('hex');
  const windows=DURATIONS.map(span=>{
    const power={};
    for(const [key,d] of Object.entries(CHANNELS)){
      const boundary={pod,device:d.device,kind:d.kind,unit:d.unit};
      const samples=frames.map(f=>({pod,device:d.device,sampleId:key+'-'+f.at,observedAt:f.at,receivedAt:f.at,
        configVersion:1,configHash:hash,value:f.power[key],unit:d.unit,quality:f.power[key]===null?'MISSING':'SIMULATED'}));
      power[key]=powerWindow({boundary,samples,configurations:[{version:1,hash,activeAt:0}],from:END-span,to:END,asOf:END,maxHoldS:MAX_HOLD});
    }
    const ratio=pue({facility:power.facility,itNetwork:power.it,minimumItKW:MIN_IT});
    return {span,from:END-span,to:END,pue:ratio,stats:Object.fromEntries(Object.entries(power).map(([id,w])=>[id,{
      now:w.windowEndKW,min:w.minimumKW,mean:w.meanKW,max:w.maximumKW,energy:w.energyKWh,partialEnergy:w.partialEnergyKWh,
      coveredSeconds:w.coveredSeconds,complete:w.complete,gaps:w.gaps.map(g=>({from:g.from,to:g.to,reason:g.reason})),energyUnit:w.energyUnit
    }]))};
  });
  return {profile,pod,transformerKVA:RATING[profile],temperatures:TEMPERATURES[profile],frames,events,windows};
}
function buildOperatorTrends(){
  return {version:1,mode:'SIMULATED_HISTORICAL_REPLAY',seconds:END,holdSeconds:MAX_HOLD,minimumItKW:MIN_IT,
    channels:CHANNELS,alarmGuide:publishedAlarmGuide(),profiles:[profileHistory('XS'),profileHistory('P40')]};
}
module.exports={buildOperatorTrends,instantRatio};
