"use strict";

const assert = require("node:assert/strict");
const {test} = require("node:test");
const os = require("node:os");
const path = require("node:path");
const fs = require("node:fs");
const {Gateway, MAX_PENDING} = require("../runtime/edge");
const {PODS, devicesFor} = require("../runtime/devices");
const {decode, readFixture} = require("../runtime/connectors");
const {options} = require("../runtime/demo");
const {validateFrame, frameDigest} = require("../runtime/protocol");

function receipt(frame, status = "ACCEPTED") {
  return {status, sequence:frame.sequence, message_id:frame.message_id, frame_sha256:frameDigest(frame),
    received_at_utc:frame.observed_at_utc};
}

function makeGateway(t, podId = "L-03", extra = {}) {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), "snow-edge-test-"));
  t.after(() => fs.rmSync(stateDir, {recursive: true, force: true}));
  const calls = {syncs: [], protects: 0};
  const worker = {
    sync: async args => {calls.syncs.push(args);},
    protect: () => {calls.protects++;},
    snapshot: () => ({})
  };
  const config = {stateDir, podId, url: "http://127.0.0.1:8000", token: "test", worker,
    now: () => Date.now(),
    post: async f => receipt(f), ...extra};
  return {edge: new Gateway(config), config, calls};
}

test("gateway discovery and typed read fixtures conform on every profile", t => {
  for (const pod of PODS) {
    const {edge} = makeGateway(t, pod.id);
    const frame = edge.capture();
    const defs = devicesFor(pod.id);
    assert.equal(new Set(defs.map(d => d.quantity)).size, defs.length);
    assert.equal(defs.some(d => d.id === "tank_energy"), pod.kind === "water");
    assert.equal(defs.some(d => d.id === "filter_pressure"), pod.kind === "air");
    assert.equal(validateFrame(frame, pod.id, Date.now()).failed, false);
    for (const d of defs) {
      assert.deepEqual(readFixture(d, d.fixtureValue, false), {
        quantity: d.quantity, unit: d.unit, value: d.fixtureValue, quality: "SIMULATED"
      });
      assert.equal(decode(d, {}).quality, "INVALID");
      assert.deepEqual(decode(d, null), {quantity: d.quantity, unit: d.unit, value: null, quality: "UNAVAILABLE"});
    }
  }
  const sensor = devicesFor("L-03").find(d => d.id === "coolant_return");
  assert.equal(readFixture(sensor, -8.3, false).value, -8.3);
});

test("local cabinet, independent thermostat, observed feedback and protected recovery", async t => {
  const {edge, config, calls} = makeGateway(t);
  edge.command("offline");
  edge.command("fault");
  await edge.drain();
  assert.equal(calls.syncs.length, 0);
  const state = edge.snapshot();
  assert.equal(state.localHold, true);
  assert.ok(calls.protects > 0);
  const frame = edge.state.pending.at(-1);
  assert.equal(frame.payload.readings.find(r => r.quantity === "local_cabinet_alarm").value, true);
  assert.deepEqual(frame.payload.readings.find(r => r.quantity === "coolant_flow"),
    {quantity: "coolant_flow", unit: "L/min", value: null, quality: "INVALID"});
  assert.equal(validateFrame(frame, "L-03", Date.now()).failed, true);
  const reboot = new Gateway(config);
  assert.equal(reboot.snapshot().localHold, true);
  assert.equal(reboot.state.boot, edge.state.boot);
  assert.throws(() => reboot.command("review"), /Repair/);
  reboot.command("repair");
  assert.equal(reboot.snapshot().localHold, true);
  reboot.command("temp", "22");
  assert.equal(reboot.snapshot().regulatorRequest, 0);
  assert.equal(reboot.snapshot().regulatorFeedback, 100);
  reboot.capture();
  assert.equal(reboot.snapshot().regulatorFeedback, 0);
  reboot.command("temp", "20"); // liquid profile, inside its deadband
  assert.equal(reboot.snapshot().regulatorRequest, 0);
  reboot.command("temp", "17");
  assert.equal(reboot.snapshot().regulatorRequest, 100);
  reboot.command("review");
  assert.equal(reboot.snapshot().localHold, false);
  reboot.command("online");
  await reboot.drain();
  assert.equal(reboot.snapshot().pending, 0);
  assert.equal(calls.syncs.at(-1).locallyHeld, false);
});

