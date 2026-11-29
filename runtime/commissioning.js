'use strict';
// Verify a supplied private evidence dossier. This module can never authorize field operation.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {intersectsFootprint}=require('../model/exposure');
const RULES=Object.freeze({
 'SNW-P001':'SNOW_DESIGN','SNW-P002':'SNOW_DESIGN','SNW-P002-GRH-001':'SNOW_DESIGN',
 'POWER_NATIVE_EXPORT':'ELECTRICAL','SITE_SURVEY':'SNOW_DESIGN','OEM_REGISTER_MAP':'CONTROLS',
 'CALIBRATION_RECORD':'THERMAL','THERMAL_P_AND_ID':'THERMAL','GRID_LIMITS':'UTILITY',
 'FIBRE_ROUTE_DIVERSITY':'CARRIER','HAZARD_FOOTPRINT':'HAZARD','HAZARD_RESPONSE':'HAZARD',
 'DATA_RIGHTS':'DATA_OWNER','GPU_INVENTORY':'COMPUTE','FIELD_SAFETY_APPROVAL':'SAFETY',
 'COMMERCIAL_TERMS':'COMMERCIAL','SECURITY_REVIEW':'SECURITY','HIL_RESULTS':'CONTROLS',
 'FARM_INTERFACE_APPROVAL':'FARM'
});
const need=(c,m)=>{if(!c)throw Error(m);};
const label=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(v);
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const fileName=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/.test(v)&&v!=='manifest.json';
const time=v=>{need(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(v),'EVIDENCE_TIME');const t=Date.parse(v);need(Number.isFinite(t),'EVIDENCE_TIME');return t;};
function signedBody(m,r){return {version:1,scope:m.scope,site:m.site,profile:m.profile,kind:r.kind,revision:r.revision,document:r.document,sha256:r.sha256,issuedAt:r.issuedAt,expiresAt:r.expiresAt,signerId:r.signerId};}
function readRegular(file,limit=16*1024*1024){const s=fs.lstatSync(file);need(s.isFile()&&!s.isSymbolicLink()&&s.size<=limit,'EVIDENCE_FILE');return fs.readFileSync(file);}
function required(profile){
 need(['FLEET','XS','40FT'].includes(profile),'DOSSIER_PROFILE');
 return Object.keys(RULES).filter(k=>profile==='FLEET'||(profile==='XS'?k!=='SNW-P001':!['SNW-P002','SNW-P002-GRH-001'].includes(k)));
}
function missing(profile='FLEET'){
 return {scope:'NO_AUTHORIZED_DOSSIER',site:null,profile,reviewOnly:true,fieldAccepted:false,rows:required(profile).map(kind=>({kind,role:RULES[kind],status:'MISSING'})),status:'BLOCKED_MISSING_EVIDENCE',reviewedAt:new Date().toISOString()};
}
function trustMap(trust,m){
 need(trust?.version===1&&trust.site===m.site&&trust.scope===m.scope&&Array.isArray(trust.signers)&&trust.signers.length<=64,'TRUST_SCOPE');
 const keys=new Map(),fingerprints=new Set();
 for(const s of trust.signers){need(label(s.id)&&Object.values(RULES).includes(s.role)&&!keys.has(s.id)&&typeof s.publicKey==='string'&&s.publicKey.length<4096,'TRUST_SIGNER');
   const key=crypto.createPublicKey(s.publicKey);need(key.asymmetricKeyType==='ed25519','TRUST_KEY');const fp=digest(key.export({type:'spki',format:'der'}));need(!fingerprints.has(fp),'TRUST_INDEPENDENCE');fingerprints.add(fp);keys.set(s.id,{role:s.role,key});
 }return keys;
}
function inspectDossier(directory,trust,{now=Date.now()}={}){
 const st=fs.lstatSync(directory);need(st.isDirectory()&&!st.isSymbolicLink(),'DOSSIER_DIRECTORY');
 const m=JSON.parse(readRegular(path.join(directory,'manifest.json'),1024*1024).toString('utf8'));
 need(m?.version===1&&['SYNTHETIC_COMMISSIONING_FIXTURE','AUTHORIZED_EXTERNAL_DOCUMENT_REVIEW'].includes(m.scope)&&label(m.site)&&Array.isArray(m.records)&&m.records.length<=64,'DOSSIER_SHAPE');
 const kinds=required(m.profile),keys=trustMap(trust,m),byKind=new Map(),verified=new Map();
 for(const r of m.records){need(r&&Object.hasOwn(RULES,r.kind)&&!byKind.has(r.kind),'DOSSIER_DUPLICATE_OR_UNKNOWN_KIND');byKind.set(r.kind,r);}
 const rows=kinds.map(kind=>{
   const row={kind,role:RULES[kind],status:'MISSING'},r=byKind.get(kind);if(!r)return row;
   try{
     need(label(r.revision)&&fileName(r.document)&&hex(r.sha256)&&label(r.signerId)&&typeof r.signature==='string'&&r.signature.length===88,'EVIDENCE_FIELDS');
     const signer=keys.get(r.signerId);need(signer?.role===RULES[kind],'EVIDENCE_ROLE');
     need(crypto.verify(null,Buffer.from(JSON.stringify(signedBody(m,r))),signer.key,Buffer.from(r.signature,'base64')),'EVIDENCE_SIGNATURE');
     const issued=time(r.issuedAt),expires=time(r.expiresAt);need(issued<=now&&expires>issued,'EVIDENCE_TIME');
     if(expires<=now)return {...row,status:'EXPIRED'};
     const bytes=readRegular(path.join(directory,r.document));need(digest(bytes)===r.sha256,'EVIDENCE_DIGEST');
     verified.set(kind,{record:r,bytes});return {...row,status:'REVIEWABLE'};
   }catch(e){return {...row,status:'INVALID',reason:/^EVIDENCE_[A-Z_]+$/.test(e.message)?e.message:'EVIDENCE_UNREADABLE'};}
 });
 const ready=rows.every(r=>r.status==='REVIEWABLE');
 return {report:{scope:m.scope,site:m.site,profile:m.profile,reviewOnly:true,fieldAccepted:false,rows,status:ready?(m.scope==='SYNTHETIC_COMMISSIONING_FIXTURE'?'SYNTHETIC_REVIEW_READY':'DOCUMENTS_REVIEW_READY_NOT_FIELD_APPROVAL'):'BLOCKED_INCOMPLETE_OR_INVALID',reviewedAt:new Date(now).toISOString()},verified};
}
function reviewExposure(inspected,{now=Date.now()}={}){
 const h=inspected.verified.get('HAZARD_FOOTPRINT'),s=inspected.verified.get('SITE_SURVEY');
 if(!h||!s)return {status:'BLOCKED_MISSING_SIGNED_GEOMETRY',reviewOnly:true,fieldAccepted:false,impacts:[]};
 try{
   const notice=JSON.parse(h.bytes.toString('utf8')),survey=JSON.parse(s.bytes.toString('utf8'));
   need(notice.coordinateSystem==='LOCAL_METRES_V1'&&survey.coordinateSystem==='LOCAL_METRES_V1'&&label(notice.frameId)&&notice.frameId===survey.frameId&&notice.site===inspected.report.site&&survey.site===inspected.report.site,'GEOMETRY_FRAME');
   need(['CIVIL_PROTECTION_REVIEW','SIGNED_HAZARD_EXERCISE'].includes(notice.kind)&&label(notice.authorityReference),'GEOMETRY_AUTHORITY');
   const validFrom=time(notice.validFrom),validUntil=time(notice.validUntil);need(validFrom<=now&&validUntil>now&&validUntil>validFrom,'GEOMETRY_EXPIRED');
   need(Array.isArray(survey.assets)&&survey.assets.length>0&&survey.assets.length<=1000&&new Set(survey.assets.map(a=>a.id)).size===survey.assets.length,'GEOMETRY_ASSETS');
   const impacts=[];for(const a of survey.assets){
     need(label(a.id)&&['site','power','fibre','road'].includes(a.kind),'GEOMETRY_ASSET');
     if(intersectsFootprint(notice.polygon,a.geometry))impacts.push({id:a.id,kind:a.kind});
   }
   return {status:'SIGNED_EXPOSURE_REVIEW_ONLY',scope:inspected.report.scope,reviewOnly:true,fieldAccepted:false,impacts,authorityReference:notice.authorityReference,validUntil:notice.validUntil};
 }catch(e){return {status:'BLOCKED_INVALID_OR_STALE_GEOMETRY',reviewOnly:true,fieldAccepted:false,impacts:[]};}
}
function reviewNeutralCircuit(b,sourceDigest=null){
 need(b?.format==='NEXUS_NEUTRAL_CIRCUIT_2'&&label(b.revision)&&hex(b.sourceSha256)&&['SYNTHETIC_FIXTURE','AUTHORIZED_EXPORT_MAPPING'].includes(b.sourceScope)&&Array.isArray(b.nodes)&&b.nodes.length>0&&b.nodes.length<=100,'NEUTRAL_V2_FORMAT');
 if(b.sourceScope==='AUTHORIZED_EXPORT_MAPPING')need(sourceDigest&&b.sourceSha256===sourceDigest,'NEUTRAL_V2_SOURCE_UNVERIFIED');
 const map=new Map();
 for(const n of b.nodes){need(n&&label(n.id)&&!map.has(n.id)&&['SUPPLY','FEEDER','POD'].includes(n.kind)&&Number.isFinite(n.capKW)&&n.capKW>=0&&Number.isFinite(n.reserveKW)&&n.reserveKW>=0&&n.reserveKW<=n.capKW&&Number.isFinite(n.voltageV)&&n.voltageV>0&&[1,3].includes(n.phases),'NEUTRAL_V2_NODE');map.set(n.id,n);}
 for(const n of map.values()){const parent=map.get(n.parent);need(n.kind==='SUPPLY'?n.parent===null:n.kind==='FEEDER'?parent?.kind==='SUPPLY':parent?.kind==='FEEDER','NEUTRAL_V2_GRAPH');}
 const allocatable=[...map.values()].map(n=>({id:n.id,kind:n.kind,parent:n.parent,capacityKW:n.capKW-n.reserveKW,voltageV:n.voltageV,phases:n.phases}));
 return {format:b.format,revision:b.revision,sourceSha256:b.sourceSha256,sourceScope:b.sourceScope,digest:digest(JSON.stringify(b)),status:'REVIEW_REQUIRED',writesAllowed:false,fieldAccepted:false,allocatable};
}
function loadReview(directory,trustFile){
 if(!directory&&!trustFile)return {report:missing(),exposure:{status:'BLOCKED_MISSING_SIGNED_GEOMETRY',reviewOnly:true,fieldAccepted:false,impacts:[]},sourceDigest:null};
 if(!directory||!trustFile)return {report:{...missing(),status:'BLOCKED_MISSING_TRUST_OR_DOSSIER'},exposure:{status:'BLOCKED_MISSING_SIGNED_GEOMETRY',reviewOnly:true,fieldAccepted:false,impacts:[]},sourceDigest:null};
 try{const x=inspectDossier(directory,JSON.parse(readRegular(trustFile,1024*1024).toString('utf8')));return {report:x.report,exposure:reviewExposure(x),sourceDigest:x.report.scope==='AUTHORIZED_EXTERNAL_DOCUMENT_REVIEW'?x.verified.get('POWER_NATIVE_EXPORT')?.record.sha256||null:null};}
 catch{return {report:{...missing(),status:'BLOCKED_INVALID_DOSSIER'},exposure:{status:'BLOCKED_INVALID_OR_STALE_GEOMETRY',reviewOnly:true,fieldAccepted:false,impacts:[]},sourceDigest:null};}
}
module.exports={RULES,required,missing,signedBody,inspectDossier,reviewExposure,reviewNeutralCircuit,loadReview};
if(require.main===module){
 const [directory,trustFile]=process.argv.slice(2);const x=loadReview(directory,trustFile);
 console.log(JSON.stringify({report:x.report,exposure:x.exposure},null,2));if(!['SYNTHETIC_REVIEW_READY','DOCUMENTS_REVIEW_READY_NOT_FIELD_APPROVAL'].includes(x.report.status))process.exitCode=1;
}
