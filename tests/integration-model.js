"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {createNexus} = require("../engine");
const at = (s, id) => s.pods.find(pod => pod.id === id);
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-7, actual + " != " + expected);
const stores = s => s.pods.map(p => p.store);
const batch = s => s.jobs.filter(job => job.kind === "OVERNIGHT BATCH");

function balances(s) {
  for (const p of s.pods) {
    const h = p.heat;
    close(h.generated, p.power);
    close(h.generated, h.rec + h.uncaptured);
    close(h.rec, h.direct + h.charge + h.recoverySpill);
    close(h.rejected, h.uncaptured + h.recoverySpill);
    close(h.generated, h.direct + h.charge + h.rejected);
    close(h.need, h.direct + h.discharge + h.backup + h.unmet);
    close(h.store, h.before + (h.charge - h.discharge) * s.elapsedHours);
    assert.ok(h.charge * h.discharge === 0);
    close(s.used[p.id], p.power + p.unconfirmedReservedKW);
    if (p.kind === "air") close(h.store + h.charge + h.discharge, 0);
  }
  let tx = 8;
  for (const region of ["N", "E", "S"]) {
    const feeder = region + "1";
    const podKW = s.pods.filter(p => p.feeder === feeder).reduce((sum,p) => sum + s.used[p.id], 0);
    close(s.used[feeder], podKW + 1);
    close(s.used[region], s.used[feeder] + 2);
    tx += s.used[region];
  }
  close(s.used.TX, tx);
  for (const [node, used] of Object.entries(s.used)) {
    close(s.headroom[node], s.limits[node] - used);
    assert.ok(used <= s.limits[node] + (s.inheritedExcessKW[node] || 0) + 1e-9);
  }
}

test("Distributed cold start has zero possible workload or pod electrical reservations", () => {
  const s = createNexus({distributed:true}).snapshot();
  assert.equal(s.held,0);
  assert.ok(s.jobs.every(j=>j.state==="QUEUED" && j.site===null));
  assert.ok(s.pods.every(p=>p.power===0 && p.edgeHealth==="UNKNOWN" && p.unconfirmedReservedKW===0));
  balances(s);
});

test("Grid and heat meter boundaries reconcile across normal, cold, severe and recovery intervals", () => {
  const engine = createNexus();
  balances(engine.snapshot());
  for (const scenario of ["cold","grid","substation","transmission","volcano","backup","restore","review"]) {
    const s = engine.scenario(scenario);
    assert.equal(s.elapsedHours, 0.25);
    balances(s);
  }
});

test("Paired cold front places equal admitted workload with more direct heat than capacity-only placement", () => {
  const compare = heatAware => {
    const s = createNexus({heatAware}).scenario("cold");
    balances(s);
    return {jobs:s.jobs.filter(j=>j.state==="RUNNING").length,
      direct:s.pods.reduce((sum,p)=>sum+p.heat.direct,0),
      electrical:s.pods.reduce((sum,p)=>sum+p.power,0)};
  };
  const aware=compare(true), baseline=compare(false);
  assert.equal(aware.jobs,baseline.jobs);
  assert.equal(aware.jobs,30);
  close(aware.direct,394.24); close(baseline.direct,333.04);
  close(aware.electrical,522); close(baseline.electrical,510);
  assert.ok(aware.direct/aware.electrical>baseline.direct/baseline.electrical);
});

test("Notification of gateway health and indoor temperature changes decisions without advancing heat storage", () => {
  const engine = createNexus();
  const start = engine.snapshot(), healthy = engine.setEdgeHealth("L-03","HEALTHY");
  assert.equal(healthy.step,start.step);
  assert.equal(healthy.elapsedHours,0);
  assert.deepEqual(stores(healthy),stores(start));
  const adjusted = engine.setGreenhouseTemperature("L-03", 10);
  assert.equal(at(adjusted,"L-03").heat.demandSource,"GATEWAY_INDOOR_AND_OUTDOOR_MODEL");
  assert.equal(at(adjusted,"L-03").heat.need,at(start,"L-03").heat.need + 70);
  assert.ok(at(adjusted,"L-03").alloc.length > at(start,"L-03").alloc.length);
  assert.deepEqual(stores(adjusted),stores(start));
  assert.deepEqual(engine.setGreenhouseTemperature("L-03",10),adjusted);
  assert.equal(at(engine.reset(),"L-03").greenhouseTemperatureC,10);
  const lost = engine.setEdgeHealth("L-03","UNKNOWN");
  assert.equal(at(lost,"L-03").greenhouseTemperatureC,null);
  assert.equal(at(lost,"L-03").heat.need,at(start,"L-03").heat.need);
  assert.equal(at(lost,"L-03").heat.demandSource,"OUTDOOR_MODEL");
  assert.equal(at(engine.setGreenhouseTemperature("L-03", 5),"L-03").greenhouseTemperatureC,null);
  assert.throws(() => engine.setGreenhouseTemperature("L-03", Infinity));
  balances(adjusted);
  balances(lost);
});

