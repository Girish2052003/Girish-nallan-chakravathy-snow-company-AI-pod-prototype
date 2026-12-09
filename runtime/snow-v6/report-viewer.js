'use strict';
const {compareAlarmRows,referenceLabel,operatorGuidance,publishedAlarmGuide}=require('./alarm-order');

// Static presentation of review-demo JSON. No server, browser script, network
// request, device operation or reset is part of this module.
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const {TAGS}=require('./manual-sensors');
const {checkInstrumentReading}=require('./telemetry');
const {rules:publishedAlarms,supplemental:extraAlarms}=require('./alarm-source-catalog.json');
const {PRIORITIES,alarmHeader:deriveAlarmHeader,pue:derivePue}=require('./reporting');
const {descriptor,validValue,HEAT}=require('./meter-schema');
const MAX_BYTES=4*1024*1024;
const QUALITY=new Set(['GOOD','SIMULATED','MISSING','UNAVAILABLE','INVALID','STALE','SUSPECT']);
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const text=v=>typeof v==='string'&&v.length<=16384;
const number=v=>typeof v==='number'&&Number.isFinite(v);
const time=v=>Number.isSafeInteger(v)&&v>=0&&v<=1e9;
const digest=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const requireThat=(ok,code)=>{if(!ok)throw Error('VIEWER_'+code);};
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const value=v=>v===null||v===undefined?'Unavailable':escape(v);
const seconds=v=>v===null||v===undefined?'Not supplied':escape(v)+' s';
const array=(v,max=1024)=>Array.isArray(v)&&v.length<=max;
const strings=v=>array(v)&&v.every(text);

