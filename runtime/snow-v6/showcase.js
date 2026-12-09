'use strict';

// Publish the pair as one directory. Neither report becomes visible under the
// requested name until both files have been written and the report validated.
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const {runDemo}=require('./review-demo');
const {renderReport}=require('./report-viewer');

function ensureNew(target){
  if(fs.lstatSync(target,{throwIfNoEntry:false}))throw Error('Output already exists: '+target);
}
function publishDirectory(stage,target){
  ensureNew(target);
  // POSIX rename alone can silently overwrite another writer's empty directory.
  // Both paths have the same parent and filesystem. Request no-replace even if
  // a different process creates the destination after the existence check.
  if(process.platform==='linux'){
    execFileSync('mv',['-nT','--',stage,target],{stdio:'pipe'});
    // GNU mv -n can exit zero after skipping an occupied destination.
    if(fs.existsSync(stage))throw Error('Output already exists: '+target);
  }else if(process.platform==='darwin'){
    const script=[
      'import ctypes, os, sys',
      'libc = ctypes.CDLL(None, use_errno=True)',
      'rc = libc.renamex_np(os.fsencode(sys.argv[1]), os.fsencode(sys.argv[2]), 4)', // RENAME_EXCL
      'if rc != 0: raise OSError(ctypes.get_errno(), os.strerror(ctypes.get_errno()))'
    ].join('\n');
    execFileSync('python3',['-c',script,stage,target],{stdio:'pipe'});
  }else if(process.platform==='win32'){
    // Windows disallows replacing an existing directory in a directory move.
    fs.renameSync(stage,target);
  }else throw Error('Atomic directory publication is unsupported on '+process.platform);
}
async function createShowcase(output,progress=()=>{}){
  if(typeof output!=='string'||!output.trim()||/[\x00-\x1f\x7f]/.test(output))throw Error('Provide a new output directory.');
  const target=path.resolve(output),parent=path.dirname(target);
  ensureNew(target);
  fs.mkdirSync(parent,{recursive:true});
  const stage=fs.mkdtempSync(path.join(parent,'.snow-showcase-'));
  let published=false;
  try{
    const report=await runDemo({protectedSnmp:true,progress});
    const json=JSON.stringify(report,null,2)+'\n';
    const html=renderReport(JSON.parse(json));
    fs.writeFileSync(path.join(stage,'report.json'),json,{flag:'wx',mode:0o600});
    fs.writeFileSync(path.join(stage,'report.html'),html,{flag:'wx',mode:0o600});
    publishDirectory(stage,target);
    published=true;
    return {html:path.join(target,'report.html'),json:path.join(target,'report.json')};
  }finally{
    // After a successful rename the old temporary name no longer exists.
    if(!published)fs.rmSync(stage,{recursive:true,force:true});
  }
}
async function main(args){
  if(args.length!==1)throw Error('Usage: node runtime/snow-v6/showcase.js <new-output-directory>');
  const files=await createShowcase(args[0],line=>console.error(line));
  console.log('Open this local report in your browser:\n'+pathToFileURL(files.html).href+
    '\nThe underlying simulation data is in:\n'+files.json);
}
if(require.main===module)main(process.argv.slice(2)).catch(err=>{console.error(err.message);process.exitCode=1;});
module.exports={createShowcase};
