'use strict';

const fs = require('node:fs/promises');
const {createHash} = require('node:crypto');
const {maxBytes, review} = require('../model/snow-power');
const {loadSources, runInEditor, pins} = require('./snow-v64-editor-reference');
const hash = data => createHash('sha256').update(data).digest('hex');
const LIMITS = Object.freeze({seconds: 1200, devices: 512, wires: 2048, deviceSteps: 200000, steps: 24000, depth: 24});
const unsafe = new Set(['__proto__', 'constructor', 'prototype']);

function validate(board, seconds, stepMs = 1000) {
  if (!Number.isSafeInteger(seconds) || seconds < 1 || seconds > LIMITS.seconds) throw Error('REPLAY_SECONDS');
  if (![50,100,200,250,500,1000].includes(stepMs)) throw Error('REPLAY_TIMESTEP');
  const steps = seconds * 1000 / stepMs;
  // Reject unsupported shapes before the imported model consumes saved state.
  const todo = [[board, 0]];
  while (todo.length) {
    const [value,depth] = todo.pop();
    if (depth > LIMITS.depth) throw Error('REPLAY_DEPTH');
    if (typeof value === 'number' && !Number.isFinite(value)) throw Error('REPLAY_NUMBER');
    if (value && typeof value === 'object') {
      for (const [key,entry] of Object.entries(value)) {
        if (unsafe.has(key)) throw Error('REPLAY_RESERVED_KEY');
        todo.push([entry,depth+1]);
      }
    }
  }
  const meta = review(board);
  if (!meta.profile) throw Error('REPLAY_PROFILE');
  if (meta.parts < 1 || meta.parts > LIMITS.devices || board.wires.length > LIMITS.wires ||
      steps > LIMITS.steps || steps * meta.parts > LIMITS.deviceSteps) throw Error('REPLAY_BUDGET');
  for (const item of board.placed) {
    if (item.kind === 'TEXT' || item.kind === 'DASHBOX') continue;
    if (item.s !== undefined && (!item.s || typeof item.s !== 'object' || Array.isArray(item.s))) throw Error('REPLAY_STATE');
    if (item.s?.tag !== undefined && (typeof item.s.tag !== 'string' || item.s.tag.length > 120)) throw Error('REPLAY_TAG');
  }
  return meta;
}

// Only timed clicks on editor parts and published weather presets are accepted.
function validateTimeline(timeline, board, seconds, stepMs) {
  if (!Array.isArray(timeline) || timeline.length > 128) throw Error('REPLAY_TIMELINE');
  const devices = new Set(board.placed.filter(p=>p.kind !== 'TEXT' && p.kind !== 'DASHBOX').map(p=>p.id));
  let previous = -1;
  for (const item of timeline) {
    if (!item || !Number.isSafeInteger(item.atMs) || item.atMs < 0 || item.atMs < previous ||
        item.atMs >= seconds * 1000 || item.atMs % stepMs !== 0) throw Error('REPLAY_ACTION_TIME');
    previous = item.atMs;
    const keys = Object.keys(item);
    if (item.action === 'click' && devices.has(item.id) && keys.every(k=>['atMs','action','id','region'].includes(k)) &&
        (item.region === undefined || typeof item.region === 'string' && item.region.length <= 72)) continue;
    if (item.action === 'weather' && typeof item.preset === 'string' && item.preset.length <= 48 &&
        keys.every(k=>['atMs','action','preset'].includes(k))) continue;
    throw Error('REPLAY_ACTION');
  }
}

