'use strict';
const {compareAlarmRows,referenceLabel,operatorGuidance,publishedAlarmGuide}=require('./alarm-order');

// Static presentation of review-demo JSON. No server, browser script, network
// request, device operation or reset is part of this module.
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const {TAGS}=require('./manual-sensors');
const {PRIORITIES,alarmHeader:deriveAlarmHeader,pue:derivePue}=require('./reporting');
const {descriptor,validValue}=require('./meter-schema');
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
  return {checks,sensor,reporting,meters,intrusion};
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
    <p class="muted">${escape(h.pod)} · supplied fixture snapshot at ${seconds(h.at)} · observation quality ${escape(h.observationQuality)} · ${h.uncertain?'uncertain evidence':'known evidence in this snapshot'} · protective hold ${h.protectiveHold?'present':'absent'}</p>
    <p>Alarm counts: P1 ${h.counts.P1}, P2 ${h.counts.P2}, P3 ${h.counts.P3}.</p>
    ${table(['Priority','Alarm','Evidence basis','Operator guidance','Manual reference'],[...h.alarms].sort(compareAlarmRows).map(a=>[priority(a.priority),escape(a.id),escape(a.basis),escape(operatorGuidance(a.id)??'See the referenced article.'),escape(referenceLabel(a.id))]),'No active alarms in this supplied snapshot')}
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
    ['Time-weighted full-window mean',value(w.meanKW)+' kW'],['Full-window energy',value(w.energyKWh)+' '+escape(w.energyUnit)],
    ['Energy in covered intervals only',value(w.partialEnergyKWh)+' '+escape(w.energyUnit)],
    ['Covered / total duration',seconds(w.coveredSeconds)+' / '+seconds(w.spanSeconds)],
    ['Window-end value — historical, not live',value(w.windowEndKW)+' kW at '+seconds(w.evaluatedAt)],
    ['Window-end quality',escape(w.windowEndQuality)]])}
  ${w.gaps.length?table(['Missing interval','Reason','Configuration'],w.gaps.map(g=>[
    seconds(g.from)+' → '+seconds(g.to),escape(g.reason),g.configVersion==null?'Unknown':escape('v'+g.configVersion)])):paragraph('No gap occurs inside this historical window.')}
  ${table(['Configuration window','Version','Full configuration hash'],w.configurationWindows.map(c=>[
    seconds(c.from)+' → '+seconds(c.to),escape(c.version),hash(c.hash)]))}
  <p class="muted">${escape(w.policy.interpolation)}; maximum hold ${seconds(w.policy.maxHoldS)}. ${escape(w.policy.basis)}. A plotted segment is a declared interpolation of fixture evidence; it is not an extra measured sample.</p></article>`;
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
    sections.push(`<section><h2>Farm heat and local plant observations</h2><p>Generated thermal readbacks. Loss of farm circulation changes the useful heat and backup balance.</p>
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
    <p>Commissioning remains open. This record grants no authority to energise or reset equipment.</p></section>`);
  }
  const cap=checks.get('cap')?.evidence;
  if(cap&&Object.hasOwn(cap,'wireCaps')){
    requireThat(array(cap.wireCaps,128)&&cap.wireCaps.length>0&&cap.hardwareReadbackMeasured===false,'RACK_CAP_SCOPE');
    const rows=cap.wireCaps.map(r=>{
      requireThat(r?.profile==='XS'&&r.purpose==='LOOPBACK_REDFISH_SHAPED_EXERCISE'&&r.physicalWrites===0&&r.hardwareTimingMeasured===false&&
        time(r.deadlineSeconds)&&array(r.receipts,9)&&r.receipts.length===9&&['HOLD','CONFIRMED'].includes(r.status),'RACK_CAP_SCOPE');
      const ids=new Set();
      for(const row of r.receipts){
        requireThat(Number.isInteger(row.server)&&row.server>=1&&row.server<=9&&!ids.has(row.server)&&quantity(row.requestedW)&&
          ['CONFIRMED','UNCONFIRMED'].includes(row.status)&&typeof row.accepted==='boolean','RACK_CAP_RECEIPT');
        ids.add(row.server);
        requireThat(row.status==='CONFIRMED'?row.accepted&&row.appliedW===row.requestedW&&time(row.readAt)&&quantity(row.elapsedSocketMs):
          row.appliedW===null&&row.readAt===null&&row.elapsedSocketMs===null,'RACK_CAP_RECEIPT');
      }
      const confirmed=r.receipts.filter(row=>row.status==='CONFIRMED').length;
      requireThat((r.status==='CONFIRMED')===(confirmed===9)&&r.receipts.every(row=>row.requestedW===r.receipts[0].requestedW),'RACK_CAP_COUNTS');
      return [value(r.receipts[0].requestedW)+' W',value(r.receipts.filter(row=>row.accepted).length),value(confirmed)+' / 9',
        value(r.deadlineSeconds)+' simulated seconds',escape(r.status)];
    });
    sections.push(`<section><h2>XS server cap readbacks</h2><p>Each row records a loopback management-switch and server exercise. Acceptance requires a separate device readback.</p>
    ${table(['Requested per server','Requests accepted','Confirmed readbacks','Device deadline','Rack result'],rows)}
    <p>Hardware response time remains unmeasured.</p></section>`);
  }
  if(Object.hasOwn(report,'checkpointTransfer')){
    const c=report.checkpointTransfer;
    requireThat(object(c)&&c.scope==='SYNTHETIC_CPU_WORKER_THREADS'&&text(c.source)&&text(c.destination)&&c.source!==c.destination&&
      [c.sourceOperations,c.targetStartIteration,c.targetOperations,c.totalOperations,c.checkpointBytes,c.sourceReleaseSequence].every(time)&&
      c.sourceOperations===c.targetStartIteration&&c.sourceOperations+c.targetOperations===c.totalOperations&&
      c.checkpointBytes>0&&c.sourceReleaseSequence>0&&digest(c.checkpointSha256)&&digest(c.resumedDigest)&&
      c.resumedDigest===c.uninterruptedDigest&&c.prematureDestinationBlocked===true,'CHECKPOINT_PROOF');
    sections.push(`<section><h2>Portable CPU job</h2><p>${escape(c.source)} completed ${value(c.sourceOperations)} operations and saved ${value(c.checkpointBytes)} bytes. After the source release, ${escape(c.destination)} resumed at operation ${value(c.targetStartIteration)} and completed the remaining ${value(c.targetOperations)}. Both runs produced the same digest.</p><p>Result SHA-256 ${hash(c.resumedDigest)}</p></section>`);
  }
  if(Object.hasOwn(report,'hypotheticalStorage')){
    const s=report.hypotheticalStorage;
    requireThat(object(s)&&s.scope==='HYPOTHETICAL_SENSITIVITY_ONLY'&&s.assignedPod===null&&s.installedChemistry===null&&
      [s.without,s.withStore,s.belowChargingTemperature].every(v=>object(v?.totals)&&
        ['backupKWh','deliveredFromStoreKWh','conversionLossKWh','unmetKWh'].every(k=>quantity(v.totals[k])))&&
      s.missingDefinition?.status==='UNKNOWN'&&s.backupSavedKWh===s.without.totals.backupKWh-s.withStore.totals.backupKWh,'STORAGE_STUDY');
    sections.push(`<section><h2>Optional farm heat storage</h2><p>These scenarios use assumed storage parameters. No farm or chemistry is assigned.</p>${table(['Scenario','Discharged to farm (kWh)','Conversion loss (kWh)','Backup (kWh)','Unmet (kWh)'],
      [['Without storage',s.without],['With assumed store',s.withStore],['Below charging temperature',s.belowChargingTemperature]].map(([label,row])=>
        [label,...['deliveredFromStoreKWh','conversionLossKWh','backupKWh','unmetKWh'].map(k=>value(row.totals[k]))]))}</section>`);
  }
  if(Object.hasOwn(report,'fieldDiagnostics')){
    const d=report.fieldDiagnostics;
    requireThat(object(d)&&d.scope==='READ_ONLY_SYNTHETIC_XS_DIAGNOSTICS'&&d.physicalWrites===0&&d.fieldDiagnosisCertified===false&&
      d.source?.article==='field-faults'&&array(d.rows,32)&&d.rows.every(r=>object(r)&&time(r.row)&&text(r.symptom)&&text(r.result)&&array(r.hypotheses,32)),'FIELD_DIAGNOSTICS');
    sections.push(`<section><h2>Branch circuit observations</h2><p>Each source row compares the symptom with the synthetic measurements. An absent or ambiguous observation cannot establish a cause.</p>
    ${table(['Manual row','Observed symptom','Fixture finding','Candidate causes assessed'],d.rows.map(r=>[value(r.row),escape(r.symptom),escape(r.result),value(r.hypotheses.length)]))}</section>`);
  }
  if(Object.hasOwn(report,'xsServiceExercise')){
    const xs=report.xsServiceExercise;
    requireThat(verifiedFixture(xs,'PUBLIC_EDITOR_SIMULATION_ONLY')&&quantity(xs.jobStartDeltaKW)&&quantity(xs.minuteMeanKW)&&
      quantity(xs.editorMinuteMeanKW)&&number(xs.hottestCapturedExhaustC)&&xs.fieldGridFlicker===null,'XS_SERVICE');
    sections.push(`<section><h2>XS load and exhaust</h2><p>Published editor scenarios exercised through a pinned local replay.</p>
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
function renderReport(report){
  const encoded=JSON.stringify(report);requireThat(Buffer.byteLength(encoded??'')<=MAX_BYTES,'SIZE');
  const {checks,sensor,reporting,meters,intrusion}=validateReport(report);
  const edition=report.implementationRelease?'V'+report.implementationRelease:'Report schema '+report.version;
  const sha=createHash('sha256').update(encoded).digest('hex');
  const events=['raised','cleared','information'].flatMap(k=>reporting[k].events).sort((a,b)=>a.at-b.at);
  const configs=new Map();
  for(const s of sensor.readings)if(s.captureConfiguration)configs.set(s.captureConfiguration.hash,s.captureConfiguration);
  for(const m of meters.rows)configs.set(m.configuration.hash,m.configuration);
  const css=`:root{color-scheme:light;--ink:#172b3a;--muted:#526773;--line:#d5e0e5;--paper:#f1f5f7;--blue:#16689c;--amber:#9a5c00;--red:#a12c32}*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:15px/1.55 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}main{max-width:1240px;margin:auto;padding:40px 32px 80px}header{border-top:5px solid var(--blue);padding:26px 0 20px}.eyebrow{font-size:12px;letter-spacing:.15em;font-weight:750;color:var(--blue)}h1{font-size:42px;line-height:1.12;margin:12px 0}h2{font-size:27px;margin:0 0 10px}h3{font-size:18px;margin:0}p{margin:10px 0;overflow-wrap:anywhere}section{margin-top:42px}.lead{max-width:850px;font-size:18px}.notice{border-left:4px solid #bd790b;background:#fff2d6;padding:14px 18px;margin:20px 0}.stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin:22px 0}.stat,.panel{background:#fff;border:1px solid var(--line);border-radius:8px;padding:20px}.stat strong{font-size:31px;display:block}.stat span,.muted{color:var(--muted)}.columns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}.panel{min-width:0;overflow-wrap:anywhere;margin:16px 0}.panel-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:14px}.status{border:1px solid currentColor;border-radius:20px;padding:3px 11px;font-size:12px;font-weight:750;white-space:nowrap}.fault{color:var(--red);background:#fff0f1}.degraded,.unknown{color:var(--amber);background:#fff6e6}.normal{color:#315d50;background:#eff8f2}.table-scroll{overflow:auto}table{border-collapse:collapse;width:100%;margin:16px 0;font-size:13px;text-align:left}th{background:#edf3f6;color:#314c5b;font-size:12px}th,td{padding:10px 12px;border-bottom:1px solid var(--line);vertical-align:top}tbody tr:nth-child(even){background:#f8fafb}td{overflow-wrap:anywhere}.priority{display:inline-flex;align-items:center;gap:7px;min-width:145px;font-weight:650}.priority svg{width:26px;height:26px;flex-shrink:0;fill:#647581}.priority-1 svg{fill:var(--red)}.priority-2 svg{fill:#b87200}.priority svg text{font:bold 18px system-ui;fill:white}.hash{font-size:11px;word-break:break-all}code,pre{font-family:ui-monospace,SFMono-Regular,Consolas,monospace}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f6f8fa;border:1px solid var(--line);padding:15px;font-size:12px}.power-plot{display:block;width:100%;margin:15px 0;background:#f8fafb}.power-line{fill:none;stroke:var(--blue);stroke-width:3}.axis{fill:none;stroke:#8da2af;stroke-width:1}.gap-hatch{stroke:#b7c3ca;stroke-width:2}.power-plot text{fill:var(--muted);font:11px system-ui}ul{padding-left:22px}li{margin:7px 0}footer{margin-top:45px;padding-top:20px;border-top:1px solid var(--line);font-size:12px;color:var(--muted)}@media(max-width:800px){main{padding:22px 16px 45px}h1{font-size:34px}.columns{grid-template-columns:minmax(0,1fr)}.stats{gap:8px}.stat{padding:12px}.stat strong{font-size:26px}.panel{padding:14px}.panel-heading{flex-wrap:wrap}}@media print{body{background:white}main{max-width:none;padding:0}section{break-inside:avoid-page}.panel{break-inside:avoid}.table-scroll{overflow:visible}th,td{padding:6px}h1{font-size:30px}}`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'none'; connect-src 'none'; base-uri 'none'; form-action 'none'"><title>Snow Nexus ${escape(edition)} — executed review report</title><style>${css}</style></head>
<body><main><header><div class="eyebrow">SNOW NEXUS / ${escape(edition)}</div><h1>Executed review report</h1><p class="lead">A read-only presentation of the supplied demonstration JSON. Local software evidence is preserved alongside its simulation, source and field limits.</p><div class="notice"><strong>Verified in simulation.</strong> This local report covers simulation only. Kubernetes acceptance has separate evidence. Physical commissioning remains open. This is a historical artifact, not a live operational dashboard. The renderer does not independently replay or attest the supplied results.</div><div class="stats"><div class="stat"><strong>${checks.size}</strong><span>Executed checks in supplied report</span></div><div class="stat"><strong>${report.requirements.length}</strong><span>Individually tracked Tim checks</span></div><div class="stat"><strong>0</strong><span>Hardware or cluster acceptance claims</span></div></div></header>
<section><h2>Tim’s nine requirements</h2><p>Each simulation result retains its specific remaining evidence gate.</p>${table(['Check','Simulation result','Remaining evidence'],report.requirements.map(q=>[
  `<strong>${escape(q.id)} · ${escape(q.title)}</strong><br><span class="muted">Checks: ${escape(q.checks.join(', '))}</span>`,
  'Verified in simulation<br><span class="muted">Hardware: still open'+(q.id==='T09'?'<br>Cluster exercise: outside this local run':'')+'</span>',list(q.remaining)]))}</section>
<section><h2>Alarm state and lifecycle</h2><p>Priority uses a number, shape and text. Alarm clearance does not clear a protective latch. The three historical examples and later supplied state are explicitly separate snapshots.</p><div class="columns">${alarmPanel(reporting.raised.header,'Raised example')}${alarmPanel(reporting.cleared.header,'Cleared example')}${alarmPanel(reporting.information.header,'Information example')}${alarmPanel(reporting.unknownHeader,'Latest supplied alarm view')}</div>
${table(['Fixture time','Transition','Alarm','Priority','Evidence basis'],events.map(e=>[
  seconds(e.at),escape(e.kind),escape(e.id),e.kind==='CLEARED'?priority(null,true):priority(e.priorityAfter??e.priorityBefore),escape(e.basis)]))}
<details id="alarm-guide"><summary>Operator guide to all 42 published alarm rows</summary>
<p>P1 calls for immediate attention. Review P2 warnings the same day. P3 records information. These diagnostic summaries come from the public field-alarms manual. Physical intervention requires the applicable field procedure.</p>
${table(['Priority','Alarm','Operator guidance','Manual reference'],publishedAlarmGuide().map(g=>[priority(g.priority),escape(g.id),escape(g.guidance),escape(g.manualRow)]))}</details></section>
${intrusion?`<section><h2>Independent intrusion reporting — W35</h2><p>The IDS subsection has its own fixture clock. Two separate local recipients record delivery independently; this does not establish physical carrier diversity.</p>
${table(['Executed condition','Observed result'],[
  ['BMS reporting path unavailable','Direct NOC reporting still received the intrusion alarm.'],
  ['Direct NOC path unavailable','BMS still received the observation and derived P1; the local workload hold remained latched after a clear observation.'],
  ['Both reporting paths unavailable','Captures stayed queued for each recipient; restart preserved separate delivery positions.'],
  ['Older clear capture delivered before a newer alarm','Backlog remained unknown until the newer capture arrived.'],
  ['Stale capture or receiver clock rollback','The view remained unknown; a recent delivery did not create an all-clear.'],
  ['Final acknowledged positions',escape('NOC_DIRECT '+intrusion.finalCursors.NOC_DIRECT+'; BMS_LOCAL '+intrusion.finalCursors.BMS_LOCAL)],
  ['Panel controls','No set, unset, reset or physical operation.']])}
${paragraph(intrusion.scope)}<p class="muted">${escape(intrusion.remaining)}</p></section>`:''}
<section><h2>Fourteen XS sensor tags</h2><p>This table preserves the earlier captured sensor frame. Capture and reception times are simulated seconds. Later stale-check results below are not substituted for the historical values.</p>
<div class="notice"><strong>Later stale check: ${sensor.staleUnknownTags.length} unknown tags.</strong> ${escape(sensor.staleUnknownTags.join(', '))}. This sensor-check section does not supply a separate stale-check timestamp. Simultaneous P1 observations: ${escape(sensor.simultaneousP1.join(', '))}; fresh nominal readings do not clear the protective latch.</div>
${table(['Tag and role','Captured value','Capture / snapshot quality','Captured / received','Age in captured view','Capture configuration'],sensor.readings.map(s=>[
  `<strong>${escape(s.tag)}</strong><br>${escape(s.label)}`,value(s.value)+' '+escape(s.unit),escape(s.captureQuality)+' / '+escape(s.quality)+(s.known?'':' · unknown'),
  seconds(s.observedAt)+' / '+seconds(s.receivedAt),seconds(s.ageS),s.captureConfiguration?escape('v'+s.captureConfiguration.version)+'<br>'+hash(s.captureConfiguration.hash):'Not supplied']))}
<p class="muted">${escape(sensor.policy.provenance)}. Freshness limit: ${seconds(sensor.policy.maxAgeS)}. Canonical display units are fixture conventions; vendor addresses, scaling and calibration remain open.</p></section>
<section><h2>Electrical and heat meter captures</h2><p>Only quantities present in this report are displayed. Cumulative energy counters are not instantaneous power. The P40 HM-FARM rows retain their PCP-01 fixture provenance; they do not imply an XS water circuit.</p>
${table(['Device / profile','Quantity / sample','Value','Captured time','Source / quality','Capture configuration'],meters.rows.map(m=>[
  escape(m.id)+' / '+escape(m.profile),escape(m.quantity+(m.channel?' · '+m.channel:''))+'<br>'+escape(m.sampleId),value(m.value)+' '+escape(m.unit),seconds(m.observedAt),
  escape(m.source)+'<br>'+escape(m.quality),escape('v'+m.configVersion)+'<br>'+hash(m.configHash)]))}
${table(['Meter / site','Capture interval','Counter delta','Allocation'],meters.intervals.map(i=>[
  escape(i.id)+' / '+escape(i.pod),seconds(i.from)+' → '+seconds(i.to),value(i.delta)+' '+escape(i.unit),escape(i.allocation)]))}
<p class="muted">A counter interval spanning configurations is retained as a whole; no unmeasured split is invented. Arrival timestamps are not present in the displayed meter-value array and are not reconstructed here.</p></section>
<section><h2>Historical accounting windows</h2><p>Blue shows PM-01 facility power; hatching marks missing evidence. A value at the end of a historical window is not a present-time reading. No IT, cooling or heat-power series is fabricated.</p>
${windowPanel(reporting.facility,'Complete historical window','complete')}${windowPanel(reporting.incomplete,'Long window with gaps','gaps')}
<article class="panel"><h3>PUE — ${reporting.pue.value===null?'unavailable':escape(reporting.pue.value)}</h3><p>${reporting.pue.value===null?escape(reporting.pue.reason):'Facility electrical energy divided by independently supplied IT and network energy over the same complete window.'}</p><p class="muted">The supplied minimum IT load is ${escape(reporting.pue.minimumItKW)} kW and is explicitly ${escape(reporting.pue.policy)}; it is not a published Snow threshold.</p></article></section>
<section><h2>Captured configuration definitions</h2><p>These are the full definitions attached to the sensor and meter captures shown above. A hash binds the fixture definition; it does not certify installed hardware.</p>${[...configs.values()].map(c=>`<article class="panel"><h3>${escape(c.profile)} · version ${c.version} · ${escape(c.revision)}</h3><pre>${escape(JSON.stringify(c,null,2))}</pre></article>`).join('')}</section>
${exercisePanels(report,checks)}
<section><h2>Execution and evidence boundaries</h2>${table(['Phase','Active pods','Logical NOC count'],report.phases.map(p=>[escape(p.title),escape(p.activePods.join(', ')),escape(p.nocCount)]))}
${table(['Executed check','Result'],report.checks.map(c=>[escape(c.id)+' · '+escape(c.title),'Verified in simulation']))}
<div class="columns"><article class="panel"><h3>Actual local software operations</h3>${list(report.scope.real)}</article><article class="panel"><h3>Simulated inputs and timing</h3>${list(report.scope.simulated)}</article></div>
<h3>Declared assumptions</h3>${list(report.scope.assumptions)}<h3>Remaining source and acceptance gaps</h3>${list(report.sourceGaps)}
<p>Static rendering, schema and escaping checks do not establish browser layout, accessibility conformance or operator usability acceptance. Those acceptance checks remain open. This document contains no scripts, external assets, forms or operational controls.</p></section>
<footer>Source: supplied demonstration JSON, schema ${escape(report.version)}. Parsed-object SHA-256: ${hash(sha)}. No report-generation timestamp has been invented. All times shown above belong to the supplied fixture timeline.</footer></main></body></html>\n`;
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