test("bounded outbox preserves first frame, gap counter, recent state and durable retry", async t => {
  let failOnce = true;
  const delivered = [];
  const {edge, config} = makeGateway(t, "XS-01", {post: async frame => {
    delivered.push(frame);
    if (failOnce) {failOnce = false; throw new Error("lost receipt");}
    return receipt(frame, frame.sequence === 1 ? "DUPLICATE" : "ACCEPTED");
  }});
  edge.command("offline");
  for (let i = 0; i < MAX_PENDING * 2; i++) edge.capture();
  edge.command("fault");
  const newest = edge.state.sequence;
  assert.equal(edge.snapshot().pending, MAX_PENDING);
  assert.ok(edge.snapshot().dropped > 0);
  edge.command("online");
  await edge.drain();
  assert.equal(edge.snapshot().pending, MAX_PENDING);
  const reboot = new Gateway(config);
  await reboot.drain();
  assert.equal(reboot.snapshot().pending, 0);
  assert.deepEqual(delivered[0], delivered[1]);
  assert.equal(delivered[0].sequence, 1);
  assert.ok(delivered.at(-1).sequence >= newest);
  assert.ok(delivered.at(-1).payload.local_hold);
  assert.ok(delivered.slice(2).every((f, i) => f.sequence > delivered[i + 1].sequence));
});

test("gateway restricts destination, confirms exact receipt and isolates noncritical fault", async t => {
  const {edge, config} = makeGateway(t, "XS-04", {post: async frame => ({...receipt(frame), sequence: frame.sequence + 1})});
  assert.throws(() => new Gateway({...config, url: "http://example.org"}), /loopback/);
  assert.throws(() => edge.command("fault", "coolant_flow"), /absent/);
  edge.command("fault", "bed_temperature");
  assert.equal(edge.snapshot().localHold, false);
  await edge.drain();
  assert.equal(edge.snapshot().pending, 1);
  assert.equal(edge.snapshot().lastError, "Unexpected telemetry receipt");
  assert.throws(() => options(["--port", "-1"]), /range/);
});

test("gateway never sends a frame twice concurrently", async t => {
  let release;
  const wait = new Promise(resolve => {release = resolve;});
  const delivered = [];
  const {edge} = makeGateway(t, "XS-01", {post: async f => {
    delivered.push(f.sequence);
    await wait;
    return receipt(f);
  }});
  edge.capture();
  const a = edge.drain();
  edge.capture();
  const b = edge.drain();
  assert.deepEqual(delivered, [1]);
  release();
  await Promise.all([a,b]);
  assert.deepEqual(delivered, [1,2]);
});

test("quality-valid adverse discrete readings trip locally offline and prevent review", t => {
  for (const [pod, point, adverse] of [
    ["XS-01", "emergency_stop", true], ["XS-04", "vent_open", false],
    ["L-02", "smoke_alarm", true], ["L-03", "leak_detected", true], ["L-05", "pump_running", false]
  ]) {
    const {edge} = makeGateway(t, pod);
    edge.command("offline");
    edge.command("signal", point, String(adverse));
    assert.equal(edge.snapshot().localHold, true);
    const r = edge.state.pending.at(-1).payload.readings.find(r => r.quantity === point);
    assert.equal(r.quality, "SIMULATED");
    assert.equal(r.value, adverse);
    assert.throws(() => edge.command("review"), /Repair/);
    edge.command("signal", point, String(!adverse));
    assert.equal(edge.snapshot().localHold, true);
    edge.command("review");
    assert.equal(edge.snapshot().localHold, false);
  }
});

test("dry-cooler loss and nonpositive pod flow/fan measurements locally latch during a partition", t => {
  for (const [podId,point,adverse,normal] of [["L-03","dry_cooler_available","false","true"],
    ["L-02","coolant_flow","-1","45"],["XS-01","fan_rpm","0","1500"],["XS-04","fan_rpm","-1","1500"]]) {
    const {edge} = makeGateway(t, podId);
    edge.command("offline");
    edge.command("signal",point,adverse);
    assert.equal(edge.snapshot().localHold,true);
    assert.throws(()=>edge.command("review"),/Repair/);
    assert(validateFrame(edge.state.pending.at(-1),podId,Date.now()).failed);
    edge.command("signal",point,normal);
    assert.equal(edge.snapshot().localHold,true);
    edge.command("review");
    assert.equal(edge.snapshot().localHold,false);
  }
});
