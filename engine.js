/* SNOW NEXUS: independent synthetic reference model. NO LIVE I/O OR ACTUATION. */
function createNexus(){
  const DT=.25, clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), round=x=>Math.round(x*100)/100;
  const configs=[
    {id:"XS-01",name:"North farm · XS",kind:"air",risk:"NORTH",feeder:"N1",region:"N",slots:8,idle:7,per:10,cap:89,heatCap:5,ua:.12,target:18,outside:1,storeCap:0,backupCap:4,pinned:2},
    {id:"L-02",name:"North farm · 40 ft",kind:"water",risk:"NORTH",feeder:"N1",region:"N",slots:16,idle:12,per:12,cap:220,heatCap:212,ua:7,target:20,outside:5,storeCap:290,backupCap:130,pinned:2},
    {id:"L-03",name:"East farm · 40 ft",kind:"water",risk:"EAST",feeder:"E1",region:"E",slots:16,idle:12,per:12,cap:220,heatCap:212,ua:7,target:20,outside:9,storeCap:290,backupCap:130,pinned:2},
    {id:"XS-04",name:"Southwest farm · XS",kind:"air",risk:"SW",feeder:"S1",region:"S",slots:8,idle:7,per:10,cap:89,heatCap:5,ua:.12,target:18,outside:3,storeCap:0,backupCap:4,pinned:2},
    {id:"L-05",name:"Southwest farm · 40 ft",kind:"water",risk:"SW",feeder:"S1",region:"S",slots:16,idle:12,per:12,cap:220,heatCap:212,ua:7,target:20,outside:4,storeCap:290,backupCap:130,pinned:2}
  ];
  const baseline={N:280,N1:265,E:220,E1:210,S:280,S1:265};
  let pods,limits,jobs,events,step,central,hazards,last;
  function event(type,site,detail){events.unshift({step,type,site,detail}); if(events.length>250)events.pop();}
  function reset(){
    pods=configs.map(c=>({...c,forecast:c.outside,store:c.storeCap*.65,links:[true,true],sensor:"SIMULATED",cooling:true,backup:true,trip:false,reason:"",hazard:"CLEAR",held:false,alloc:[],power:0,heat:{}}));
    limits={...baseline}; jobs=Array.from({length:30},(_,i)=>({id:"J-"+String(i+1).padStart(2,"0"),site:null,state:"QUEUED",kind:"RESTARTABLE"}));
    events=[];step=0;central=true;hazards={NORTH:"CLEAR",EAST:"CLEAR",SW:"CLEAR"};last={};
    event("RESET","FLEET","Synthetic fleet initialized; no physical devices or live warnings.");
    return tick();
  }
  function reachable(p){return central&&p.links.some(Boolean);}
  function demand(p,t=p.outside){return Math.max(0,p.ua*(p.target-t));}
  function localSafe(p){return !p.trip&&p.cooling&&p.sensor==="SIMULATED"&&p.hazard!=="SEVERE";}
  function candidate(p){return localSafe(p)&&reachable(p)&&p.hazard==="CLEAR";}
  function tick(){
    step++;
    const previous=new Map(jobs.map(j=>[j.id,j.site]));
    const priorAlloc=new Map(pods.map(p=>[p.id,p.alloc.slice()]));
    const used=Object.fromEntries(Object.keys(limits).map(k=>[k,0]));
    const inc=(p,k)=>{p.power+=k;used[p.region]+=k;used[p.feeder]+=k;};
    const fits=(p,k)=>p.power+k<=p.cap+1e-9&&used[p.region]+k<=limits[p.region]+1e-9&&used[p.feeder]+k<=limits[p.feeder]+1e-9;
    for(const p of pods){
      p.hazard=hazards[p.risk];
      if((p.hazard==="SEVERE"||!p.cooling||p.sensor!=="SIMULATED")&&!p.trip){
        p.trip=true;p.reason=p.hazard==="SEVERE"?"Synthetic severe hazard":!p.cooling?"Synthetic cooling failure":"Synthetic critical sensor fault";
        event("PROTECTIVE_HOLD",p.id,p.reason+"; modeled local protection, not a physical command.");
      }
      p.alloc=[];p.power=0;p.pinnedActive=0;p.held=false;
      if(localSafe(p)&&fits(p,p.idle))inc(p,p.idle);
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
      const p=pods.find(x=>x.id===j.site);
      if(p&&!reachable(p)){
        j.state="HELD_UNCONFIRMED";p.held=true;
        if(p.power>0&&p.alloc.length+p.pinnedActive<p.slots&&fits(p,p.per)){
          p.alloc.push(j.id);inc(p,p.per);
        }
      }else{j.site=null;j.state="QUEUED";}
    }
    function score(p){
      const predicted=demand(p,p.forecast);
      const marginal=Math.max(0,Math.min(p.heatCap,p.power*.85+p.per*.85,predicted)-Math.min(p.heatCap,p.power*.85,predicted));
      return marginal*10 + (p.storeCap>0?Math.min(1,(p.storeCap-p.store)/p.storeCap):0) - (p.alloc.length+p.pinnedActive)/p.slots;
    }
    for(const j of jobs.filter(j=>j.state==="QUEUED")){
      const choices=pods.filter(p=>candidate(p)&&p.power>0&&p.alloc.length+p.pinnedActive<p.slots&&fits(p,p.per))
        .sort((a,b)=>score(b)-score(a)||a.id.localeCompare(b.id));
      if(!choices.length)continue;
      const p=choices[0];p.alloc.push(j.id);inc(p,p.per);j.site=p.id;j.state="RUNNING";
    }
    for(const j of jobs){
      const from=previous.get(j.id);
      if(from&&j.site!==from)event("WORKLOAD",j.site||"QUEUE",j.id+" from "+from+" → "+(j.site||"queue")+" (synthetic restartable job)");
    }
    for(const p of pods){
      const generated=p.power*.85, rec=Math.min(p.heatCap,generated);
      const need=demand(p);
      const direct=Math.min(need,rec);
      const before=p.store;
      const excess=Math.max(0,rec-direct), deficit=Math.max(0,need-direct);
      const charge=Math.min(excess,p.storeCap?60:0,(p.storeCap-before)/DT);
      const discharge=Math.min(deficit,p.storeCap?100:0,before/DT);
      p.store=clamp(before+(charge-discharge)*DT,0,p.storeCap);
      const backup=p.backup?Math.min(p.backupCap,Math.max(0,deficit-discharge)):0;
      const unmet=Math.max(0,deficit-discharge-backup);
      p.heat={generated,rec,need,direct,charge,discharge,backup,unmet,rejected:generated-direct-charge,before,store:p.store};
      p.status=p.trip?"RECOVERY HOLD":!reachable(p)?"OFFLINE / HELD":p.hazard!=="CLEAR"?"RESTRICTED":p.power===0?"POWER CAPPED":"AVAILABLE";
      if(unmet>0.01)event("HEAT_DEFICIT",p.id,round(unmet)+" kW unmet; backup limited or unavailable.");
    }
    last={used,queued:jobs.filter(j=>j.state==="QUEUED").length,held:jobs.filter(j=>j.state==="HELD_UNCONFIRMED").length};
    return snapshot();
  }
  function scenario(id){
    const p=key=>pods.find(x=>x.id===key);
    switch(id){
      case "cold": p("L-03").outside=-12;p("L-03").forecast=-16;event("FORECAST","L-03","Synthetic cold front; scheduling favors useful heat subject to caps.");break;
      case "volcano": hazards.SW="SEVERE";event("HAZARD","SW","SIMULATED severe volcanic hazard; correlated southwest sites excluded.");break;
      case "watch":hazards.SW="WATCH";event("HAZARD","SW","SIMULATED watch; no new movable workload at scoped sites.");break;
      case "ash":p("XS-04").cooling=false;event("ASH","XS-04","Synthetic unsafe air path; local protective hold, no vent actuator.");break;
      case "fibre1":p("L-02").links[0]=false;event("NETWORK","L-02","First simulated fibre route lost; alternative remains.");break;
      case "fibre2":p("L-02").links=[false,false];event("NETWORK","L-02","Both routes unavailable; last assigned work held, no new assignment.");break;
      case "grid":limits.N=130;limits.N1=115;event("GRID","N1","Synthetic shared utility allocation reduced; feasible scheduling only.");break;
      case "sensor":p("L-03").sensor="INVALID";event("SENSOR","L-03","Critical input invalid; local protection modeled.");break;
      case "cooling":p("L-03").cooling=false;event("COOLING","L-03","Synthetic pump/cooling fault; local protection modeled.");break;
      case "backup":p("L-05").backup=false;event("BACKUP","L-05","Synthetic farm backup unavailable; deficits shown, not hidden.");break;
      case "hazard_stale":hazards.SW="UNKNOWN";event("HAZARD","SW","Synthetic official feed stale; not all-clear; new portable work blocked.");break;
      case "central":central=false;event("CONTROL","FLEET","Synthetic central partition; no new jobs; local protection remains.");break;
      case "restore":central=true;limits={...baseline};hazards={NORTH:"CLEAR",EAST:"CLEAR",SW:"CLEAR"};for(const q of pods){q.links=[true,true];q.cooling=true;q.sensor="SIMULATED";q.backup=true;q.outside=configs.find(c=>c.id===q.id).outside;q.forecast=q.outside;}event("RECOVERY","FLEET","Synthetic inputs restored; protective holds remain latched until explicit simulated review.");break;
      case "review":for(const q of pods){if(q.trip&&q.cooling&&q.sensor==="SIMULATED"&&hazards[q.risk]==="CLEAR"&&reachable(q)){q.trip=false;q.reason="";event("SIM_REVIEW",q.id,"Synthetic review released modeled hold. No real restart authorization.");}}break;
      default:throw Error("Unknown scenario");
    }
    return tick();
  }
  function snapshot(){return JSON.parse(JSON.stringify({step,central,pods,limits,jobs,events,used:last.used||{},queued:last.queued||0,held:last.held||0,hazards,dtHours:DT}));}
  reset();return {reset,tick,scenario,snapshot};
}

function runNexusTests(){
  const checks=[];const check=(name,fn)=>{try{fn();checks.push({name,pass:true});}catch(e){checks.push({name,pass:false,error:String(e)});}};
  const ok=(c,m)=>{if(!c)throw Error(m);};const near=(a,b)=>Math.abs(a-b)<1e-6;
  const invariant=s=>{
    for(const k in s.used)ok(s.used[k]<=s.limits[k]+1e-9,"shared power exceeded "+k);
    const ids=s.pods.flatMap(p=>p.alloc);ok(new Set(ids).size===ids.length,"duplicate portable allocation");
    for(const p of s.pods){const h=p.heat;ok(p.power<=p.cap+1e-9,"pod cap");ok(p.alloc.length+p.pinnedActive<=p.slots,"slot cap");
      ok(p.pinnedActive<=p.pinned,"pinned cap");ok(p.store>=0&&p.store<=p.storeCap,"store bounds");
      ok(near(h.before+(h.charge-h.discharge)*s.dtHours,h.store),"storage balance");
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
