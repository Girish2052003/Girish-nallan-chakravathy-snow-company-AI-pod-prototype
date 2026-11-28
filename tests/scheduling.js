"use strict";

const assert = require("node:assert/strict");
const {createGrid, checkPlacement} = require("../model/scheduling.js");

const server = (id, slots = 8, used = 0, tenant = null) => ({id, slots, used, tenant});
const site = {id: "farm-a", country: "IS", eea: true, riskGroups: ["east"], servers: [server("host-a")]};
const job = {tenant: "grower", optIn: true, allowedCountries: ["IS"], gpus: 1,
  mode: "SLOTS", mobility: "RESTARTABLE", coupling: "INDEPENDENT"};
const now = {step: 10, utcHour: 1};
const place = (overrides = {}, destination = {}, context = {}) =>
  checkPlacement({...job, ...overrides}, {...site, ...destination}, {...now, ...context});
const node = (id, kind, parent, capKW, baseKW = 0, reserveKW = 0, riskGroups = []) =>
  ({id, kind, parent, capKW, baseKW, reserveKW, riskGroups});
function branch() {
  return [
    node("T", "transmission", null, 16, 1, 2),
    node("S", "substation", "T", 11, 1, 1),
    node("SE", "substation", "T", 9),
    node("F", "feeder", "S", 8, 1, 1, ["valley"]),
    node("FE", "feeder", "SE", 9),
    node("A", "pod", "F", 6, 1), node("B", "pod", "F", 6, 1),
    node("C", "pod", "FE", 6, 1)
  ];
}