// This function executes only on the isolated reference page. Native saved
// files contain board configuration and some device state. The official import
// creates new component instances; solver clock/integrators start from reset.
async function runBoard({board, steps, stepMs, timeline}) {
  const {PodPart} = await import('./pod/part.js');
  const {PowerWire} = await import('./pod/wire.js');
  const {CATALOG} = await import('./pod/catalog.js');
  const {WORLD, WEATHER, resetWorld, solvePod, wiresCompatible} = await import('./pod/solver.js');
  resetWorld();
  const weather = board.meta.weather ?? 'mild';
  if (typeof weather !== 'string' || !Object.hasOwn(WEATHER,weather)) throw Error('REPLAY_WEATHER');
  WORLD.weather = weather;
  const devices = board.placed.filter(p => p.kind !== 'TEXT' && p.kind !== 'DASHBOX').map(p => {
    // Enforce numeric inspector bounds and option lists when saving values
    // manually. Fields hidden from the inspector may contain legitimate saved
    // controller state and are passed through as data.
    for (const field of CATALOG[p.kind].fields || []) {
      const v = p.s?.[field.k];
      if (v === undefined) continue;
      if (field.min !== undefined && (typeof v !== 'number' || v < field.min) ||
          field.max !== undefined && (typeof v !== 'number' || v > field.max)) throw Error('REPLAY_INSPECTOR_RANGE');
      if (Array.isArray(field.options) && !field.options.includes(v)) throw Error('REPLAY_INSPECTOR_OPTION');
    }
    return PodPart.fromJSON(p);
  });
  const byId = new Map(devices.map(d => [d.id, d]));
  const wires = board.wires.map(w => {
    const left = byId.get(w.from.comp), right = byId.get(w.to.comp);
    if (!left || !right || !wiresCompatible(left.pinType(w.from.pin),right.pinType(w.to.pin))) {
      throw Error('REPLAY_TERMINAL_FAMILY');
    }
    const wire = PowerWire.fromJSON(w,byId);
    if (!wire) throw Error('REPLAY_WIRE');
    return wire;
  });
  const events = [];
  let stats, cursor = 0;
  const applied = [], afterActions = [];
  for (let i = 0; i < steps; i++) {
    const before = cursor;
    while (cursor < timeline.length && timeline[cursor].atMs === i * stepMs) {
      const action = timeline[cursor++];
      if (action.action === 'weather') {
        if (!Object.hasOwn(WEATHER,action.preset)) throw Error('REPLAY_WEATHER');
        WORLD.weather = action.preset;
      } else {
        const device = byId.get(action.id), spec = CATALOG[device.kind];
        if (typeof spec.click !== 'function' || (spec.regions ?
            !spec.regions.some(r=>r.k === action.region) : action.region !== undefined)) throw Error('REPLAY_CLICK');
        spec.click(device, action.region ?? null);
      }
      applied.push(action);
    }
    stats = solvePod(devices, wires, stepMs / 1000);
    if (cursor !== before) afterActions.push({atSeconds:(i+1)*stepMs/1000, actionCount:cursor-before,
      meterKW:stats.pm?.P ?? null, priorityOneAlarms:stats.alarms.filter(a=>a.p===1).length});
    for (const e of stats.events) {
      if (events.length >= 4096) throw Error('REPLAY_EVENT_LIMIT');
      events.push({stepEndSeconds:(i+1)*stepMs/1000, level:e.lvl, tag:e.tag ?? null, message:e.msg});
    }
  }
  const omitted = [];
  const frame = globalThis.captureReferenceFrame(devices, board.meta.pod === '40' ? 'P40' : 'XS', WORLD.simTime, omitted);
  const meter = stats.pm;
  const breakers = devices.flatMap(p => Object.entries(p.s.sw || {}).map(([contact,status]) => ({
    id:p.id, contact, closed:status.closed === true, trip:typeof status.trip === 'string' ? status.trip : null})));
  const wireDevices = wires.map(w=>({id:w.id,kind:'WIRE',tagName:w.id,
    rt:{power:w._flow ?? null, pipe:w._pipe ?? null, signal:w._sig ?? null}}));
  const wireOmissions = [];
  const wireScalars = globalThis.captureReferenceFrame(wireDevices,frame.profile,WORLD.simTime,wireOmissions);
  const connections = wires.map((w,index) => ({id:w.id, from:{id:w.from.comp.id,pin:w.from.pin},
    to:{id:w.to.comp.id,pin:w.to.pin}, family:w.pinType(), readings:wireScalars.parts[index].readings}));
  return {frame, connections, wireOmissions, omitted, weather:WORLD.weather, breakers, events, applied, afterActions,
    meter:meter ? {tag:meter.tag, suppliedKW:meter.P, phaseA:meter.Iph, neutralA:meter.In} : null,
    activeAlarms:stats.alarms.map(a => ({priority:a.p, tag:a.tag ?? null, message:a.msg ?? a.text ?? null}))};
}

