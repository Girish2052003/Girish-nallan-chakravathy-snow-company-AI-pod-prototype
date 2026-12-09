'use strict';

const assert = require('node:assert/strict');
const https = require('node:https');
const {test} = require('node:test');
const {createTelemetryBench, issueRedfishFixtureIdentities, DEFINITIONS} = require('../runtime/snow-v6/bench');
const {readSystemHealth} = require('../runtime/snow-v6/redfish-transport');
const {createNormalizer} = require('../runtime/snow-v6/telemetry');
const ids = issueRedfishFixtureIdentities(['XS-01-BMC-01', 'XS-01-BMC-02']);
const first = ids['XS-01-BMC-01'], second = ids['XS-01-BMC-02'];

async function withBench(options, task) {
  const bench = await createTelemetryBench({timeoutMs: options.mode === 'missing' || options.snmpCredentialCase ? 200 : 1000, ...options});
  try { await task(bench); } finally { await bench.close(); }
}

function status(port, identity, method, resource) {
  return new Promise((resolve, reject) => {
    const req = https.request({host: '127.0.0.1', port, path: resource, method,
      ...identity.client, rejectUnauthorized: true, minVersion: 'TLSv1.3', maxVersion: 'TLSv1.3',
      agent: false, signal: AbortSignal.timeout(1000)}, res => { res.resume(); resolve(res.statusCode); });
    req.on('error', reject); req.end();
  });
}

test('Modbus, authenticated private SNMPv3 and mutually pinned Redfish preserve the six fixture qualities', async () => {
  for (const [mode, expected] of Object.entries({ok: 'SIMULATED', missing: 'UNAVAILABLE', invalid: 'INVALID',
    nan: 'INVALID', corrupt: 'INVALID', stale: 'STALE'})) {
    await withBench({mode, redfishIdentity: first, snmpSecurity: 'authPriv', clock: () => 40000}, async bench => {
      const r = await bench.readAll();
      assert.equal(r.bmcHealth.podId, first.podId); assert.equal(r.bmcHealth.deviceId, first.systemId);
      assert.equal(r.bmcHealth.transportSecurity, 'REDFISH_MUTUALLY_PINNED_TLS_1_3');
      assert.equal(r.pduPhaseA.transportSecurity, 'SNMPv3_AUTHPRIV_SHA256_AES128');
      for (const [name, result] of Object.entries(r)) {
        assert.equal(result.quality, expected, mode + '/' + name);
        assert.equal(result.value, mode === 'ok' ? {pm01Power: 126, bmcHealth: true, pduPhaseA: 25}[name] : null);
      }
    });
  }
});

test('same-CA peers still require separate collector, BMC leaf and ComputerSystem bindings', async () => {
  await withBench({redfishIdentity: first}, async bench => {
    const port = bench.ports.redfish;
    const red = (system, client) => readSystemHealth(port, system, client, 500);
    assert.deepEqual(await red(first.systemId, first.client), {quality: 'SIMULATED', value: true});
    assert.equal((await red(first.systemId, {...first.client, peer: second.client.peer})).quality, 'UNAVAILABLE');
    assert.equal((await red(first.systemId, {...second.client, peer: first.client.peer})).quality, 'UNAVAILABLE');
    assert.equal((await red(second.systemId, first.client)).quality, 'UNAVAILABLE');
    assert.equal((await red(first.systemId, {...first.client, key: undefined, cert: undefined})).quality, 'UNAVAILABLE');
    let checks = 0;
    const revokedDuringRead = {...first.client, enrolled(key) {
      return first.client.enrolled(key) && ++checks === 1;
    }};
    assert.equal((await red(first.systemId, revokedDuringRead)).quality, 'UNAVAILABLE');
    assert.equal(checks, 2);
    const resource = '/redfish/v1/Systems/' + first.systemId;
    assert.equal(await status(port, second, 'GET', resource), 403);
    assert.equal(await status(port, first, 'GET', resource), 200);
    assert.equal(await status(port, first, 'PATCH', resource), 405);
    assert.equal(await status(port, first, 'POST', resource + '/Actions/ComputerSystem.Reset'), 405);
  });
  await withBench({redfishIdentity: first, values: {redfish: false}}, async bench => {
    const critical = await bench.readProtocol('redfish');
    assert.equal(critical.value, false);
    assert.equal(critical.usable, true);
  });
});

