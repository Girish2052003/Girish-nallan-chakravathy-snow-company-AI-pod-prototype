'use strict';
// Local synthetic dataset boundary. Only manifests/digests cross the worker IPC boundary.
module.exports=(function dataFactory(){
  const idRe=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  const label=x=>typeof x==="string"&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(x);
  function check(c,m){if(!c)throw Error(m);}
  function scope(j){check(j&&idRe.test(j.id)&&label(j.tenant)&&label(j.profile)&&label(j.site)&&Number.isInteger(j.seed),"DATASET_SCOPE");return {id:j.id,tenant:j.tenant,site:j.site,profile:j.profile};}
  function validateRows(train,test){
    check(Array.isArray(train)&&train.length===512&&Array.isArray(test)&&test.length===192,"DATASET_COUNTS");
    const seen=new Set();
    for(const row of [...train,...test]){
      check(Array.isArray(row)&&row.length===3&&row.slice(0,2).every(x=>Number.isFinite(x)&&Math.abs(x)<=1)&&[0,1].includes(row[2]),"DATASET_ROW");
      const key=JSON.stringify(row.slice(0,2));check(!seen.has(key),"DATASET_SPLIT_OVERLAP");seen.add(key);
    }
  }
  function manifest(j,train,test,hash,adapter=null){
    validateRows(train,test);
    const common={...scope(j),purpose:"synthetic-binary-learning",source:"generated-numeric:"+j.profile,license:"synthetic-demo-only",quality:"SIMULATED",splitMethod:"separate-seeded-generators-v1",trainCount:train.length,testCount:test.length,trainHash:hash(train),testHash:hash(test)};
    return adapter?{schemaVersion:2,...common,adapter}: {schemaVersion:1,...common};
  }
  function build(j,generator,hash,adapter=null){
    const train=generator(j.seed,512),test=generator(j.seed^0x6a09e667,192);
    const m=manifest(j,train,test,hash,adapter);return {manifest:m,manifestHash:hash(m),train,test};
  }
  function verify(record,j,hash,expected,expectedAdapter=null){
    check(record&&record.manifest&&typeof expected==="string","DATASET_MANIFEST");
    check([1,2].includes(record.manifest.schemaVersion),'DATASET_SCHEMA');if(record.manifest.schemaVersion===2)check(expectedAdapter,'DATASET_ADAPTER_REQUIRED');
    const m=manifest(j,record.train,record.test,hash,record.manifest.schemaVersion===2?expectedAdapter:null);
    check(hash(m)===record.manifestHash&&hash(record.manifest)===record.manifestHash&&record.manifestHash===expected,"DATASET_INTEGRITY");
    return {manifest:m,train:record.train,test:record.test,manifestHash:record.manifestHash};
  }
  return {build,verify,validateRows};
})();