function runSchedulingTests() {
  const reports = [];
  function check(name, fn) {
    try {
      const evidence = fn();
      reports.push({name, pass: true, ...(evidence === undefined ? {} : {evidence})});
    } catch (error) {
      reports.push({name, pass: false, error: error.message});
    }
  }
  check("Tenant consent and EEA plus country-specific restrictions", () => {
    assert.equal(place().ok, true);
    assert.equal(place({optIn: false}).reason, "CONSENT");
    assert.equal(place({}, {country: "FI"}).reason, "RESIDENCY");
    assert.equal(place({allowedCountries: ["US"]}, {country: "US"}).reason, "RESIDENCY");
    assert.equal(place({}, {eea: false}).reason, "RESIDENCY");
    assert.equal(place({allowedCountries: ["IS", "FI"]}, {country: "FI"}).ok, true);
  });
  check("Whole server occupies every slot; dedicated and colocated hardware respect owner", () => {
    assert.equal(place({mode: "WHOLE_SERVER", gpus: 2}).slots, 8);
    const occupied = {servers: [server("reserved", 8, 1, "grower")]};
    assert.equal(place({mode: "WHOLE_SERVER"}, occupied).ok, false);
    assert.equal(place({}, occupied).ok, true);
    assert.equal(place({tenant: "neighbour"}, occupied).ok, false);
    const owned = {servers: [{...server("mine", 8, 0, "grower"), colocated: true}]};
    assert.equal(place({}, owned).ok, false);
    assert.equal(place({mobility: "PINNED", homeSite: "farm-b"}, owned).ok, false);
    assert.equal(place({mobility: "PINNED", homeSite: "farm-a"}, owned).ok, true);
  });
  check("No split of tightly coupled work; independent units can be separately placed", () => {
    const fragments = {servers: [server("a", 4), server("b", 4)]};
    assert.equal(place({coupling: "TIGHT", gpus: 8}, fragments).reason, "NO_SINGLE_SERVER");
    assert.equal(place({coupling: "TIGHT", gpus: 4}, fragments).ok, true);
    assert.equal(place({gpus: 4}, fragments).serverId, "a");
    assert.equal(place({gpus: 4}, {servers: [server("a", 4, 4), server("b", 4)]}).serverId, "b");
  });
  check("Move requires source release and a ready checkpoint where required", () => {
    const moving = {previousSite: "farm-b"};
    assert.equal(place({}, {}, moving).reason, "SOURCE_UNCONFIRMED");
    assert.equal(place({}, {}, {...moving, sourceReleased: true}).ok, true);
    assert.equal(place({mobility: "CHECKPOINT"}, {}, {...moving, sourceReleased: true}).reason, "CHECKPOINT_MISSING");
    assert.equal(place({mobility: "CHECKPOINT"}, {}, {...moving, sourceReleased: true, checkpointReady: true}).ok, true);
    assert.equal(place({mobility: "PINNED", homeSite: "farm-a"}, {}, {...moving, sourceReleased: true}).ok, false);
  });
  check("Global demand windows, clock boundaries and finish deadline", () => {
    const window = {demandWindow: {startUTC: 22, endUTC: 7}, readyStep: 10, deadlineStep: 12, durationSteps: 2};
    assert.equal(place(window).ok, true);
    assert.equal(place(window, {}, {utcHour: 7}).reason, "DEMAND_WINDOW");
    assert.equal(place(window, {}, {utcHour: 22}).ok, true);
    assert.equal(place({...window, readyStep: 11}).reason, "NOT_RELEASED");
    assert.equal(place({...window, deadlineStep: 11}).reason, "DEADLINE");
    assert.equal(place({...window, demandWindow: {startUTC: 7, endUTC: 18}}, {}, {utcHour: 12}).ok, true);
    assert.equal(place(window, {}, {step: NaN}).ok, false);
    assert.equal(place({demandWindow: false}).ok, false);
    assert.equal(place({demandWindow: {startUTC: 5, endUTC: 5}}).ok, false);
  });
  check("Invalid inventory, conflicting risk domains and invalid request are rejected", () => {
    assert.equal(place({}, {}, {blockedRiskGroups: ["east"]}).reason, "SHARED_RISK");
    assert.equal(place({}, {servers: [server("A"), server("A")]}).reason, "INVENTORY");
    assert.equal(place({}, {servers: [{slots: 8, used: 0}]}).reason, "INVENTORY");
    assert.equal(place({gpus: -1}).ok, false);
    assert.equal(place({allowedCountries: undefined}).ok, false);
  });
  check("Four-level capacity accumulates local base loads and withholds upstream reserve", () => {
    const grid = createGrid(branch().reverse());
    assert.deepEqual(grid.snapshot().used, {A: 1, B: 1, C: 1, F: 3, FE: 1, S: 4, SE: 1, T: 6});
    assert.equal(grid.reserve("A", 4), true);
    const before = grid.snapshot();
    assert.equal(grid.reserve("B", 1), false);
    assert.deepEqual(grid.snapshot(), before);
    assert.equal(grid.reserve("C", 4), true);
    assert.equal(grid.snapshot().headroom.T, 0);
    assert.equal(grid.canReserve("C", 1), false);
    assert.equal(grid.reserve("F", 1), false);
    assert.equal(grid.reserve("A", NaN), false);
  });
  check("Shared-risk curtailment and upstream overload remain local to impacted branches", () => {
    const grid = createGrid(branch(), {blockedRiskGroups: ["valley"]});
    assert.equal(grid.reserve("A", 1), false);
    assert.equal(grid.reserve("B", 1), false);
    assert.equal(grid.reserve("C", 1), true);
    const overloaded = branch();
    overloaded.find(n => n.id === "F").capKW = 2;
    const reduced = createGrid(overloaded);
    assert.equal(reduced.snapshot().headroom.F, -2);
    assert.equal(reduced.reserve("A", 0), false);
    assert.equal(reduced.reserve("C", 1), true);
  });
  check("Malformed topology and malformed capacity fail closed", () => {
    assert.throws(() => createGrid(branch().filter(n => n.id !== "F")));
    assert.throws(() => createGrid([...branch(), branch()[0]]));
    assert.throws(() => createGrid([node("BAD", "transmission", null, -1)]));
    const malformed = branch();
    malformed[1].parent = "S";
    assert.throws(() => createGrid(malformed));
  });
  check("Bounded exhaustive capacity transitions agree with a separate arithmetic oracle", exhaustiveGrid);
  check("Seeded fleet scaling and independent versus correlated load variation", scaleEvidence);
  return reports;
}