test("Disconnected site holds its original server and upstream electrical reservation across curtailment", () => {
  const engine = createNexus();
  const start = engine.snapshot();
  const initial = new Map(start.jobs.filter(j => j.site === "L-02").map(j => [j.id,j.server]));
  assert.ok(initial.size > 0);
  const lost = engine.setEdgeHealth("L-02","UNKNOWN");
  const reset = engine.reset();
  assert.equal(reset.step,lost.step);
  const reduced = engine.scenario("substation");
  for (const s of [lost,reset,reduced]) {
    const p = at(s,"L-02");
    close(p.unconfirmedReservedKW,at(start,p.id).power);
    close(p.heat.generated,0);
    assert.deepEqual(p.servers,at(start,p.id).servers);
    for (const [id, server] of initial) {
      const job = s.jobs.find(j => j.id === id);
      assert.equal(job.server,server);
      assert.equal(job.site,p.id);
      assert.equal(job.state,"HELD_UNCONFIRMED");
      assert.ok(s.pods.filter(peer => peer.id!==p.id).every(peer => !peer.alloc.includes(id)));
    }
    balances(s);
  }
  assert.ok(reduced.inheritedExcessKW.N>0);
  assert.equal(at(reduced,"XS-01").power,0);
  const known = engine.setEdgeHealth("L-02","HEALTHY");
  close(at(known,"L-02").unconfirmedReservedKW,0);
  assert.deepEqual(known.inheritedExcessKW,{});
  balances(known);
});

test("Night demand runs in Iceland and releases resources after two eligible intervals", () => {
  const engine = createNexus(), start = engine.scenario("night");
  assert.equal(batch(start).length,8);
  assert.ok(batch(start).every(j => j.state==="RUNNING" && j.remainingSteps===1 && at(start,j.site).country==="IS"));
  const finish = engine.tick();
  assert.ok(batch(finish).every(j => j.state==="RUNNING" && j.remainingSteps===0));
  const after = engine.tick();
  assert.ok(batch(after).every(j => j.state==="COMPLETED" && j.site===null && j.server===null));
  assert.equal(batch(engine.scenario("night")).length,8);
});

test("Daytime arrival waits for overnight window; tight training cannot pool independent servers", () => {
  const engine = createNexus();
  while (engine.snapshot().step<48) engine.tick(); // 12:00 UTC on the synthetic clock
  const mid = engine.scenario("night");
  assert.ok(batch(mid).every(j => j.state==="QUEUED" && j.reason.includes("DEMAND_WINDOW")));
  while (engine.snapshot().step<88) engine.tick(); // 22:00 UTC
  assert.ok(batch(engine.snapshot()).some(j => j.state==="RUNNING"));
  const training = engine.scenario("training").jobs.find(j => j.id==="J-TRAIN");
  assert.equal(training.state,"QUEUED");
  assert.match(training.reason,/NO_SINGLE_SERVER/);
  assert.equal(training.server,null);
});

test("Shared bandwidth caps placements and holds prior link commitments on disconnected sites", () => {
  const fresh=createNexus();
  const constrained=fresh.scenario("uplink");
  const uplink=constrained.network.links.find(link=>link.id==="uplink-core");
  assert.equal(uplink.capacityMbps,10);
  assert.equal(uplink.reservedMbps,10);
  assert.equal(constrained.jobs.filter(j=>j.state==="RUNNING").length,2);
  assert.ok(constrained.queued>0 && constrained.headroom.TX>100);
  const e=createNexus(), start=e.snapshot();
  const active=start.jobs.filter(j=>j.site==="L-02");
  assert.ok(active.length>2 && active.every(j=>j.networkPathId));
  e.setEdgeHealth("L-02","UNKNOWN");
  const reduced=e.scenario("uplink");
  const core=reduced.network.links.find(link=>link.id==="uplink-core");
  close(core.reservedMbps,active.reduce((sum,j)=>sum+j.networkMbps,0));
  assert.ok(core.overcommittedMbps>0);
  assert.equal(reduced.jobs.filter(j=>j.state==="RUNNING").length,0);
  for(const j of active) assert.equal(reduced.jobs.find(x=>x.id===j.id).networkPathId,j.networkPathId);
  balances(reduced);
});