async function replayBoard(sources, board, seconds, stepMs = 1000, timeline = []) {
  const circuit = validate(board,seconds,stepMs);
  const steps = seconds * 1000 / stepMs;
  validateTimeline(timeline,board,seconds,stepMs);
  const result = await runInEditor(sources,runBoard,{board,steps,stepMs,timeline});
  return {schema:'snow.native-replay/1', scope:'PUBLIC_EDITOR_SIMULATION_ONLY', physicalWrites:0, fieldAccepted:false,
    circuit, seconds, stepMs, steps, approvedSourceSha256:pins, ...result};
}

async function main(argv) {
  const [input, output, ...options] = argv;
  if (!input || !output) throw Error('Use: node scripts/snow-v64-editor-replay.js BOARD.json NEW_OUTPUT.json [--seconds N] [--step-ms N] [--module-dir DIR] [--frame-only] [--timeline ACTIONS.json]');
  let seconds = 10, stepMs = 1000, directory, timelineFile, frameOnly = false;
  const seen = new Set();
  for (let i=0; i<options.length; i++) {
    const key = options[i];
    if (seen.has(key)) throw Error('REPLAY_OPTION_DUPLICATE');
    seen.add(key);
    if (key === '--frame-only') frameOnly = true;
    else if (key === '--seconds' && /^\d+$/.test(options[i+1] || '')) seconds = Number(options[++i]);
    else if (key === '--step-ms' && /^\d+$/.test(options[i+1] || '')) stepMs = Number(options[++i]);
    else if (key === '--timeline' && options[i+1] && !options[i+1].startsWith('--')) timelineFile = options[++i];
    else if (key === '--module-dir' && options[i+1] && !options[i+1].startsWith('--')) directory = options[++i];
    else throw Error('REPLAY_OPTIONS');
  }
  const stat = await fs.stat(input);
  if (!stat.isFile() || stat.size > maxBytes) throw Error('SNOW_POWER_SIZE');
  const bytes = await fs.readFile(input);
  if (bytes.length > maxBytes) throw Error('SNOW_POWER_SIZE');
  const board = JSON.parse(bytes.toString('utf8'));
  validate(board,seconds, stepMs);
  let timeline = [];
  if (timelineFile) {
    const timeStat = await fs.stat(timelineFile);
    if (!timeStat.isFile() || timeStat.size > 32768) throw Error('REPLAY_TIMELINE_SIZE');
    const data = await fs.readFile(timelineFile);
    if (data.length > 32768) throw Error('REPLAY_TIMELINE_SIZE');
    timeline = JSON.parse(data.toString('utf8'));
    validateTimeline(timeline,board,seconds,stepMs);
  }
  const result = await replayBoard(await loadSources(directory),board,seconds,stepMs,timeline);
  result.inputSha256 = hash(bytes);
  await fs.writeFile(output,JSON.stringify(frameOnly ? result.frame : result)+'\n',{flag:'wx',mode:0o600});
  console.log('PASS native replay: '+result.circuit.parts+' devices, '+result.circuit.wires+
    ' wires, '+result.seconds+' simulated seconds; no external browser requests or physical writes');
}
module.exports = {replayBoard,validate,validateTimeline,LIMITS,main};
if (require.main === module) main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});
