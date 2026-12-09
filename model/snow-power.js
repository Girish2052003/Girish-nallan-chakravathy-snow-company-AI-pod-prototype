/* Read-only interoperability with public Snow Power editor exports. */
(function expose(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NexusSnowPower = factory();
})(globalThis, function snowPowerFormat() {
  'use strict';
  const maxBytes = 2 * 1024 * 1024;
  // Interface identifiers from the public editor catalog, 2026-12-09.
  // An endpoint being present here does not establish a safe electrical connection.
  const pins = Object.freeze({
    "ACB": ["in","out","st"],
    "ASD": ["loop"],
    "ASG_STORAGE": ["a","b","lan"],
    "ATS": ["n","e","out","start"],
    "B200": ["a1","a2","b1","b2","bmc"],
    "B200L": ["a1","a2","b1","b2","bmc","tcs"],
    "BAMBAHUS": ["air"],
    "BATTEN": ["in","out"],
    "BESS": ["out"],
    "BMS": ["pwr","ctl","lan"],
    "BUSBAR": ["l1","l2","l3","l4","l5","l6","r1","r2","r3","r4","r5","r6"],
    "BUSWAY": ["ef","s1","s2","s3"],
    "BUSWAY8": ["ef","s1","s2","s3","s4","s5","s6","s7","s8"],
    "CABLE_AL": ["in","out"],
    "CABLE_FDR": ["in","out"],
    "CABLE_LV": ["in","out"],
    "CB103": ["in","ctl","fire","out"],
    "CDM": ["s1","s2","s3","main"],
    "CDU_FARM": ["pwr","ctl","tcs","prim"],
    "CDU_GLY": ["pwr","ctl","tcs","prim"],
    "DB_F": ["in","fire","f1","f2","tf","h131","act"],
    "DB_UPS": ["in","o1","o2","o3"],
    "DC01": ["pwr","gly"],
    "DOOR": ["loop","ids"],
    "EARTH": ["pe"],
    "EMLUM": ["in"],
    "EPO": ["trip","rpo"],
    "FACP": ["pwr","loop","trip","rpo","hvac","rel"],
    "FAN": ["in","ctl"],
    "FARM_DB": ["out"],
    "FARM_PIPE": ["in","out"],
    "FAULT": ["tap"],
    "FBS": ["trip","rpo","loop"],
    "FIBRE": ["out"],
    "GEN_DSL": ["out","start"],
    "GH_WATER": ["farm"],
    "GLY_MAIN": ["g1","g2","g3","g4","g5"],
    "HEATMETER": ["in","out"],
    "HM01": ["in","ctl","out","gly"],
    "HTR103": ["in"],
    "HTR131": ["in","ctl"],
    "IDS": ["pwr","ctl","ids"],
    "IG55": ["rel"],
    "IRC": ["pwr","ctl","fire","gly"],
    "LEAK": ["leak"],
    "LINE_HV": ["in","out"],
    "LINE_MV": ["in","out"],
    "LV_FS": ["in","out"],
    "MCB1": ["in","out"],
    "MCB4": ["in","out","st"],
    "MCCB": ["in","out","st"],
    "MD01": ["pwr","ctl"],
    "MD02": ["pwr","ctl"],
    "MD04": ["pwr","ctl","exh"],
    "MET": ["p1","p2","p3","p4"],
    "METER": ["in","out","ctl"],
    "MGMT_SW": ["a","b","lan"],
    "ODF": ["in","out"],
    "PCP01": ["pwr","ctl","leak"],
    "PDU": ["in1","in2","o1a","o1b","o2a","o2b","o3a","o3b"],
    "PIR": ["ids"],
    "PLANT_GEO": ["out"],
    "PLANT_HYDRO": ["out"],
    "R1PDU": ["in","o1","o2","o3","o4"],
    "R1PDU3": ["in","o1","o2","o3","o4","o5","o6"],
    "RMU": ["in","out"],
    "ROUTER": ["a","b","lan","wan"],
    "SD": ["loop"],
    "SENSOR": ["ctl"],
    "SN5600": ["a","b","lan"],
    "SOCKET": ["in"],
    "SOUNDER": ["loop"],
    "SPD": ["line","pe"],
    "SSE_T8264": ["a","b","lan"],
    "STORAGE": ["a","b","lan"],
    "SUBSTATION": ["in","out"],
    "TAPOFF": ["bus","s1","s2"],
    "TCS_MAIN": ["t1","t2","t3","t4","t5","t6","t7","c1","c2"],
    "TF01": ["in","ctl"],
    "TX": ["in","out","pe"],
    "UPS": ["in","out","rpo","ctl"]
  });
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const id = value => typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(value);
  function requireValue(ok, reason) {
    if (!ok) throw Error(reason);
  }

  function review(board) {
    requireValue(object(board) && board.app === 'snow-silicon' && board.version === 3, 'SNOW_POWER_VERSION');
    requireValue(Array.isArray(board.placed) && Array.isArray(board.wires), 'SNOW_POWER_ARRAYS');
    requireValue(board.placed.length <= 8192 && board.wires.length <= 32768, 'SNOW_POWER_SIZE');
    const json = JSON.stringify(board);
    requireValue(new TextEncoder().encode(json).length <= maxBytes, 'SNOW_POWER_SIZE');
    requireValue(object(board.meta) && typeof board.savedAt === 'string' && Number.isFinite(Date.parse(board.savedAt)), 'SNOW_POWER_HEADER');

    const parts = new Map(), wireIds = new Set();
    let annotations = 0;
    for (const part of board.placed) {
      requireValue(object(part) && id(part.id) && !parts.has(part.id), 'SNOW_POWER_PART_ID');
      requireValue(Number.isFinite(part.x) && Number.isFinite(part.y), 'SNOW_POWER_POSITION');
      const annotation = part.kind === 'TEXT' || part.kind === 'DASHBOX';
      requireValue(annotation || (typeof part.kind === 'string' && Object.hasOwn(pins, part.kind)), 'SNOW_POWER_KIND');
      if (annotation) annotations++;
      parts.set(part.id, part.kind);
    }
    function endpoint(value) {
      requireValue(object(value) && parts.has(value.comp), 'SNOW_POWER_ENDPOINT');
      const kind = parts.get(value.comp);
      requireValue(Object.hasOwn(pins, kind) && pins[kind].includes(value.pin), 'SNOW_POWER_PIN');
    }
    for (const wire of board.wires) {
      requireValue(object(wire) && id(wire.id) && !wireIds.has(wire.id), 'SNOW_POWER_WIRE_ID');
      wireIds.add(wire.id);
      endpoint(wire.from);
      endpoint(wire.to);
      if (Object.hasOwn(wire, 'waypoints')) {
        requireValue(Array.isArray(wire.waypoints) && wire.waypoints.every(p => object(p) && Number.isFinite(p.x) && Number.isFinite(p.y)), 'SNOW_POWER_WAYPOINT');
      }
    }
    return {
      format: 'SNOW_POWER_EDITOR_V3', profile: ['40', 'xs'].includes(board.meta.pod) ? board.meta.pod : null,
      parts: parts.size - annotations, annotations, wires: wireIds.size,
      state: 'REVIEW_REQUIRED', writesAllowed: false, fieldAccepted: false
    };
  }
  return Object.freeze({review, maxBytes});
});