function configuration(c){
  requireThat(object(c)&&['XS','P40'].includes(c.profile)&&Number.isSafeInteger(c.version)&&c.version>0&&
    digest(c.hash)&&text(c.revision),'CONFIGURATION');
}
function alarmHeader(h){
  requireThat(object(h)&&h.mode==='SIMULATION_ONLY'&&text(h.pod)&&time(h.at)&&
    ['Normal','Degraded','Fault','Unknown'].includes(h.status)&&object(h.counts)&&
    array(h.alarms,64)&&array(h.unknown,64)&&typeof h.uncertain==='boolean'&&typeof h.protectiveHold==='boolean'&&
    ['FRESH','STALE','MISSING','INVALID','UNKNOWN'].includes(h.observationQuality),'ALARM_HEADER');
  const counts={P1:0,P2:0,P3:0},ids=new Set();
  for(const a of h.alarms){
    requireThat(object(a)&&text(a.id)&&[1,2,3].includes(a.priority)&&text(a.basis)&&!ids.has(a.id),'ALARM');
    ids.add(a.id);counts['P'+a.priority]++;
  }
  for(const k of Object.keys(counts))requireThat(h.counts[k]===counts[k],'ALARM_COUNTS');
  requireThat(!(counts.P1&&h.status!=='Fault')&&!(counts.P2&&!counts.P1&&h.status!=='Degraded')&&
    !(h.status==='Normal'&&(h.uncertain||h.protectiveHold||h.unknown.length)),'ALARM_STATUS');
  for(const a of h.unknown)requireThat(object(a)&&text(a.id)&&[1,2,3].includes(a.priority),'ALARM_UNKNOWN');
  let expected;
  try{expected=deriveAlarmHeader({pod:h.pod,profile:h.profile,at:h.at,alarms:h.alarms,
    alarmUnknown:h.unknown,alarmUnclassified:h.unclassified,observationHold:h.protectiveHold},
    {quality:h.observationQuality});}catch{throw Error('VIEWER_ALARM_HEADER');}
  requireThat(expected.status===h.status&&expected.uncertain===h.uncertain,'ALARM_STATUS');
}
function windowReport(w,kind='FACILITY_TOTAL'){
  requireThat(object(w)&&w.schema==='snow.power-window/1'&&w.mode==='SIMULATION_ONLY'&&object(w.boundary)&&
    text(w.boundary.pod)&&text(w.boundary.device)&&(kind==='IT_NETWORK'?w.boundary.device!=='PM-01':w.boundary.device==='PM-01')&&w.boundary.kind===kind&&w.boundary.unit==='kW'&&
    time(w.from)&&time(w.to)&&w.to>w.from&&time(w.asOf)&&w.asOf>=w.to&&w.evaluatedAt===w.to&&
    typeof w.complete==='boolean'&&array(w.segments,4096)&&array(w.gaps,8192)&&array(w.configurationWindows,256)&&
    object(w.policy)&&text(w.policy.interpolation)&&text(w.policy.basis)&&time(w.policy.maxHoldS)&&
    w.policy.maxHoldS>0&&w.policy.maxHoldS<=86400,'WINDOW');
  requireThat(w.spanSeconds===w.to-w.from&&time(w.coveredSeconds)&&w.coveredSeconds<=w.spanSeconds&&
    text(w.windowEndQuality)&&w.energyUnit==='kWh'&&
    ['windowEndKW','meanKW','meanCoveredKW','energyKWh','partialEnergyKWh'].every(k=>w[k]===null||number(w[k])&&w[k]>=0),'WINDOW_VALUE');
  requireThat(w.complete?w.gaps.length===0&&w.coveredSeconds===w.spanSeconds&&number(w.meanKW)&&number(w.energyKWh):
    w.gaps.length>0&&w.meanKW===null&&w.energyKWh===null,'WINDOW_COMPLETENESS');
  const intervals=[];
  for(const s of w.segments){
    requireThat(object(s)&&time(s.from)&&time(s.to)&&s.to>s.from&&s.from>=w.from&&s.to<=w.to&&
      s.seconds===s.to-s.from&&number(s.powerKW)&&s.powerKW>=0&&time(s.observedAt)&&s.observedAt<=s.from&&
      s.to<=s.observedAt+w.policy.maxHoldS&&text(s.sampleId)&&['GOOD','SIMULATED'].includes(s.quality)&&
      digest(s.configHash)&&Number.isSafeInteger(s.configVersion),'WINDOW_SEGMENT');
    intervals.push([s.from,s.to]);
  }
  for(const g of w.gaps){
    requireThat(object(g)&&time(g.from)&&time(g.to)&&g.to>g.from&&g.from>=w.from&&g.to<=w.to&&text(g.reason),'WINDOW_GAP');
    intervals.push([g.from,g.to]);
  }
  intervals.sort((a,b)=>a[0]-b[0]);
  requireThat(intervals.length>0&&intervals[0][0]===w.from&&intervals.at(-1)[1]===w.to&&
    intervals.every((p,i)=>i===0||p[0]===intervals[i-1][1]),'WINDOW_PARTITION');
  for(const c of w.configurationWindows)requireThat(object(c)&&Number.isSafeInteger(c.version)&&digest(c.hash)&&
    time(c.from)&&time(c.to)&&c.to>c.from,'WINDOW_CONFIGURATION');
  for(const s of w.segments)requireThat(w.configurationWindows.some(c=>c.version===s.configVersion&&c.hash===s.configHash&&
    c.from<=s.from&&c.to>=s.to),'WINDOW_CONFIGURATION');
  const covered=w.segments.reduce((sum,s)=>sum+s.seconds,0),kwSeconds=w.segments.reduce((sum,s)=>sum+s.seconds*s.powerKW,0);
  const same=(a,b)=>a===b||number(a)&&number(b)&&Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(b));
  const powers=w.segments.map(s=>s.powerKW);
  requireThat(same(w.minimumKW,powers.length?Math.min(...powers):null)&&same(w.maximumKW,powers.length?Math.max(...powers):null),'WINDOW_EXTREMA');
  requireThat(number(kwSeconds)&&covered===w.coveredSeconds&&same(w.partialEnergyKWh,kwSeconds/3600)&&
    same(w.meanCoveredKW,covered?kwSeconds/covered:null)&&(!w.complete||same(w.meanKW,kwSeconds/w.spanSeconds)&&same(w.energyKWh,kwSeconds/3600)),'WINDOW_ACCOUNTING');
  requireThat(['GOOD','SIMULATED'].includes(w.windowEndQuality)?number(w.windowEndKW):w.windowEndKW===null,'WINDOW_END_QUALITY');
}
function alarmDeliveryRows(delivery){
  const rules=[...publishedAlarms,...extraAlarms];
  requireThat(object(delivery)&&delivery.scope==='SIGNED_LOOPBACK_ALARM_DELIVERY'&&delivery.fieldAccepted===false&&
    array(delivery.rows,rules.length)&&delivery.rows.length===rules.length,'ALARM_DELIVERY');
  const byId=new Map(delivery.rows.map(row=>[row?.id,row]));
  const pods={XS:'XS-01',P40:'L-02'};
  return rules.map(rule=>{
    const row=byId.get(rule.id);
    requireThat(object(row)&&row.priority===rule.priority&&rule.profiles.includes(row.profile)&&row.pod===pods[row.profile]&&
      time(row.raisedAt)&&time(row.clearAt)&&row.clearAt>row.raisedAt&&Number.isSafeInteger(row.raisedSequence)&&
      row.raisedSequence>0&&Number.isSafeInteger(row.clearedSequence)&&row.clearedSequence>row.raisedSequence,'ALARM_DELIVERY_ROW');
    return row;
  });
}
function validateReport(r){
  requireThat(object(r)&&r.version==='6.2'&&r.mode==='SIMULATION_ONLY'&&r.result==='VERIFIED_IN_SIMULATION','SCHEMA');
  requireThat(r.implementationRelease===undefined||r.implementationRelease==='6.4','IMPLEMENTATION_RELEASE');
  requireThat(r.clusterExecuted===false&&r.physicalWrites===0&&r.externalAlerts===0&&r.productionConnections===0,'SCOPE');
  requireThat(array(r.checks,64)&&array(r.requirements,9)&&r.requirements.length===9&&array(r.phases,8)&&
    object(r.scope)&&strings(r.scope.real)&&strings(r.scope.simulated)&&strings(r.scope.assumptions)&&strings(r.sourceGaps),'STRUCTURE');
  const checks=new Map();
  for(const c of r.checks){
    requireThat(object(c)&&text(c.id)&&text(c.title)&&c.status==='VERIFIED_IN_SIMULATION'&&object(c.evidence)&&!checks.has(c.id),'CHECK');
    checks.set(c.id,c);
  }
  const ids=new Set();
  for(const q of r.requirements){
    requireThat(object(q)&&/^T0[1-9]$/.test(q.id)&&!ids.has(q.id)&&text(q.title)&&q.status==='VERIFIED_IN_SIMULATION'&&
      q.hardware==='STILL_OPEN'&&q.cluster===(q.id==='T09'?'STILL_OPEN':'NOT_CLAIMED')&&strings(q.remaining)&&q.remaining.length&&
      strings(q.checks)&&q.checks.every(id=>checks.has(id)),'REQUIREMENT');ids.add(q.id);
  }
  for(const p of r.phases)requireThat(object(p)&&Number.isSafeInteger(p.id)&&text(p.title)&&strings(p.activePods)&&p.nocCount===1,'PHASE');
  for(const id of ['manual-sensors','reporting','meters'])requireThat(checks.has(id),'REQUIRED_CHECK');
  const sensor=checks.get('manual-sensors').evidence,reporting=checks.get('reporting').evidence,meters=checks.get('meters').evidence;
  requireThat(array(sensor.readings,14)&&sensor.readings.length===14&&strings(sensor.staleUnknownTags)&&
    strings(sensor.simultaneousP1)&&object(sensor.policy)&&time(sensor.policy.maxAgeS)&&sensor.policy.maxAgeS>0&&
    sensor.policy.maxAgeS<=86400&&text(sensor.policy.provenance),'SENSORS');
  const tags=new Set();
  for(const s of sensor.readings){
    requireThat(object(s)&&Object.hasOwn(TAGS,s.tag)&&!tags.has(s.tag)&&s.unit===TAGS[s.tag].unit&&text(s.label)&&
      QUALITY.has(s.quality)&&QUALITY.has(s.captureQuality)&&typeof s.known==='boolean'&&
      (s.value===null||number(s.value))&&(s.observedAt===null||time(s.observedAt))&&
      (s.receivedAt===null||time(s.receivedAt))&&(s.ageS===null||number(s.ageS)&&s.ageS>=0),'SENSOR');
    requireThat(!s.known||number(s.value)&&['GOOD','SIMULATED'].includes(s.quality),'SENSOR_KNOWLEDGE');
    const usableCapture=['GOOD','SIMULATED'].includes(s.captureQuality);
    if(usableCapture)requireThat(number(s.value)&&time(s.observedAt)&&time(s.ageS),'SENSOR_CAPTURE');
    const effectiveQuality=usableCapture&&s.ageS>sensor.policy.maxAgeS?'STALE':s.captureQuality;
    requireThat(s.quality===effectiveQuality&&s.known===['GOOD','SIMULATED'].includes(effectiveQuality),'SENSOR_QUALITY');
    if(s.captureConfiguration){configuration(s.captureConfiguration);
      requireThat(s.captureConfiguration.profile==='XS'&&s.configuration?.hash===s.captureConfiguration.hash&&
        s.configuration?.version===s.captureConfiguration.version,'SENSOR_CONFIGURATION');}
    tags.add(s.tag);
  }
  requireThat(new Set(sensor.staleUnknownTags).size===sensor.staleUnknownTags.length&&sensor.staleUnknownTags.every(t=>tags.has(t)),'SENSOR_UNKNOWN');
  for(const name of ['raised','cleared','information']){
    const h=reporting[name];requireThat(object(h)&&array(h.events,128),'LIFECYCLE');alarmHeader(h.header);
    for(const e of h.events)requireThat(object(e)&&time(e.at)&&text(e.id)&&text(e.basis)&&
      ['RAISED','ESCALATED','DEESCALATED','CLEARED','EVIDENCE_LOST','EVIDENCE_RESTORED'].includes(e.kind)&&
      [null,1,2,3].includes(e.priorityBefore)&&[null,1,2,3].includes(e.priorityAfter),'LIFECYCLE_EVENT');
  }
  alarmHeader(reporting.unknownHeader);windowReport(reporting.facility);windowReport(reporting.incomplete);
  if(reporting.itNetwork)windowReport(reporting.itNetwork,'IT_NETWORK');
  requireThat(object(reporting.pue)&&number(reporting.pue.minimumItKW)&&reporting.pue.minimumItKW>=0,'PUE_SCOPE');
  const expectedPue=derivePue({facility:reporting.facility,itNetwork:reporting.itNetwork??null,minimumItKW:reporting.pue.minimumItKW});
  requireThat(Object.keys(expectedPue).every(key=>reporting.pue[key]===expectedPue[key]),'PUE_SCOPE');
  requireThat(array(meters.rows,1024)&&array(meters.intervals,1024),'METERS');
  for(const m of meters.rows){
    const d=descriptor(m?.id,m?.profile,m?.quantity,m?.channel);
    requireThat(object(m)&&d&&m.unit===d.unit&&validValue(d,m.value)&&m.quality==='SIMULATED'&&time(m.observedAt)&&
      text(m.source)&&text(m.sampleId)&&digest(m.configHash),'METER');configuration(m.configuration);
    requireThat(m.configHash===m.configuration.hash&&m.configVersion===m.configuration.version&&m.profile===m.configuration.profile,'METER_CONFIGURATION');
  }
  for(const i of meters.intervals)requireThat(object(i)&&text(i.id)&&text(i.pod)&&text(i.unit)&&time(i.from)&&time(i.to)&&
    i.to>i.from&&number(i.delta)&&i.delta>=0&&digest(i.fromConfig)&&digest(i.toConfig)&&text(i.allocation),'METER_INTERVAL');
  // Preserve old V6.2 report compatibility; a newly supplied IDS subsection
  // must satisfy its own simulation-only evidence contract before rendering.
  const intrusion=checks.get('intrusion')?.evidence??null;
  if(intrusion){
    requireThat(intrusion.schema==='snow.ids-demo/1'&&intrusion.mode==='SIMULATION_ONLY'&&
      ['independentPathDuringBmsLoss','bmsDuringNocLoss','bmsPredicateAndHold','bothLostQueued',
        'restartDeduplicated','queuedClearNotCurrent','captureAgeChecked','clockRollbackChecked','noActuation']
        .every(k=>intrusion[k]===true)&&time(intrusion.captures)&&intrusion.captures===3&&
      object(intrusion.finalCursors)&&intrusion.finalCursors.NOC_DIRECT===intrusion.captures&&
      intrusion.finalCursors.BMS_LOCAL===intrusion.captures&&text(intrusion.scope)&&text(intrusion.remaining),'IDS_SCOPE');
  }
  const alarms=checks.get('alarms')?.evidence;
  const deliveryRows=alarms&&Object.hasOwn(alarms,'nocDelivery')?alarmDeliveryRows(alarms.nocDelivery):null;
  return {checks,sensor,reporting,meters,intrusion,deliveryRows};
}
function priority(n,cleared=false){
  const p=cleared?{number:null,shape:'circle',colour:'grey',text:'Cleared'}:PRIORITIES[n];
  requireThat(p,'PRIORITY');
  const shape=p.shape==='square'?'<rect x="3" y="3" width="26" height="26" rx="2"/>':
    p.shape==='triangle'?'<path d="M16 2 L31 29 H1 Z"/>':'<circle cx="16" cy="16" r="14"/>';
  return `<span class="priority priority-${cleared?'clear':n}"><svg viewBox="0 0 32 32" role="img" aria-label="${escape(p.text+'; '+p.shape)}">${shape}${p.number===null?'':`<text x="16" y="22" text-anchor="middle">${p.number}</text>`}</svg><span>${escape(p.text)}</span></span>`;
}
function table(head,rows,empty='No rows supplied'){
  return `<div class="table-scroll"><table><thead><tr>${head.map(h=>`<th scope="col">${escape(h)}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.map(c=>'<tr>'+c.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join(''):`<tr><td colspan="${head.length}">${escape(empty)}</td></tr>`}</tbody></table></div>`;
}
const paragraph=s=>`<p>${escape(s)}</p>`;
const list=rows=>'<ul>'+rows.map(s=>'<li>'+escape(s)+'</li>').join('')+'</ul>';
const hash=h=>`<code class="hash">${escape(h)}</code>`;
function alarmPanel(h,title){
  const unknown=[...h.unknown].sort(compareAlarmRows).map(a=>a.id);
  return `<article class="panel"><div class="panel-heading"><h3>${escape(title)}</h3><span class="status ${h.status.toLowerCase()}">${escape(h.status)}</span></div>
    <p class="muted">${escape(h.pod)} · test pod at ${seconds(h.at)} · observation quality ${escape(h.observationQuality)} · ${h.uncertain?'uncertain evidence':'known evidence in this snapshot'} · protective hold ${h.protectiveHold?'present':'absent'}</p>
    <p>Alarm counts: P1 ${h.counts.P1}, P2 ${h.counts.P2}, P3 ${h.counts.P3}.</p>
    ${table(['Priority','Alarm','Evidence basis','Operator guidance','Manual reference'],[...h.alarms].sort(compareAlarmRows).map(a=>[priority(a.priority),escape(a.id),escape(a.basis),escape(operatorGuidance(a.id)??'See the referenced article.'),escape(referenceLabel(a.id))]),'No active alarms at this time')}
    ${unknown.length?paragraph('Unknown alarm groups: '+unknown.join(', ')):paragraph('No unknown alarm group listed in this snapshot.')}</article>`;
}
function powerPlot(w,id){
  const width=680,height=140,left=52,right=20,top=16,bottom=30,span=w.to-w.from;
  const high=Math.max(1,...w.segments.map(s=>s.powerKW)),x=t=>left+(t-w.from)/span*(width-left-right),y=p=>top+(high-p)/high*(height-top-bottom);
  const n=v=>Number(v.toFixed(3));
  const gaps=w.gaps.map(g=>`<rect x="${n(x(g.from))}" y="${top}" width="${n(x(g.to)-x(g.from))}" height="${height-top-bottom}" fill="url(#gap-${id})"/>`).join('');
  const lines=w.segments.map(s=>`<path d="M ${n(x(s.from))} ${n(y(s.powerKW))} H ${n(x(s.to))}" class="power-line"/>`).join('');
  return `<svg class="power-plot" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="plot-${id}"><title id="plot-${id}">Historical PM-01 window from ${w.from} to ${w.to} simulated seconds. Blue segments show supplied power; hatched regions are missing evidence.</title><defs><pattern id="gap-${id}" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 8 L8 0" class="gap-hatch"/></pattern></defs>${gaps}<path d="M${left} ${top} V${height-bottom} H${width-right}" class="axis"/>${lines}<text x="4" y="${top+8}">${escape(high)} kW</text><text x="${left}" y="${height-7}">${w.from} s</text><text x="${width-right}" y="${height-7}" text-anchor="end">${w.to} s</text></svg>`;
}
function windowPanel(w,title,id){
  return `<article class="panel"><div class="panel-heading"><h3>${escape(title)}</h3><span class="status ${w.complete?'normal':'unknown'}">${w.complete?'Complete window':'Incomplete window'}</span></div>
  <p>${escape(w.boundary.pod)} · ${escape(w.boundary.device)} · ${escape(w.boundary.kind)} · [${escape(w.from)}, ${escape(w.to)}) simulated seconds; report evaluated with evidence available at ${seconds(w.asOf)}.</p>
  ${powerPlot(w,id)}
  ${table(['Measure','Value'],[
    ['Average power over the whole time range',value(w.meanKW)+' kW'],['Energy over the whole time range',value(w.energyKWh)+' '+escape(w.energyUnit)],
    ['Energy during times with readings',value(w.partialEnergyKWh)+' '+escape(w.energyUnit)],
    ['Covered / total duration',seconds(w.coveredSeconds)+' / '+seconds(w.spanSeconds)],
    ['Power at the end of this recorded period',value(w.windowEndKW)+' kW at '+seconds(w.evaluatedAt)],
    ['Window-end quality',escape(w.windowEndQuality)]])}
  ${w.gaps.length?table(['Missing interval','Reason','Configuration'],w.gaps.map(g=>[
    seconds(g.from)+' → '+seconds(g.to),escape(g.reason),g.configVersion==null?'Unknown':escape('v'+g.configVersion)])):paragraph('No gap occurs inside this historical window.')}
  ${table(['Configuration window','Version','Full configuration hash'],w.configurationWindows.map(c=>[
    seconds(c.from)+' → '+seconds(c.to),escape(c.version),hash(c.hash)]))}
  <p class="muted">${escape(w.policy.interpolation)}; maximum hold ${seconds(w.policy.maxHoldS)}. ${escape(w.policy.basis)}. Each line uses the last known reading between samples, up to the stated time limit.</p></article>`;
}
function exercisePanels(report,checks){
  const sections=[];
  const verifiedFixture=(o,scope)=>object(o)&&o.scope===scope&&o.fieldAccepted===false&&o.physicalWrites===0;
  const quantity=v=>number(v)&&v>=0;
  const tri=v=>v===null||typeof v==='boolean';
  const displayBool=v=>v===null?'Unknown':v?'Yes':'No';
  if(Object.hasOwn(report,'plantExercise')){
    const exercise=report.plantExercise,scope='READ_ONLY_SYNTHETIC_PLANT';
    requireThat(verifiedFixture(exercise,scope)&&object(exercise.phases),'PLANT_SCOPE');
    const p=exercise.phases,base=p.farmFirst,stop=p.farmPumpStopped,dry=p.dryPathLost;
    requireThat([base,stop,dry].every(x=>verifiedFixture(x,scope)&&x.profile==='P40'&&object(x.balance)&&
      ['cropKW','pipeLossKW','backupKW','dryRejectedKW','unremovedRoomKW','unremovedLiquidKW'].every(k=>quantity(x.balance[k]))),'PLANT_BALANCE');
    requireThat([p.extractorOn,p.extractorOff].every(x=>verifiedFixture(x,scope)&&x.profile==='XS'&&x.heatMedium==='AIR'&&quantity(x.capture?.deliveredKW)),'PLANT_CAPTURE');
    const damper=p.damperAtDeadline,closure=damper?.episodes?.[0];
    requireThat(verifiedFixture(damper,scope)&&object(closure)&&time(closure.firstDemandAt)&&time(closure.firstClosedAt)&&
      closure.firstClosedAt>=closure.firstDemandAt&&text(closure.closure),'PLANT_DAMPER');
    sections.push(`<section><h2>Farm heat and local plant observations</h2><p>Compare the rows to see how much heat reaches the crop when the farm pump runs, when it stops and when the pod loses its outdoor cooling path.</p>
    ${table(['P40 fixture','Crop heat (kWth)','Pipe loss (kWth)','Backup (kWth)','Dry rejection (kWth)','Unremoved liquid heat (kWth)'],
      [['Farm circulation available',base],['Farm pump stopped',stop],['Dry rejection path lost',dry]].map(([label,row])=>
        [label,...['cropKW','pipeLossKW','backupKW','dryRejectedKW','unremovedLiquidKW'].map(k=>value(row.balance[k]))]))}
    <p>XS exhaust heat delivered with the extractor running: ${value(p.extractorOn.capture.deliveredKW)} kWth. With the extractor stopped: ${value(p.extractorOff.capture.deliveredKW)} kWth.</p>
    <p>Local damper exercise: demand at ${seconds(closure.firstDemandAt)}, first closure at ${seconds(closure.firstClosedAt)}. Readback: ${escape(closure.closure)}. Physical damper response still requires an installed measurement.</p></section>`);
  }
  if(Object.hasOwn(report,'protectionExercise')){
    const e=report.protectionExercise;
    requireThat(verifiedFixture(e,'PUBLIC_EDITOR_SIMULATION_ONLY')&&array(e.supply)&&array(e.fire)&&array(e.leaks)&&array(e.network)&&
      e.commissioning?.fieldAccepted===false&&e.commissioning?.energisationAuthorized===false,'PROTECTION_SCOPE');
    const power=e.supply.at(-1),fire=e.fire.at(-1),leak=e.leaks.at(-1),network=e.network.at(-1);
    requireThat([power,fire,leak,network].every(row=>object(row)&&time(row.at))&&object(power.devices)&&
      ['bms','facp','intrusion','exitLight'].every(id=>object(power.devices[id])&&tri(power.devices[id].alive)),'PROTECTION_SUPPLY');
    const outcome=v=>['MATCH','UNKNOWN','DISAGREEMENT'].includes(v);
    requireThat(tri(fire.expected?.gasReleased)&&outcome(fire.checks?.gasReleased)&&outcome(network.agreementWhenEditorRequiresStop)&&
      tri(network.observedNetworkDown)&&array(leak.lostLitres,2)&&leak.lostLitres.length===2&&leak.lostLitres.every(quantity)&&
      leak.lostLitres[0]<=leak.lostLitres[1]&&array(leak.indicators)&&leak.indicators.every(i=>i.fieldPriority===null),'PROTECTION_OBSERVATIONS');
    sections.push(`<section><h2>Standby power and local protection</h2><p>Simulated independent supplies at ${seconds(power.at)}.</p>
    ${table(['Circuit','Available in fixture'],[['bms','BMS controller'],['facp','Fire panel'],['intrusion','Intrusion panel'],['exitLight','Exit lighting']].map(([key,title])=>
      [title,displayBool(power.devices[key].alive)]))}
    ${table(['Observed condition','Time','Fixture result'],[
      ['Local fire-panel feedback',seconds(fire.at),'Release expected: '+displayBool(fire.expected.gasReleased)+'. Feedback comparison: '+escape(fire.checks.gasReleased)],
      ['Network availability',seconds(network.at),'Network down: '+displayBool(network.observedNetworkDown)+'. Feedback comparison: '+escape(network.agreementWhenEditorRequiresStop)],
      ['Coolant leak',seconds(leak.at),'Accumulated loss: '+value(leak.lostLitres[0])+'–'+value(leak.lostLitres[1])+' L. Installed alarm priority: unavailable.']])}
    <p>Site staff must check the installed equipment before switching it on or resetting it.</p></section>`);
  }
  const cap=checks.get('cap')?.evidence;
  if(cap&&Object.hasOwn(cap,'wireCaps')){
    requireThat(array(cap.wireCaps,128)&&cap.wireCaps.length>0&&cap.hardwareReadbackMeasured===false,'RACK_CAP_SCOPE');
    const rows=cap.wireCaps.map(r=>{
      requireThat(r?.profile==='XS'&&r.purpose==='LOOPBACK_REDFISH_SHAPED_EXERCISE'&&r.physicalWrites===0&&r.hardwareTimingMeasured===false&&
        time(r.deadlineSeconds)&&array(r.receipts,9)&&r.receipts.length===9&&['HOLD','CONFIRMED'].includes(r.status),'RACK_CAP_SCOPE');
      const ids=new Set();
      for(const row of r.receipts){
        requireThat(Number.isInteger(row.server)&&row.server>=1&&row.server<=9&&!ids.has(row.server)&&(row.requestedW===null||quantity(row.requestedW))&&
          ['CONFIRMED','UNCONFIRMED'].includes(row.status)&&typeof row.accepted==='boolean','RACK_CAP_RECEIPT');
        ids.add(row.server);
        requireThat(row.status==='CONFIRMED'?row.accepted&&row.appliedW===row.requestedW&&time(row.readAt)&&quantity(row.elapsedSocketMs):
          row.appliedW===null&&row.readAt===null&&row.elapsedSocketMs===null,'RACK_CAP_RECEIPT');
      }
      const confirmed=r.receipts.filter(row=>row.status==='CONFIRMED').length;
      requireThat((r.status==='CONFIRMED')===(confirmed===9)&&r.receipts.every(row=>row.requestedW===r.receipts[0].requestedW),'RACK_CAP_COUNTS');
      const requestedW=r.receipts[0].requestedW;
      return [requestedW===null?'Remove limit':value(requestedW)+' W',value(r.receipts.filter(row=>row.accepted).length),value(confirmed)+' / 9',
        value(r.deadlineSeconds)+' simulated seconds',escape(r.status)];
    });
    sections.push(`<section><h2>XS server cap readbacks</h2><p>The test sends a power limit through the local test switch to each of the nine XS servers. It then asks each server which limit it actually applied. A request to remove a limit also needs a reply from each server. Compare requests accepted with replies confirmed.</p>
    ${table(['Requested per server','Requests accepted','Confirmed readbacks','Device deadline','Rack result'],rows)}
    <p>A test on real servers must measure how long they take.</p></section>`);
  }
  if(Object.hasOwn(report,'checkpointTransfer')){
    const c=report.checkpointTransfer;
    requireThat(object(c)&&c.scope==='SYNTHETIC_CPU_WORKER_THREADS'&&text(c.source)&&text(c.destination)&&c.source!==c.destination&&
      [c.sourceOperations,c.targetStartIteration,c.targetOperations,c.totalOperations,c.checkpointBytes,c.sourceReleaseSequence].every(time)&&
      c.sourceOperations===c.targetStartIteration&&c.sourceOperations+c.targetOperations===c.totalOperations&&
      c.checkpointBytes>0&&c.sourceReleaseSequence>0&&digest(c.checkpointSha256)&&digest(c.resumedDigest)&&
      c.resumedDigest===c.uninterruptedDigest&&c.prematureDestinationBlocked===true,'CHECKPOINT_PROOF');
    sections.push(`<section><h2>Portable CPU job</h2><p>${escape(c.source)} completed ${value(c.sourceOperations)} operations and saved ${value(c.checkpointBytes)} bytes. After the source release, ${escape(c.destination)} resumed at operation ${value(c.targetStartIteration)} and completed the remaining ${value(c.targetOperations)}. The stored fingerprint of the final result matches the fingerprint from a run without a break.</p><p>Result SHA-256 ${hash(c.resumedDigest)}</p></section>`);
  }
  if(Object.hasOwn(report,'hypotheticalStorage')){
    const s=report.hypotheticalStorage;
    requireThat(object(s)&&s.scope==='HYPOTHETICAL_SENSITIVITY_ONLY'&&s.assignedPod===null&&s.installedChemistry===null&&
      [s.without,s.withStore,s.belowChargingTemperature].every(v=>object(v?.totals)&&
        ['backupKWh','deliveredFromStoreKWh','conversionLossKWh','unmetKWh'].every(k=>quantity(v.totals[k])))&&
      s.missingDefinition?.status==='UNKNOWN'&&s.backupSavedKWh===s.without.totals.backupKWh-s.withStore.totals.backupKWh,'STORAGE_STUDY');
    sections.push(`<section><h2>Optional farm heat storage</h2><p>Compare the same heat demand with and without a store. Its size, efficiency and working temperatures are examples. Snow still needs to specify the actual store.</p>${table(['Scenario','Discharged to farm (kWh)','Conversion loss (kWh)','Backup (kWh)','Unmet (kWh)'],
      [['Without storage',s.without],['With assumed store',s.withStore],['Below charging temperature',s.belowChargingTemperature]].map(([label,row])=>
        [label,...['deliveredFromStoreKWh','conversionLossKWh','backupKWh','unmetKWh'].map(k=>value(row.totals[k]))]))}</section>`);
  }
  if(Object.hasOwn(report,'fieldDiagnostics')){
    const d=report.fieldDiagnostics;
    requireThat(object(d)&&d.scope==='READ_ONLY_SYNTHETIC_XS_DIAGNOSTICS'&&d.physicalWrites===0&&d.fieldDiagnosisCertified===false&&
      d.source?.article==='field-faults'&&array(d.rows,32)&&d.rows.every(r=>object(r)&&time(r.row)&&text(r.symptom)&&text(r.result)&&array(r.hypotheses,32)),'FIELD_DIAGNOSTICS');
    sections.push(`<section><h2>Branch circuit observations</h2><p>Each row compares a symptom in the manual with the test readings. Missing or mixed readings can leave several possible causes.</p>
    ${table(['Manual row','Observed symptom','Fixture finding','Candidate causes assessed'],d.rows.map(r=>[value(r.row),escape(r.symptom),escape(r.result),value(r.hypotheses.length)]))}</section>`);
  }
  if(Object.hasOwn(report,'xsServiceExercise')){
    const xs=report.xsServiceExercise;
    requireThat(verifiedFixture(xs,'PUBLIC_EDITOR_SIMULATION_ONLY')&&quantity(xs.jobStartDeltaKW)&&quantity(xs.minuteMeanKW)&&
      quantity(xs.editorMinuteMeanKW)&&number(xs.hottestCapturedExhaustC)&&xs.fieldGridFlicker===null,'XS_SERVICE');
    sections.push(`<section><h2>XS load and exhaust</h2><p>The test ran a saved version of Snow’s public simulator and checked the power and temperature it reported.</p>
    ${table(['Measurement','Readback'],[['Job start, PM-01 increase',value(xs.jobStartDeltaKW)+' kW'],
      ['Synchronized workload, minute mean',value(xs.minuteMeanKW)+' kW'],['Highest captured exhaust temperature',value(xs.hottestCapturedExhaustC)+' °C']])}</section>`);
  }
  if(Object.hasOwn(report,'electricalStudy')){
    const e=report.electricalStudy,t=e?.largeTransformer;
    requireThat(object(e)&&e.schema==='snow.electrical-study/1'&&e.mode==='SIMULATION_ONLY'&&e.physicalWrites===0&&e.fieldAccepted===false&&
      [e.gridCases,e.faultCases,e.overloadCases].every(time)&&quantity(t?.loadPercent)&&t.fieldSetpoint===null&&
      [t.priorities?.manual,t.priorities?.editor].every(v=>v===null||[1,2,3].includes(v)),'ELECTRICAL_STUDY');
    const priority=v=>v===null?'No warning':'P'+v;
    sections.push(`<section><h2>Grid and transformer comparison</h2><p>The public reference replay covered ${value(e.gridCases)} grid, ${value(e.faultCases)} fault and ${value(e.overloadCases)} overload cases.</p>
    ${table(['Scenario','Facility load (%)','Manual','Editor'],[['Large transformer',value(t.loadPercent.toFixed(2)),priority(t.priorities.manual),priority(t.priorities.editor)]])}
    <p>The approved site warning setting is unknown.</p></section>`);
  }
  return sections.join('\n');
}
// Keep the report's check IDs and field limits. Explain the question each check answers.
const reviewQuestions = {
  T01: 'What can the control room see on fibre, on mobile data and while the pod is offline?',
  T02: 'Can the pod read each kind of instrument and show when a reading is missing?',
  T03: 'Does each device have its own key? What happens when its key is changed or taken away?',
  T04: 'Which alarm comes first, and what should the operator look at?',
  T05: 'When grid power fails and returns, who owns each job and when can it start again?',
  T06: 'After one power feed fails, did each XS server confirm its power limit in time?',
  T07: 'Which meter and settings produced each power or heat reading?',
  T08: 'Can the pod stay safe during local ash even if news from other sites is late?',
  T09: 'What can the pod do alone, and what is it allowed to send or run after it reconnects?'
};

