'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const C=require('../runtime/commissioning');
require('./snow-v64-editor').contracts();
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-dossier-v5-'));
try{
 const now=Date.now(),date=n=>new Date(n).toISOString(),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
 assert.equal(C.missing().status,'BLOCKED_MISSING_EVIDENCE');assert.equal(C.missing().fieldAccepted,false);
 const manifest={version:1,scope:'SYNTHETIC_COMMISSIONING_FIXTURE',site:'DEMO',profile:'FLEET',records:[]},trust={version:1,scope:manifest.scope,site:manifest.site,signers:[]},privateKeys={};
 for(const role of new Set(Object.values(C.RULES))){const pair=crypto.generateKeyPairSync('ed25519');trust.signers.push({id:role,role,publicKey:pair.publicKey.export({type:'spki',format:'pem'})});privateKeys[role]=pair.privateKey;}
 const survey={site:'DEMO',coordinateSystem:'LOCAL_METRES_V1',frameId:'DEMO-FRAME',assets:[{id:'P1',kind:'site',geometry:[2,2]},{id:'F1',kind:'fibre',geometry:[[-1,3],[8,3]]},{id:'P2',kind:'site',geometry:[20,20]}]};
 const hazard={site:'DEMO',coordinateSystem:'LOCAL_METRES_V1',frameId:'DEMO-FRAME',kind:'SIGNED_HAZARD_EXERCISE',authorityReference:'EXERCISE-ONLY',validFrom:date(now-1000),validUntil:date(now+60000),polygon:[[0,0],[5,0],[5,5],[0,5]]};
 function sign(record){record.signature=crypto.sign(null,Buffer.from(JSON.stringify(C.signedBody(manifest,record))),privateKeys[record.signerId]).toString('base64');}
 for(const [kind,role] of Object.entries(C.RULES)){const doc=kind+'.json',body=kind==='SITE_SURVEY'?survey:kind==='HAZARD_FOOTPRINT'?hazard:{fixture:true,kind};const bytes=Buffer.from(JSON.stringify(body));fs.writeFileSync(path.join(dir,doc),bytes);const record={kind,revision:'DEMO-1',document:doc,sha256:sha(bytes),issuedAt:date(now-1000),expiresAt:date(now+60000),signerId:role};sign(record);manifest.records.push(record);}
 const save=()=>fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify(manifest));save();
 const all=C.inspectDossier(dir,trust,{now});assert.equal(all.report.status,'SYNTHETIC_REVIEW_READY');assert.equal(all.report.fieldAccepted,false);assert.equal(all.report.rows.length,19);
 const exposure=C.reviewExposure(all,{now});assert.equal(exposure.status,'SIGNED_EXPOSURE_REVIEW_ONLY');assert.deepEqual(exposure.impacts.map(x=>x.id).sort(),['F1','P1']);assert.equal(exposure.fieldAccepted,false);
 assert.equal(C.reviewExposure(all,{now:now+60001}).status,'BLOCKED_INVALID_OR_STALE_GEOMETRY');
 console.log('PASS signed private evidence dossier, role-pinned trust, all 19 document categories, signed geometry intersection and expiry; no field enablement');
 const r=manifest.records.find(x=>x.kind==='SNW-P001'),original=fs.readFileSync(path.join(dir,r.document));fs.appendFileSync(path.join(dir,r.document),' ');
 assert.equal(C.inspectDossier(dir,trust,{now}).report.rows.find(x=>x.kind===r.kind).status,'INVALID');fs.writeFileSync(path.join(dir,r.document),original);
 const expires=r.expiresAt;r.expiresAt=date(now-1);r.issuedAt=date(now-10000);sign(r);save();assert.equal(C.inspectDossier(dir,trust,{now}).report.rows.find(x=>x.kind===r.kind).status,'EXPIRED');
 r.expiresAt=expires;r.signerId='ELECTRICAL';sign(r);save();assert.equal(C.inspectDossier(dir,trust,{now}).report.rows.find(x=>x.kind===r.kind).status,'INVALID');
 manifest.records=manifest.records.filter(x=>x.kind!==r.kind);save();assert.equal(C.inspectDossier(dir,trust,{now}).report.rows.find(x=>x.kind===r.kind).status,'MISSING');
 assert.throws(()=>C.inspectDossier(dir,{...trust,scope:'AUTHORIZED_EXTERNAL_DOCUMENT_REVIEW'},{now}),/TRUST_SCOPE/);
 console.log('PASS missing, modified, expired and wrong-role documents and incompatible trust are rejected');
 const graph={format:'NEXUS_NEUTRAL_CIRCUIT_2',revision:'DEMO',sourceSha256:sha('synthetic export'),sourceScope:'SYNTHETIC_FIXTURE',nodes:[{id:'S',kind:'SUPPLY',parent:null,capKW:300,reserveKW:30,voltageV:400,phases:3},{id:'F',kind:'FEEDER',parent:'S',capKW:200,reserveKW:20,voltageV:400,phases:3},{id:'P',kind:'POD',parent:'F',capKW:89,reserveKW:9,voltageV:400,phases:3}]};
 const review=C.reviewNeutralCircuit(graph);assert.equal(review.allocatable[0].capacityKW,270);assert.equal(review.writesAllowed,false);assert.equal(review.fieldAccepted,false);
 assert.throws(()=>C.reviewNeutralCircuit({...graph,sourceScope:'AUTHORIZED_EXPORT_MAPPING'}),/SOURCE_UNVERIFIED/);
 assert.equal(C.reviewNeutralCircuit({...graph,sourceScope:'AUTHORIZED_EXPORT_MAPPING'},graph.sourceSha256).status,'REVIEW_REQUIRED');
 assert.throws(()=>C.reviewNeutralCircuit({...graph,format:'SNOW_POWER_NATIVE'}),/FORMAT/);
 graph.nodes[2].parent='P';assert.throws(()=>C.reviewNeutralCircuit(graph),/GRAPH/);
 console.log('PASS typed neutral electrical graph, reserve accounting and source mapping validation; native format and write authority never invented');
}finally{fs.rmSync(dir,{recursive:true,force:true});}
