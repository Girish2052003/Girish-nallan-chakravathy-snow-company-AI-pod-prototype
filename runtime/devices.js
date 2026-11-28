"use strict";

// Each site, point and driver binding in this inventory is fictitious.
// IDs are scoped by pod. A profile is deliberately different from an as-built device map.
const PODS = Object.freeze([
  {id: "XS-01", siteId: "NORTH", kind: "air"},
  {id: "L-02", siteId: "NORTH", kind: "water"},
  {id: "L-03", siteId: "EAST", kind: "water"},
  {id: "XS-04", siteId: "SW", kind: "air"},
  {id: "L-05", siteId: "SW", kind: "water"}
].map(Object.freeze));

function point(quantity, unit, fixtureValue, adapter, owner, critical = false) {
  return Object.freeze({quantity, unit, fixtureValue, adapter, owner, critical});
}

const shared = [
  point("meter_power", "kW", 42, "modbus", "pod"),
  point("grid_frequency", "Hz", 50, "modbus", "pod"),
  point("feed_voltage", "V", 400, "modbus", "pod"),
  point("protection_tripped", "1", false, "opcua", "local-protection", true),
  point("emergency_stop", "1", false, "opcua", "local-protection", true),
  point("smoke_alarm", "1", false, "opcua", "local-protection", true),
  point("gpu_temperature", "Cel", 57, "dcgm", "pod", true),
  point("gpu_utilization", "%", 42, "dcgm", "pod"),
  point("server_healthy", "1", true, "redfish", "pod"),
  point("fiber_a_up", "1", true, "snmp", "network"),
  point("fiber_b_up", "1", true, "snmp", "network"),
  point("outdoor_temperature", "Cel", 4, "bacnet", "farm"),
  point("greenhouse_temperature", "Cel", 17, "bacnet", "farm"),
  point("greenhouse_humidity", "%", 60, "bacnet", "farm"),
  point("bed_temperature", "Cel", 16, "mqtt", "farm"),
  point("farm_backup_available", "1", true, "bacnet", "farm"),
  point("regulator_request", "%", 0, "mqtt", "farm"),
  point("regulator_feedback", "%", 0, "bacnet", "farm"),
  point("local_cabinet_alarm", "1", false, "mqtt", "farm")
];

const air = [
  point("intake_temperature", "Cel", 5, "modbus", "pod", true),
  point("exhaust_temperature", "Cel", 33, "modbus", "pod"),
  point("fan_rpm", "rpm", 1500, "snmp", "pod", true),
  point("filter_pressure", "Pa", 55, "modbus", "pod", true),
  point("vent_open", "1", true, "opcua", "pod", true),
  point("extractor_running", "1", true, "bacnet", "farm")
];

const water = [
  point("coolant_supply", "Cel", 53, "modbus", "pod", true),
  point("coolant_return", "Cel", 28, "modbus", "pod", true),
  point("coolant_flow", "L/min", 45, "opcua", "pod", true),
  point("coolant_pressure", "kPa", 160, "modbus", "pod"),
  point("pump_running", "1", true, "opcua", "pod", true),
  point("leak_detected", "1", false, "opcua", "pod", true),
  point("dry_cooler_available", "1", true, "opcua", "pod", true),
  point("farm_pump_running", "1", true, "bacnet", "farm"),
  point("tank_energy", "kW.h", 188.5, "mqtt", "farm")
];

const DEFINITIONS = Object.freeze({shared: Object.freeze(shared), air: Object.freeze(air), water: Object.freeze(water)});
function devicesFor(podId) {
  const pod = PODS.find(entry => entry.id === podId);
  if (!pod) throw new Error("Unknown synthetic pod");
  return [...shared, ...DEFINITIONS[pod.kind]].map(def => ({
    ...def, id: def.quantity, podId, siteId: pod.siteId, profile: pod.kind,
    access: "read-only-fixture", calibration: null, source: "digital-twin"
  }));
}

// Discrete equipment status is meaningful with GOOD fixture quality too. No OEM trip
// temperature, pressure or evacuation criterion has been inferred for these profiles.
function alarmReason(def, value) {
  switch (def.quantity) {
    case "protection_tripped":
    case "emergency_stop":
    case "smoke_alarm":
    case "leak_detected":
      return value === true ? def.quantity : "";
    case "dry_cooler_available":
    case "pump_running":
    case "vent_open":
      return value === false ? def.quantity : "";
    case "coolant_flow":
    case "fan_rpm":
      return value <= 0 ? def.quantity : "";
    default:
      return "";
  }
}

// Quantities with a direct, typed farm-side observation. Null retains lost signal quality.
function farmAvailability(readings) {
  const points = new Map(readings.map(r => [r.quantity,r]));
  function value(name) {
    const point = points.get(name);
    return point?.quality === "SIMULATED" ? point.value : null;
  }
  function active(name) {
    const percent = value(name);
    return percent === 0 ? false : percent === 100 ? true : null;
  }
  return {transfer:value(points.has("farm_pump_running") ? "farm_pump_running" : "extractor_running"),
    backup:value("farm_backup_available"), request:active("regulator_request"), feedback:active("regulator_feedback")};
}

module.exports = {PODS, DEFINITIONS, devicesFor, alarmReason, farmAvailability};
