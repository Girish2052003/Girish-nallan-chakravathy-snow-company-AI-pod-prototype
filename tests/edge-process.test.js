"use strict";

const {test} = require("node:test");
const assert = require("node:assert/strict");
const {setTimeout: delay} = require("node:timers/promises");
const {performance} = require("node:perf_hooks");
const http = require("node:http");
const {once} = require("node:events");
const {mkdtemp, rm, access} = require("node:fs/promises");
const {tmpdir} = require("node:os");
const {join} = require("node:path");
const {launch} = require("../runtime/demo");
const {startFleet} = require("../runtime/server");
const {PODS, devicesFor} = require("../runtime/devices");

async function exerciseFleet(t, mtls) {
  const demo = await launch({port:0, intervalMs:250, liveHazards:false, mtls});
  t.after(() => demo.close());
  async function fleet(signal) {
    const r = await fetch(demo.url + "/api/fleet", {signal});
    assert.equal(r.status,200);
    return r.json();
  }
  async function observedSignal(pod, quantity, value, sequence, boot) {
    // A command may join a drain already awaiting worker.sync; its new frame
    // then reaches the NOC on the next sampling cycle. Wait for that evidence,
    // not for the derived heat/trip result which the assertions below test.
    const deadline = performance.now() + 3_000;
    let gateway, point;
    do {
      const remaining = Math.max(1, Math.ceil(deadline - performance.now()));
      const snapshot = await fleet(AbortSignal.timeout(remaining));
      gateway = snapshot.gateways.find(g => g.pod_id === pod);
      point = snapshot.devices.find(d => d.pod_id === pod && d.quantity === quantity);
      if (gateway?.boot_id === boot && gateway.sequence >= sequence &&
          point?.quality === "SIMULATED" && point.value === value) return snapshot;
      await delay(Math.min(25, Math.max(0, deadline - performance.now())));
    } while (performance.now() < deadline);
    assert.fail("Central signal observation timed out: " + JSON.stringify({
      pod, quantity, expected: {value, minimumSequence: sequence, boot}, gateway, point
    }));
  }
  async function operator(route, body) {
    const r = await fetch(demo.url + route, {method:"POST",
      headers:{Origin:demo.url,"Content-Type":"application/json"}, body:JSON.stringify(body)});
    assert.equal(r.status,200);
    return r.json();
  }
  let s;
  const limit = Date.now() + 8_000;
  do {
    s = await fleet();
    if (s.gateways.every(g => g.health === "HEALTHY")) break;
    await delay(50);
  } while (Date.now() < limit);
  assert.equal(s.gateways.length,5);
  assert.ok(s.gateways.every(g => g.health === "HEALTHY"));
  assert.equal(s.devices.length, PODS.reduce((n, p) => n + devicesFor(p.id).length, 0));
  const frequencies = s.devices.filter(d => d.quantity === "grid_frequency");
  assert.equal(frequencies.length,5);
  assert.ok(frequencies.every(d => d.quality === "SIMULATED" && d.value === 49.9));
  const pod = "L-03";
  await operator("/api/gateway",{pod_id:pod, action:"disconnect"});
  await demo.sendCommand(pod,"signal","leak_detected","true");
  let local = await demo.sendCommand(pod,"status");
  assert.equal(local.localHold,true);
  assert.deepEqual(local.worker.work,[]);
  assert.ok(local.pending >= 2);
  s = await operator("/api/gateway",{pod_id:pod, action:"reconnect"});
  assert.equal(s.gateways.find(g => g.pod_id === pod).health,"FAULT");
  assert.equal(s.pods.find(p => p.id === pod).trip,true);
  assert.equal(s.devices.find(d => d.pod_id === pod && d.quantity === "leak_detected").value,true);
  await assert.rejects(demo.sendCommand(pod,"review"), /Repair/);
  await demo.sendCommand(pod,"signal","leak_detected","false");
  local = await demo.sendCommand(pod,"review");
  assert.equal(local.localHold,false);
  s = await fleet();
  assert.equal(s.pods.find(p => p.id === pod).trip,true);
  s = await operator("/api/scenario",{id:"review"});
  assert.equal(s.pods.find(p => p.id === pod).trip,false);

  // Loss of the farm-owned loop with a working dry cooler suppresses credited heat
  // while allowing compute. Loss of the dry cooler then triggers local protection.
  const boot=s.gateways.find(g=>g.pod_id===pod).boot_id;
  const pump=await demo.sendCommand(pod,"signal","farm_pump_running","false");
  let site=(await observedSignal(pod,"farm_pump_running",false,pump.sequence,boot)).pods.find(p=>p.id===pod);
  assert.equal(site.trip,false);
  assert.equal(site.heat.direct+site.heat.charge+site.heat.discharge+site.heat.backup,0);
  assert(site.heat.unmet>0);
  const cooler=await demo.sendCommand(pod,"signal","dry_cooler_available","false");
  site=(await observedSignal(pod,"dry_cooler_available",false,cooler.sequence,boot)).pods.find(p=>p.id===pod);
  assert.equal(site.trip,true); assert.equal(site.power,0);
  local=await demo.sendCommand(pod,"status");
  assert.equal(local.localHold,true); assert.deepEqual(local.worker.work,[]);
  await demo.sendCommand(pod,"signal","dry_cooler_available","true");
  await demo.sendCommand(pod,"signal","farm_pump_running","true");
  await demo.sendCommand(pod,"review");
  await operator("/api/scenario",{id:"review"});

  // Stop the actual HTTP service and SQLite owner while keeping all five children alive.
  await demo.stopCentral();
  await assert.rejects(fetch(demo.url + "/api/fleet", {signal: AbortSignal.timeout(1500)}));
  local = await demo.sendCommand(pod, "fault");
  assert.equal(local.localHold, true);
  assert.deepEqual(local.worker.work, []);
  assert.ok(local.pending >= 1);
  await demo.startCentral();
  s = await fleet();
  assert.equal(s.gateways.find(g => g.pod_id === pod).health, "FAULT");
  assert.equal(s.pods.find(p => p.id === pod).trip, true);
  assert.ok(s.incidents.some(i => i.pod_id === pod && i.type === "LOCAL_HOLD"));
}
test("five child gateways deliver measured bench data, keep local authority offline and reconcile", {timeout: 20_000}, t => exerciseFleet(t, false));
test("five gateways reconcile through mutual TLS", {timeout: 20_000}, t => exerciseFleet(t, true));