test("Shared trench holds both farms, independent region remains usable", () => {
  const engine = createNexus(), start = engine.snapshot(), cut = engine.scenario("trench");
  for (const p of start.pods.filter(p => p.feeder==="N1")) {
    assert.deepEqual(at(cut,p.id).links,[false,false]);
    close(at(cut,p.id).unconfirmedReservedKW,p.power);
  }
  assert.ok(cut.jobs.some(j => j.state==="RUNNING" && at(cut,j.site).feeder==="E1"));
  balances(cut);
});

test("Road access, hazard clearance, local gateway freshness and review are independent", () => {
  const e = createNexus(), road = e.scenario("road");
  assert.deepEqual(road.access.restrictedPodIds.sort(),["L-05","XS-04"]);
  assert.ok(road.pods.every(p=>!p.trip));
  const impacted = e.scenario("volcano");
  assert.deepEqual(impacted.exposure.holdPodIds.sort(),["L-05","XS-04"]);
  e.setEdgeHealth("XS-04","HEALTHY");
  assert.ok(at(e.reset(),"XS-04").trip);
  e.scenario("clear_hazard");
  assert.ok(at(e.scenario("review"),"XS-04").trip);
  e.scenario("reopen_road");
  e.scenario("hazard_stale");
  assert.ok(at(e.scenario("review"),"XS-04").trip);
  e.scenario("clear_hazard");
  e.setEdgeHealth("XS-04","UNKNOWN");
  assert.ok(at(e.scenario("review"),"XS-04").trip);
  e.setEdgeHealth("XS-04","HEALTHY");
  assert.ok(at(e.snapshot(),"XS-04").trip);
  assert.equal(at(e.scenario("review"),"XS-04").trip,false);
});

test("CLI gateway temperature reaches the central scheduler through authenticated telemetry", {timeout:15000}, async () => {
  const {spawn} = require("node:child_process");
  const {once} = require("node:events");
  const path = require("node:path");
  const {setTimeout: delay} = require("node:timers/promises");
  const child = spawn(process.execPath, [path.join(__dirname,"../runtime/demo.js"),"--port","0","--interval-ms","200"],
    {stdio:["pipe","pipe","pipe"]});
  const done = once(child,"exit");
  let messages = "";
  child.stdout.on("data", chunk => {messages = (messages + chunk.toString()).slice(-64000);});
  child.stderr.on("data", chunk => {messages = (messages + chunk.toString()).slice(-64000);});
  async function until(read) {
    const deadline = Date.now()+5000;
    do {
      if (child.exitCode!==null) throw Error("Demo exited before observation: " + messages.slice(-1500));
      const value = await read();
      if (value) return value;
      await delay(50);
    } while(Date.now()<deadline);
    throw Error("Demo observation timed out: " + messages.slice(-1500));
  }
  try {
    const url = await until(() => messages.match(/Fleet dashboard (http:\/\/127\.0\.0\.1:\d+)/)?.[1]);
    async function fleetAt(temp) {
      const response=await fetch(url+"/api/fleet");
      assert.equal(response.status,200);
      const fleet=await response.json();
      return fleet.pods.every(p=>p.edgeHealth==="HEALTHY") &&
        at(fleet,"L-03").greenhouseTemperatureC===temp && fleet;
    }
    const before=await until(() => fleetAt(17));
    child.stdin.write("temp L-03 10\n");
    const cold=await until(() => fleetAt(10));
    assert.equal(cold.step,before.step);
    assert.deepEqual(stores(cold),stores(before));
    close(at(cold,"L-03").heat.need-at(before,"L-03").heat.need,49);
    assert.ok(at(cold,"L-03").alloc.length>at(before,"L-03").alloc.length);
  } finally {
    child.stdin.end("quit\n");
    const kill=setTimeout(() => child.kill("SIGTERM"),2000);
    try {await done;} finally {clearTimeout(kill);}
  }
});
