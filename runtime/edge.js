"use strict";

const {randomUUID} = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const {PODS, devicesFor, alarmReason} = require("./devices");
const {readFixture} = require("./connectors");
const {frameDigest} = require("./protocol");

const MAX_PENDING = 24;

function initialState(pod) {
  return {
    version: 1, pod: pod.id, boot: randomUUID(), sequence: 0, pending: [],
    dropped: 0, faulted: [], overrides: {}, held: false, reasons: [], greenhouse: 17,
    regulator: 0, feedback: 0, online: true, alarmCount: 0
  };
}

function saveAtomic(file, value) {
  fs.writeFileSync(file + ".tmp", JSON.stringify(value), {mode: 0o600});
  fs.renameSync(file + ".tmp", file);
}

function modelValues(model, state) {
  const values = {
    greenhouse_temperature: state.greenhouse,
    regulator_request: state.regulator,
    regulator_feedback: state.feedback,
    local_cabinet_alarm: state.held || Boolean(model?.trip || model?.power === 0)
  };
  if (!model) return values;
  if (Number.isFinite(model.power)) values.meter_power = model.power;
  if (Number.isFinite(model.outside)) values.outdoor_temperature = model.outside;
  if (Number.isFinite(model.store)) values.tank_energy = model.store;
  if (typeof model.backup === "boolean") values.farm_backup_available = model.backup;
  if (Array.isArray(model.links)) {
    values.fiber_a_up = Boolean(model.links[0]);
    values.fiber_b_up = Boolean(model.links[1]);
  }
  if (model.slots > 0 && Array.isArray(model.alloc)) {
    values.gpu_utilization = Math.round(100 * (model.alloc.length + model.pinnedActive) / model.slots);
  }
  return values;
}

class Gateway {
  constructor({podId, stateDir, url, token, worker, post, tls, fetchImpl, now = () => Date.now()}) {
    this.pod = PODS.find(p => p.id === podId);
    if (!this.pod) throw new Error("Unknown pod");
    this.configureLink({url, token, tls, fetchImpl});
    this.worker = worker;
    this.now = now;
    this.post = post || this.send.bind(this);
    this.defs = devicesFor(podId);
    fs.mkdirSync(stateDir, {recursive: true, mode: 0o700});
    this.file = path.join(stateDir, podId + ".json");
    this.state = fs.existsSync(this.file)
      ? JSON.parse(fs.readFileSync(this.file, "utf8")) : initialState(this.pod);
    if (this.state.version !== 1 || this.state.pod !== podId) throw new Error("Gateway state mismatch");
    this.state.cabinetWarnings ||= [];
    if (this.state.held) this.worker.protect();
    this.lastError = null;
    this.lastReceipt = null;
    this.model = null;
    this.inflight = null;
    this.frequencySample = null;
  }

  configureLink({url, token, tls, fetchImpl}) {
    const parsed = new URL(url);
    if (parsed.protocol !== (tls ? "https:" : "http:") || parsed.hostname !== "127.0.0.1" ||
        parsed.username || parsed.password) throw new Error("Simulator needs a matching loopback HTTP(S) origin");
    this.url = parsed.origin;
    this.token = token;
    this.fetch = fetchImpl || (tls ? require("./mtls").createSecureFetch(tls) : fetch);
  }

  persist() { saveAtomic(this.file, this.state); }

  // Local read, trip and thermostat run even when no connection or token is usable.
  capture(benchSamples=null) {
    const state = this.state;
    const faulty = new Set(state.faulted);
    // A two-position synthetic farm thermostat, with hysteresis and one-cycle feedback.
    // Fixture position is the previously applied local request, never a remote command.
    state.feedback = state.regulator;
    const target = this.pod.kind === "air" ? 18 : 20;
    if (faulty.has("greenhouse_temperature")) state.regulator = 0;
    else if (state.greenhouse <= target - 0.5) state.regulator = 100;
    else if (state.greenhouse >= target + 0.5) state.regulator = 0;
    const readings = this.readPoints(benchSamples);
    const reasons = this.protectiveReasons(readings);
    if (reasons.length) {
      if (!state.held) state.alarmCount++;
      state.held = true;
      state.reasons = reasons;
      this.worker.protect();
    }
    const cabinet = readings.find(r => r.quantity === "local_cabinet_alarm");
    if (state.held && cabinet.quality === "SIMULATED") cabinet.value = true;
    const timestamp = new Date(this.now()).toISOString();
    const sequence = ++state.sequence;
    const id = this.pod.id + "." + state.boot + "." + sequence;
    const frame = {
      schema_version: "1.0", message_type: "TELEMETRY", message_id: id,
      site_id: this.pod.siteId, pod_id: this.pod.id, boot_id: state.boot, sequence,
      observed_at_utc: timestamp, sent_at_utc: timestamp, trace_id: id, policy_version: "sim-1",
      payload: {source: "digital-twin", readings, local_hold: state.held}
    };
    const pendingReceipts=state.cabinetWarnings.filter(w => !w.reported).map(w=>w.id).slice(0,32);
    if(pendingReceipts.length) frame.payload.cabinet_warning_receipts=pendingReceipts;
    // Preserve the head (may already be accepted), newest sample, and hold transitions
    // ahead of repeated samples. Gaps are explicit in sequence and local drop count.
    if (state.pending.length === MAX_PENDING) {
      const repeat = state.pending.findIndex((old, index, all) => index > 0 &&
        old.payload.local_hold === all[index - 1].payload.local_hold &&
        old.payload.local_hold === all[index + 1]?.payload.local_hold);
      state.pending.splice(repeat >= 0 ? repeat : 1, 1);
      state.dropped++;
    }
    state.pending.push(frame);
    this.persist();
    return frame;
  }