test('actual BMC TLS public key must still be enrolled for this pod and health scope on every read', async () => {
  const {controller} = require('../runtime/snow-v6/identity');
  const {sign, generateKeyPairSync} = require('node:crypto');
  for (const change of ['revoke', 'rotate', 'expiry', 'clockRollback']) {
    let now = 100000;
    const authority = controller({requireSignedEnrollment: true, clock: () => now, keyTtlMs: 2000});
    try {
      authority.approvePod('xs-test', 'XS');
      const sys = 'server-one';
      const identity = issueRedfishFixtureIdentities([sys], {authority, podId: 'xs-test'})[sys];
      await withBench({redfishIdentity: identity}, async bench => {
        assert((await bench.readProtocol('redfish')).usable);
        if (change === 'revoke') {
          const challenge = authority.revocationChallenge('xs-test', sys);
          authority.revokeSigned('xs-test', sys, challenge, sign(null, Buffer.from(challenge), identity.server.key));
        } else if (change === 'rotate') {
          const next = generateKeyPairSync('ed25519'), challenge = authority.rotationChallenge('xs-test', sys, next.publicKey);
          authority.rotateSigned('xs-test', sys, challenge, sign(null, Buffer.from(challenge), identity.server.key),
            sign(null, Buffer.from(challenge), next.privateKey));
        } else if (change === 'expiry') now += 2000;
        else now -= 1;
        const old = await bench.readProtocol('redfish');
        assert.equal(old.quality, 'UNAVAILABLE', change); assert.equal(old.value, null);
      });
    } finally { authority.close(); }
  }
});

test('one FC04 frame carries every PM-01 quantity with channel, unit and independent quality', async () => {
  const values = {power: 120, energy: 16000, apparentPower: 125, powerFactor: -0.5,
    'voltage.L1': 210, 'voltage.L2': 221, 'voltage.L3': 232,
    'current.L1': 1, 'current.L2': 2, 'current.L3': 3, 'current.N': 0};
  for (const mode of ['ok', 'stale', 'nan', 'invalid', 'corrupt', 'missing']) {
    await withBench({mode, clock: () => 40000, electricalValues: values}, async bench => {
      const rows = await bench.readElectricalMeter();
      assert.equal(rows.length, 11);assert.equal(new Set(rows.map(r => r.sequence)).size, 1);
      assert.equal(new Set(rows.map(r => r.receivedAtMs)).size, 1);
      for (const row of rows) {
        const name = [row.quantity, row.channel].filter(Boolean).join('.');
        const expected = mode === 'ok' || mode === 'nan' && row.quantity !== 'power' ? 'SIMULATED'
          : mode === 'stale' ? 'STALE' : mode === 'missing' ? 'UNAVAILABLE' : 'INVALID';
        assert.equal(row.quality, expected);assert.equal(row.value, expected === 'SIMULATED' ? values[name] : null);
      }
    });
  }
  await withBench({electricalValues: {powerFactor: 1.25}}, async bench => {
    const rows = await bench.readElectricalMeter();
    assert.equal(rows.find(r => r.quantity === 'powerFactor').reason, 'OUT_OF_RANGE');
    assert.equal(rows.filter(r => r.usable).length, 10);
  });
});

test('P40 reads heat and electricity as separate Modbus units and keeps bad heat values out', async () => {
  const heat = {power: 0, energy: 42, flow: 0, supplyTemperature: -10.25, returnTemperature: -12.5};
  const units = ['kWth', 'kWhth', 'm3/h', 'Cel', 'Cel'];
  for (const [mode, expected] of Object.entries({ok:'SIMULATED', stale:'STALE', corrupt:'INVALID',
    invalid:'INVALID', nan:'INVALID', missing:'UNAVAILABLE'})) {
    await withBench({profile:'P40', podId:'L-02', clock:()=>40000, mode, heatValues:heat}, async bench=>{
      const [rows, electrical] = await Promise.all([bench.readHeatMeter(), bench.readElectricalMeter()]);
      assert.deepEqual(rows.map(row=>row.unit), units);
      for (const [i,row] of rows.entries()) {
        const quality = mode==='nan' && i>0 ? 'SIMULATED' : expected;
        assert.equal(row.quality, quality);
        assert.equal(row.value, quality==='SIMULATED' ? heat[row.quantity] : null);
        assert.equal(row.transport, 'REAL_LOOPBACK_SOCKET');
        assert.equal(row.deviceId, 'HM-FARM'); assert.equal(row.podId, 'L-02');
        assert.equal(row.fixtureUnit, 2); assert.equal(row.fixtureRegister, 2*i);
      }
      assert.equal(electrical.length, 11); assert(electrical.every(row=>row.fixtureUnit===1));
      if (mode==='ok') assert.equal(electrical.find(row=>row.quantity==='energy').value, 4096);
    });
  }
  await withBench({profile:'P40',heatValues:{flow:-1}}, async bench=>{
    const rows=await bench.readHeatMeter();
    assert.equal(rows.find(row=>row.quantity==='flow').reason, 'OUT_OF_RANGE');
    assert.equal(rows.filter(row=>row.usable).length, 4);
  });
  await withBench({profile:'XS'}, async bench=>{
    await assert.rejects(bench.readHeatMeter(), /HM_FARM_REQUIRES_P40/);
    const net=require('node:net');
    const {modbusRequest}=require('../runtime/snow-v6/bench');
    const response=await new Promise((resolve,reject)=>{
      const socket=net.createConnection({host:'127.0.0.1',port:bench.ports.modbus});
      const chunks=[];
      socket.once('connect',()=>socket.end(modbusRequest(10,10,2)));
      socket.on('data',chunk=>chunks.push(chunk));
      socket.once('error',reject); socket.once('end',()=>resolve(Buffer.concat(chunks)));
    });
    assert.equal(response.length, 0);
  });
  await assert.rejects(createTelemetryBench({profile:'XS',heatValues:heat}), /HM_FARM_REQUIRES_P40/);
  await assert.rejects(createTelemetryBench({profile:'P40',heatValues:{unknown:4}}), /HM_FARM_FIXTURE_VALUES/);
  await assert.rejects(createTelemetryBench({profile:'P40',podId:null}), /METER_FIXTURE_POD/);
});

