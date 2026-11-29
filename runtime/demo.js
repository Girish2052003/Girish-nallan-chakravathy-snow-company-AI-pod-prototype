"use strict";

const {fork} = require("node:child_process");
const {randomUUID} = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const readline = require("node:readline");
const {PODS} = require("./devices");

const HELP = [
  "node runtime/demo.js [--port 8000] [--state-dir directory] [--interval-ms 3000] [--live-hazards] [--mtls] [--ha]",
  "Gateway console: status POD | offline POD | online POD | fault POD [point] | repair POD [point]",
  "                 review POD | temp POD degrees | signal POD point value | stop-central | start-central | ha-status | crash-central (HA exercise only) | help | quit",
  "Example: offline L-03, fault L-03, status L-03, online L-03, repair L-03, review L-03.",
  "Enter one command per line. Every reading, regulator and workload in the demo is synthetic."
].join("\n");

function options(args) {
  const result = {port: 8000, intervalMs: 3000, liveHazards: false, mtls:false};
  for (let i = 0; i < args.length; i++) {
    const flag = args[i];
    if (flag === "--mtls") { result.mtls = true; continue; }
    if (flag === "--ha") { result.ha = true; continue; }
    if (flag === "--live-hazards") { result.liveHazards = true; continue; }
    if (!["--port", "--state-dir", "--interval-ms"].includes(flag) || args[i + 1] == null) {
      throw new Error("Unknown or incomplete option " + flag);
    }
    const value = args[++i];
    if (flag === "--state-dir") result.stateDir = path.resolve(value);
    else {
      const n = Number(value);
      const [min, max] = flag === "--port" ? [0, 65535] : [100, 60000];
      if (!Number.isInteger(n) || n < min || n > max) throw new Error("Outside demo range for " + flag);
      result[flag === "--port" ? "port" : "intervalMs"] = n;
    }
  }
  return result;
}