  readPoints(benchSamples=null) {
    const state = this.state;
    const values = {...modelValues(this.model, state), ...state.overrides};
    return this.defs.map(def => {
      const failed = state.faulted.includes(def.id);
      if (!failed && benchSamples && Object.hasOwn(benchSamples,def.id)) return {...benchSamples[def.id]};
      if (def.id === "grid_frequency" && this.frequencySample && !failed) return {...this.frequencySample};
      return readFixture(def, values[def.id] ?? def.fixtureValue, failed);
    });
  }

  protectiveReasons(readings) {
    return readings.filter((r, index) => this.defs[index].critical &&
      (r.quality !== "SIMULATED" || alarmReason(this.defs[index], r.value))).map(r => r.quantity);
  }

  command(action, arg, setting) {
    const state = this.state;
    const quantity = arg || (this.pod.kind === "air" ? "fan_rpm" : "coolant_flow");
    if (action === "fault" || action === "repair") {
      if (!this.defs.some(def => def.id === quantity)) throw new Error("Point absent from this pod");
      state.faulted = state.faulted.filter(id => id !== quantity);
      if (action === "fault") state.faulted.push(quantity);
    } else if (action === "signal") {
      const def = this.defs.find(d => d.id === arg);
      const farmPoint = ["farm_pump_running","extractor_running","farm_backup_available"].includes(arg);
      const flowPoint = ["coolant_flow","fan_rpm"].includes(arg);
      let value;
      if (flowPoint && def && setting != null && String(setting).trim() !== "" && Number.isFinite(Number(setting))) {
        value = Number(setting);
      } else if (def && (def.critical || farmPoint) && typeof def.fixtureValue === "boolean" && ["true","false"].includes(setting)) {
        value = setting === "true";
      } else {
        throw new Error("Set a supported boolean or numeric flow/fan fixture signal");
      }
      state.overrides ||= {};
      state.overrides[arg] = value;
    } else if (action === "review") {
      if (this.protectiveReasons(this.readPoints()).length) {
        throw new Error("Repair critical fixture inputs before local review");
      }
      state.held = false;
      state.reasons = [];
    } else if (action === "temp") {
      const degrees = Number(arg);
      if (arg == null || !Number.isFinite(degrees) || degrees < -40 || degrees > 60) {
        throw new Error("Fixture temperature must be between -40 and 60 Celsius");
      }
      state.greenhouse = degrees;
    } else if (action === "offline" || action === "online") {
      state.online = action === "online";
    } else if (action === "status") {
      return this.snapshot();
    } else {
      throw new Error("Unknown gateway action");
    }
    this.capture();
    return this.snapshot();
  }

  async send(frame) {
    const response = await this.fetch(this.url + "/api/telemetry", {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(2500),
      headers: {"Content-Type": "application/json", Authorization: "Bearer " + this.token},
      body: JSON.stringify(frame)
    });
    const receipt = await response.json();
    if (!response.ok) throw new Error("HTTP " + response.status + " " + (receipt.error || "rejected"));
    return receipt;
  }

  async drain() {
    if (this.inflight) return this.inflight;
    this.inflight = this.flush();
    try { await this.inflight; } finally { this.inflight = null; }
  }

