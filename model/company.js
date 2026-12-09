/* Independent company-wide simulation extension. No physical or tenant system I/O. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory(require("./snow-power"));else root.NexusCompany=factory(root.NexusSnowPower);})(typeof globalThis==="undefined"?this:globalThis,function companyModule(snowPower){
"use strict";
const EEA=new Set("AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO".split(" "));
const int=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
const label=x=>typeof x==="string"&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(x);
const copy=x=>JSON.parse(JSON.stringify(x));
const need=(c,m)=>{if(!c)throw Error(m);};
const catalog=[
["fish-route","fish","seasonal","Fleet route advisory","weather, sea, landings"],
["fish-sort","fish","weekly","Species and size grading","vessel video and checked labels"],
["fish-fillet","fish","weekly","Fillet defect review","plant imagery and inspections"],
["fish-pack","fish","overnight","Robot simulation","pack patterns and simulator traces"],
["fish-cold","fish","future","Cold-store traceability","pallet sensors; data readiness required"],
["fish-freight","fish","future","Shipment advisory","carrier records; data readiness required"],
["fish-salmon","fish","weekly","Salmon health observation review","pen-specific underwater footage and checked labels"],
["care-room","care","weekly","Assistive robot task simulation","synthetic room task traces"],
["care-intake","care","weekly","Food and fluid log review","authorized tray observations"],
["care-dose","care","weekly","Medicine check review","authorized synthetic check cases"],
["care-night","care","weekly","Bed exit alert review","pressure mat events"],
["care-note","care","weekly","Icelandic speech note drafts","authorized speech and verified notes"],
["care-stock","care","weekly","Inventory review","shelf counts"],
["mine-core","mine","weekly","Core classification review","scan and geologist labels"],
["mine-seismic","mine","weekly","Seismic risk review","event and expert records"],
["mine-stope","mine","weekly","Ground support inspection review","survey and inspection evidence"],
["mine-charge","mine","excluded-control","Explosives workflow governance only","no training or operational control in this prototype"],
["mine-haul","mine","weekly","Haulage advisory","dispatch and level histories"],
["mine-scan","mine","weekly","Geotechnical scan review","checked point clouds"],
["mine-air","mine","weekly","Ventilation condition advisory","environmental and equipment histories"],
["mine-patrol","mine","weekly","Robot inspection review","inspection records"],
["mine-drill","mine","excluded-control","Blasting workflow governance only","no design or execution in this prototype"],
["mine-grade","mine","weekly","Ore and haul advisory","assay and dispatch histories"],
["mine-froth","mine","weekly","Process condition review","camera and assay histories"],
["mine-cell","mine","weekly","Tankhouse inspection review","thermal imagery and inspection labels"],
["mine-tailings","mine","weekly","Tailings monitoring advisory","instrument and inspection histories"],
["mine-drone","mine","weekly","Pit survey review","authorized survey data"],
["mine-coal","mine","weekly","Miner condition advisory","equipment condition logs"],
["mine-belt","mine","weekly","Conveyor condition review","inspection imagery"],
["mine-blend","mine","weekly","Quality planning advisory","sampler and quality records"],
["vet-swab","vet","nightly","Swab count review","checked synthetic theatre examples"],
["vet-pack","vet","nightly","Instrument pack review","pack checklist and images"],
["vet-dispense","vet","nightly","Dispensing review","label and count evidence"],
["vet-vial","vet","nightly","Register reconciliation review","scale and authorized register samples"],
["vet-lump","vet","nightly","Measurement review","depth and checked reference samples"],
["community-farm","community","local","Crop advisory","locally governed farm records"],
["community-voice","community","local","Local-language inference","licensed speech resources"],
["community-wild","community","local","Conservation review","authorized observations"],
["community-edge","community","local","Offline community services","local service metadata"]
].map(([id,sector,cadence,name,input])=>({id,sector,cadence,name,input}));
const sites=[
{id:"IS-FLEET",country:"IS",region:"EEA",kind:"farm",capacity:48,eligible:true},
{id:"FI-FIXTURE",country:"FI",region:"EEA",kind:"regional-fixture",capacity:16,eligible:true},
{id:"FR-CLINIC",country:"FR",region:"EEA",kind:"clinic-xs",capacity:8,eligible:true},
{id:"ZA-MINE",country:"ZA",region:"SOUTHERN-AFRICA",kind:"platinum-mine-liquid",capacity:24,eligible:true},
{id:"ZM-MINE",country:"ZM",region:"SOUTHERN-AFRICA",kind:"copper-mine-liquid",capacity:24,eligible:true},
{id:"ZA-COAL",country:"ZA",region:"SOUTHERN-AFRICA",kind:"coal-mine-liquid",capacity:24,eligible:true},
{id:"KE-COMMUNITY",country:"KE",region:"EAST-AFRICA",kind:"community-edge",capacity:4,eligible:true}];
const tenants=[
{id:"fish-co",sector:"fish",countries:["IS"],site:null,region:"EEA",grant:true},
{id:"care-is",sector:"care",countries:["IS"],site:null,region:"EEA",grant:true},
{id:"mine-za",sector:"mine",countries:["ZA"],site:"ZA-MINE",region:"SOUTHERN-AFRICA",grant:true},
{id:"mine-zm",sector:"mine",countries:["ZM"],site:"ZM-MINE",region:"SOUTHERN-AFRICA",grant:true},
{id:"mine-coal",sector:"mine",countries:["ZA"],site:"ZA-COAL",region:"SOUTHERN-AFRICA",grant:true},
{id:"vet-fr",sector:"vet",countries:["FR"],site:"FR-CLINIC",region:"EEA",grant:true},
{id:"community-ke",sector:"community",countries:["KE"],site:"KE-COMMUNITY",region:"EAST-AFRICA",grant:true},
{id:"compute-eea",sector:"compute",countries:["IS","FI"],site:null,region:"EEA",grant:true}];
function createPlatform(){
 let time=0,sequence=0,models=[],reservations=[],usage=[],hosts=[],audit=[],circuits=[],offers=copy(sites),permissions=copy(tenants);
 const auditEvent=(type,tenant,detail)=>audit.push({seq:++sequence,time,type,tenant,detail});
 const tenantOf=id=>permissions.find(x=>x.id===id);
 const siteOf=id=>offers.find(x=>x.id===id);
 const actor=(a,role,tenant)=>need(a&&label(a.id)&&a.role===role&&a.tenant===tenant,"ACTOR_SCOPE");
 const modelOf=(a,id)=>{const m=models.find(x=>x.id===id);need(m&&a&&a.tenant===m.tenant,"TENANT_SCOPE");return m;};
 const deny=reason=>({ok:false,reason});
 function placement(tenant,siteId,units,deadline,duration,artifactCountries){
   const t=tenantOf(tenant),s=siteOf(siteId);
   if(!t||!s)return deny("UNKNOWN_ID");
   if(!t.grant)return deny("CONSENT");
   if(!s.eligible)return deny("NO_VERIFIED_OFFER");
   if(s.region!==t.region||!t.countries.includes(s.country)||t.site&&t.site!==s.id)return deny("RESIDENCY_OR_SITE");
   if(!Array.isArray(artifactCountries)||!artifactCountries.length||!artifactCountries.every(c=>t.countries.includes(c))||!artifactCountries.includes(s.country))return deny("ARTIFACT_RESIDENCY");
   if(!int(units,1)||!int(deadline)||!int(duration,1)||deadline<time+duration)return deny("DEADLINE_OR_PROFILE");
   const occupied=models.filter(m=>m.site===s.id&&m.state==="TRAINING").reduce((a,m)=>a+m.units,0);
   // Platform fixture capacity is isolated from real fleet dispatch and customer reservations.
   if(units+occupied>s.capacity)return deny("CAPACITY");
   return {ok:true,reason:"SYNTHETIC_ADMISSION_ONLY",site:s.id};
 }
 function propose(a,{profile,site,units,deadline,duration,dataset,previous=null}){
   const t=tenantOf(a?.tenant),p=catalog.find(x=>x.id===profile);
   need(t&&p&&p.sector===t.sector,"PROFILE_SCOPE");actor(a,"OWNER",t.id);
   need(!["future","excluded-control"].includes(p.cadence),"PROFILE_NOT_ENABLED");
   need(dataset&&label(dataset.id)&&dataset.owner===t.id&&dataset.synthetic===true&&dataset.permission===true&&dataset.purpose===profile&&Array.isArray(dataset.countries),"DATASET_POLICY");
   if(previous!==null){const prior=models.find(m=>m.id===previous);need(prior&&prior.tenant===t.id&&prior.profile===profile&&prior.state==="DEPLOYED","PREVIOUS_SCOPE");}
   const d=placement(t.id,site,units,deadline,duration,dataset.countries);need(d.ok,d.reason);
   const m={id:"M-"+(++sequence),tenant:t.id,profile,site,units,deadline,duration,dataset:copy(dataset),previous,state:"QUEUED",author:a.id,created:time,artifact:null,review:null};models.push(m);
   auditEvent("MODEL_QUEUED",t.id,m.id);return copy(m);
 }
 function start(a,id){
   const m=modelOf(a,id);actor(a,"OPERATOR",m.tenant);need(m.state==="QUEUED","BAD_STATE");
   const d=placement(m.tenant,m.site,m.units,m.deadline,m.duration,m.dataset.countries);need(d.ok,d.reason);
   m.state="TRAINING";m.finish=time+m.duration;auditEvent("TRAINING_STARTED",m.tenant,m.id);return copy(m);
 }
 function advance(steps=1){
   need(int(steps,1)&&int(time+steps)&&steps<=10000,"CLOCK");time+=steps;
   for(const m of models){if(m.state==="TRAINING"&&time>=m.finish){m.state=time>m.deadline?"EXPIRED":"CANDIDATE";m.artifact={id:m.id+"-candidate",synthetic:true,tenant:m.tenant,country:siteOf(m.site).country,site:m.site,dataset:m.dataset.id};auditEvent(m.state,m.tenant,m.id);}
     else if(["QUEUED","CANDIDATE","VALIDATED","HELD"].includes(m.state)&&time>m.deadline){m.state="EXPIRED";auditEvent("DEADLINE_MISSED",m.tenant,m.id);}}
 }
 function validate(a,id,evidence){
   const m=modelOf(a,id);actor(a,"REVIEWER",m.tenant);need(m.state==="CANDIDATE"&&a.id!==m.author&&time<=m.deadline,"REVIEW_GATE");
   need(evidence&&evidence.synthetic===true&&evidence.artifact===m.artifact.id&&evidence.dataset===m.dataset.id&&evidence.heldOut===true&&evidence.domainReview===true&&evidence.securityReview===true,"EVIDENCE_GATE");
   need(typeof evidence.passed==="boolean","EVIDENCE_RESULT");
   m.review={reviewer:a.id,passed:evidence.passed,fixture:true};m.state=evidence.passed?"VALIDATED":"REJECTED";auditEvent(m.state,m.tenant,m.id);return copy(m);
 }
 function deploy(a,id){
   const m=modelOf(a,id);actor(a,"APPROVER",m.tenant);need(m.state==="VALIDATED"&&m.review?.passed&&a.id!==m.author&&a.id!==m.review.reviewer&&time<=m.deadline,"RELEASE_GATE");
   const t=tenantOf(m.tenant),s=siteOf(m.site);need(t.grant&&s.eligible&&t.countries.includes(s.country)&&(!t.site||t.site===s.id),"RELEASE_SCOPE");
   const current=models.find(x=>x.tenant===m.tenant&&x.profile===m.profile&&x.state==="DEPLOYED");need((current?.id??null)===m.previous,"STALE_MODEL_VERSION");
   for(const prior of models.filter(x=>x.tenant===m.tenant&&x.profile===m.profile&&x.state==="DEPLOYED"))prior.state="SUPERSEDED";
   m.state="DEPLOYED";auditEvent("SIMULATED_MODEL_DELIVERED",m.tenant,m.id);return copy(m);
 }
 function rollback(a,id){
   const m=modelOf(a,id);actor(a,"APPROVER",m.tenant);need(m.state==="DEPLOYED"&&m.previous,"ROLLBACK_GATE");
   const prior=models.find(x=>x.id===m.previous);const t=tenantOf(m.tenant),s=siteOf(prior?.site);
   need(prior&&prior.state==="SUPERSEDED"&&prior.review?.passed&&t.grant&&s?.eligible&&t.countries.includes(s.country)&&(!t.site||t.site===s.id),"NO_APPROVED_ROLLBACK");
   m.state="ROLLED_BACK";prior.state="DEPLOYED";auditEvent("SIMULATED_ROLLBACK",m.tenant,prior.id);return copy(prior);
 }
 function requestReservation(a,{site,kind,servers,partner=null}){
   const t=tenantOf(a?.tenant),s=siteOf(site);need(t&&s,"UNKNOWN_ID");actor(a,"OWNER",t.id);
   need(t.grant&&s.region===t.region&&t.countries.includes(s.country)&&(!t.site||t.site===site),"RESIDENCY_OR_SITE");
   need(["DEDICATED","COLOCATION","ON_DEMAND","PARTNER"].includes(kind)&&int(servers,1)&&servers<=100,"RESERVATION_PROFILE");
   need(kind==="PARTNER"?label(partner):partner===null,"PARTNER_SCOPE");
   const r={id:"R-"+(++sequence),tenant:t.id,site,kind,servers,partner,state:"NON_BINDING",capacityAuthorized:false};
   reservations.push(r);auditEvent("NON_BINDING_REQUEST",t.id,r.id);return copy(r);
 }
 function approveReservation(a,id,{contract,inventoryRef,serverIds,capacityAuthorized,rateMicrosPerGpuSecond=null,limitMicros=null}){
   const r=reservations.find(x=>x.id===id);need(r&&a?.tenant===r.tenant,"TENANT_SCOPE");actor(a,"CONTRACT_REVIEWER",r.tenant);
   need(r.state==="NON_BINDING"&&label(contract)&&label(inventoryRef)&&capacityAuthorized===true,"CONTRACT_GATE");
   need(Array.isArray(serverIds)&&serverIds.length===r.servers&&serverIds.every(label)&&new Set(serverIds).size===serverIds.length,"INVENTORY_GATE");
   const t=tenantOf(r.tenant),s=siteOf(r.site);need(t.grant&&s.eligible&&r.servers<=s.capacity,"CAPACITY_OR_CONSENT");
   const active=reservations.filter(x=>x.state==="SIMULATED_APPROVED"&&x.site===r.site);
   need(active.reduce((n,x)=>n+x.servers,0)+r.servers<=s.capacity&&!active.some(x=>x.serverIds.some(id=>serverIds.includes(id))),"SERVER_ALREADY_RESERVED_OR_CAP");
   need(r.kind==="ON_DEMAND"?int(rateMicrosPerGpuSecond,1)&&int(limitMicros,1):rateMicrosPerGpuSecond===null&&limitMicros===null,"RATE_OR_LIMIT_CONTRACT");
   r.rate=rateMicrosPerGpuSecond;r.limit=limitMicros;r.state="SIMULATED_APPROVED";r.contract=contract;r.inventoryRef=inventoryRef;r.serverIds=copy(serverIds);r.capacityAuthorized=true;auditEvent("SIMULATED_CONTRACT_APPROVED",r.tenant,r.id);return copy(r);
 }
 function cancelReservation(a,id){const r=reservations.find(x=>x.id===id);need(r&&a?.tenant===r.tenant,"TENANT_SCOPE");actor(a,"OWNER",r.tenant);need(r.state==="NON_BINDING","NOT_FREE_CANCELLATION");r.state="CANCELLED";auditEvent("REQUEST_CANCELLED",r.tenant,id);}
 function recordUsage(a,{reservation,seconds,gpus,rateMicrosPerGpuSecond,limitMicros,eventId}){
   const r=reservations.find(x=>x.id===reservation);need(r&&a?.tenant===r.tenant,"TENANT_SCOPE");actor(a,"METER",r.tenant);
   need(r.state==="SIMULATED_APPROVED"&&r.kind==="ON_DEMAND"&&label(eventId),"USAGE_GATE");
   need([seconds,gpus,rateMicrosPerGpuSecond,limitMicros].every(v=>int(v,1))&&gpus<=r.servers,"USAGE_VALUES");
   need(rateMicrosPerGpuSecond===r.rate&&limitMicros===r.limit,"RATE_OR_LIMIT_CONTRACT"); // fixture: one GPU unit per synthetic reservation slot
   const existing=usage.find(u=>u.reservation===reservation&&u.eventId===eventId);
   if(existing){need(existing.seconds===seconds&&existing.gpus===gpus&&existing.rate===rateMicrosPerGpuSecond&&existing.limit===limitMicros,"USAGE_CONFLICT");return copy(existing);}
   const past=usage.filter(u=>u.reservation===reservation);need(past.every(u=>u.rate===rateMicrosPerGpuSecond&&u.limit===limitMicros),"RATE_OR_LIMIT_CHANGE");
   const amount=seconds*gpus*rateMicrosPerGpuSecond,spent=past.reduce((n,u)=>n+u.amount,0);
   need(int(amount)&&int(spent+amount)&&spent+amount<=limitMicros,"BUDGET_LIMIT");
   const item={tenant:r.tenant,reservation,eventId,seconds,gpus,rate:rateMicrosPerGpuSecond,limit:limitMicros,amount,currency:"USD",synthetic:true};usage.push(item);auditEvent("SIMULATED_USAGE",r.tenant,eventId);return copy(item);
 }
 function hostIntake(a,form){actor(a,"FARM_OWNER","farm-fixture");need(form&&label(form.id)&&["XS","40FT"].includes(form.pod)&&int(form.areaM2,1)&&["YES","NO","UNKNOWN"].includes(form.power)&&["GEOTHERMAL","ELECTRIC","OIL","NONE","OTHER"].includes(form.heating)&&Array.isArray(form.crops)&&form.crops.every(label),"HOST_FIELDS");
   need(!hosts.some(x=>x.id===form.id),"HOST_DUPLICATE");const h={id:form.id,pod:form.pod,areaM2:form.areaM2,power:form.power,heating:form.heating,crops:copy(form.crops),state:"SURVEY_REQUIRED",synthetic:true};hosts.push(h);auditEvent("HOST_SCREENING","farm-fixture",h.id);return copy(h);}
 function importCircuit(a,doc){
   actor(a,"ELECTRICAL_REVIEWER","engineering-fixture");
   if (doc?.app === "snow-silicon") {
     const summary = snowPower.review(doc);
     const review = {...summary, revision:"EDITOR-"+(circuits.length+1), sourceFormat:summary.format};
     circuits.push(review);
     auditEvent("CIRCUIT_REVIEW","engineering-fixture",review.revision);
     return copy(review);
   }
   need(doc&&doc.format==="NEXUS_NEUTRAL_CIRCUIT_1"&&doc.synthetic===true&&label(doc.revision)&&label(doc.sourceRef)&&Array.isArray(doc.nodes)&&doc.nodes.length>0&&doc.nodes.length<=100,"CIRCUIT_FORMAT");
   const known=new Map();for(const n of doc.nodes){need(n&&label(n.id)&&!known.has(n.id)&&["SUPPLY","FEEDER","POD"].includes(n.kind)&&typeof n.capKW==="number"&&Number.isFinite(n.capKW)&&n.capKW>=0,"CIRCUIT_NODE");known.set(n.id,n);}
   for(const n of known.values()){const parent=known.get(n.parent);need(n.kind==="SUPPLY"?n.parent===null:n.kind==="FEEDER"?parent?.kind==="SUPPLY":parent?.kind==="FEEDER","CIRCUIT_TOPOLOGY");}
   const c={revision:doc.revision,sourceRef:doc.sourceRef,nodes:copy(doc.nodes),state:"REVIEW_REQUIRED",writesAllowed:false,sourceFormat:"NEUTRAL_FIXTURE_NOT_SNOW_NATIVE"};circuits.push(c);auditEvent("CIRCUIT_REVIEW","engineering-fixture",c.revision);return copy(c);
 }
 function status(a){const t=tenantOf(a?.tenant);need(t&&a.role==="OWNER","ACTOR_SCOPE");return copy({time,models:models.filter(m=>m.tenant===t.id),reservations:reservations.filter(r=>r.tenant===t.id),usage:usage.filter(u=>u.tenant===t.id),audit:audit.filter(e=>e.tenant===t.id)});}
 function operatorView(){return copy({time,models:models.map(({id,tenant,profile,site,state,deadline})=>({id,tenant,profile,site,state,deadline})),reservations:reservations.map(({id,tenant,site,kind,state})=>({id,tenant,site,kind,state})),hosts,circuits:circuits.map(({revision,state,writesAllowed,sourceFormat,parts,annotations,wires})=>({revision,state,writesAllowed,sourceFormat,parts,annotations,wires})),offers,audit});}
 // Demo-only consent withdrawal holds active work; regrant does not automatically resume it.
 function setGrant(id,grant){const t=tenantOf(id);need(t&&typeof grant==="boolean","GRANT");t.grant=grant;auditEvent("SYNTHETIC_CONSENT_CHANGE",id,String(grant));if(!grant)for(const m of models.filter(x=>x.tenant===id&&["QUEUED","TRAINING","CANDIDATE","VALIDATED"].includes(x.state))){m.state="HELD";auditEvent("CONSENT_HOLD",id,m.id);}}
 function setOffer(id,eligible){const s=siteOf(id);need(s&&typeof eligible==="boolean","OFFER");s.eligible=eligible;auditEvent("SYNTHETIC_OFFER_CHANGE","fleet-fixture",id);if(!eligible)for(const m of models.filter(x=>x.site===id&&x.state==="TRAINING")){m.state="HELD";auditEvent("TRAINING_HELD",m.tenant,m.id);}}
 return {placement,propose,start,advance,validate,deploy,rollback,requestReservation,approveReservation,cancelReservation,recordUsage,hostIntake,importCircuit,status,operatorView,setOffer,setGrant};
}
const principal=(tenant,role)=>({tenant,role,id:tenant+"-"+role.toLowerCase()});
function fixture(tenant,profile,site,deadline=12){const t=tenants.find(x=>x.id===tenant);return {profile,site,units:2,duration:2,deadline,dataset:{id:tenant+"-"+profile+"-data",owner:tenant,synthetic:true,permission:true,purpose:profile,countries:t.countries.slice()}};}
function evidence(m,passed=true){return {synthetic:true,artifact:m.id+"-candidate",dataset:m.dataset.id,heldOut:true,domainReview:true,securityReview:true,passed};}
return {createPlatform,catalog:copy(catalog),sites:copy(sites),tenants:copy(tenants),principal,fixture,evidence};
});
