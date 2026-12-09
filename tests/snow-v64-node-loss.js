'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const {spawn} = require('node:child_process');
const {once} = require('node:events');
const {setTimeout: delay} = require('node:timers/promises');
const {generate} = require('../runtime/snow-v6/deployment-config');
const {queueCommand} = require('../runtime/snow-v6/deployment-process');
const {exercise, checkHeld, checkTransfer} = require('../deploy/snow-v64/node-loss');
const {fixture, hosts} = require('../deploy/snow-v64/layout');

async function main() {
  const args = process.argv.slice(2);
  assert.ok(!args.length || args.length === 1 && args[0] === '--long-loss', 'Usage: node tests/snow-v64-node-loss.js [--long-loss]');
  const layout = fixture();
  for (const [role, node] of Object.entries(hosts)) {
    const set = layout.items.find(r => r.kind === 'StatefulSet' && r.metadata.name === 'snow-v62-' + role);
    assert.equal(set.spec.template.spec.nodeSelector['kubernetes.io/hostname'], node);
    assert.equal(set.spec.template.spec.automountServiceAccountToken, false);
    assert.equal(set.spec.replicas, role === 'p40' ? 0 : 1);
  }
  assert.equal(new Set(Object.values(hosts)).size, 3);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'snow-node-loss-'));
  const keys = path.join(tmp, 'keys');
  const app = path.resolve(__dirname, '../runtime/snow-v6/deployment-process.js');
  const children = new Map();
  function start(role) {
    const child = spawn(process.execPath, [app, 'start', path.join(keys, role + '.json'), path.join(tmp, role)],
      {stdio: ['ignore', 'ignore', 'inherit'], env: {...process.env, NODE_NO_WARNINGS: '1'}});
    children.set(role, child);
  }
  async function stop(role) {
    const child = children.get(role);
    if (child.exitCode === null && child.signalCode === null) {
      const exited = once(child, 'exit');
      child.kill('SIGKILL');
      await exited;
    }
  }
  try {
    const probe = net.createServer();
    probe.listen(0, '127.0.0.1');
    await once(probe, 'listening');
    const port = probe.address().port;
    await new Promise(resolve => probe.close(resolve));
    generate(keys, {mode: 'LOOPBACK_TEST', port, intervalMs: 200});
    start('noc'); start('xs');
    const read = role => JSON.parse(fs.readFileSync(path.join(tmp, role, 'status.json')));
    let heldSnapshot;
    let heldDestination;
    const outcome = await exercise({
      read(role) {
        const s = read(role);
        if (role === 'noc' && s.sources['XS-01'].quality === 'STALE_OBSERVATION' &&
            s.workload.events.some(e => e.kind === 'DESIRED_MOVE_ONLY')) heldSnapshot = s;
        if (role === 'p40' && s.workload.worker.execution.completedJobs === 0) heldDestination = s;
        return s;
      },
      startDestination: () => start('p40'),
      async suspend() {
        assert.ok(children.get('xs').kill('SIGSTOP'));
        if (args.includes('--long-loss')) await delay(55000);
      },
      resume: () => assert.ok(children.get('xs').kill('SIGCONT')),
      move: () => queueCommand(path.join(tmp, 'noc'), {action: 'move', job: 'J-KUBE-MOVE', pod: 'P40-02'}),
      coldBoot: async () => { await stop('xs'); start('xs'); },
      timeoutMs: 30000, pollMs: 100
    });
    const inventedOffer = structuredClone(heldSnapshot);
    inventedOffer.workload.events.push({seq: outcome.desiredMoveSequence + 1, kind: 'WORKSET_OFFER',
      body: {pod: 'P40-02', work: ['J-KUBE-MOVE']}});
    assert.throws(() => checkHeld(inventedOffer, heldDestination, outcome.desiredMoveSequence), /premature grant/);
    const missingStop = read('noc');
    missingStop.workload.events = missingStop.workload.events.filter(e => e.seq !== outcome.sourceReadbackSequence);
    assert.throws(() => checkTransfer(missingStop, read('p40'), outcome.desiredMoveSequence), /source stop/);
    console.log(JSON.stringify({scope: 'LOOPBACK_PROCESS_SIGSTOP_SIGCONT_SIGKILL', ...outcome}));
    console.log('PASS actual suspended source, live waiting destination, original-owner release, cold boot denial and two negative evidence controls.');
  } finally {
    await Promise.all([...children.keys()].map(stop));
    fs.rmSync(tmp, {recursive: true, force: true});
  }
}
main().catch(e => {console.error(e); process.exitCode = 1;});
