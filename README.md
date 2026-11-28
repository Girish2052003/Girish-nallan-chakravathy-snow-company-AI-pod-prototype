# SNOW NEXUS
**Distributed Agri-Compute Orchestration Protocol — independent simulation-first engineering proposal**

A prototype for coordinating geographically dispersed AI compute pods, farm heat recovery, grid constraints and natural-hazard resilience. Based on Snow's publicly described concept; not affiliated with or endorsed by Snow. All sites, sensor indicators, workloads, hazard notices and control actions in the demonstration are synthetic. There are no live connections, emergency alerts, physical actuator commands or tenant data.

## Start the demo
Clone the repository and open index.html in a modern browser (keep engine.js next to it), or serve the folder locally:

```sh
git clone https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype.git
cd Girish-nallan-chakravathy-snow-company-AI-pod-prototype
python3 -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000/ in the browser. No API key, cloud account, npm install or external services are needed. To run the engine tests without a browser (Node.js required):

```sh
node tests/run.js
```

## Five-minute demonstration
1. Inspect the fictional fleet: two XS air-recovery pods and three larger water-recovery pods, pinned dedicated slots, portable workload, regional and feeder limits, greenhouse heat and modeled storage.
2. Click **Cold front**. Observe heat-aware placement without oversubscribing shared power.
3. Click **Severe volcanic event**. Both synthetic southwest risk-group pods enter protective hold. Eligible restartable work is reassigned or queued; pinned capacity remains on its site and may be interrupted. No real warning is issued.
4. Click **Farm backup unavailable**, then **+3 hours** repeatedly; inspect finite storage and unmet heat. Test **Both fibre paths down**, **Shared grid curtailment**, **Critical sensor invalid**, **Central partition** and combined faults.
5. Click **Restore simulated inputs**: protective holds remain latched. Only **Simulated recovery review** releases cleared modeled holds; this cannot authorize real equipment restart. Run **Run model checks** and reset for another deterministic run.

## What is included
- [PLAN.md](PLAN.md): primary source-traceable architecture, proposed protocol, data and command contracts, connector inventory, scheduling/thermal/hazard design, security, verification criteria, autonomous agent workstreams and production gates.
- [AGENTS.md](AGENTS.md): coding agent instructions and safety constraints.
- [docs/progress.md](docs/progress.md): evidence, known gaps and task ownership.
- index.html and engine.js: interactive standalone simulation, model checks.
- tests/run.js: dependency-free CLI test entrypoint.

## Evidence and boundaries
Initial 17/17 deterministic model checks passed in a JavaScript execution environment. The fetched engine and dashboard scenario/self-test/reset handlers also passed a minimal mock-DOM smoke test. Real-browser visual/E2E testing and Node CLI execution were not performed in that environment. Test output demonstrates only the listed modeled properties. The source publication contains an XS energy discrepancy and the detailed specifications link returned HTTP 401; both are explicitly tracked in PLAN.md. We use illustrative capacities and simplified thermal coefficients, not engineering-approved limits. No real sensor connectors, official API integration, authenticated distributed control plane, production hardware or safety certification are claimed. The public demo cannot be used to operate physical equipment or give emergency instructions.

## Next work
Read AGENTS.md and PLAN.md before modifying. Start with versioned contracts and independent safety/security analysis; then isolated simulated services, backend, drivers, official-source fixtures, and verification. Qualified human review, site authorization and staged HIL/field gates are mandatory before any real deployment.
