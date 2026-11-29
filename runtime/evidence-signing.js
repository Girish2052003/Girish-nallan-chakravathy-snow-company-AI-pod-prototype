'use strict';
// Signed local evidence export, not an invoice, external notarization or production attestation.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const PURPOSES=new Set(['LOCAL_DEMO_USAGE_STATEMENT_NOT_INVOICE','LOCAL_AUDIT_CHECKPOINT_NOT_EXTERNALLY_ANCHORED']);
const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
const need=(c,m)=>{if(!c)throw Error(m);};
function fingerprint(publicKey){return sha(crypto.createPublicKey(publicKey).export({type:'spki',format:'der'}));}
function createSigner(dir){
 const file=path.join(dir,'evidence-key.json');let pair;
 if(fs.existsSync(file)){const st=fs.lstatSync(file);need(st.isFile()&&!st.isSymbolicLink()&&st.size<8192&&(process.platform==='win32'||(st.mode&0o077)===0),'EVIDENCE_KEY_FILE');pair=JSON.parse(fs.readFileSync(file,'utf8'));}
 else{const k=crypto.generateKeyPairSync('ed25519');pair={privateKey:k.privateKey.export({type:'pkcs8',format:'pem'}),publicKey:k.publicKey.export({type:'spki',format:'pem'})};const fd=fs.openSync(file,'wx',0o600);try{fs.writeFileSync(fd,JSON.stringify(pair));fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}
 const key=crypto.createPrivateKey(pair.privateKey),publicKey=crypto.createPublicKey(key).export({type:'spki',format:'pem'});need(key.asymmetricKeyType==='ed25519'&&publicKey===pair.publicKey,'EVIDENCE_KEY_PAIR');
 const pin=fingerprint(publicKey);
 return {fingerprint:pin,sign(purpose,body){need(PURPOSES.has(purpose),'EVIDENCE_PURPOSE');const envelope={version:1,purpose,issuedAt:new Date().toISOString(),signerFingerprint:pin,body};return {envelope,publicKey,signature:crypto.sign(null,Buffer.from(JSON.stringify(envelope)),key).toString('base64')};}};
}
function verify(record,expectedFingerprint){
 try{const e=record.envelope;return typeof expectedFingerprint==='string'&&/^[a-f0-9]{64}$/.test(expectedFingerprint)&&e.version===1&&PURPOSES.has(e.purpose)&&e.signerFingerprint===expectedFingerprint&&fingerprint(record.publicKey)===expectedFingerprint&&crypto.verify(null,Buffer.from(JSON.stringify(e)),crypto.createPublicKey(record.publicKey),Buffer.from(record.signature,'base64'));}
 catch{return false;}
}
module.exports={createSigner,verify};
if(require.main===module){try{const [file,pin]=process.argv.slice(2);need(file&&pin,'Usage: node runtime/evidence-signing.js RECORD_JSON TRUSTED_SIGNER_FINGERPRINT');need(verify(JSON.parse(fs.readFileSync(file,'utf8')),pin),'EVIDENCE_VERIFICATION_FAILED');console.log('Signature and independently supplied signer fingerprint verified. Scope remains local demonstration evidence.');}catch(e){console.error(e.message);process.exitCode=1;}}
