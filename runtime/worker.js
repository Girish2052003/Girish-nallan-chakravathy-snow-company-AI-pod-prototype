'use strict';

// A worker only holds synthetic job IDs. Its generation fence is scoped to the
// lifetime of this gateway process; a new gateway starts with an empty workset.
function createWorker({fetchImpl=fetch, monotonic=()=>performance.now(), execution=null}={}) {
  let generation = null, revision = 0, work = [], busy = false, faultEpoch = 0;
  let leaseUntil=0, timer;
  function stop() { clearTimeout(timer); leaseUntil=0; work=[]; return execution?.stop(); }
  function protect() { faultEpoch++; stop(); }
  function snapshot() {
    if (monotonic() >= leaseUntil) stop();
    return {generation, revision, work:[...work], ...(execution?{execution:execution.snapshot()}: {})};
  }
  async function sync({url, token, pod_id, boot_id, locallyHeld, isLocallyHeld = () => locallyHeld}) {
    if (busy) return;
    busy = true;
    const startEpoch = faultEpoch;
    try {
      const headers = {Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', 'X-Nexus-Boot': boot_id};
      const reply = await fetchImpl(url + '/api/dispatch', {headers, signal: AbortSignal.timeout(2500), redirect: 'error'});
      if (!reply.ok) throw Error('Dispatch GET returned ' + reply.status);
      const intent = await reply.json();
      const expiry=Date.parse(intent.expires_at), now=Date.now();
      if (!Number.isFinite(expiry) || expiry<=now || expiry>now+10000) throw Error('Expired or invalid workset');
      if (intent.version !== 1 || intent.scope !== 'SIMULATION_ONLY' || intent.action !== 'REPLACE_SYNTHETIC_WORKSET' ||
          intent.pod_id !== pod_id || typeof intent.generation !== 'string' || (generation && generation !== intent.generation) ||
          !Number.isSafeInteger(intent.revision) || intent.revision < Math.max(1, revision) || !Array.isArray(intent.work) ||
          intent.work.length > 256 || intent.work.some(id => typeof id !== 'string' || !/^J-[0-9A-Z-]+$/.test(id)) ||
          new Set(intent.work).size !== intent.work.length) throw Error('Invalid synthetic dispatch');
      let held = locallyHeld || isLocallyHeld() || faultEpoch !== startEpoch;
      generation = intent.generation;
      revision = intent.revision;
      const stopped=stop();
      if(execution){await stopped;held=held||isLocallyHeld()||faultEpoch!==startEpoch;}
      if (!held) {
        work=[...intent.work];
        const remaining=Math.min(expiry-Date.now(),5000);
        if (remaining<=0) throw Error('Workset expired before apply');
        leaseUntil=monotonic()+remaining;
        timer=setTimeout(stop,remaining).unref();
      }
      const result = await fetchImpl(url + '/api/result', {method:'POST', headers, redirect:'error', signal:AbortSignal.timeout(2500),
        body:JSON.stringify({version:1, pod_id, generation, revision, outcome:held?'LOCAL_HOLD':'APPLIED', applied:work})});
      if (!result.ok) throw Error('Dispatch readback returned ' + result.status);
      if(execution&&!held){
        if(isLocallyHeld()||faultEpoch!==startEpoch||monotonic()>=leaseUntil){await stop();return;}
        execution.start({podId:pod_id,generation,revision,jobs:[...work],leaseUntil,expiresAt:intent.expires_at});
      }
    } catch (error) {
      // Ambiguous delivery or a new restriction cannot authorize local work.
      const stopped=stop();if(execution)await stopped;
      throw error;
    } finally { busy = false; }
  }
  return {sync, protect, snapshot};
}
module.exports = {createWorker};
