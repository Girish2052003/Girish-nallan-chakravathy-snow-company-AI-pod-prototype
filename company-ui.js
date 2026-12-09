/* Company page: read-only fleet GET and isolated fixture mutations. */
function companyUI(doc,N,check,fetcher,protocol){
 const by=id=>doc.getElementById(id), A=N.principal,F=N.fixture,E=N.evidence;
 let nativeUrl=null,nativeGeneration=0;
 let p=N.createPlatform(),reservation=null,eventNo=0,farmNo=0,circuitNo=0;
 const profiles=[["fish-co","fish-sort","IS-FLEET"],["care-is","care-note","IS-FLEET"],["mine-za","mine-core","ZA-MINE"],["mine-zm","mine-froth","ZM-MINE"],["mine-coal","mine-belt","ZA-COAL"],["vet-fr","vet-pack","FR-CLINIC"],["community-ke","community-voice","KE-COMMUNITY"]];
 function table(id,headers,rows){
   const root=by(id);root.replaceChildren();
   if(!rows.length){const e=doc.createElement("p");e.className="note";e.textContent="No entries yet.";root.append(e);return;}
   const t=doc.createElement("table"),thead=doc.createElement("thead"),tr=doc.createElement("tr");
   for(const h of headers){const el=doc.createElement("th");el.scope="col";el.textContent=h;tr.append(el);}thead.append(tr);t.append(thead);
   const tb=doc.createElement("tbody");for(const row of rows){const r=doc.createElement("tr");for(const value of row){const cell=doc.createElement("td");cell.textContent=String(value??"—");r.append(cell);}tb.append(r);}t.append(tb);root.append(t);
 }
 function view(){return p.operatorView();}
 function render(){
   const s=view(), owner=A("compute-eea","OWNER"),u=p.status(owner).usage;
   by("company-stats").replaceChildren();
   for(const [label,value] of [["Test clock step",s.time],["Training",s.models.filter(x=>x.state==="TRAINING").length],["Test models delivered",s.models.filter(x=>x.state==="DEPLOYED").length],["Held/rejected/expired",s.models.filter(x=>["HELD","REJECTED","EXPIRED"].includes(x.state)).length]]){
     const d=doc.createElement("div");d.className="stat";const a=doc.createElement("small"),b=doc.createElement("strong");a.textContent=label;b.textContent=String(value);d.append(a,b);by("company-stats").append(d);
   }
   table("model-table",["Model","Tenant","Profile","Site","State","Deadline (clock step)"],s.models.map(m=>[m.id,m.tenant,m.profile,m.site,m.state,m.deadline]));
   table("offer-table",["Test site","Country","Region","Kind","Example capacity","Offer"],s.offers.map(x=>[x.id,x.country,x.region,x.kind,x.capacity,x.eligible?"Available":"Unavailable"]));
   table("reservation-table",["Request","Tenant","Site","Kind","State"],s.reservations.map(r=>[r.id,r.tenant,r.site,r.kind,r.state]));
   table("usage-table",["Event","Seconds","GPU units","Cost (μUSD)","Limit (μUSD)"],u.map(x=>[x.eventId,x.seconds,x.gpus,x.amount,x.limit]));
   table("review-table",["Reference","Type of check","State","Equipment commands"],[...s.hosts.map(x=>[x.id,"Farm site survey",x.state,"None"]),...s.circuits.map(x=>[x.revision,x.sourceFormat==="SNOW_POWER_EDITOR_V3"?"Snow Power v3 · "+x.parts+" parts, "+x.annotations+" annotations, "+x.wires+" wires":"Neutral circuit",x.state,"None"])]);
   table("audit-table",["Tick","Type","Scope","Detail"],s.audit.slice(-40).reverse().map(e=>[e.time,e.type,e.tenant,e.detail]));
   const sector=by("sector").value||"all";
   table("catalog-table",["Sector","Profile","How often","Proposed input"],N.catalog.filter(c=>sector==="all"||sector===c.sector).map(c=>[c.sector,c.name,c.cadence,c.input]));
 }
 function action(fn){try{const msg=fn();by("company-message").textContent=msg||"Demo step complete.";}catch(err){by("company-message").textContent="The demo stopped this step. Reason: "+err.message;}finally{render();}}
 function eachState(state,fn){const entries=view().models.filter(x=>x.state===state);if(!entries.length)return "No "+state.toLowerCase()+" models.";const results=[];for(const m of entries){try{fn(m);results.push(m.id+": ok");}catch(e){results.push(m.id+": "+e.message);}}return results.join(" · ");}
 function handle(name){action(()=>{
   switch(name){
    case "queue": if(view().models.length)return "Reset the demo, or choose retrain to start another group.";for(const [t,profile,site] of profiles)p.propose(A(t,"OWNER"),F(t,profile,site,view().time+12));return "Seven models are waiting to train on sample data.";
    case "start":return eachState("QUEUED",m=>p.start(A(m.tenant,"OPERATOR"),m.id));
    case "advance":p.advance(2);return "The training clock moved forward two steps.";
    case "late":p.advance(20);return "Check which jobs missed their deadline.";
    case "validate":return eachState("CANDIDATE",m=>{const privateModel=p.status(A(m.tenant,"OWNER")).models.find(x=>x.id===m.id);p.validate(A(m.tenant,"REVIEWER"),m.id,E(privateModel,true));});
    case "reject":{const m=view().models.find(x=>x.state==="CANDIDATE");if(!m)return "No candidate to reject.";const privateModel=p.status(A(m.tenant,"OWNER")).models.find(x=>x.id===m.id);p.validate(A(m.tenant,"REVIEWER"),m.id,E(privateModel,false));return m.id+" rejected; no deployment.";}
    case "deploy":return eachState("VALIDATED",m=>p.deploy(A(m.tenant,"APPROVER"),m.id));
    case "retrain":{const t="vet-fr",old=view().models.find(m=>m.tenant===t&&m.profile==="vet-pack"&&m.state==="DEPLOYED");if(!old)return "Deliver the first veterinary model before retraining.";p.propose(A(t,"OWNER"),{...F(t,"vet-pack","FR-CLINIC",view().time+12),previous:old.id});return "Queued a replacement candidate; previous remains active.";}
    case "rollback":{const m=p.status(A("vet-fr","OWNER")).models.find(x=>x.state==="DEPLOYED"&&x.previous);if(!m)return "No deployed replacement yet.";p.rollback(A("vet-fr","APPROVER"),m.id);return "The earlier approved test model is active again.";}
    case "fault":p.setOffer("ZA-MINE",false);return "The mine site is unavailable. Training pauses and the mine data stays at its site.";
    case "revoke":p.setGrant("vet-fr",false);return "Consent withdrawn. Training pauses. This demo keeps its local test records.";
    case "reset":clearNative();by("native-circuit").value="";p=N.createPlatform();reservation=null;eventNo=farmNo=circuitNo=0;return "The company demo has restarted.";
    default:throw Error("UNKNOWN_ACTION");
   }
 });}
 by("actions").addEventListener("click",e=>{const b=e.target.closest("button[data-action]");if(b)handle(b.dataset.action);});
 by("reserve").addEventListener("click",()=>action(()=>{const r=p.requestReservation(A("compute-eea","OWNER"),{site:"IS-FLEET",kind:"ON_DEMAND",servers:2});reservation=r.id;return "Non-binding request "+r.id+"; no capacity assigned.";}));
 by("approve").addEventListener("click",()=>action(()=>{if(!reservation)throw Error("REQUEST_FIRST");p.approveReservation(A("compute-eea","CONTRACT_REVIEWER"),reservation,{contract:"DEMO-CONTRACT",inventoryRef:"DEMO-INVENTORY",serverIds:["fixture-a","fixture-b"],capacityAuthorized:true,rateMicrosPerGpuSecond:1000,limitMicros:50000});return "The example contract and budget are approved.";}));
 const meter=seconds=>{if(!reservation)throw Error("REQUEST_FIRST");p.recordUsage(A("compute-eea","METER"),{reservation,seconds,gpus:2,rateMicrosPerGpuSecond:1000,limitMicros:50000,eventId:"E-"+(++eventNo)});return "The demo saved the usage record.";}
 by("meter").addEventListener("click",()=>action(()=>meter(20)));by("budget").addEventListener("click",()=>action(()=>meter(100)));
 by("host").addEventListener("click",()=>action(()=>{p.hostIntake(A("farm-fixture","FARM_OWNER"),{id:"HOST-"+(++farmNo),pod:"XS",areaM2:1200,power:"UNKNOWN",heating:"GEOTHERMAL",crops:["tomatoes"]});return "Farm added for review. A site visit and approval still need to happen.";}));
 by("circuit").addEventListener("click",()=>action(()=>{p.importCircuit(A("engineering-fixture","ELECTRICAL_REVIEWER"),{format:"NEXUS_NEUTRAL_CIRCUIT_1",synthetic:true,revision:"R-"+(++circuitNo),sourceRef:"neutral-example",nodes:[{id:"S",kind:"SUPPLY",parent:null,capKW:300},{id:"F",kind:"FEEDER",parent:"S",capKW:200},{id:"P",kind:"POD",parent:"F",capKW:89}]});return "Added the example circuit for review.";}));
 function clearNative(){
   nativeGeneration++;
   if(nativeUrl)URL.revokeObjectURL(nativeUrl);
   nativeUrl=null;
   const link=by("native-download");
   link.hidden=true;
   link.removeAttribute("href");
 }
 by("native-circuit").addEventListener("change",async()=>{
   clearNative();
   const generation=nativeGeneration;
   const file=by("native-circuit").files[0];
   if(!file)return;
   try{
     if(file.size>2*1024*1024)throw Error("SNOW_POWER_SIZE");
     const doc=JSON.parse(await file.text());
     if(generation!==nativeGeneration)return;
     if(doc?.app!=="snow-silicon")throw Error("SNOW_POWER_VERSION");
     const result=p.importCircuit(A("engineering-fixture","ELECTRICAL_REVIEWER"),doc);
     nativeUrl=URL.createObjectURL(file);
     const link=by("native-download");
     link.href=nativeUrl;
     link.hidden=false;
     by("company-message").textContent="Reviewed "+result.parts+" equipment items and "+result.wires+" wires. The download preserves the original file.";
   }catch(err){
     if(generation===nativeGeneration)by("company-message").textContent="Board rejected: "+err.message;
   }
   if(generation===nativeGeneration)render();
 });
 by("checks").addEventListener("click",()=>{const r=check(N);by("checks-result").hidden=false;by("checks-result").textContent=r.map(x=>(x.pass?"PASS ":"FAIL ")+x.name+(x.error?" "+x.error:"")).join("\n")+"\n"+r.filter(x=>x.pass).length+"/"+r.length+" company fixture checks passed.";});
 by("sector").addEventListener("change",render);
 by("fleet-read").addEventListener("click",async()=>{
   by("fleet-status").textContent="Getting the latest pod report…";
   try{
     if(!["http:","https:"].includes(protocol))throw Error("Start the fleet with node runtime/demo.js and open its local address.");
     const response=await fetcher("/api/fleet",{method:"GET",cache:"no-store",signal:AbortSignal.timeout(5000)});
     if(!response.ok)throw Error("Fleet unavailable ("+response.status+")");const s=await response.json();
     if(s.mode!=="distributed-simulation"||!Array.isArray(s.pods))throw Error("The reply does not contain a fleet report.");
     table("fleet-table",["Pod","Pod state in the model","Gateway state","Power (kW)","Protective hold"],s.pods.map(x=>[x.id,x.status,x.edgeHealth,Number.isFinite(x.power)?x.power:"Unknown",x.trip?"Yes":"No"]));
     by("fleet-status").textContent="Read-only snapshot received at "+new Date().toISOString()+". This check only reads pod status.";
   }catch(err){by("fleet-table").replaceChildren();by("fleet-status").textContent="No fresh pod report. "+err.message;}
 });
 render();return {handle,view};
}
if(typeof module==="object"&&module.exports)module.exports=companyUI;else companyUI(document,NexusCompany,runCompanyChecks,fetch.bind(window),location.protocol);
