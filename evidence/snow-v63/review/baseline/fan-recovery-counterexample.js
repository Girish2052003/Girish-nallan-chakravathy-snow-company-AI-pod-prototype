'use strict';
// Historical compound-fault witness against main45df256. No physical operation.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const repo=path.resolve(process.argv[2]||path.join(__dirname,'../../../snow-nexus'));
const {create,step,snapshot}=require(path.join(repo,'runtime/snow-v6/model'));
const go=(s,at,kind,fields={})=>step(s,{at,kind,...fields});
function fanFailure(state){
 let s=go(state,302,'fan',{failed:true});s=go(s,302,'cap-link',{available:false});
 s=go(s,302,'pdu-observation',{id:'P',servers:[1],currentA:30,quality:'SIMULATED',observedAt:302});
 s=go(s,312,'clock');assert.equal(s.servers[0].on,false);assert.deepEqual(s.shed,[1]);
 s=go(s,313,'cap-link',{available:true});s=go(s,314,'fan',{failed:false});return snapshot(s);
}
const fresh=fanFailure(create());
let previousFeedRecovery=go(create(),0,'feeds',{count:1});previousFeedRecovery=go(previousFeedRecovery,1,'feeds',{count:2});
previousFeedRecovery=go(previousFeedRecovery,301,'clock');assert(previousFeedRecovery.servers.every(s=>s.capW===null&&s.on));
const previous=fanFailure(previousFeedRecovery);
assert.equal(fresh.servers[0].on,false);assert.equal(fresh.shedRecoveryRequired,true);
assert.equal(previous.servers[0].on,true);assert.equal(previous.shedRecoveryRequired,false);
console.log(JSON.stringify({counterexample:'EXPIRED_FEED_RECOVERY_REAUTHORIZES_LATER_FAN_ONLY_SHED',
 sourceSha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(repo,'runtime/snow-v6/model.js'))).digest('hex'),
 freshFanEpisode:{server1On:fresh.servers[0].on,running:fresh.running,recoveryRequired:fresh.shedRecoveryRequired,basis:fresh.shedRecoveryBasis},
 sameFanEpisodeAfterUnrelatedCompletedFeedRecovery:{server1On:previous.servers[0].on,running:previous.running,recoveryRequired:previous.shedRecoveryRequired,basis:previous.shedRecoveryBasis},
 scope:'Simulated state transition; does not assert physical reenergization.'},null,2));