test("graceful central shutdown drains admitted requests and rejects keep-alive retries", {timeout: 8_000}, async t => {
  for (const method of ["GET", "POST"]) await t.test(method, async t => {
    const dir = await mkdtemp(join(tmpdir(), "snow-closing-"));
    const agent = new http.Agent({keepAlive:true, maxSockets:1});
    let service, closing, restarted;
    t.after(async () => {
      // The test owns this client: release it even when the regression assertion
      // fails, so a failed drain cannot trap the test's own cleanup.
      agent.destroy();
      if (restarted) await restarted.close();
      if (service) await (closing || service.close());
      await rm(dir, {recursive:true, force:true});
    });
    service = await startFleet({port:0, stateDir:dir});
    const body = JSON.stringify({id:"tick"});
    function send(verb, route, expectContinue=false) {
      const headers = {Connection:"keep-alive"};
      if (verb === "POST") Object.assign(headers, {
        Origin:service.url, "Content-Type":"application/json", "Content-Length":Buffer.byteLength(body),
      });
      if (expectContinue) headers.Expect = "100-continue";
      const request = http.request(service.url + route, {method:verb, agent, headers});
      const response = new Promise((resolve, reject) => {
        request.once("error", reject);
        request.once("response", incoming => {
          incoming.setEncoding("utf8");
          let text = "";
          incoming.on("data", chunk => { text += chunk; });
          incoming.once("error", reject);
          incoming.once("end", () => resolve({status:incoming.statusCode, headers:incoming.headers, text}));
        });
      });
      return {request, response};
    }
    const admitted = send("POST", "/api/scenario", true);
    const continued = once(admitted.request, "continue");
    admitted.request.flushHeaders();
    await continued; // Real 100 Continue proves the request was admitted before close.
    const socket = admitted.request.socket;
    let closed = false;
    closing = service.close().then(() => { closed = true; });
    await access(join(dir, ".fleet-db.lock"));
    assert.equal(closed, false, "the active request retains the database owner until it finishes");
    admitted.request.end(body);
    const first = await admitted.response;
    assert.equal(first.status, 200, "an already admitted request completes normally");
    const acceptedStep = JSON.parse(first.text).step;
    assert.equal(closed, false, "the active keep-alive client is the remaining drain dependency");

    const socketClosed = once(socket, "close");
    const retry = send(method, method === "GET" ? "/api/fleet" : "/api/scenario");
    retry.request.end(method === "POST" ? body : undefined);
    const rejected = await retry.response;
    assert.equal(retry.request.reusedSocket, true, "exercise the existing connection after listener shutdown");
    assert.equal(retry.request.socket, socket);
    assert.equal(rejected.status, 503, "requests arriving during shutdown must not keep serving normal traffic");
    assert.equal(rejected.headers.connection, "close");
    assert.match(JSON.parse(rejected.text).error, /closing/i);
    await socketClosed;
    await closing;
    assert.equal(closed, true);
    await assert.rejects(access(join(dir, ".fleet-db.lock")), {code:"ENOENT"});
    await assert.rejects(fetch(service.url + "/api/fleet", {signal:AbortSignal.timeout(1000)}),
      error => error.cause?.code === "ECONNREFUSED");

    // Successful reopening demonstrates released SQLite/lock ownership, while
    // the journal proves a POST received after close did not advance the model.
    restarted = await startFleet({port:0, stateDir:dir});
    const restored = await (await fetch(restarted.url + "/api/fleet")).json();
    assert.equal(restored.step, acceptedStep);
  });
});