  async flush() {
    const state = this.state;
    let accepted = false;
    try {
      // A single sender per pod keeps sequence/ack processing ordered after reconnect.
      while (state.online && state.pending.length) {
        const frame = state.pending[0];
        const receipt = await this.post(frame);
        if (receipt?.sequence !== frame.sequence || receipt.message_id !== frame.message_id ||
            receipt.frame_sha256 !== frameDigest(frame) || !["ACCEPTED", "DUPLICATE"].includes(receipt.status)) {
          throw new Error("Unexpected telemetry receipt");
        }
        const notices = receipt.cabinet_warnings === undefined ? [] : receipt.cabinet_warnings;
        if (!Array.isArray(notices) || notices.length > 32 || notices.some(item => !item ||
            item.pod_id !== this.pod.id || !Number.isSafeInteger(item.id) || item.id <= 0 ||
            typeof item.summary !== 'string')) throw new Error("Unexpected cabinet notice");
        const acknowledged = new Set(frame.payload.cabinet_warning_receipts || []);
        for (const item of state.cabinetWarnings) if (acknowledged.has(item.id)) item.reported=true;
        for (const item of notices) {
          if (!state.cabinetWarnings.some(w=>w.id===item.id)) state.cabinetWarnings.push({...item,reported:false});
        }
        // The centre retains history; the cabinet keeps the most recent delivered items and every pending receipt.
        state.cabinetWarnings=state.cabinetWarnings.filter(w=>!w.reported)
          .concat(state.cabinetWarnings.filter(w=>w.reported).slice(-32));
        this.model = receipt.model || this.model;
        this.lastReceipt = {status: receipt.status, sequence: receipt.sequence, received_at_utc: receipt.received_at_utc};
        state.pending.shift();
        this.persist();
        accepted = true;
      }
      if (accepted && state.online) {
        await this.worker.sync({url: this.url, token: this.token, pod_id: this.pod.id, boot_id: state.boot,
          locallyHeld: state.held, isLocallyHeld: () => state.held || !state.online});
      }
      if (state.online) this.lastError = null;
    } catch (error) {
      this.lastError = error.message;
    }
  }

  snapshot() {
    const s = this.state;
    return {pod: this.pod.id, connected: s.online, localHold: s.held, reasons: s.reasons,
      cabinetWarnings: s.cabinetWarnings, alarmCount: s.alarmCount, pending: s.pending.length, dropped: s.dropped, sequence: s.sequence,
      regulatorRequest: s.regulator, regulatorFeedback: s.feedback, faulted: s.faulted,
      lastReceipt: this.lastReceipt, lastError: this.lastError, worker: this.worker.snapshot()};
  }
}

function runChild() {
  let edge, timer, bench;
  process.on("disconnect", async () => {
    clearInterval(timer);
    try { if (bench) await bench.close(); } finally { process.exit(0); }
  });
  process.on("message", async msg => {
    try {
      if (msg.type === "start" && !edge) {
        // The worker keeps its generation fence and job history across a central restart.
        const execution = msg.config.executeCpu === true ? require('./workset-compute').createComputeExecutor() : null;
        const worker = require("./worker").createWorker({fetchImpl: (...args) => edge.fetch(...args), execution});
        edge = new Gateway({...msg.config, worker});
        bench = await require('./device-bench').createDeviceBench(edge.defs);
        let sampling=false;
        const sample = async () => {
          if(sampling)return; sampling=true;
          try {
            const readings=edge.readPoints().map(r=>r.quantity==='grid_frequency'&&r.quality==='SIMULATED'?{...r,value:49.9}:r);
            const samples=await bench.readAll(readings);
            edge.frequencySample=samples.grid_frequency||null;
            edge.capture(samples);
            await edge.drain();
          } finally { sampling=false; }
        };
        await sample();
        if (process.connected) process.send({type: "ready", result: edge.snapshot()});
        timer = setInterval(() => { sample().catch(err => { console.error(err.message); process.exit(1); }); }, msg.config.intervalMs);
      } else if (msg.type === "reconnect-service" && edge) {
        if (edge.inflight) await edge.inflight;
        edge.configureLink(msg.config);
        edge.capture();
        await edge.drain();
        if (process.connected) process.send({type:"status", requestId:msg.requestId, result:edge.snapshot()});
      } else if (msg.type === "command" && edge) {
        const result = edge.command(msg.action, msg.arg, msg.setting);
        if (msg.action !== "status") await edge.drain();
        if (process.connected) process.send({type: "status", requestId: msg.requestId, result: msg.action === "status" ? result : edge.snapshot()});
      }
    } catch (error) {
      if (process.connected) process.send({type: "error", requestId: msg.requestId, error: error.message});
      if (msg.type === "start") process.exitCode = 1;
    }
  });
}

if (require.main === module && process.send) runChild();
module.exports = {Gateway, MAX_PENDING};