test('the control room keeps typed device history apart from meters and rejects wrong source, quality or time', async()=>{
  const {instrumentReading}=require('../runtime/snow-v6/telemetry');
  const {acceptPage,SCHEMA}=require('../runtime/snow-v6/recovery');
  const {randomUUID}=require('node:crypto'),pod=first.podId;
  await withBench({podId:pod,redfishIdentity:first,clock:()=>40000,values:{snmp:0,redfish:false}},async bench=>{
    const values=await bench.readAll();
    const readings=Object.values(values).map(sample=>instrumentReading(sample,pod));
    const empty={stream:null,cursor:0,head:0,latest:null,gaps:0,saved:[]};
    const frame={schema:SCHEMA,mode:'SIMULATION_ONLY',stream:randomUUID(),pod,head:3,
      events:readings.map((value,i)=>({pod,seq:i+1,at:0,producedAtMs:40000,kind:'instrument',value}))};
    const accepted=acceptPage(empty,frame,pod,{receivedAt:40010});
    assert.equal(accepted.saved.length,3); assert.deepEqual(accepted.meters,{});
    assert.equal(accepted.latest,null); assert.equal(accepted.saved[1].value.value,0);
    assert.equal(accepted.saved[2].value.value,false); assert(accepted.saved[2].value.usable);
    for(const edit of [{value:'false'},{unit:'kW'},{podId:'OTHER'},{usable:false},{quality:'UNAVAILABLE'},
      {receivedAtMs:40001},{observedAtMs:40001},{transportSecurity:'MODBUS_TCP_LOOPBACK_FIXTURE'},
      {unknownField:true},{value:null,usable:false,quality:'STALE',reason:'OBSERVATION_EXPIRED'}]){
      const bad=structuredClone(frame);Object.assign(bad.events[2].value,edit);
      assert.throws(()=>acceptPage(empty,bad,pod,{receivedAt:40010}),/INSTRUMENT/);
      assert.equal(empty.cursor,0); assert.deepEqual(empty.saved,[]);
    }
  });
});

test('an earlier real HTTPS poll finishing after a newer poll cannot refresh its value', async () => {
  await withBench({redfishIdentity: first, timeoutMs: 2000}, async bench => {
    const original = https.get;
    let resumeFirst;
    let observed;
    const firstResponse = new Promise(resolve => { observed = resolve; });
    https.get = function (options, callback) {
      // Hold the first real IncomingMessage before attaching the collector's
      // handlers. Both reads still traverse the actual TLS listener and pins.
      https.get = original;
      return original.call(this, options, response => {
        resumeFirst = () => callback(response);
        observed();
      });
    };
    const earlier = bench.readProtocol('redfish');
    try {
      await firstResponse;
      const newer = await bench.readProtocol('redfish');
      assert.equal(newer.sequence, 2); assert(newer.usable);
      resumeFirst(); resumeFirst = null;
      const previous = await earlier;
      assert.equal(previous.sequence, 1); assert.equal(previous.reason, 'OUT_OF_ORDER');
      assert.equal(previous.value, null);
    } finally { https.get = original; resumeFirst?.(); await earlier; }
  });
});