function deviceMessagePanel(telemetry){
  if(!telemetry||!Object.hasOwn(telemetry,'nocReadings'))return '';
  const scenarios={ok:'SIMULATED',stale:'STALE',missing:'UNAVAILABLE',invalid:'INVALID'};
  const seen=new Set(),messages=new Set(),rows=telemetry.nocReadings;
  requireThat(array(rows,12)&&rows.length===12,'DEVICE_DELIVERY');
  for(const entry of rows){
    const r=entry?.reading,scenario=entry?.scenario;
    const original=telemetry.modes?.[scenario]?.[r?.quantity];
    try{checkInstrumentReading(r,'XS-01');}catch{throw Error('VIEWER_DEVICE_DELIVERY_ROW');}
    requireThat(object(original)&&Object.hasOwn(scenarios,scenario)&&r.quality===scenarios[scenario]&&
      Object.entries(r).every(([field,v])=>original[field]===v)&&Number.isSafeInteger(entry.sequence)&&entry.sequence>0&&
      !messages.has(entry.sequence)&&!seen.has(scenario+'/'+r.protocol),'DEVICE_DELIVERY_ROW');
    messages.add(entry.sequence);seen.add(scenario+'/'+r.protocol);
  }
  return `<section><h2>Which device readings reached the control room?</h2><p>The local controller sent a reading from the electricity meter, the power strip and the server. The control room also saved what happened when each reading was late, missing or invalid. Each message number points to its own saved record.</p>
<details id="device-delivery"><summary>See the ${rows.length} device messages</summary>${table(['Device','Link','Test case','Value received','Quality','Message number'],rows.map(({scenario,sequence,reading:r})=>[
  escape(r.deviceId),escape(r.protocol),escape(scenario),r.value===null?'Unknown':typeof r.value==='boolean'?(r.value?'Healthy':'Fault'):value(r.value)+' '+escape(r.unit),escape(r.quality),value(sequence)]))}</details></section>`;
}

