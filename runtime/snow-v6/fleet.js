'use strict';
// Direct advisory scope and shared dependencies are distinct from plant state.
function fleetView(sites,notices,now){
  if(!Number.isSafeInteger(now)||now<0)throw Error('TIME');
  const ids=new Set();
  for(const s of sites){
    const hasTime=s.receivedAt!=null;
    if(ids.has(s.id)||!Array.isArray(s.dependencies)||
      (hasTime&&(!Number.isSafeInteger(s.receivedAt)||s.receivedAt<0||s.receivedAt>now))||
      (s.ash!=null&&(typeof s.ash!=='boolean'||!hasTime)))throw Error('SITE');
    ids.add(s.id);
  }
  for(const n of notices){
    if(!['IMO_ADVISORY_FIXTURE','EXERCISE'].includes(n.source)||!Array.isArray(n.siteIds)||
      !Array.isArray(n.affectedDependencies)||!Number.isSafeInteger(n.issuedAt)||!Number.isSafeInteger(n.expiresAt)||n.expiresAt<n.issuedAt)throw Error('NOTICE');
  }
  return sites.map(s=>({
    site:s.id,
    local:{state:s.ash==null?'UNKNOWN':now-s.receivedAt>30?'STALE':'OBSERVED',
      ash:s.ash??null,observedAt:s.receivedAt??null},
    warnings:notices.flatMap(n=>{
      const direct=n.siteIds.includes(s.id), shared=s.dependencies.filter(d=>n.affectedDependencies.includes(d));
      return direct||shared.length?[{notice:n.id,source:n.source,direct,shared,
        state:now<n.issuedAt?'NOT_YET_VALID':now>=n.expiresAt?'EXPIRED':'ACTIVE'}]:[];
    })
  }));
}
module.exports={fleetView};
