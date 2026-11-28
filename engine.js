/* SNOW NEXUS: independent synthetic reference model. NO LIVE I/O OR ACTUATION. */
const fleetPolicy = typeof module !== "undefined" && module.exports
  ? require("./model/scheduling") : globalThis.NexusScheduling;

const fleetExposure = typeof module !== "undefined" && module.exports
  ? require("./model/exposure") : globalThis.NexusExposure;

const networkPolicy = typeof module !== "undefined" && module.exports
  ? require("./model/network") : globalThis.NexusNetwork;

function createNexus({distributed=false,heatAware=true}={}){
  const DT=.25, clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), round=x=>Math.round(x*100)/100;
  const configs=[
    {id:"XS-01",name:"North farm · XS",kind:"air",risk:"NORTH",feeder:"N1",region:"N",slots:8,idle:7,per:10,cap:89,heatCap:5,ua:.12,target:18,outside:1,storeCap:0,backupCap:4,pinned:2},
    {id:"L-02",name:"North farm · 40 ft",kind:"water",risk:"NORTH",feeder:"N1",region:"N",slots:16,idle:12,per:12,cap:220,heatCap:212,ua:7,target:20,outside:5,storeCap:290,backupCap:130,pinned:2},
    {id:"L-03",name:"East farm · 40 ft",kind:"water",risk:"EAST",feeder:"E1",region:"E",slots:16,idle:12,per:12,cap:220,heatCap:212,ua:7,target:20,outside:9,storeCap:290,backupCap:130,pinned:2},
    {id:"XS-04",name:"Southwest farm · XS",kind:"air",risk:"SW",feeder:"S1",region:"S",slots:8,idle:7,per:10,cap:89,heatCap:5,ua:.12,target:18,outside:3,storeCap:0,backupCap:4,pinned:2},
    {id:"L-05",name:"Southwest farm · 40 ft",kind:"water",risk:"SW",feeder:"S1",region:"S",slots:16,idle:12,per:12,cap:220,heatCap:212,ua:7,target:20,outside:4,storeCap:290,backupCap:130,pinned:2}
  ];
  const baseline={N:280,N1:265,E:220,E1:210,S:280,S1:265};
  let pods,limits,jobs,events,step,central,hazards,last,roadClosed,accessBlocked,lastExposure,geometryHolds,linkCaps;
  function portableJob(id) {
    return {id,site:null,state:"QUEUED",kind:"RESTARTABLE",tenant:"demo-pool",optIn:true,
      allowedCountries:["IS"],networkMbps:5,gpus:1,mode:"SLOTS",coupling:"INDEPENDENT",mobility:"RESTARTABLE"};
  }
  function gridTopology() {
    const regions = ["N","E","S"];
    return [
      {id:"TX",kind:"transmission",parent:null,capKW:limits.TX,baseKW:8,reserveKW:5},
      ...regions.map(r => ({id:r,kind:"substation",parent:"TX",capKW:limits[r],baseKW:2})),
      ...regions.map(r => ({id:r+"1",kind:"feeder",parent:r,capKW:limits[r+"1"],baseKW:1})),
      ...pods.map(p => ({id:p.id,kind:"pod",parent:p.feeder,capKW:p.cap,baseKW:p.unconfirmedReservedKW}))
    ];
  }
  function event(type,site,detail){events.unshift({step,type,site,detail}); if(events.length>250)events.pop();}
  function reset(){
    if (pods?.some(p => p.edgeHealth !== "STANDALONE") &&
        pods.some(p => !reachable(p) || p.trip || p.edgeLatched)) {
      event("RESET_DEFERRED","FLEET","Unconfirmed gateway or unresolved local hold; retain current reservations and protection.");
      return snapshot();
    }
    const previousTelemetry=new Map((pods||[]).map(p=>[p.id,{edgeHealth:p.edgeHealth,edgeLatched:p.edgeLatched,greenhouseTemperatureC:p.greenhouseTemperatureC,farm:p.farm}]));
    pods=configs.map(c=>({...c,forecast:c.outside,greenhouseTemperatureC:null,farm:Object.fromEntries(["transfer","backup","request","feedback"].map(k=>[k,distributed?null:true])),store:c.storeCap*.65,links:[true,true],sensor:"SIMULATED",edgeHealth:distributed?"UNKNOWN":"STANDALONE",cooling:true,backup:true,trip:false,reason:"",hazard:"CLEAR",held:false,alloc:[],power:0,heat:{}}));
    limits={...baseline,TX:810}; roadClosed=false;accessBlocked=new Set();geometryHolds=new Set();lastExposure=null;linkCaps={};
    jobs=Array.from({length:30},(_,i)=>portableJob("J-"+String(i+1).padStart(2,"0")));
    events=[];step=0;central=true;hazards={NORTH:"CLEAR",EAST:"CLEAR",SW:"CLEAR"};last={};
    for(const pod of pods) {
      Object.assign(pod,{edgeLatched:false},previousTelemetry.get(pod.id));
      if(pod.edgeLatched){pod.trip=true;pod.reason="Gateway fault awaiting review";}
    }
    event("RESET","FLEET","Synthetic fleet initialized; no physical devices or live warnings.");
    return tick();
  }
  function reachable(p){return central&&p.links.some(Boolean)&&p.edgeHealth!=="UNKNOWN";}
  function demand(p,t=p.outside){
    // A bounded proportional correction expresses observed indoor deficit in equivalent kelvin.
    const indoor=p.greenhouseTemperatureC;
    const correction=indoor==null ? 0 : clamp(p.target-indoor,-10,10);
    return Math.max(0,p.ua*(p.target-t+correction));
  }
  function localSafe(p){return !p.trip&&p.cooling&&p.sensor==="SIMULATED"&&p.hazard!=="SEVERE"&&p.edgeHealth!=="FAULT"&&p.edgeHealth!=="UNKNOWN";}
  function candidate(p){return localSafe(p)&&reachable(p)&&p.hazard==="CLEAR";}
  function tick(){ return schedule(true); }
  function schedule(advance){
    if(advance) step++;
    const previous=new Map(jobs.map(j=>[j.id,j.site]));
    for (const p of pods) {
      // Retain the last possible draw until contact resumes, even if the new cap is lower.
      p.unconfirmedReservedKW = reachable(p) ? 0 : Math.max(p.power, p.unconfirmedReservedKW || 0);
    }
    const heldReservations=jobs.filter(j=>j.site && !reachable(pods.find(p=>p.id===j.site)))
      .map(j=>({podId:j.site,pathId:j.networkPathId,rateMbps:j.networkMbps,reservationId:j.id}));
    const network=networkPolicy.createFleetNetwork(pods,{linkCaps,heldReservations});
    const grid = fleetPolicy.createGrid(gridTopology());
    const inheritedExcessKW = Object.fromEntries(Object.entries(grid.snapshot().headroom)
      .filter(([,remaining]) => remaining < 0).map(([id,remaining]) => [id,-remaining]));
    function inc(p,kw) {
      if (!grid.reserve(p.id,kw)) throw Error("Unfunded grid reservation");
      p.power+=kw;
    }
    const fits=(p,kw)=>grid.canReserve(p.id,kw);
    for(const p of pods){
      p.hazard=geometryHolds.has(p.id)?"SEVERE":hazards[p.risk];
      if((p.hazard==="SEVERE"||p.edgeHealth==="FAULT"||!p.cooling||p.sensor!=="SIMULATED")&&!p.trip){
        p.trip=true;p.reason=p.hazard==="SEVERE"?"Synthetic severe hazard":p.edgeHealth==="FAULT"?"Gateway reported a critical fault":!p.cooling?"Synthetic cooling failure":"Synthetic critical sensor fault";
        event("PROTECTIVE_HOLD",p.id,p.reason+"; modeled local protection, not a physical command.");
      }
      p.alloc=[];
      p.country="IS";p.eea=true;p.riskGroups=[p.risk];
      // One dedicated server and two independently reserved pool servers.
      if (reachable(p) || !p.servers) p.servers=[{id:p.id+"-owned",slots:p.pinned,used:p.pinned,tenant:"host-owner",colocated:true},
        ...[0,1].map(n=>({id:p.id+"-pool-"+n,slots:(p.slots-p.pinned)/2,used:0,tenant:null}))];
      p.power=0;p.pinnedActive=0;p.held=p.unconfirmedReservedKW>0;
      if(reachable(p)&&localSafe(p)&&fits(p,p.idle))inc(p,p.idle);
    }
    // Reserve dedicated capacity before portable work; pinned work never appears at another pod.
    for(const p of pods){
      if(p.power===0)continue;
      for(let i=0;i<p.pinned;i++){
        if(fits(p,p.per)){inc(p,p.per);p.pinnedActive++;}
      }
    }
    // Hold disconnected jobs on their last site; do not duplicate or reassign until connection returns.
    for(const j of jobs){
      if (j.state==="COMPLETED" || j.state==="EXPIRED") continue;
      const p=pods.find(x=>x.id===j.site);
      if(p&&!reachable(p)){
        j.state="HELD_UNCONFIRMED";p.held=true;
        j.reason="Previous site and server retain the reservation pending reconciliation";
        continue;
      }
      j.site=null;j.server=null;j.networkPathId=null;j.reservedSlots=0;
      if (j.remainingSteps===0) {
        j.state="COMPLETED";j.reason="Synthetic batch consumed its requested intervals";
      } else if (j.deadlineStep!=null && step+(j.remainingSteps ?? j.durationSteps)>j.deadlineStep) {
        j.state="EXPIRED";j.reason="Insufficient time remaining before the synthetic deadline";
      } else j.state="QUEUED";
    }
    function score(p){
      const occupancy=(p.alloc.length+p.pinnedActive)/p.slots;
      if(!heatAware || p.farm.transfer!==true) return -occupancy;
      const predicted=p.farm.request===true && p.farm.feedback===true ? demand(p,p.forecast) : 0;
      const marginal=Math.max(0,Math.min(p.heatCap,p.power*.85+p.per*.85,predicted)-Math.min(p.heatCap,p.power*.85,predicted));
      return marginal*10 + (p.storeCap>0?Math.min(1,(p.storeCap-p.store)/p.storeCap):0) - occupancy;
    }
    for(const j of jobs.filter(j=>j.state==="QUEUED")){
      const reasons=new Set(), options=[];
      for (const p of pods) {
        if (!candidate(p)||p.power===0) {reasons.add("site unavailable");continue;}
        const request=j.remainingSteps==null ? j : {...j,durationSteps:j.remainingSteps};
        const permission=fleetPolicy.checkPlacement(request,p,{step,previousSite:j.lastSite,
          sourceReleased:true,checkpointReady:j.checkpointReady===true,utcHour:Math.floor(step*DT)%24});
        if(!permission.ok) {reasons.add(permission.reason);continue;}
        if(!fits(p,j.gpus*p.per)) {reasons.add("grid headroom");continue;}
        const link=network.canReserve(p.id,j.networkMbps);
        if(!link.ok) {reasons.add(link.reason);continue;}
        options.push({p,permission});
      }
      options.sort((a,b)=>score(b.p)-score(a.p)||a.p.id.localeCompare(b.p.id));
      if(!options.length){j.reason=[...reasons].sort().join(", ");continue;}
      const {p,permission}=options[0],server=p.servers.find(x=>x.id===permission.serverId);
      const link=network.reserve(p.id,j.networkMbps,{reservationId:j.id});
      if(!link.ok) throw Error("Network capacity changed during serialized scheduling");
      j.networkPathId=link.pathId;
      server.used+=permission.slots;server.tenant=j.tenant;
      p.alloc.push(j.id);inc(p,p.per*j.gpus);j.site=p.id;j.lastSite=p.id;j.server=server.id;
      j.reservedSlots=permission.slots;j.state="RUNNING";
      if(advance && j.remainingSteps!=null) j.remainingSteps--;
      j.reason="Eligible at "+p.id+(heatAware?"; ranked by marginal useful heat then available capacity":"; capacity-only comparison");

    }
    for(const j of jobs){
      const from=previous.get(j.id);
      if(from&&j.site!==from)event("WORKLOAD",j.site||"QUEUE",j.id+" from "+from+" → "+(j.site||j.state.toLowerCase())+" ("+j.kind+")");
    }
    for(const p of pods){
      const generated=p.power, rec=Math.min(p.heatCap,generated*.85);
      const estimatedLoss=demand(p);
      const need=p.farm.request===false ? 0 : estimatedLoss;
      const serving=p.farm.request===true && p.farm.feedback===true;
      const direct=serving && p.farm.transfer===true ? Math.min(need,rec) : 0;
      const before=p.store;
      const excess=Math.max(0,rec-direct), deficit=Math.max(0,need-direct);
      // The synthetic water tank sits on the farm circulation loop upstream of the
      // greenhouse regulator. A pump loss blocks both tank flows. A closed regulator
      // can still allow the tank to charge, but cannot deliver heat to the building.
      const tankConnected=p.storeCap>0 && p.farm.transfer===true;
      const charge=Math.min(excess,tankConnected?60:0,(p.storeCap-before)/DT);
      const discharge=Math.min(deficit,tankConnected && serving?100:0,before/DT);
      p.store=advance?clamp(before+(charge-discharge)*DT,0,p.storeCap):before;
      const backupDeliverable=p.backup && p.farm.backup===true && serving && (p.kind==="air" || p.farm.transfer===true);
      const backup=backupDeliverable?Math.min(p.backupCap,Math.max(0,deficit-discharge)):0;
      const unmet=Math.max(0,deficit-discharge-backup);
      p.heat={generated,rec,estimatedLoss,need,direct,charge,discharge,backup,unmet,uncaptured:generated-rec,recoverySpill:rec-direct-charge,rejected:generated-direct-charge,before,store:p.store};
      p.heat.demandSource=p.greenhouseTemperatureC==null?"OUTDOOR_MODEL":"GATEWAY_INDOOR_AND_OUTDOOR_MODEL";
      p.heat.regime=unmet>0?"SHORTFALL":backup>0?"FARM BACKUP":discharge>0?"BUFFER DISCHARGE":direct>0?"DIRECT HEAT":"NO DEMAND";
      p.heat.bufferHours=discharge>0?p.store/discharge:null;
      p.status=p.trip?"RECOVERY HOLD":!reachable(p)?"OFFLINE / HELD":p.hazard!=="CLEAR"?"RESTRICTED":p.power===0?"POWER CAPPED":"AVAILABLE";
      if(unmet>0.01)event("HEAT_DEFICIT",p.id,round(unmet)+" kW unmet; backup limited or unavailable.");
    }
    last={grid:grid.snapshot(),network:network.snapshot(),inheritedExcessKW,elapsedHours:advance?DT:0,queued:jobs.filter(j=>j.state==="QUEUED").length,held:jobs.filter(j=>j.state==="HELD_UNCONFIRMED").length};
    return snapshot();
  }
  function scenario(id){
    const p=key=>pods.find(x=>x.id===key);
    switch(id){
      case "cold": p("L-03").outside=-12;p("L-03").forecast=-16;event("FORECAST","L-03","Synthetic cold front; scheduling favors useful heat subject to caps.");break;
      case "volcano":{
        lastExposure=fleetExposure.fixtureExposure("volcano");
        for(const id of lastExposure.holdPodIds) geometryHolds.add(id);
        for(const area of Object.keys(hazards)){
          if(pods.filter(q=>q.risk===area).every(q=>geometryHolds.has(q.id))) hazards[area]="SEVERE";
        }
        for (const impact of lastExposure.impacts) {
          const q=p(impact.podId);
          if(impact.network==="unavailable") q.links=[false,false];
          if(impact.network==="degraded") q.links[0]=false;
        }
        for(const id of lastExposure.accessRestrictedPodIds) accessBlocked.add(id);
        roadClosed=accessBlocked.size>0;
        event("HAZARD","SW","Synthetic footprint intersects pod or power infrastructure; affected sites held.");break;
      }
      case "watch":hazards.SW="WATCH";event("HAZARD","SW","SIMULATED watch; no new movable workload at scoped sites.");break;
      case "ash":p("XS-04").cooling=false;event("ASH","XS-04","Synthetic unsafe air path; local protective hold, no vent actuator.");break;
      case "fibre1":p("L-02").links[0]=false;event("NETWORK","L-02","First simulated fibre route lost; alternative remains.");break;
      case "fibre2":p("L-02").links=[false,false];event("NETWORK","L-02","Both routes unavailable; last assigned work held, no new assignment.");break;
      case "trench":for(const q of pods.filter(q=>q.feeder==="N1"))q.links=[false,false];
        event("NETWORK","N1","Shared civil-works failure on synthetic common corridor; both northern gateways isolated.");break;
      case "road":{
        lastExposure=fleetExposure.fixtureExposure("road");
        for(const id of lastExposure.accessRestrictedPodIds) accessBlocked.add(id);
        roadClosed=accessBlocked.size>0;
        event("ACCESS","SW","Synthetic road intersection restricts technician access and inspection.");break;
      }
      case "clear_hazard":geometryHolds.clear();hazards.SW="CLEAR";event("HAZARD","SW","Synthetic hazard cleared. Existing holds and road access restrictions remain.");break;
      case "reopen_road":accessBlocked.clear();roadClosed=false;event("ACCESS","SW","Synthetic field access reopened. Existing holds remain pending review.");break;
      case "night":{
        if(!jobs.some(j=>j.id==="J-NIGHT-1")) {
          const readyStep=step+1, stepsPerDay=24/DT, morning=7/DT;
          let deadlineStep=readyStep-readyStep%stepsPerDay+morning;
          if(readyStep>=deadlineStep) deadlineStep+=stepsPerDay;
          for(let i=1;i<=8;i++) jobs.push({...portableJob("J-NIGHT-"+i),kind:"OVERNIGHT BATCH",
            readyStep,deadlineStep,durationSteps:2,remainingSteps:2,demandWindow:{startUTC:22,endUTC:7}});
        }
        event("DEMAND","FLEET","Overnight demand from another time zone; only Icelandic hosts may run it.");break;
      }
      case "training":if(!jobs.some(j=>j.id==="J-TRAIN"))jobs.push({...portableJob("J-TRAIN"),kind:"TIGHT TRAINING",gpus:128,coupling:"TIGHT"});
        event("DEMAND","FLEET","128-GPU co-located training request; cross-farm slots cannot form one fabric.");break;
      case "uplink":linkCaps={"uplink-core":10};event("NETWORK","FLEET","Shared synthetic uplink reduced to 10 Mbit/s.");break;
      case "substation":limits.N=80;event("GRID","N","North substation allocation reduced.");break;
      case "transmission":limits.TX=220;event("GRID","TX","Fleet transmission allocation reduced; protect other customers' base load and reserve.");break;
      case "grid":limits.N=130;limits.N1=115;event("GRID","N1","Synthetic shared utility allocation reduced; feasible scheduling only.");break;
      case "sensor":p("L-03").sensor="INVALID";event("SENSOR","L-03","Critical input invalid; local protection modeled.");break;
      case "cooling":p("L-03").cooling=false;event("COOLING","L-03","Synthetic pump/cooling fault; local protection modeled.");break;
      case "backup":p("L-05").backup=false;event("BACKUP","L-05","Synthetic farm backup unavailable; deficits shown, not hidden.");break;
      case "hazard_stale":hazards.SW="UNKNOWN";event("HAZARD","SW","Synthetic official feed stale; not all-clear; new portable work blocked.");break;
      case "central":central=false;event("CONTROL","FLEET","Synthetic central partition; no new jobs; local protection remains.");break;
      case "restore":central=true;limits={...baseline,TX:810};roadClosed=false;accessBlocked.clear();geometryHolds.clear();lastExposure=null;linkCaps={};hazards={NORTH:"CLEAR",EAST:"CLEAR",SW:"CLEAR"};for(const q of pods){q.links=[true,true];q.cooling=true;q.sensor="SIMULATED";q.backup=true;q.outside=configs.find(c=>c.id===q.id).outside;q.forecast=q.outside;}event("RECOVERY","FLEET","Synthetic inputs restored; protective holds remain latched until explicit simulated review.");break;
      case "review":for(const q of pods){if(q.trip&&q.cooling&&q.edgeHealth!=="FAULT"&&q.sensor==="SIMULATED"&&!accessBlocked.has(q.id)&&!geometryHolds.has(q.id)&&hazards[q.risk]==="CLEAR"&&reachable(q)){q.trip=false;q.edgeLatched=false;q.reason="";event("SIM_REVIEW",q.id,"Synthetic review released modeled hold. No real restart authorization.");}}break;
      default:throw Error("Unknown scenario");
    }
    return tick();
  }
  function setEdgeHealth(podId,status) {
    const pod=pods.find(p=>p.id===podId);
    if (!pod || !["UNKNOWN","FAULT","HEALTHY"].includes(status)) throw Error("Unknown gateway or health status");
    if (pod.edgeHealth===status) return snapshot();
    pod.edgeHealth=status;
    if(status!=="HEALTHY")pod.greenhouseTemperatureC=null;
    if(status==="FAULT")pod.edgeLatched=true;
    event("GATEWAY",podId,"Gateway health changed to "+status);
    return schedule(false);
  }
  function setFarmAvailability(podId,observed) {
    const pod=pods.find(p=>p.id===podId);
    const keys=["transfer","backup","request","feedback"];
    if (!pod || !observed || !keys.every(k=>[true,false,null].includes(observed[k]))) throw Error("Invalid farm availability");
    if (keys.every(k=>pod.farm[k]===observed[k])) return snapshot();
    pod.farm=Object.fromEntries(keys.map(k=>[k,observed[k]]));
    event("FARM_HEAT_PATH",podId,"Updated farm-side transfer, backup and regulator observations.");
    return schedule(false);
  }
  function setGreenhouseTemperature(podId,temperature) {
    const pod=pods.find(p=>p.id===podId);
    if (!pod || (temperature!==null && (!Number.isFinite(temperature) || temperature < -50 || temperature > 75)))
      throw Error("Unknown pod or out-of-model greenhouse temperature");
    if(pod.edgeHealth==="FAULT" || pod.edgeHealth==="UNKNOWN") temperature=null;
    if(pod.greenhouseTemperatureC===temperature) return snapshot();
    pod.greenhouseTemperatureC=temperature;
    return schedule(false);
  }
  function snapshot(){return JSON.parse(JSON.stringify({step,central,pods,limits:last.grid?.limits||{},jobs,events,used:last.grid?.used||{},headroom:last.grid?.headroom||{},inheritedExcessKW:last.inheritedExcessKW||{},elapsedHours:last.elapsedHours??0,exposure:lastExposure,network:last.network,access:{southwestRoadClosed:roadClosed,restrictedPodIds:[...accessBlocked]},queued:last.queued||0,held:last.held||0,hazards,dtHours:DT}));}
  reset();return {reset,tick,scenario,snapshot,setEdgeHealth,setGreenhouseTemperature,setFarmAvailability};
}