function gridReceiptPanel(power){
  if(!power||!Object.hasOwn(power,'gridOnly'))return '';
  const run=power.gridOnly;
  const stages=[['grid-loss','Grid power fails'],['ups-119','119 s on backup'],['ups-120','120 s on backup'],
    ['ups-479','479 s on backup'],['network-off-480','480 s, local network stops'],['stale-after-cutoff','Later, with no new message'],
    ['grid-return','Grid power returns'],['stable-119','119 s after return'],['first-server','First server starts'],
    ['second-server','Second server starts'],['all-servers','All XS servers running']];
  requireThat(object(run)&&run.pod==='XS-01'&&run.restoredFromDisk===true&&array(run.rows,stages.length)&&run.rows.length===stages.length,'GRID_RECEIPTS');
  for(const [index,row] of run.rows.entries()){
    const prior=run.rows[index-1];
    requireThat(object(row)&&row.step===stages[index][0]&&time(row.at)&&time(row.observedAt)&&row.observedAt<=row.at&&
      Number.isSafeInteger(row.sequence)&&row.sequence>0&&typeof row.acknowledged==='boolean'&&text(row.quality)&&text(row.path)&&
      typeof row.gridAvailable==='boolean'&&typeof row.management==='boolean'&&Number.isInteger(row.running)&&row.running>=0&&row.running<=9&&
      Number.isSafeInteger(row.ageMs)&&row.ageMs>=0&&array(row.alarms,64)&&array(row.jobs,128)&&array(row.reservations,16)&&
      row.alarms.every(a=>object(a)&&text(a.id)&&[1,2,3].includes(a.priority))&&
      row.jobs.every(j=>object(j)&&text(j.id)&&text(j.owner)&&(j.server===null||Number.isInteger(j.server)))&&
      row.reservations.every(r=>object(r)&&text(r.pod)&&strings(r.jobs)),'GRID_RECEIPT_ROW');
    const offline=['network-off-480','stale-after-cutoff'].includes(row.step);
    requireThat(row.acknowledged===!offline&&row.path==='FIBRE'&&(!row.acknowledged||row.observedAt===row.at&&row.quality==='FIXTURE')&&
      (row.step!=='stale-after-cutoff'||row.quality==='STALE_OBSERVATION'),'GRID_RECEIPT_STATUS');
    if(prior)requireThat(row.at>prior.at&&(row.acknowledged?row.sequence>prior.sequence:
      row.sequence===prior.sequence&&row.observedAt===prior.observedAt&&row.ageMs>prior.ageMs&&
      ['gridAvailable','management','running','alarms','jobs'].every(key=>JSON.stringify(row[key])===JSON.stringify(prior[key]))),'GRID_RECEIPT_TIME');
  }
  const lastPowered=run.rows[3],cutoff=run.rows[4],restored=run.rows[6],replayed=run.replayedCutoff;
  requireThat(object(replayed)&&replayed.observedAt===cutoff.at&&replayed.receivedBy===restored.at&&
    Number.isSafeInteger(replayed.sequence)&&lastPowered.sequence<replayed.sequence&&replayed.sequence<restored.sequence&&
    replayed.management===false&&replayed.running===0,'GRID_REPLAY');
  const restart=run.recoveryReadbacks;
  requireThat(array(restart,9)&&restart.length===9&&restart.every((r,i)=>object(r)&&r.running===i+1&&
    r.observedAt===restored.at+120+i*30&&Number.isSafeInteger(r.sequence)&&r.sequence>(i?restart[i-1].sequence:restored.sequence)),
    'GRID_SERVER_RESTART');
  for(const row of run.rows.slice(8)){
    const receipt=restart[row.running-1];
    requireThat(receipt&&receipt.observedAt===row.observedAt&&receipt.sequence===row.sequence,'GRID_SERVER_RESTART');
  }
  return `<section><h2>Grid power loss and return at the control room</h2><p>Only the grid supply fails in this XS test. While backup power lasts, the control room keeps receiving signed reports. Compare the pod’s test clock with the last reading the control room received. When backup power runs out, the old reading stays on screen and gets older.</p>
<details id="grid-receipts"><summary>Follow the ${run.rows.length} stages</summary>
${table(['Step','Pod clock','Last reading at the control room','New receipt?','Last message number','Quality / age','Last reported network route','Grid / management power','Servers running','Reported alarms'],run.rows.map((r,i)=>[
  escape(stages[i][1]),seconds(r.at),seconds(r.observedAt),r.acknowledged?'Yes':'No',value(r.sequence),escape(r.quality)+' / '+value(r.ageMs)+' ms',escape(r.path),
  (r.gridAvailable?'On':'Off')+' / '+(r.management?'On':'Off'),value(r.running),escape(r.alarms.map(a=>'P'+a.priority+' '+a.id).join(', ')||'None')]))}
<p>After its own restart, the control room read the same last message from disk. Only after grid power came back did it get message ${value(replayed.sequence)} showing the pod’s network had stopped at ${seconds(replayed.observedAt)}. That older message arrived by ${seconds(replayed.receivedBy)}.</p>
<h3>One receipt for each server start</h3><div id="server-restart-receipts">${table(['Servers running','Time since grid power returned','Reported time','Message number'],restart.map(r=>[
  value(r.running),seconds(r.observedAt-restored.at),seconds(r.observedAt),value(r.sequence)]))}</div>
${table(['Step','Jobs in the pod’s last report','Where the control room reserved each job'],run.rows.map((r,i)=>[
  escape(stages[i][1]),escape(r.jobs.map(j=>j.id+' '+j.owner+(j.server===null?'':' on server '+j.server)).join(', ')||'None'),
  r.reservations.map(site=>escape(site.pod+' · '+(site.jobs.join(', ')||'none'))).join('<br>')]))}
</details></section>`;
}

