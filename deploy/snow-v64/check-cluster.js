'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {setTimeout: delay} = require('node:timers/promises');
const {cluster, hosts, fixture} = require('./layout');
const {exercise} = require('./node-loss');

async function main() {
  const [context, secrets, out] = process.argv.slice(2);
  assert.equal(process.env.GITHUB_ACTIONS, 'true');
  assert.equal(process.env.RUNNER_ENVIRONMENT, 'github-hosted');
  assert.equal(context, 'kind-' + cluster);
  for (const p of [secrets, out]) assert.ok(path.isAbsolute(p));
  assert.ok(!fs.existsSync(out));
  fs.mkdirSync(out, {mode: 0o700});
  const save = (name, data) => fs.writeFileSync(path.join(out, name), JSON.stringify(data, null, 2) + '\n');
  const log = line => fs.appendFileSync(path.join(out, 'commands.log'), line + '\n');
  function run(file, args) {
    log([file, ...args.map(a => JSON.stringify(a))].join(' '));
    return execFileSync(file, args, {encoding: 'utf8', maxBuffer: 40 * 1024 * 1024, timeout: 195000,
      stdio: ['ignore', 'pipe', 'pipe']}).trim();
  }
  const k = (...args) => run('kubectl', ['--context', context, ...args]);
  const n = (...args) => k('-n', 'snow-v62-fixture', ...args);
  const pod = role => 'snow-v62-' + role + '-0';
  const uid = role => n('get', 'pod', pod(role), '-o', 'jsonpath={.metadata.uid}');
  const worker = hosts.xs;
  function verifyContainer() {
    const labels = JSON.parse(run('docker', ['inspect', '--format', '{{json .Config.Labels}}', worker]));
    assert.equal(labels['io.x-k8s.kind.cluster'], cluster);
    assert.equal(labels['io.x-k8s.kind.role'], 'worker');
  }
  let suspended = false;
  function resume() {
    if (!suspended) return;
    verifyContainer();
    run('docker', ['unpause', worker]);
    suspended = false;
    k('wait', '--for=condition=Ready', 'node/' + worker, '--timeout=150s');
  }
  const evidence = {scope: 'THREE_LOGICAL_KIND_NODES_ON_ONE_DISPOSABLE_HOST', context,
    hardware: 'NOT_ATTEMPTED', production: 'NOT_AUTHORIZED', startedAt: new Date().toISOString()};
  try {
    assert.deepEqual(run('kind', ['get', 'nodes', '--name', cluster]).split(/\s+/).sort(), Object.values(hosts).sort());
    assert.equal(k('get', 'namespace', 'snow-v62-fixture', '--ignore-not-found', '-o', 'name'), '');
    verifyContainer();
    // DNS for the surviving nodes must keep operating when the XS node is paused.
    k('label', 'node', hosts.noc, hosts.p40, 'snow-v64-dns=available');
    k('-n', 'kube-system', 'patch', 'deployment', 'coredns', '--type=merge', '-p',
      JSON.stringify({spec:{template:{spec:{nodeSelector:{'snow-v64-dns':'available'}}}}}));
    k('-n', 'kube-system', 'rollout', 'status', 'deployment/coredns', '--timeout=150s');
    save('fixture.json', fixture());
    k('apply', '-f', path.join(out, 'fixture.json'));
    k('apply', '-f', secrets);
    const placements = {};
    function ready(role) {
      n('rollout', 'status', 'statefulset/snow-v62-' + role, '--timeout=150s');
      const deployed = JSON.parse(n('get', 'pod', pod(role), '-o', 'json'));
      assert.equal(deployed.spec.nodeName, hosts[role]);
      placements[role] = {node: deployed.spec.nodeName, uid: deployed.metadata.uid};
    }
    ready('noc'); ready('xs');
    const read = role => JSON.parse(n('exec', pod(role), '--', 'node', 'runtime/snow-v6/deployment-process.js', 'status', '/state'));
    const outcome = await exercise({
      read,
      startDestination() { n('scale', 'statefulset/snow-v62-p40', '--replicas=1'); ready('p40'); },
      suspend() {
        assert.equal(placements.xs.node, worker);
        verifyContainer();
        run('docker', ['pause', worker]); suspended = true;
        assert.equal(run('docker', ['inspect', '--format', '{{.State.Paused}}', worker]), 'true');
        k('wait', '--for=jsonpath={.status.conditions[?(@.type=="Ready")].status}=Unknown', 'node/' + worker, '--timeout=150s');
        const nodes = JSON.parse(k('get', 'nodes', '-o', 'json')).items.map(node => ({
          name: node.metadata.name, ready: node.status.conditions.find(c => c.type === 'Ready').status
        }));
        assert.equal(nodes.find(v => v.name === worker).ready, 'Unknown');
        for (const name of [hosts.noc, hosts.p40]) assert.equal(nodes.find(v => v.name === name).ready, 'True');
        save('nodes-during-loss.json', nodes);
      },
      resume,
      move: () => n('exec', pod('noc'), '--', 'node', 'runtime/snow-v6/deployment-process.js', 'command', '/state',
        JSON.stringify({action: 'move', job: 'J-KUBE-MOVE', pod: 'P40-02'})),
      async coldBoot() {
        const old = uid('xs');
        n('delete', 'pod', pod('xs'), '--wait=true');
        const deadline = Date.now() + 120000;
        for (;;) {
          const next = n('get', 'pod', pod('xs'), '--ignore-not-found', '-o', 'jsonpath={.metadata.uid}');
          if (next && next !== old) break;
          if (Date.now() >= deadline) throw Error('Replacement XS not scheduled');
          await delay(500);
        }
        n('wait', '--for=condition=Ready', 'pod/' + pod('xs'), '--timeout=150s');
        assert.equal(n('get', 'pod', pod('xs'), '-o', 'jsonpath={.spec.nodeName}'), worker);
        evidence.coldBootPod = {old, next: uid('xs')};
      },
      pollMs: 700, timeoutMs: 120000
    });
    Object.assign(evidence, {placements, outcome, status: 'PASSED'});
    console.log('PASS three actual logical Kubernetes nodes. XS lost heartbeat, P40 waited, live XS released portable CPU ownership, and a cold boot preserved the pinned reservation.');
  } catch (error) {
    evidence.status = 'FAILED';
    // A command may include private argument paths. Preserve its identity and
    // diagnostic without copying generated credential contents or environment.
    evidence.error = String(error.message).slice(0, 1000);
    throw error;
  } finally {
    try { resume(); } finally { save('result.json', {...evidence, completedAt: new Date().toISOString()}); }
  }
}

if (require.main === module) main().catch(error => {console.error(error.message); process.exitCode = 1;});
