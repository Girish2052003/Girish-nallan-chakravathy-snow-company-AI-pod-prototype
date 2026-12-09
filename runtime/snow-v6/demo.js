'use strict';
const {create,step,snapshot}=require('./model');
const {generateKeyPairSync,sign}=require('node:crypto');
const {controller}=require('./identity');
const {fleetView}=require('./fleet');
function demo(){
  let xs=create(), large=create('P40','L-01');
  const timeline=[];
  function event(at,kind,params={}){
    xs=step(xs,{at,kind,...params});
    const v=snapshot(xs);
    timeline.push({at,kind,running:v.running,podPath:v.transport,nocLastAt:xs.noc.last?.at??null,nocLastPath:xs.noc.last?.transport??null,buffer:v.buffered,
      localAlarms:v.alarms.map(a=>'P'+a.priority+':'+a.id),localCapW:v.servers[0].capW,jobs:v.jobs.map(j=>[j.id,j.owner])});
  }
  event(0,'job',{id:'checkpointed',portable:true,checkpoint:true,watts:13000});
  event(1,'job',{id:'pinned',portable:false,checkpoint:true,watts:9000});
  event(2,'wan',{fibre:false,cellular:true});
  event(3,'feeds',{count:1});
  event(4,'feeds',{count:2});
  event(5,'wan',{fibre:false,cellular:false});
  event(6,'ash',{active:true});
  event(7,'wan',{fibre:true,cellular:true});
  event(7,'ash',{active:false});event(7,'ash-review');
  event(305,'grid',{up:false});
  event(306,'release',{id:'checkpointed',fixtureStopReceipt:true});
  event(307,'release',{id:'pinned',fixtureStopReceipt:true});
  event(425,'clock');event(785,'clock');
  event(800,'grid',{up:true});event(920,'clock');event(950,'clock');event(1170,'clock');
  large=step(large,{at:0,kind:'clock'});
  const old=large.config;
  large=step(large,{at:1,kind:'config',version:2,settings:{samplePeriodS:10}});
  for(const [id,value,definition,observedAt] of [['PM-01',216,old,0],['HM-FARM',145,large.config,1]]){
    large=step(large,{at:2,kind:'meter',id,value,observedAt,configVersion:definition.version,configHash:definition.hash});
  }
  const ca=controller();ca.approvePod('XS-01','XS');
  const enrollment=[];
  for(const role of ['router','switch','bmc']){
    const key=generateKeyPairSync('ed25519'), newer=generateKeyPairSync('ed25519');
    const pod='XS-01', id=role+'-1';
    ca.enroll(ca.issue(pod,id,role),pod,id,role,key.publicKey);
    const auth=k=>{const c=ca.challenge(pod,id);return ca.authenticate(pod,id,c,sign(null,Buffer.from(c),k.privateKey));};
    const enrolled=auth(key);ca.rotate(pod,id,newer.publicKey);
    const priorKeyRejected=!auth(key), currentKeyAccepted=auth(newer);
    ca.revoke(pod,id);
    let revoked=false;try{ca.challenge(pod,id);}catch(e){if(e.message!=='DEVICE')throw e;revoked=true;}
    enrollment.push({role,enrolled,priorKeyRejected,currentKeyAccepted,revoked});
  }
  return {mode:'SIMULATION_ONLY',timeline,meterReadings:large.noc.receipts.filter(r=>r.kind==='meter'),
    fleet:[snapshot(xs),snapshot(large)].map(s=>({pod:s.pod,profile:s.profile,revision:s.revision,localAsh:s.localAsh})),
    advisoryView:fleetView([{id:xs.pod,dependencies:['DEMO-FIBRE'],ash:xs.ash,receivedAt:1170},{id:large.pod,dependencies:['DEMO-FIBRE'],ash:large.ash,receivedAt:1170}],
      [{id:'DEMO-ASH',source:'EXERCISE',siteIds:[xs.pod],affectedDependencies:['DEMO-FIBRE'],issuedAt:1170,expiresAt:1200}],1170),enrollment};
}
if(require.main===module)console.log(JSON.stringify(demo(),null,2));
module.exports={demo};
