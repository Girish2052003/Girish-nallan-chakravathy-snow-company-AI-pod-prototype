'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const team=require('./team.json');
function validate(){
  if(team.version!==1 || team.roles.length!==8 || new Set(team.roles.map(r=>r.id)).size!==team.roles.length || new Set(team.roles.map(r=>r.agent)).size!==team.roles.length)throw Error('Invalid team roster');
  for(const r of team.roles){
    if(!/^[a-z]+$/.test(r.id)||!/^snow_[a-z]+$/.test(r.agent)||!r.task||!r.req||!r.scope||!team.roles.some(x=>x.agent===r.reviewer&&x.agent!==r.agent))throw Error('Invalid assignment '+r.id);
    const config=fs.readFileSync(path.join(root,'.codex','agents',r.agent+'.toml'),'utf8');
    if(!config.includes('name = "'+r.agent+'"')||!config.includes('developer_instructions = """'))throw Error('Missing agent config '+r.agent);
    for(const p of r.checks)if(!/^(tests|verification)\/[A-Za-z0-9._-]+\.js$/.test(p)||!fs.statSync(path.join(root,p)).isFile())throw Error('Invalid test path '+p);
  }
  return team.roles;
}
function run(id){
 const roles=validate(); if(id==='list'){for(const r of roles)console.log(r.id+' : '+r.agent+' — '+r.title);return 0;}
 const r=roles.find(x=>x.id===id);if(!r)throw Error('Unknown lane: '+id);
 const records=[];for(const file of r.checks){
  const result=spawnSync(process.execPath,[file],{cwd:root,stdio:'inherit',timeout:120000,env:{...process.env}});
  records.push({command:'node '+file,passed:result.status===0,exitCode:result.status,signal:result.signal??null,error:result.error?.message??null});
 }
 const revision=spawnSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).stdout?.trim()||'unknown';
 const summary={role:r.id,agentDefinition:r.agent,revision,kind:'deterministic-checks-not-LLM',records,passed:records.every(x=>x.passed)};
 console.log(JSON.stringify(summary,null,2));
 if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'### '+r.title+'\nRevision: '+revision+'\n\n'+records.map(x=>'- '+(x.passed?'PASS':'FAIL')+' — '+x.command).join('\n')+'\n\n');
 return summary.passed?0:1;
}
if(require.main===module){try{process.exitCode=run(process.argv[2]||'list');}catch(e){console.error(e.message);process.exitCode=1;}}
module.exports={validate,run};