// Covers ALL ordered length-three traces of three pods (81 configurations, 27 traces each).
// Each of four ancestors has an independent cap of 1, 2 or 3 kW. A and B share F/S;
// C also shares T but otherwise has its own unconstrained 3 kW path.
function exhaustiveGrid() {
  let transitions = 0, traces = 0;
  for (let t = 1; t <= 3; t++) for (let s = 1; s <= 3; s++)
    for (let f = 1; f <= 3; f++) for (let a = 1; a <= 3; a++)
      for (let route = 0; route < 27; route++) {
        const grid = createGrid([
          node("T", "transmission", null, t), node("S", "substation", "T", s),
          node("X", "substation", "T", 3), node("F", "feeder", "S", f),
          node("Y", "feeder", "X", 3), node("A", "pod", "F", a),
          node("B", "pod", "F", 3), node("C", "pod", "Y", 3)
        ]);
        const load = {A: 0, B: 0, C: 0};
        let encoding = route;
        for (let step = 0; step < 3; step++) {
          const id = "ABC"[encoding % 3];
          encoding = Math.floor(encoding / 3);
          const trial = {...load, [id]: load[id] + 1};
          const shared = trial.A + trial.B;
          const feasible = trial.A <= a && shared <= f && shared <= s && shared + trial.C <= t;
          assert.equal(grid.reserve(id, 1), feasible);
          if (feasible) load[id]++;
          const state = grid.snapshot();
          assert.deepEqual(state.used, {T: load.A + load.B + load.C, S: load.A + load.B,
            F: load.A + load.B, A: load.A, B: load.B, X: load.C, Y: load.C, C: load.C});
          for (const [key, used] of Object.entries(state.used)) assert.ok(used <= state.limits[key]);
          transitions++;
        }
        traces++;
      }
  return {configurations: 81, traces, transitions, allocationUnitKW: 1};
}

function scaleEvidence() {
  let seed = 20261129;
  function shock() { // xorshift32 with a fixed nonzero seed; use the high bit.
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    return seed < 0 ? -0.4 : 0.4;
  }
  const rows = [];
  for (const pods of [1, 10, 100, 1000, 10000]) {
    const nodes = [node("T", "transmission", null, pods), node("S", "substation", "T", pods)];
    for (let i = 0; i < pods; i++) {
      if (i % 100 === 0) nodes.push(node("f" + i, "feeder", "S", Math.min(100, pods - i)));
      nodes.push(node("p" + i, "pod", "f" + (i - i % 100), 1));
    }
    const grid = createGrid(nodes);
    for (let i = 0; i < pods; i++) assert.ok(grid.reserve("p" + i, 1));
    assert.equal(grid.snapshot().used.T, pods);
    assert.equal(grid.reserve("p0", 1), false);

    let independent = 0, correlated = 0;
    const trials = 256;
    for (let trial = 0; trial < trials; trial++) {
      let sum = 0;
      for (let i = 0; i < pods; i++) sum += shock();
      independent += (sum / pods) ** 2;
      correlated += shock() ** 2; // every farm sees the same +/-40% shock in this trial.
    }
    const independentRmsPct = 100 * Math.sqrt(independent / trials);
    const correlatedRmsPct = 100 * Math.sqrt(correlated / trials);
    assert.ok(Math.abs(correlatedRmsPct - 40) < 1e-8);
    assert.ok(Math.abs(independentRmsPct - 40 / Math.sqrt(pods)) < 0.22 * 40 / Math.sqrt(pods));
    rows.push({pods, independentRmsPct: +independentRmsPct.toFixed(3), correlatedRmsPct: +correlatedRmsPct.toFixed(3)});
  }
  return {seed: 20261129, trialsPerFleet: 256, syntheticLoad: "±40% of equal nominal demand", rows};
}

if (require.main === module) {
  const checks = runSchedulingTests();
  for (const result of checks) {
    console.log((result.pass ? "PASS" : "FAIL") + " — " + result.name);
    if (result.evidence) console.log(JSON.stringify(result.evidence));
    if (result.error) console.error(result.error);
  }
  console.log(checks.filter(r => r.pass).length + "/" + checks.length + " scheduling checks passed");
  if (checks.some(r => !r.pass)) process.exitCode = 1;
}
module.exports = {runSchedulingTests};
