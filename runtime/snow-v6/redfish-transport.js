'use strict';

const https = require('node:https');
const {checkServerIdentity} = require('node:tls');
const {X509Certificate, sign} = require('node:crypto');
const {controller} = require('./identity');
const {issueIdentities} = require('../mtls');

const HOST = '127.0.0.1';
const TLS = {minVersion: 'TLSv1.3', maxVersion: 'TLSv1.3'};
const responseLimit = 4096;
const fingerprint = cert => new X509Certificate(cert).fingerprint256;

function issueRedfishFixtureIdentities(systemIds, {authority, podId = 'bench-pod', enrolledKeys = {}} = {}) {
  if (!Array.isArray(systemIds) || !systemIds.length || systemIds.length > 32 ||
      new Set(systemIds).size !== systemIds.length ||
      !systemIds.every(id => typeof id === 'string' && /^[A-Za-z0-9][A-Za-z0-9-]{0,40}$/.test(id))) {
    throw Error('REDFISH_SYSTEM_IDS');
  }
  const collectors = systemIds.map(id => 'reader-' + id);
  const controllers = systemIds.map(id => 'bmc-' + id);
  const keyIds = Object.keys(enrolledKeys);
  if (keyIds.some(id => !systemIds.includes(id)) || keyIds.length && !authority) throw Error('REDFISH_ENROLLED_KEYS');
  const serverKeys = Object.fromEntries(keyIds.map(id => ['bmc-' + id, enrolledKeys[id]]));
  const pki = issueIdentities(collectors, controllers, {ed25519Leaves: true, serverKeys});
  if (!authority) {
    authority = controller({requireSignedEnrollment: true});
    authority.approvePod(podId, 'XS');
  }
  return Object.fromEntries(systemIds.map((id, i) => {
    const server = pki.servers[controllers[i]], client = pki.clients[collectors[i]];
    const pub = new X509Certificate(server.cert).publicKey;
    if (!Object.hasOwn(enrolledKeys, id)) {
      const token = authority.issue(podId, id, 'bmc', ['telemetry:health']);
      const challenge = authority.beginEnrollment(token, podId, id, 'bmc', pub);
      authority.completeEnrollment(podId, id, challenge, sign(null, Buffer.from(challenge), server.key));
    }
    if (!authority.acceptsPeer(podId, id, 'bmc', 'telemetry:health', pub)) throw Error('REDFISH_DEVICE_BINDING');
    function enrolled(key) {
      try { return authority.acceptsPeer(podId, id, 'bmc', 'telemetry:health', key); }
      catch { return false; }
    }
    return [id, {systemId: id, podId, server: {...server, peer: fingerprint(client.cert)},
      client: {...client, peer: fingerprint(server.cert), enrolled}}];
  }));
}

function pathFor(id) {
  if (typeof id !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9-]{0,40}$/.test(id)) throw Error('REDFISH_SYSTEM_ID');
  return '/redfish/v1/Systems/' + id;
}

function readOnlyServer(identity, mode, health) {
  const resource = pathFor(identity.systemId);
  const server = https.createServer({...TLS, ...identity.server, requestCert: true, rejectUnauthorized: true,
    handshakeTimeout: 2000}, (req, res) => {
    const send = (status, data, headers = {}) => {
      res.writeHead(status, {'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers});
      res.end(JSON.stringify(data));
    };
    if (!req.socket.authorized || req.socket.getPeerX509Certificate()?.fingerprint256 !== identity.server.peer) {
      return send(403, {error: 'COLLECTOR_SCOPE'});
    }
    if (req.method !== 'GET') return send(405, {error: 'READ_ONLY'}, {Allow: 'GET'});
    if (req.headers.host !== HOST + ':' + server.address().port || req.url !== resource) return send(404, {error: 'RESOURCE'});
    if (mode === 'missing') return;
    if (mode === 'invalid') return send(200, null);
    send(200, {'@odata.type': '#ComputerSystem.v1_20_0.ComputerSystem', '@odata.id': resource,
      Id: mode === 'corrupt' ? 'other-BMC' : identity.systemId, Name: 'Fixture computer system',
      Status: {Health: mode === 'nan' ? null : health ? 'OK' : 'Critical'}});
  });
  return server;
}

// Each TLS request has a dedicated connection and a fixed loopback resource.
// PKIX validation covers trust and host, while the independent leaf pin selects
// the intended BMC among other certificates that the same demo CA has issued.
function readSystemHealth(port, systemId, client, timeoutMs) {
  const resource = pathFor(systemId);
  return new Promise(resolve => {
    const unavailable = () => resolve({quality: 'UNAVAILABLE'});
    const invalid = reason => resolve({quality: 'INVALID', reason});
    let peerKey;
    const request = https.get({host: HOST, port, path: resource, agent: false, ...TLS, ca: client.ca, cert: client.cert,
      key: client.key, rejectUnauthorized: true, signal: AbortSignal.timeout(timeoutMs),
      checkServerIdentity(host, cert) {
        const failure = checkServerIdentity(host, cert);
        if (failure) return failure;
        peerKey = new X509Certificate(cert.raw).publicKey;
        if (cert.fingerprint256 !== client.peer || !client.enrolled?.(peerKey)) return Error('BMC_IDENTITY');
      }}, response => {
      if (response.statusCode !== 200) { response.resume(); return unavailable(); }
      if (!/^application\/json(?:\s*;|$)/i.test(response.headers['content-type'] || '')) {
        response.destroy(); return invalid('REDFISH_CONTENT_TYPE');
      }
      const chunks = [];
      let size = 0;
      response.on('error', unavailable);
      response.on('data', chunk => {
        size += chunk.length;
        if (size > responseLimit) { invalid('REDFISH_LENGTH'); response.destroy(); }
        else chunks.push(chunk);
      });
      response.on('end', () => {
        let body;
        try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
        catch { return invalid('REDFISH_JSON'); }
        if (body?.Id !== systemId || body['@odata.id'] !== resource ||
            !/^#ComputerSystem\.v[0-9]+_[0-9]+_[0-9]+\.ComputerSystem$/.test(body['@odata.type']) ||
            !['OK', 'Warning', 'Critical'].includes(body.Status?.Health)) return invalid('REDFISH_IDENTITY_OR_VALUE');
        // A slow response must not outlive revocation, key rotation or expiry.
        if (!peerKey || !client.enrolled(peerKey)) return unavailable();
        resolve({quality: 'SIMULATED', value: body.Status.Health === 'OK'});
      });
    });
    request.on('error', unavailable);
  });
}

module.exports = {issueRedfishFixtureIdentities, readOnlyServer, readSystemHealth};
