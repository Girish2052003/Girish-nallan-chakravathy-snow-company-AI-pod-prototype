# How to work on Snow Nexus

Start with Tim's [step-by-step guide](README.md), the [design plan](PLAN.md) and the [work list](docs/progress.md). This public repo contains an independent demo. Its sensors, farms, alarms and jobs use test data. Keep private emails, customer data, site maps, passwords, keys, state folders and backups out of git.

## Pick up one change

1. Record your starting commit with `git rev-parse HEAD`. Pick one ticket. Write down its owner, reviewer, requirement IDs and the files you will touch. Check who else is editing them.
2. Find the source passage, the matching requirement, the code that runs and the test for it. For Tim's brief use the [engineering guide](docs/snow-v64-acceptance.md), the [Power manual index](docs/snow-v64-manual-clauses.json) and the [evidence map](docs/snow-v64-evidence-map.json). If two sources disagree, keep both values, record which profile uses each and name who can settle it.
3. For a change to messages, agree on the version and sample messages first. Keep a working old example. Record any change that breaks old clients. Work on a branch and keep others' work intact.
4. Test the normal path and a case that must fail. Run the program at the level you changed. A dashboard-only test cannot show that a gateway really received a message. Keep the commands, commit, result and any failure.
5. Update the requirement row in both directions. A reader must be able to go from the source to the test and from the changed code back to the source. Add the result, needed input and next owner to the handoff. Get an independent review for changes to safety, identity or a shared message. Follow the user's publishing instructions.

## Rules the demo must keep

- A gateway runs its own protection when the network or central service stops. A serious fault stays on hold until the local review succeeds. Seeing or acknowledging an alarm cannot restart equipment.
- Check every power and network limit that a job shares with other jobs. A missing, old or invalid reading stays unknown. Keep each point's unit, time, source and quality.
- A dedicated server belongs to its customer. Check consent, site, country and available capacity before starting a job. Keep its old reservation while its owner is unknown. A replacement must wait for release. Keep customer files and prompts out of fleet messages.
- Count useful heat only where the model can deliver it. Show stored heat, backup and any unmet demand separately. The XS uses air. Only a configured water loop can use the water tank.
- Label every drill and every official notice with its source. Loss of an official feed cannot clear a hold. Only civil authorities can issue a real emergency order. The optional official advisory reader is read-only.
- Use named, tested security libraries and pinned dependencies. Record licenses and the software parts list. The local demo must work without a paid service.
- Keep writes to real equipment, real alerts, real payments, private data and remote safety resets outside the demo. Field limits and access require the named owner's evidence and approval. See [site checks G0–G8](docs/decisions.md).

## Choose the right check

Run commands from the repo root. Use Node 24 and OpenSSL for the full check. Follow the [README](README.md) for the browser and the electrical protocol packages.

| Change | Guide and checks |
|---|---|
| Fleet messages, sensors, heat, grid or alerts | Read the [sources](docs/source-register.md), [R01–R20](docs/coverage.json), [wire](docs/wire.md) and [sensor guide](docs/devices.md). Run `node tests/all.js`. Start `node runtime/demo.js --mtls` and look for five gateway receipts. `node tests/browser.js` checks the dashboard. |
| Company features and screen | Read the [design](docs/company-platform.md), [C01–C16](docs/company-coverage.md) and [earlier checks](evidence/company-extension.md). Run `node tests/company.js`, `node tests/company-ui.js` and the fleet checks. The company screen can read `GET /api/fleet`. |
| Worker jobs, rights, model delivery or restart | Use the [investor guide](docs/investor-release.md). Run `node tests/investor.js`, `node tests/workset-compute.js`, `node tests/investor-fleet.js`, `node tests/investor-launcher.js` and the two browser checks. A local CPU example uses generated data. Keep the previous worker stopped before allowing a replacement. |
| Worker history, schedules or backup | Run `node tests/architecture-v4.js`, `node tests/architecture-coverage-v4.js` and the [V5 checks](docs/architecture-v5.md). Keep signed requests, rights checks, local file ownership and holds across restarts. A supervisor may clear its own stopped child's verified lock. Investigate an unknown lock. |
| Tim's nine engineering requests, the electrical design or the full test | Follow the [engineering guide](docs/snow-v64-acceptance.md) and the [README](README.md). Check the source, both pod types, allowed and refused actions, the whole running system, and the result saved by that run. |

## Who reviews the result

The [work list](docs/progress.md) gives each ticket one owner. Plan section 11 lists A0–A11. A0 joins changes, A9 checks safety and security independently, and A10 repeats tests. The [team guide](docs/agent-team.md) describes the eight project roles and the separate GitHub test jobs. A named role alone proves no one ran a review.

A finished change has a source, working code, tests, saved results, stated limits and a guide a new reader can follow. If a check used a small model, state what it tested and how many cases it covered. If it needs a farm, identify the measurement, the owner and the next step. A test farm cannot sign off a real one.
