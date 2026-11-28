"use strict";

const {test} = require("node:test");
const assert = require("node:assert/strict");
const {setTimeout: delay} = require("node:timers/promises");
const {launch} = require("../runtime/demo");
const {PODS, devicesFor} = require("../runtime/devices");

async function exerciseFleet(t, mtls) {
  const demo = await launch({port:0, intervalMs:250, liveHazards:false, mtls});
  t.after(() => demo.close());
  async function fleet() {
    const r = await fetch(demo.url + "/api/fleet");
    assert.equal(r.status,200);
    return r.json();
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
  await demo.sendCommand(pod,"signal","farm_pump_running","false");
  let site=(await fleet()).pods.find(p=>p.id===pod);
  assert.equal(site.trip,false);
  assert.equal(site.heat.direct+site.heat.charge+site.heat.discharge+site.heat.backup,0);
  assert(site.heat.unmet>0);
  await demo.sendCommand(pod,"signal","dry_cooler_available","false");
  site=(await fleet()).pods.find(p=>p.id===pod);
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