function runNexusTests(){
  const checks=[];const check=(name,fn)=>{try{fn();checks.push({name,pass:true});}catch(e){checks.push({name,pass:false,error:String(e)});}};
  const ok=(c,m)=>{if(!c)throw Error(m);};const near=(a,b)=>Math.abs(a-b)<1e-6;
  const invariant=s=>{
    for(const k in s.used)ok(s.used[k]<=s.limits[k]+(s.inheritedExcessKW[k]||0)+1e-9,"shared power exceeded "+k);
    const ids=s.pods.flatMap(p=>p.alloc);ok(new Set(ids).size===ids.length,"duplicate portable allocation");
    for(const p of s.pods){const h=p.heat;ok(p.power<=p.cap+1e-9,"pod cap");ok(p.alloc.length+p.pinnedActive<=p.slots,"slot cap");
      ok(p.pinnedActive<=p.pinned,"pinned cap");ok(p.store>=0&&p.store<=p.storeCap,"store bounds");
      ok(near(h.before+(h.charge-h.discharge)*s.elapsedHours,h.store),"storage balance");
      ok(near(h.generated,h.direct+h.charge+h.rejected),"heat balance");ok(near(h.need,h.direct+h.discharge+h.backup+h.unmet),"demand balance");ok(!(h.charge>0&&h.discharge>0),"simultaneous store");
      if(p.trip)ok(p.power===0&&p.alloc.length===0&&p.pinnedActive===0,"trip permits compute");
    }
  };
  check("Normal fleet: power, slot and thermal balances",()=>invariant(createNexus().snapshot()));
  check("Cold-front placement changes and remains feasible",()=>{const e=createNexus(),a=e.snapshot().pods.find(p=>p.id==="L-03").alloc.length,b=e.scenario("cold");invariant(b);ok(b.pods.find(p=>p.id==="L-03").alloc.length>a,"cold site did not gain work");});
  check("Regional severe event isolates both affected pods",()=>{const e=createNexus(),s=e.scenario("volcano");invariant(s);ok(s.pods.filter(p=>p.risk==="SW").every(p=>p.trip&&p.power===0),"scope failure");ok(s.queued>0||s.jobs.filter(j=>j.state==="RUNNING").every(j=>!["XS-04","L-05"].includes(j.site)),"unsafe scheduling");});
  check("Pinned capacity is interrupted, never reassigned",()=>{const s=createNexus().scenario("volcano");ok(s.pods.filter(p=>p.risk==="SW").every(p=>p.pinnedActive===0&&p.pinned===2),"pinning");});
  check("Single fibre failure retains reachability",()=>{const s=createNexus().scenario("fibre1");ok(s.pods.find(p=>p.id==="L-02").status==="AVAILABLE","redundancy");invariant(s);});
  check("Dual fibre failure holds prior portable jobs without duplicate assignment",()=>{const e=createNexus(),prev=e.snapshot().jobs.filter(j=>j.site==="L-02").map(j=>j.id),s=e.scenario("fibre2");ok(prev.length>0,"fixture lacks jobs");ok(prev.every(id=>s.jobs.some(j=>j.id===id&&j.site==="L-02"&&j.state==="HELD_UNCONFIRMED")),"lease hold");invariant(s);});
  check("Shared power curtailment never oversubscribes",()=>invariant(createNexus().scenario("grid")));
  check("Invalid critical sensor triggers modeled local hold",()=>{const s=createNexus().scenario("sensor");ok(s.pods.find(p=>p.id==="L-03").trip,"sensor");invariant(s);});
  check("Ash affects XS air path; no remote vent command",()=>{const s=createNexus().scenario("ash");ok(s.pods.find(p=>p.id==="XS-04").trip,"ash");invariant(s);});
  check("Stale hazard data blocks new portable work",()=>{const s=createNexus().scenario("hazard_stale");ok(s.pods.filter(p=>p.risk==="SW").every(p=>p.alloc.length===0),"unknown treated as clear");invariant(s);});
  check("Thermal buffer empties and unavailable backup exposes deficit",()=>{const e=createNexus();e.scenario("volcano");e.scenario("backup");let s;for(let i=0;i<30;i++)s=e.tick();const p=s.pods.find(p=>p.id==="L-05");ok(near(p.store,0)&&p.heat.unmet>0,"hidden deficit");invariant(s);});
  check("Restored inputs never automatically clear protective holds",()=>{const e=createNexus();e.scenario("volcano");const s=e.scenario("restore");ok(s.pods.filter(p=>p.risk==="SW").every(p=>p.trip),"automatic restart");invariant(s);});
  check("Simulated review cannot clear active severe event",()=>{const e=createNexus();e.scenario("volcano");const s=e.scenario("review");ok(s.pods.filter(p=>p.risk==="SW").every(p=>p.trip),"unsafe review");});
  check("Explicit simulated review releases cleared modeled hold",()=>{const e=createNexus();e.scenario("volcano");e.scenario("restore");const s=e.scenario("review");ok(s.pods.every(p=>!p.trip),"review");invariant(s);});
  check("Central partition holds existing jobs and local failure still trips",()=>{const e=createNexus(),s=e.scenario("central");ok(!s.central&&s.held>0&&s.jobs.every(j=>j.state!=="RUNNING"),"central partition");invariant(s);const t=e.scenario("cooling");ok(t.pods.find(p=>p.id==="L-03").trip,"local protection not independent");invariant(t);});
  check("Combined fault sequence conserves modeled heat and power",()=>{const e=createNexus();for(const a of ["cold","fibre2","grid","volcano","backup","sensor","central","restore","review"])invariant(e.scenario(a));});
  check("Reset reproducibility",()=>{const e=createNexus(),a=JSON.stringify(e.snapshot());e.scenario("volcano");ok(JSON.stringify(e.reset())===a,"non-deterministic reset");});
  return checks;
}
if (typeof module !== "undefined" && module.exports) module.exports={createNexus,runNexusTests};
