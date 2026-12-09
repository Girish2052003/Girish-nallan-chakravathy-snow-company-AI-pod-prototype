# Run the engineering checks and the agent team

There are two ways to review a change. GitHub runs eight sets of fixed tests and then checks their results. On a computer with a signed-in Codex client, a coordinator can also ask project agents to inspect the code. The roster defines the jobs. Completed test logs and review reports show who actually ran them.

## See the tests first

Run these commands from the repo root. The first prints the available checks. The second runs the checks for job ownership.

```sh
node agents/run-checks.js list
node agents/run-checks.js lease
```

GitHub runs up to four of the eight jobs at once. Each records the commit, commands and outcomes. A failed job makes the whole check fail. The jobs have read-only access. The browser job also uses Chromium. See the [investor guide](investor-release.md) for the screen tests.

## Who checks each part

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

A4 and the other A numbers are roles in [the plan](../PLAN.md). The [roster file](../agents/team.json) gives each agent its files, tests and reviewer. The first review is read-only. The coordinator asks for concrete failures, removes duplicate findings and gives each change one owner.

## Run a local AI review

1. Start in a clean checkout with Codex installed. Use `codex login` with your own ChatGPT account. Inspect the repo before trusting its project configuration.
2. Run `git pull --ff-only origin main` to update a clean main branch. Then run `node agents/launch.js`. The project supplies eight roles and allows up to four open agent threads. It uses the parent session's model.
3. If the launcher cannot start your client, run `node agents/launch.js --prompt`. Paste that prompt in a trusted, interactive Codex session. On Windows this also avoids a command-shim issue. WSL is another option.
4. Save the actual reports. Give the commit, requirement, file or function, exact command, result and reviewer. Say which checks failed or could not run. A local login or account limit may prevent a run.

The launcher checks for a ChatGPT login and rejects common API key or endpoint overrides. Keep login files and keys private. Each approved change gets its own local branch or worktree. Coordinate shared message and safety changes before editing. The reviewer checks the diff and reruns the affected tests before integration. Keep unmerged work. Follow the user's publishing instructions. Site operation still requires the separate [site approvals](decisions.md).

For the original configuration and launch contract see the [earlier wording and records](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/blob/f0f7d6a941ab7e3af141d25c5024c0accde78984/docs/agent-team.md). [Codex project agents](https://developers.openai.com/codex/subagents) · [Running without a chat window](https://developers.openai.com/codex/noninteractive)
