'use strict';
// Offline fixture provisioning. Private outputs belong outside the checkout and
// are never part of the image. Existing ephemeral CA helper removes its CA key.
const fs=require('node:fs'),path=require('node:path');
const {generateKeyPairSync,randomUUID,X509Certificate}=require('node:crypto');
const {issueIdentities}=require('../mtls');
const {fixtureIdentity}=require('./workload-bridge');
const SCHEMA='snow-v62-isolated-deployment-1';
const CHECKOUT=path.resolve(__dirname,'../..');
const NAMESPACE='snow-v62-fixture',SERVICE='snow-v62-noc.snow-v62-fixture.svc.cluster.local';
const SITES=Object.freeze([
  {pod:'XS-01',profile:'XS',tenant:'fixture-tenant',country:'IS'},
  {pod:'P40-02',profile:'P40',tenant:'fixture-tenant',country:'FI'}
]);
const JOBS=Object.freeze([
  {id:'J-KUBE-MOVE',originPod:'XS-01',portable:true,checkpoint:true,tenant:'fixture-tenant',watts:9000,allowedPods:['XS-01','P40-02'],allowedCountries:['IS','FI']},
  {id:'J-KUBE-PIN',originPod:'XS-01',portable:false,checkpoint:true,tenant:'fixture-tenant',watts:9000,allowedPods:['XS-01'],allowedCountries:['IS']}
]);
const fingerprint=cert=>new X509Certificate(cert).fingerprint256;
function pair(){const p=generateKeyPairSync('ed25519');return {privateKey:p.privateKey.export({format:'pem',type:'pkcs8'}),publicKey:p.publicKey.export({format:'pem',type:'spki'})};}
function generate(directory,{mode='CLUSTER_FIXTURE',port=8443,intervalMs=1000}={}){
  if(typeof directory!=='string')throw Error('FIXTURE_GENERATION_OPTIONS');
  const resolved=path.resolve(directory);
  if(resolved===CHECKOUT||resolved.startsWith(CHECKOUT+path.sep))throw Error('PRIVATE_OUTPUT_OUTSIDE_CHECKOUT_REQUIRED');
  if(!path.isAbsolute(directory)||fs.existsSync(directory)||!['CLUSTER_FIXTURE','LOOPBACK_TEST'].includes(mode)||
    !Number.isInteger(port)||port<0||port>65535||mode==='CLUSTER_FIXTURE'&&port!==8443||
    !Number.isInteger(intervalMs)||intervalMs<50||intervalMs>5000)throw Error('FIXTURE_GENERATION_OPTIONS');
  fs.mkdirSync(directory,{recursive:true,mode:0o700});
  const tls=issueIdentities(SITES.map(s=>s.pod),['snow-v62-noc']),nocKeys=pair();
  const transport={mode,host:mode==='CLUSTER_FIXTURE'?SERVICE:'127.0.0.1',port};
  const edges=SITES.map(site=>{
    const report=pair(),bridge=fixtureIdentity(site.pod);
    return {schema:SCHEMA,role:'edge',site,origin:randomUUID(),intervalMs,transport,
      report,bridge:{pod:bridge.pod,token:bridge.token,publicKey:bridge.publicKey,
        privateKey:bridge.privateKey.export({format:'pem',type:'pkcs8'})},tls:tls.clients[site.pod],
      nocReportPublicKey:nocKeys.publicKey,nocTlsFingerprint:fingerprint(tls.server.cert),
      jobs:JOBS.filter(j=>j.allowedPods.includes(site.pod)).map(j=>({...j}))};
  });
  const noc={schema:SCHEMA,role:'noc',intervalMs,transport,tls:tls.server,report:nocKeys,
    sites:SITES,identities:edges.map(e=>({pod:e.site.pod,profile:e.site.profile,origin:e.origin,
      reportPublicKey:e.report.publicKey,bridgePublicKey:e.bridge.publicKey,token:e.bridge.token,
      tlsFingerprint:fingerprint(e.tls.cert)})),jobs:JOBS,staleAfterMs:3000};
  const configs={noc,xs:edges[0],p40:edges[1]};
  for(const [name,value] of Object.entries(configs))fs.writeFileSync(path.join(directory,name+'.json'),JSON.stringify(value,null,2)+'\n',{mode:0o600,flag:'wx'});
  const secrets={apiVersion:'v1',kind:'List',items:Object.entries(configs).map(([name,value])=>({
    apiVersion:'v1',kind:'Secret',metadata:{name:'snow-v62-'+name+'-credentials',namespace:NAMESPACE},type:'Opaque',
    data:{'credential.json':Buffer.from(JSON.stringify(value)).toString('base64')}
  }))};
  fs.writeFileSync(path.join(directory,'secrets.json'),JSON.stringify(secrets,null,2)+'\n',{mode:0o600,flag:'wx'});
  return {directory,configs};
}
function load(filename){
  const c=JSON.parse(fs.readFileSync(filename,'utf8'));
  if(c.schema!==SCHEMA||!['edge','noc'].includes(c.role)||!['CLUSTER_FIXTURE','LOOPBACK_TEST'].includes(c.transport?.mode)||
    c.transport.host!==(c.transport.mode==='CLUSTER_FIXTURE'?SERVICE:'127.0.0.1')||
    !Number.isInteger(c.transport.port)||c.transport.port<0||c.transport.port>65535||
    c.transport.mode==='CLUSTER_FIXTURE'&&c.transport.port!==8443||
    !Number.isInteger(c.intervalMs)||c.intervalMs<50||c.intervalMs>5000)throw Error('ISOLATED_FIXTURE_CONFIG');
  if(c.transport.mode==='CLUSTER_FIXTURE'&&process.env.SNOW_V62_ISOLATED_CLUSTER!=='yes')throw Error('CLUSTER_FIXTURE_OPT_IN_REQUIRED');
  return c;
}
if(require.main===module){try{if(process.argv.length!==3)throw Error('Usage: node deployment-config.js /absolute/new-private-directory');
  const r=generate(path.resolve(process.argv[2]));console.log(JSON.stringify({directory:r.directory,scope:'EPHEMERAL_ISOLATED_FIXTURE_KEYS_ONLY',expires:'TLS certificates valid for one day; do not reuse for production'}));
}catch(e){console.error(e.message);process.exitCode=1;}}
module.exports={generate,load,SCHEMA,NAMESPACE,SERVICE,SITES,JOBS,fingerprint};
