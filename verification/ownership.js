'use strict';
// Finite asynchronous protocol abstraction. Each transition is atomic.
// One restartable job, two honest gateway processes, one durable authority.
// Per pod, 'held' is all possible outstanding grants (confirmed or pending).
// Offers arriving from an old generation are discarded by the runtime fence.
// Messages can be lost indefinitely, so this model asserts safety, not progress.
const assert = require('node:assert/strict');
function explore(earlyRelease = false) {
  const initial = {desired:0, pods:[0,1].map(()=>({held:false, grant:false, running:false, tripped:false}))};
  const signature = state => JSON.stringify(state);
  const seen = new Set([signature(initial)]), queue = [{state:initial, path:[]}];
  let transitions=0;
  for(let index=0; index<queue.length; index++){
    const {state,path}=queue[index];
    const {pods}=state;
    if(pods.filter(p=>p.running).length>1 || pods.some(p=>p.tripped && p.running)) {
      return {states:seen.size,transitions,counterexample:path};
    }
    function next(name,change){
      const s=structuredClone(state);
      change(s);
      const key=signature(s);
      transitions++;
      if(!seen.has(key)){seen.add(key);queue.push({state:s,path:[...path,name]});}
    }
    next('move desired job',s=>{s.desired=1-s.desired;});
    for(const id of [0,1]){
      const p=pods[id],other=pods[1-id];
      // A lost reply leaves the central reservation intact. Repeated polls
      // and duplicates need no additional state.
      const wanted=state.desired===id && !other.held && !p.tripped;
      next('offer '+id,s=>{
        const edge=s.pods[id];
        edge.grant=wanted;
        edge.held=earlyRelease ? wanted : edge.held || wanted;
      });
      next('apply latest offer '+id,s=>{s.pods[id].running=s.pods[id].grant && !s.pods[id].tripped;});
      if(p.running===p.grant || (!p.running && p.tripped)){
        next('deliver current revision readback '+id,s=>{
          const edge=s.pods[id];
          edge.held=edge.running;
          // Once release is observed a new grant needs a new reservation.
          edge.grant=edge.running;
        });
      }
      next('local trip '+id,s=>{s.pods[id].tripped=true;s.pods[id].running=false;});
      if(p.tripped)next('qualified local review '+id,s=>{s.pods[id].tripped=false;});
    }
  }
  return {states:seen.size,transitions,counterexample:null};
}
if(require.main===module){
  const actual=explore();
  assert.equal(actual.counterexample,null);
  const mutant=explore(true);
  assert.ok(mutant.counterexample);
  console.log('PASS exclusive applied job and local trip dominance across '+actual.states+' reachable states and '+actual.transitions+' transitions');
  console.log('PASS early-release mutation exposes duplicate execution: '+mutant.counterexample.join(' -> '));
}
module.exports={explore};