async function launch(opts) {
  const temp = !opts.stateDir;
  const dir = opts.stateDir || fs.mkdtempSync(path.join(os.tmpdir(), "snow-nexus-"));
  const supervisorLock=require('./state-lock').acquireState(dir,'.fleet-supervisor.lock');
  const children = new Map();
  const requests = new Map();
  let closing = false;
  let service, relay, port = opts.port,desiredCentral=true,restartTask=null,haRestarts=0,centralGeneration=0,haError=null;
  function request(pod, message) {
    const child = children.get(pod);
    if (!child || !child.connected) return Promise.reject(new Error("Gateway process unavailable"));
    const requestId = randomUUID();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        requests.delete(requestId);
        reject(new Error("Gateway response timed out"));
      }, 10000);
      const finish = (error, data) => {
        clearTimeout(timer);
        requests.delete(requestId);
        if (error) reject(error); else resolve(data);
      };
      requests.set(requestId, finish);
      child.send({...message, requestId}, error => { if (error) finish(error); });
    });
  }
  function sendCommand(pod, action, arg, setting) {
    return request(pod, {type: "command", action, arg, setting});
  }
  async function closeCurrent() {
    const currentRelay=relay,currentService=service;relay=null;service=null;
    if(currentRelay)await currentRelay.close();
    if(currentService)await currentService.close();
  }
  async function stopCentral() {
    desiredCentral=false;
    if(restartTask)await restartTask;
    await closeCurrent();
  }
  function centralStatus(){return {mode:opts.ha?'SUPERVISED_LOCAL_PROCESS':'IN_PROCESS',available:!!service&&(!service.exited||!service.exited()),pid:service?.pid??null,generation:centralGeneration,restarts:haRestarts,error:haError};}
  async function recoverLost(lost){
    if(closing||!desiredCentral||service!==lost||restartTask)return;
    restartTask=(async()=>{
      const oldRelay=relay;relay=null;service=null;
      try{
        if(oldRelay)await oldRelay.close();
        lost.clearKnownOrphan();
        if(closing||!desiredCentral)return;
        if(haRestarts>=3)throw Error('CENTRAL_RECOVERY_LIMIT');
        haRestarts++;haError=null;await openCentral();
        console.log('Supervised central process restored; gateway protective states remain authoritative.');
      }catch(e){haError=e.message;console.error('Central recovery blocked:',haError);}
    })();
    try{await restartTask;}finally{restartTask=null;}
  }
  function link(pod) {
    return {token: service.tokens[pod.id], url: relay ? relay.url : service.url, tls: relay?.clients[pod.id]};
  }
  async function close() {
    if (closing) return;
    closing = true;
    for (const finish of requests.values()) finish(new Error("Demo closing"));
    await Promise.all([...children.values()].map(child => new Promise(resolve => {
      if (child.exitCode !== null || child.signalCode !== null) return resolve();
      child.once("exit", resolve);
      child.kill("SIGTERM");
    })));
    await stopCentral();
    supervisorLock.release();
    if (temp) fs.rmSync(dir, {recursive: true, force: true});
  }
  async function startCentral() {
    if(closing)throw Error("The demo is closing");
    desiredCentral=true;
    if(restartTask)await restartTask;
    return openCentral();
  }
  async function openCentral() {
    if (closing || !desiredCentral) throw new Error("The demo is closing or central is intentionally stopped");
    if (service) return;
    const config={
      port, stateDir: dir, liveHazards: opts.liveHazards,
      onGatewayAction(pod, action) {
        const allowed = {fault: "fault", repair: "repair", disconnect: "offline", reconnect: "online"};
        if (!Object.hasOwn(allowed, action)) throw new Error("Local review requires the gateway console");
        return sendCommand(pod, allowed[action]);
      }
    };
    service=opts.ha?await require('./fleet-ha').startFleetProcess(config,recoverLost):await require('./server').startFleet(config);
    centralGeneration++;
    try {
      if (opts.mtls) relay = await require("./mtls").startSecureRelay(service);
      port = Number(new URL(service.url).port);
      await Promise.all(PODS.filter(pod => children.has(pod.id)).map(pod =>
        request(pod.id, {type:"reconnect-service", config:link(pod)})));
    } catch (error) {
      await closeCurrent();
      throw error;
    }
  }
  try {
    await startCentral();
    for (const pod of PODS) {
      const child = fork(path.join(__dirname, "edge.js"), [], {
        stdio: ["ignore", "inherit", "inherit", "ipc"], env: {PATH: process.env.PATH}
      });
      children.set(pod.id, child);
      child.on("message", msg => {
        if (msg.requestId) {
          const finish = requests.get(msg.requestId);
          if (finish) finish(msg.error ? new Error(msg.error) : null, msg.result);
        } else if (msg.type === "ready") {
          console.log("Gateway " + pod.id + " started; " +
            (msg.result.lastReceipt ? "telemetry acknowledged." : "waiting to send: " + msg.result.lastError));
        } else if (msg.type === "error") console.error(pod.id + " " + msg.error);
      });
      child.on("error", error => console.error(pod.id + " process error: " + error.message));
      child.on("exit", (code, signal) => {
        if (!closing) console.error(pod.id + " gateway stopped: " + (code ?? signal));
      });
      child.send({type: "start", config: {
        podId: pod.id, ...link(pod),
        stateDir: path.join(dir, "gateways"), intervalMs: opts.intervalMs, executeCpu:opts.executeCpu===true
      }});
    }
    return {url: service.url, sendCommand, close, startCentral, stopCentral,centralStatus,crashCentral(){if(!opts.ha||!service?.crash)throw Error("Start --ha for the supervised crash exercise");return service.crash();}, transport: relay ? "mTLS" : "loopback HTTP"};
  } catch (error) {
    await close();
    throw error;
  }
}

async function main() {
  if (process.argv.includes("--help")) {console.log(HELP); return;}
  const demo = await launch(options(process.argv.slice(2)));
  console.log("Fleet dashboard " + demo.url + " · gateway transport " + demo.transport + "\n" + HELP.split("\n").slice(1).join("\n"));
  const input = readline.createInterface({input: process.stdin, terminal: false});
  const stop = async () => { input.close(); await demo.close(); };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  // Keep piped scripts in the same order as interactively entered commands.
  let previous = Promise.resolve();
  input.on("line", text => {
    previous = previous.then(async () => {
      const [action, pod, arg, setting] = text.trim().split(/\s+/);
      if (!action) return;
      if (action === "quit") {await stop(); return;}
      if (action === "stop-central") { await demo.stopCentral(); console.log("Central service stopped; gateways still running."); return; }
      if (action === "start-central") { await demo.startCentral(); console.log("Central service running at " + demo.url); return; }
      if(action==="ha-status"){console.log(JSON.stringify(demo.centralStatus()));return;}
      if(action==="crash-central"){await demo.crashCentral();console.log("Synthetic central process crash injected.");return;}
      if (action === "help") {console.log(HELP); return;}
      console.log(JSON.stringify(await demo.sendCommand(pod, action, arg, setting)));
    }).catch(error => console.error(error.message));
  });
}

if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
module.exports = {launch, options};