function reviewFindings(checks){
  const evidence=id=>checks.get(id)?.evidence??{};
  const wan=evidence('wan'),telemetry=evidence('telemetry'),meters=evidence('meters'),power=evidence('power');
  const identity=evidence('identity'),large=evidence('p40'),ash=evidence('advisory'),jobs=evidence('ownership');
  const findings={};
  if(wan.cellular?.acknowledged&&wan.cellular.path==='4G'&&time(wan.offline?.queued)&&time(wan.finalCursor)&&time(wan.finalHead)){
    findings.T01=`Mobile data carried ${wan.cellular.records} reports in one message. With both links down, ${wan.offline.queued} waited and the control room marked its view ${wan.offline.quality}. After restart it received message ${wan.finalCursor} of ${wan.finalHead}.`;
  }
  if(telemetry.modes){
    const names={pm01Power:'XS electricity meter (Modbus)',pduPhaseA:'XS power strip (SNMP)',bmcHealth:'XS server health (Redfish)'};
    const readings=Object.entries(names).map(([id,name])=>{
      const sample=telemetry.modes.ok?.[id];
      if(!sample?.usable)return `${name}: unavailable`;
      return `${name}: ${typeof sample.value==='boolean'?(sample.value?'healthy':'fault'):sample.value+' '+sample.unit}`;
    });
    findings.T02=readings.join('. ')+'. The meter table below includes the 40 ft pod’s farm heat readings.';
    if(Object.hasOwn(telemetry,'nocReadings'))findings.T02+=' Open the device messages below to see what the control room received.';
  }
  if([identity,large].every(e=>array(e.devices,64)&&time(e.revokedAfterRestart))){
    const devices=(e,label)=>{
      const changed=e.devices.filter(d=>d?.currentKeyAccepted===true&&d?.oldKeyRejected===true).length;
      return `${label}: ${changed}/${e.devices.length} devices had a working new key and a rejected old key. After restart, ${e.revokedAfterRestart} removed keys were still blocked.`;
    };
    findings.T03=devices(identity,'XS')+' '+devices(large,'40 ft')+' The devices are the router, switch and management computer in each server.';
  }
  const delivered=evidence('alarms').nocDelivery;
  if(delivered)findings.T04=`The control room received an alarm and a later clear message for ${delivered.rows.length} test cases. Open “Which alarms reached the control room?” for each result.`;
  const xs=power.xs;
  if(xs&&[xs.lossAt,xs.networkOffAt,xs.returnAt,xs.firstServerAt,xs.secondServerAt].every(time)){
    findings.T05=`The XS lost power at ${xs.lossAt} s. Its network stopped at ${xs.networkOffAt} s. Power returned at ${xs.returnAt} s. The first two servers restarted at ${xs.firstServerAt} s and ${xs.secondServerAt} s.`;
  }
  if(power.gridOnly&&findings.T05)findings.T05+=' Open “Grid power loss and return at the control room” to see which messages reached it.';
  if(array(evidence('cap').wireCaps,128))findings.T06='Open “XS server cap readbacks”. Compare the number of servers that accepted a request with the number that confirmed it. Rows marked HOLD need further checks.';
  if(Object.hasOwn(meters,'wireHeat')){
    requireThat(array(meters.wireHeat,256)&&meters.wireHeat.length>0&&meters.wireHeat.every(b=>
      b?.device==='HM-FARM'&&b.gateway==='PCP-01'&&digest(b.configHash)&&array(b.rows,32)&&b.rows.length===Object.keys(HEAT).length&&
      new Set(b.rows.map(r=>r?.quantity)).size===b.rows.length&&b.rows.every(r=>
        r?.id==='HM-FARM'&&r.podId===b.pod&&r.protocol==='modbus'&&r.transport==='REAL_LOOPBACK_SOCKET'&&r.usable===true&&
        meters.rows.some(m=>m.id===r.id&&m.configHash===b.configHash&&m.configVersion===b.configVersion&&m.quantity===r.quantity&&
          m.unit===r.unit&&m.value===r.value&&m.observedAt===r.observedAtMs/1000))),'HEAT_DELIVERY');
    const count=meters.wireHeat.reduce((total,b)=>total+b.rows.length,0);
    findings.T07=`The farm heat meter sent ${count} readings through the PCP-01 test device over Modbus. Each matches a saved control-room reading. Open the meter table to see the values and the settings in use at the time.`;
  }
  if(array(ash.shared,128)&&ash.shared.every(s=>text(s?.site)&&typeof s.local?.ash==='boolean'&&array(s.warnings,64))){
    findings.T08=ash.shared.map(s=>`${s.site}: local ash ${s.local.ash?'detected':'clear'}, ${s.warnings.length} regional warning${s.warnings.length===1?'':'s'}.`).join(' ');
  }
  if(array(jobs.finalReservations,128)&&jobs.finalReservations.every(r=>text(r?.pod)&&strings(r.jobs))){
    findings.T09='After the transfer, each pod owned these jobs. '+jobs.finalReservations.map(r=>`${r.pod}: ${r.jobs.join(', ')||'none'}.`).join(' ');
  }
  return findings;
}

