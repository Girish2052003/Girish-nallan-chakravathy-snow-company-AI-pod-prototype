'use strict';
// User-side, on-demand Codex parent. No API key provision, no unattended remote execution.
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const {validate}=require('./run-checks');
const roles=validate();
const args=process.argv.slice(2);
const prompt='Coordinate Snow Nexus first-wave read-only engineering audit. Read docs/agent-team.md and AGENTS.md. Delegate the eight named custom agents in the project roster in waves of at most four, wait for each report, reconcile overlapping findings, and produce one prioritized integration brief. Do not edit, commit, push, open PRs or contact live devices. Only report evidence actually obtained. Separate blockers from verified defects. Names: '+roles.map(r=>r.agent).join(', ')+'.';
if(args.length===1&&args[0]==='--prompt'){console.log(prompt);process.exit(0);}
if(args.length){console.error('Usage: node agents/launch.js [--prompt]');process.exit(2);}
if(['OPENAI_API_KEY','CODEX_API_KEY','CODEX_ACCESS_TOKEN','OPENAI_BASE_URL'].some(k=>process.env[k])){console.error('Refusing automatic use of an API key, access token or alternate API endpoint. Use your locally signed-in ChatGPT Codex CLI without these environment overrides.');process.exit(2);}
const bin=process.platform==='win32'?'codex.cmd':'codex';
const status=spawnSync(bin,['login','status'],{cwd:root,encoding:'utf8',timeout:10000, shell:false});
if(status.error||status.status!==0||!/chatgpt/i.test((status.stdout||'')+(status.stderr||''))){console.error('No verified ChatGPT Codex login. Install Codex CLI, run codex login and choose ChatGPT, or run the printed prompt in a trusted Codex project. No API fallback.');process.exit(2);}
const run=spawnSync(bin,['exec','--sandbox','read-only',prompt],{cwd:root,stdio:'inherit',shell:false});
if(run.error){console.error(run.error.message);process.exitCode=1;}else process.exitCode=run.status??1;
