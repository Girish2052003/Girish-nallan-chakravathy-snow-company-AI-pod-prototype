'use strict';
// Test only the CI wrapper's refusal/failure evidence, never simulate a cluster pass.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync,execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto'),assert=require('node:assert/strict');
const root='/workspace/scratch/e846d02d3ab4/snow-nexus';
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'snow-ci-wrapper-'));
try{
  const reject=spawnSync('bash',[path.join(root,'scripts/snow-v62-ci-cluster.sh'),path.join(scratch,'refused')],{
    encoding:'utf8',env:{...process.env,GITHUB_ACTIONS:'',RUNNER_ENVIRONMENT:''},timeout:5000});
  assert.equal(reject.status,2);assert.equal(fs.existsSync(path.join(scratch,'refused')),false);
  console.log('PASS non-GitHub execution refused before creating evidence or downloading anything');
  const repo=path.join(scratch,'source'),stub=path.join(scratch,'stub');
  fs.mkdirSync(path.join(repo,'scripts'),{recursive:true});fs.mkdirSync(path.join(repo,'.github/workflows'),{recursive:true});fs.mkdirSync(stub);
  for(const name of ['scripts/snow-v62-ci-cluster.sh','.github/workflows/snow-v62.yml'])fs.copyFileSync(path.join(root,name),path.join(repo,name));
  const git=args=>execFileSync('git',args,{cwd:repo,stdio:'pipe'});
  git(['init','-q']);git(['add','.']);
  git(['-c','user.name=Local wrapper test','-c','user.email=fixture@example.invalid','commit','-qm','Failure-evidence fixture']);
  fs.writeFileSync(path.join(stub,'curl'),'#!/bin/sh\nprintf "INJECTED download failure; no dependency or cluster executed\\n" >&2\nexit 23\n',{mode:0o700});
  const out=path.join(scratch,'evidence');
  const failed=spawnSync('bash',[path.join(repo,'scripts/snow-v62-ci-cluster.sh'),out],{
    encoding:'utf8',timeout:15000,env:{...process.env,PATH:stub+path.delimiter+process.env.PATH,
      GITHUB_ACTIONS:'true',RUNNER_ENVIRONMENT:'github-hosted',RUNNER_TEMP:scratch,GITHUB_RUN_ID:'local-failure-injection',GITHUB_RUN_ATTEMPT:'1'}});
  process.stdout.write(failed.stdout);process.stdout.write(failed.stderr);
  assert.equal(failed.status,23);assert.equal(failed.error,undefined);
  const result=JSON.parse(fs.readFileSync(path.join(out,'ci-result.json')));
  assert.equal(result.status,'FAILED');assert.equal(result.exitCode,23);assert.equal(result.commandExitCode,23);
  assert.equal(result.clusterAcceptance,'NOT_EXECUTED');assert.equal(result.sourceUnchanged,true);
  for(const [file,hash]of Object.entries(result.files))assert.equal(createHash('sha256').update(fs.readFileSync(path.join(out,file))).digest('hex'),hash,file);
  const log=fs.readFileSync(path.join(out,'setup.log'),'utf8');
  assert(log.includes('INJECTED download failure'));assert(log.includes('sealing the complete setup log'));
  console.log('PASS injected first-download failure preserves exit23 and NOT_EXECUTED cluster status');
  console.log('PASS every retained file hash, including the closed complete setup log, matches after the wrapper exits');
  console.log('Scope: shell guard/failure-evidence test only; no Docker, image, Kubernetes or CNI was executed.');
}finally{fs.rmSync(scratch,{recursive:true,force:true});}