function renderReport(report){
  const encoded=JSON.stringify(report);requireThat(Buffer.byteLength(encoded??'')<=MAX_BYTES,'SIZE');
  const {checks,sensor,reporting,meters,intrusion,deliveryRows}=validateReport(report);
  const findings=reviewFindings(checks);
  const edition=report.implementationRelease?'V'+report.implementationRelease:'Report schema '+report.version;
  const sha=createHash('sha256').update(encoded).digest('hex');
  const events=['raised','cleared','information'].flatMap(k=>reporting[k].events).sort((a,b)=>a.at-b.at);
  const configs=new Map();
  for(const s of sensor.readings)if(s.captureConfiguration)configs.set(s.captureConfiguration.hash,s.captureConfiguration);
  for(const m of meters.rows)configs.set(m.configuration.hash,m.configuration);
  const css=`:root{color-scheme:light;--ink:#172b3a;--muted:#526773;--line:#d5e0e5;--paper:#f1f5f7;--blue:#16689c;--amber:#9a5c00;--red:#a12c32}*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:15px/1.55 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}main{max-width:1240px;margin:auto;padding:40px 32px 80px}header{border-top:5px solid var(--blue);padding:26px 0 20px}.eyebrow{font-size:12px;letter-spacing:.15em;font-weight:750;color:var(--blue)}h1{font-size:42px;line-height:1.12;margin:12px 0}h2{font-size:27px;margin:0 0 10px}h3{font-size:18px;margin:0}p{margin:10px 0;overflow-wrap:anywhere}section{margin-top:42px}.lead{max-width:850px;font-size:18px}.notice{border-left:4px solid #bd790b;background:#fff2d6;padding:14px 18px;margin:20px 0}.stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin:22px 0}.stat,.panel{background:#fff;border:1px solid var(--line);border-radius:8px;padding:20px}.stat strong{font-size:31px;display:block}.stat span,.muted{color:var(--muted)}.columns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}.panel{min-width:0;overflow-wrap:anywhere;margin:16px 0}.panel-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:14px}.status{border:1px solid currentColor;border-radius:20px;padding:3px 11px;font-size:12px;font-weight:750;white-space:nowrap}.fault{color:var(--red);background:#fff0f1}.degraded,.unknown{color:var(--amber);background:#fff6e6}.normal{color:#315d50;background:#eff8f2}.table-scroll{overflow:auto}table{border-collapse:collapse;width:100%;margin:16px 0;font-size:13px;text-align:left}th{background:#edf3f6;color:#314c5b;font-size:12px}th,td{padding:10px 12px;border-bottom:1px solid var(--line);vertical-align:top}tbody tr:nth-child(even){background:#f8fafb}td{overflow-wrap:anywhere}.priority{display:inline-flex;align-items:center;gap:7px;min-width:145px;font-weight:650}.priority svg{width:26px;height:26px;flex-shrink:0;fill:#647581}.priority-1 svg{fill:var(--red)}.priority-2 svg{fill:#b87200}.priority svg text{font:bold 18px system-ui;fill:white}.hash{font-size:11px;word-break:break-all}code,pre{font-family:ui-monospace,SFMono-Regular,Consolas,monospace}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f6f8fa;border:1px solid var(--line);padding:15px;font-size:12px}.power-plot{display:block;width:100%;margin:15px 0;background:#f8fafb}.power-line{fill:none;stroke:var(--blue);stroke-width:3}.axis{fill:none;stroke:#8da2af;stroke-width:1}.gap-hatch{stroke:#b7c3ca;stroke-width:2}.power-plot text{fill:var(--muted);font:11px system-ui}ul{padding-left:22px}li{margin:7px 0}footer{margin-top:45px;padding-top:20px;border-top:1px solid var(--line);font-size:12px;color:var(--muted)}@media(max-width:800px){main{padding:22px 16px 45px}h1{font-size:34px}.columns{grid-template-columns:minmax(0,1fr)}.stats{gap:8px}.stat{padding:12px}.stat strong{font-size:26px}.panel{padding:14px}.panel-heading{flex-wrap:wrap}}@media print{body{background:white}main{max-width:none;padding:0}section{break-inside:avoid-page}.panel{break-inside:avoid}.table-scroll{overflow:visible}th,td{padding:6px}h1{font-size:30px}}`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'none'; connect-src 'none'; base-uri 'none'; form-action 'none'"><title>Snow Nexus ${escape(edition)} — executed review report</title><style>${css}</style></head>
<body><main><header><div class="eyebrow">SNOW NEXUS / ${escape(edition)}</div><h1>Engineering test results</h1><p class="lead">Start with the nine questions below. Then look at the alarm history, meter readings and job results from the same run. The report starts with one air-cooled XS pod and one control room (NOC), then adds the 40 ft liquid-cooled pod.</p><div class="notice"><strong>Verified in simulation.</strong> The measurements on this page come from a saved software test. A separate Kubernetes test runs the pods and control room on a test cluster. The site team still needs to test the installed equipment. Opening this report displays the saved results.</div><div class="stats"><div class="stat"><strong>${checks.size}</strong><span>Checks in this run</span></div><div class="stat"><strong>${report.requirements.length}</strong><span>Questions from Tim’s brief</span></div><div class="stat"><strong>0</strong><span>Physical devices operated</span></div></div></header>
<section><h2>Tim’s nine requirements</h2><p>Read each question, its test result and the work that still needs a site visit or another test.</p>${table(['Check and question','Test result','What still needs to be checked'],report.requirements.map(q=>[
  `<strong>${escape(q.id)} · ${escape(q.title)}</strong><br>${escape(reviewQuestions[q.id])}<br><span class="muted">Checks in the data file: ${escape(q.checks.join(', '))}</span>`,
  'Verified in simulation'+(findings[q.id]?'<br>'+escape(findings[q.id]):'')+'<br><span class="muted">Hardware: still open'+(q.id==='T09'?'<br>Cluster exercise: outside this local run':'')+'</span>',list(q.remaining)]))}</section>
${deviceMessagePanel(checks.get('telemetry')?.evidence)}
${gridReceiptPanel(checks.get('power')?.evidence)}
<section><h2>Alarm state and lifecycle</h2><p>Read the four examples by time. Each alarm has a number, a shape and a label. Even when a reading returns to normal, the pod can keep jobs on hold until someone checks it.</p><div class="columns">${alarmPanel(reporting.raised.header,'Raised example')}${alarmPanel(reporting.cleared.header,'Cleared example')}${alarmPanel(reporting.information.header,'Information example')}${alarmPanel(reporting.unknownHeader,'Latest supplied alarm view')}</div>
${table(['Fixture time','Transition','Alarm','Priority','Evidence basis'],events.map(e=>[
  seconds(e.at),escape(e.kind),escape(e.id),e.kind==='CLEARED'?priority(null,true):priority(e.priorityAfter??e.priorityBefore),escape(e.basis)]))}
<details id="alarm-guide"><summary>Operator guide to all 42 published alarm rows</summary>
<p>P1 means act now. Review P2 today. P3 is for information. The notes explain what to check on screen. Only trained staff can act on the equipment using the site’s procedure.</p>
${table(['Priority','Alarm','Operator guidance','Manual reference'],publishedAlarmGuide().map(g=>[priority(g.priority),escape(g.id),escape(g.guidance),escape(g.manualRow)]))}</details></section>
${deliveryRows?`<section><h2>Which alarms reached the control room?</h2><p>In a separate local test, the control room received each of the 42 published alarms and the extra 40 ft cooling alarm (IRC). It received a later message when each alarm cleared. Each pod numbers its own messages. Times below are seconds on this test’s clock.</p>
<details id="alarm-delivery"><summary>See the messages for all ${deliveryRows.length} alarms</summary>
${table(['Alarm','Pod','Priority','Raised at','Cleared at','Message when raised','Message when cleared'],deliveryRows.map(row=>[
  escape(row.id),escape(row.pod),priority(row.priority),seconds(row.raisedAt),seconds(row.clearAt),value(row.raisedSequence),value(row.clearedSequence)]))}</details></section>`:''}
${intrusion?`<section><h2>Independent intrusion reporting — W35</h2><p>This test uses its own clock. The intrusion alarm sends a copy to the control room and another to the pod controller. Each confirms its own copy. A site test must check whether the two network routes are physically separate.</p>
${table(['Executed condition','Observed result'],[
  ['BMS reporting path unavailable','The control room received the intrusion alarm on its own route.'],
  ['Direct NOC path unavailable','The pod controller received the alarm and marked it P1. It kept the jobs on hold after the next clear reading.'],
  ['Both reporting paths unavailable','Each route kept its own waiting messages. After restart, both resumed from their last confirmed message.'],
  ['Older clear capture delivered before a newer alarm','While messages were still waiting, the current alarm state stayed unknown.'],
  ['Stale capture or receiver clock rollback','The alarm state stayed unknown even after the old message arrived.'],
  ['Final acknowledged positions',escape('NOC_DIRECT '+intrusion.finalCursors.NOC_DIRECT+'; BMS_LOCAL '+intrusion.finalCursors.BMS_LOCAL)],
  ['Panel controls','This reporting test sent no arming, disarming, reset or other equipment command.']])}
${paragraph(intrusion.scope)}<p class="muted">${escape(intrusion.remaining)}</p></section>`:''}
<section><h2>Fourteen XS sensor tags</h2><p>Read across each sensor row to see its value, when the pod took it and when the message arrived. Times are seconds on the simulation clock. The table keeps the original readings.</p>
<div class="notice"><strong>Later stale check: ${sensor.staleUnknownTags.length} unknown tags.</strong> ${escape(sensor.staleUnknownTags.join(', '))}. This record gives no time for the later check. P1 alarms at the same time: ${escape(sensor.simultaneousP1.join(', '))}; the pod stays on hold after the readings return to normal.</div>
${table(['Tag and role','Captured value','Capture / snapshot quality','Captured / received','Age in captured view','Capture configuration'],sensor.readings.map(s=>[
  `<strong>${escape(s.tag)}</strong><br>${escape(s.label)}`,value(s.value)+' '+escape(s.unit),escape(s.captureQuality)+' / '+escape(s.quality)+(s.known?'':' · unknown'),
  seconds(s.observedAt)+' / '+seconds(s.receivedAt),seconds(s.ageS),s.captureConfiguration?escape('v'+s.captureConfiguration.version)+'<br>'+hash(s.captureConfiguration.hash):'Not supplied']))}
<p class="muted">${escape(sensor.policy.provenance)}. Freshness limit: ${seconds(sensor.policy.maxAgeS)}. These are the display units for the demo. Site staff still need to check each instrument’s address, scale and accuracy.</p></section>
<section><h2>Electrical and heat meter captures</h2><p>kW tells you how fast the site is using power. kWh is the energy used over time. HM-FARM is the 40 ft pod’s farm heat meter. Its readings come through PCP-01. The XS sends warm air to the farm.</p>
${table(['Device / profile','Quantity / sample','Value','Captured time','Source / quality','Capture configuration'],meters.rows.map(m=>[
  escape(m.id)+' / '+escape(m.profile),escape(m.quantity+(m.channel?' · '+m.channel:''))+'<br>'+escape(m.sampleId),value(m.value)+' '+escape(m.unit),seconds(m.observedAt),
  escape(m.source)+'<br>'+escape(m.quality),escape('v'+m.configVersion)+'<br>'+hash(m.configHash)]))}
${table(['Meter / site','Capture interval','Counter delta','Allocation'],meters.intervals.map(i=>[
  escape(i.id)+' / '+escape(i.pod),seconds(i.from)+' → '+seconds(i.to),value(i.delta)+' '+escape(i.unit),escape(i.allocation)]))}
<p class="muted">If the settings changed between two meter readings, the report shows the whole change in the counter. It cannot say how much belonged to each setting. These rows give the reading time only.</p></section>
<section><h2>Historical accounting windows</h2><p>Blue shows site power at meter PM-01. Stripes show gaps. Compare the complete time range with the one that has gaps.</p>
${windowPanel(reporting.facility,'Complete historical window','complete')}${windowPanel(reporting.incomplete,'Long window with gaps','gaps')}
<article class="panel"><h3>PUE — ${reporting.pue.value===null?'unavailable':escape(reporting.pue.value)}</h3><p>${reporting.pue.value===null?escape(reporting.pue.reason):'Facility electrical energy divided by independently supplied IT and network energy over the same complete window.'}</p><p class="muted">PUE compares total electric energy with the energy used by computers and network equipment over the same period. A missing reading for either side leaves the ratio unknown. This test uses a minimum computer load of ${escape(reporting.pue.minimumItKW)} kW (${escape(reporting.pue.policy)}).</p></article></section>
<section><h2>Captured configuration definitions</h2><p>Each reading keeps the settings used when it was taken. The hash is a fingerprint for those settings. Match it to a sensor or meter row above.</p>${[...configs.values()].map(c=>`<article class="panel"><h3>${escape(c.profile)} · version ${c.version} · ${escape(c.revision)}</h3><pre>${escape(JSON.stringify(c,null,2))}</pre></article>`).join('')}</section>
${exercisePanels(report,checks)}
<section><h2>Execution and evidence boundaries</h2>${table(['Phase','Active pods','Logical NOC count'],report.phases.map(p=>[escape(p.title),escape(p.activePods.join(', ')),escape(p.nocCount)]))}
${table(['Executed check','Result'],report.checks.map(c=>[escape(c.id)+' · '+escape(c.title),'Verified in simulation']))}
<div class="columns"><article class="panel"><h3>Actual local software operations</h3>${list(report.scope.real)}</article><article class="panel"><h3>Simulated inputs and timing</h3>${list(report.scope.simulated)}</article></div>
<h3>Assumptions used in this run</h3>${list(report.scope.assumptions)}<h3>What still needs to be checked</h3>${list(report.sourceGaps)}
<p>The report checks the shape of the data and displays text safely. The browser tests check the layout separately. Operators still need to try the screens, including with assistive tools. This file works offline and has no equipment controls.</p></section>
<footer>Source: supplied demonstration JSON, schema ${escape(report.version)}. Parsed-object SHA-256: ${hash(sha)}. All times shown above belong to the saved test run.</footer></main></body></html>\n`;
}
function main(args=process.argv.slice(2)){
  requireThat(args.length===2,'USAGE: node runtime/snow-v6/report-viewer.js input-demo.json new-output.html');
  const input=path.resolve(args[0]),output=path.resolve(args[1]),stat=fs.statSync(input);
  requireThat(input!==output&&stat.isFile()&&stat.size<=MAX_BYTES,'FILE');
  const html=renderReport(JSON.parse(fs.readFileSync(input,'utf8')));
  fs.writeFileSync(output,html,{encoding:'utf8',flag:'wx',mode:0o600});
  console.log('Rendered static simulation report: '+output);
}
if(require.main===module)try{main();}catch(e){console.error(e.message);process.exitCode=1;}
module.exports={renderReport,validateReport,escape,MAX_BYTES};