test('protected GET and reply carry USM authPriv flags and call SHA-256 HMAC and AES-128-CFB in both directions', async () => {
  const dgram = require('node:dgram'), crypto = require('node:crypto'), path = require('node:path');
  const packageDir = path.resolve(__dirname, '../deploy/snow-v64-protocol');
  const lib = require.resolve('net-snmp', {paths: [packageDir]});
  const {Ber} = require(require.resolve('asn1-ber', {paths: [path.dirname(lib)]}));
  const observed = [], primitives = new Set(), originalSocket = dgram.createSocket, originalCrypto = {};
  // Keep only protocol metadata and algorithm names. No keys, packet contents,
  // authentication codes or USM identifiers are retained or printed.
  try {
    for (const name of ['createHmac', 'createCipheriv', 'createDecipheriv']) {
      originalCrypto[name] = crypto[name];
      crypto[name] = function (algorithm, ...args) {
        primitives.add(name + ':' + algorithm);
        return originalCrypto[name].call(this, algorithm, ...args);
      };
    }
    dgram.createSocket = function (...args) {
      const sock = originalSocket.apply(this, args);
      sock.on('message', raw => {
        const r = new Ber.Reader(raw);r.readSequence();assert.equal(r.readInt(), 3);
        r.readSequence();r.readInt();r.readInt();
        const flags = r.readString(Ber.OctetString, true)[0], model = r.readInt();
        if ((flags & 3) !== 3) return; // SNMPv3 discovery exchanges precede the protected GET.
        const params = new Ber.Reader(r.readString(Ber.OctetString, true));params.readSequence();
        params.readString(Ber.OctetString, true);params.readInt();params.readInt();params.readString();
        const macLength = params.readString(Ber.OctetString, true).length;
        const privacyLength = params.readString(Ber.OctetString, true).length;
        observed.push({model, macLength, privacyLength, encrypted: r.peek() === Ber.OctetString});
      });
      return sock;
    };
    await withBench({snmpSecurity: 'authPriv'}, async bench => { assert((await bench.readProtocol('snmp')).usable); });
  } finally { dgram.createSocket = originalSocket; Object.assign(crypto, originalCrypto); }
  assert.equal(observed.length, 2);
  assert(observed.every(p => p.model === 3 && p.macLength === 24 && p.privacyLength === 8 && p.encrypted));
  for (const alg of ['createHmac:sha256', 'createCipheriv:aes-128-cfb', 'createDecipheriv:aes-128-cfb']) {
    assert(primitives.has(alg), alg);
  }
});

test('SNMPv3 denies unknown users, wrong per-user keys and requests without encryption; current of zero stays usable', async () => {
  for (const snmpCredentialCase of ['wrongUser', 'wrongAuth', 'wrongPrivacy', 'noPrivacy']) {
    await withBench({snmpSecurity: 'authPriv', snmpCredentialCase}, async bench => {
      const current = await bench.readProtocol('snmp');
      assert.equal(current.quality, 'UNAVAILABLE', snmpCredentialCase);
      assert.equal(current.value, null);
    });
  }
  await withBench({snmpSecurity: 'authPriv', values: {snmp: 0}}, async bench => {
    const sample = await bench.readProtocol('snmp');
    assert.equal(sample.value, 0); assert(sample.usable);
  });
  for(const snmpSecurity of [null, 'automatic-downgrade']) {
    await assert.rejects(() => createTelemetryBench({snmpSecurity}), /SNMP_SECURITY_PROFILE/);
  }
  await assert.rejects(() => createTelemetryBench({redfishIdentity: null}), /REDFISH_IDENTITY/);
});

test('null time, null sequence, unknown provenance and absent source capture never become fresh', () => {
  for (const def of DEFINITIONS) {
    const raw = {quality: 'SIMULATED', quantity: def.quantity, unit: def.unit, value: def.type === 'boolean' ? true : 25};
    const normal = createNormalizer({clock: () => 1000});
    for (const meta of [{receivedAtMs: null}, {observedAtMs: null}, {sequence: null}, {timestampOrigin: null},
      {timestampOrigin: 'UNTRACEABLE'}, {timestampOrigin: 'SIMULATED_CAPTURE_TIMESTAMP'}]) {
      const result = normal.normalize(def, raw, meta);
      assert.equal(result.reason, 'INVALID_METADATA'); assert.equal(result.value, null); assert(!result.usable);
    }
    assert(normal.normalize(def, raw, {}).usable);
  }
});
