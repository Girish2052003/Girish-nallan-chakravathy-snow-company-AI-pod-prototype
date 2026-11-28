"use strict";

// These small encode/decode pairs model only the named subset of successful reads
// or a quality failure. The edge never opens an industrial-protocol connection.
// Encoders create test data; decoders consume those data as an external read result.
const adapters = {
  modbus: {
    encode: value => ({words: [Math.round(value * 10) & 0xffff]}),
    decode: frame => {
      const word = frame.words?.[0];
      if (!Array.isArray(frame.words) || frame.words.length !== 1 ||
          !Number.isInteger(word) || word < 0 || word > 65535) throw new Error("invalid word");
      return (word >= 0x8000 ? word - 65536 : word) / 10;
    }
  },
  opcua: {encode: value => ({status: "Good", value: {value}}),
    decode: frame => frame.status === "Good" ? frame.value?.value : undefined},
  bacnet: {encode: value => ({property: "present-value", value}),
    decode: frame => frame.property === "present-value" ? frame.value : undefined},
  mqtt: {encode: value => ({body: JSON.stringify({value})}),
    decode: frame => JSON.parse(frame.body).value},
  snmp: {encode: value => ({variable: {value}}), decode: frame => frame.variable?.value},
  redfish: {encode: value => ({Status: {Health: value ? "OK" : "Critical"}}),
    decode: frame => ({OK: true, Critical: false})[frame.Status?.Health]},
  dcgm: {encode: value => ({status: 0, gauge: value}),
    decode: frame => frame.status === 0 ? frame.gauge : undefined}
};

function decode(def, frame) {
  const sample = {quantity: def.quantity, unit: def.unit, value: null, quality: "UNAVAILABLE"};
  if (frame == null) return sample;
  try {
    const value = adapters[def.adapter].decode(frame);
    if (typeof value !== typeof def.fixtureValue ||
        (typeof value === "number" && !Number.isFinite(value))) throw new Error("invalid field");
    return {...sample, value, quality: "SIMULATED"};
  } catch {
    return {...sample, quality: "INVALID"};
  }
}

function readFixture(def, value, failed) {
  return decode(def, failed ? {} : adapters[def.adapter].encode(value));
}

module.exports = {readFixture, decode};
