# Snow Nexus engineering agent team
Deployment baseline: `82faea0a75fbed98a3d5fad37b824c6e020eb8dc` (the previously verified V3 repository plus branch cleanup). This is an engineering assistance layer, not part of the runtime pod-control system.

## Two execution modes

**GitHub Actions verification workers** are real deterministic CI jobs: eight independent specialists, up to four in parallel, plus a coordinator verdict. The matrix uses Node 22, the existing regression suites and Chromium; it starts on the initial main-branch commit, future relevant main pushes and PRs, and manual dispatch. It has read-only repository permissions and never modifies source, opens PRs, issues alerts, contacts live pods or uses an LLM/API key. Each job records exact commands, revision and pass/fail; the coordinator fails if any lane fails. These are automated test workers, not independent reasoning models. The existing investor acceptance workflow remains intact.

**Native Codex AI specialists**: the eight project-specific files under `.codex/agents/` define genuine Codex subagent roles using the documented custom-agent format. `.codex/config.toml` enables agent delegation and limits open parallel threads to four. Model choice inherits the signed-in parent session instead of assuming access to a particular model. These definitions become callable when a compatible Codex client loads the trusted repository. They are not running in GitHub Actions and no OpenAI API key, subscription token, provider account or secret is committed. ChatGPT-based Codex availability and usage limits depend on the signed-in account. Do not upload the CLI login cache to GitHub or configure a paid API fallback.

## First wave: audit the real V3 baseline

| ID | Native specialist | Owner mapping | Scope | Independent reviewer |
|---|---|---|---|---|
| fleet | `snow_fleet` | A4/A7 | Fleet and edge reliability (R02, R03, R11, R14, R17) | `snow_security` |
| lease | `snow_lease` | A2/A5 | Protocol, lease and compute execution (R05, R06, R11, R14, R16) | `snow_security` |
| thermal | `snow_thermal` | A3/A5 | Thermal, grid and scheduling (R01, R04, R05, R07, R10, R15, R17, R18) | `snow_lease` |
| hazard | `snow_hazard` | A6 | Hazards and notification resilience (R08, R09, R10, R12, R13) | `snow_fleet` |
| mlops | `snow_mlops` | A5/A7 | Company backend and MLOps (C02–C12, C15) | `snow_security` |
| security | `snow_security` | A9 | Independent security and assurance (R03, R06, R11, R13, R14, R16, C04, C06, C08, C15, C16) | `snow_qa` |
| ui | `snow_ui` | A8/A11 | Investor experience and operator dashboard (R12, R19, C14, C15, C16) | `snow_qa` |
| qa | `snow_qa` | A0/A10/A11 | Independent integration and release evidence (R18–R20, C01–C16) | `snow_security` |

The [machine-readable roster](../agents/team.json) supplies task instructions, paths, existing tests and review owner. Each role has its own developer instructions. First wave is read-only; the parent coordinator dispatches four agents at a time and waits for their results before continuing, avoids overlapping edit scopes, reconciles duplicates, and prioritizes concrete reproduction and risk. No auto-merge, no production control, no real data, no proprietary documents. A9 reviews security and safety independently. Distinguish deterministic checks, AI opinion, verified defect, qualified field evidence and external blockers.

## Run the AI team locally

In a fresh or clean checkout on a machine with a current Codex CLI, authenticate via ChatGPT using `codex login`, trust the inspected repository when the client asks, then:

```sh
git pull --ff-only origin main
node agents/launch.js
```

This invokes a bounded read-only parent Codex task with the named specialists. A compatible client may require explicit project trust; it can be launched interactively using `codex` and the prompt printed by `node agents/launch.js --prompt`. No background daemon is installed. Review the exact reports and /agents UI if available; do not claim agents were spawned just because definitions exist. A failure to authenticate, sandbox limitation or exhausted usage is a blocker, not an instruction to purchase API usage. The launcher rejects common API-key/token/endpoint environment overrides and requires a ChatGPT login status; check local provider configuration too. For Windows, if the npm command shim cannot be executed directly, use the printed prompt with interactive Codex or use WSL.

## Subsequent implementation wave (approval-gated)

The coordinator turns confirmed findings into narrow tickets against the existing R01–R20 and C01–C16 ledger. Each approved coding task gets its own local worktree and local branch from a pinned main commit; no remote branch is created by this deployment. Never work directly on main. Only the named owner may modify explicitly approved files; do not edit tests to conceal failures. Prefer isolated nonconflicting tasks; shared API/schema, safety or lease changes require sequential coordination. Review each diff with the independent reviewer, record actual tests and blockers, then submit to the human for permission to publish a branch/PR and merge. Run the complete existing investor acceptance and specialist checks before integration. No autonomous agent approves field operations, hardware, clinical models, commercial commitments or real GPU/residency claims. Never delete unmerged work; use the existing guarded cleanup only after integration.

## Reporting and reproduction

```sh
node agents/run-checks.js list
node agents/run-checks.js lease
```

For browser work see the existing investor runbook. CI lane logs and job summaries are the actual test evidence; agent reports must include the reviewed SHA, concrete file/symbol, commands and outcomes, failed/blocked checks, requirements, recommendation and reviewer. The launch script is a local entry point, not an authenticated cloud agent service. Official documentation: https://developers.openai.com/codex/subagents and https://developers.openai.com/codex/noninteractive .
