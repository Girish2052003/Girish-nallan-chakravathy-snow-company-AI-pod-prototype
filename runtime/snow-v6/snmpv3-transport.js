'use strict';

const dgram = require('node:dgram');
const {randomBytes} = require('node:crypto');
const path = require('node:path');
const HOST = '127.0.0.1';
// Sample OID under the documentation PEN (RFC 5612), not an equipment mapping.
const scalar = '1.3.6.1.4.1.32473.1';
const libraryDir = path.resolve(__dirname, '../../deploy/snow-v64-protocol');

async function createSnmpV3Fixture(value, mode, timeout, credentialCase = 'valid') {
  if (!['valid', 'wrongUser', 'wrongAuth', 'wrongPrivacy', 'noPrivacy'].includes(credentialCase)) throw Error('SNMP_CREDENTIAL_CASE');
  let snmp;
  try { snmp = require(require.resolve('net-snmp', {paths: [libraryDir]})); }
  catch { throw Error('Install the locked SNMPv3 dependencies with npm ci --ignore-scripts --prefix deploy/snow-v64-protocol'); }

  // The library interprets port zero as port 161. Bind the real agent socket to
  // an OS-assigned port on loopback, without probing or reserving a shared port.
  const socket = dgram.createSocket('udp4');
  const bound = new Promise((resolve, reject) => {
    socket.once('listening', () => resolve(socket.address().port));
    socket.once('error', reject);
  });
  socket.bind = () => dgram.Socket.prototype.bind.call(socket, 0, HOST);
  const credentials = {name: 'pod-reader-' + randomBytes(6).toString('hex'), level: snmp.SecurityLevel.authPriv,
    authProtocol: snmp.AuthProtocols.sha256, authKey: randomBytes(32).toString('hex'),
    privProtocol: snmp.PrivProtocols.aes, privKey: randomBytes(32).toString('hex')};
  const agent = snmp.createAgent({address: HOST, transport: 'udp4', dgramModule: {createSocket: () => socket},
    disableAuthorization: false, accessControlModelType: snmp.AccessControlModelType.Simple}, () => {});
  try {
    const authorizer = agent.getAuthorizer();
    authorizer.addUser(credentials);
    authorizer.getAccessControlModel().setUserAccess(credentials.name, snmp.AccessLevel.ReadOnly);
    const malformed = ['nan', 'invalid'].includes(mode);
    const mib = agent.getMib();
    mib.registerProvider({name: 'fixturePhaseAmps', type: snmp.MibProviderType.Scalar, oid: scalar,
      scalarType: malformed ? snmp.ObjectType.OctetString : snmp.ObjectType.Integer,
      maxAccess: snmp.MaxAccess['read-only'], handler: request => { if (mode !== 'missing') request.done(); }});
    mib.setScalarValue('fixturePhaseAmps', malformed ? 'no-current' : value);
    const port = await bound;
    const client = {...credentials};
    if (credentialCase === 'wrongUser') client.name += '-unknown';
    if (credentialCase === 'wrongAuth') client.authKey = randomBytes(32).toString('hex');
    if (credentialCase === 'wrongPrivacy') client.privKey = randomBytes(32).toString('hex');
    if (credentialCase === 'noPrivacy') client.level = snmp.SecurityLevel.authNoPriv;
    const sessions = new Set();
    return {
      port,
      read() {
        const session = snmp.createV3Session(HOST, client, {port, transport: 'udp4', sourceAddress: HOST,
          timeout, retries: 0, reportOidMismatchErrors: true});
        sessions.add(session);
        return new Promise(resolve => {
          let finished = false;
          function finish(result) {
            if (finished) return;
            finished = true;
            clearTimeout(timer);
            if (sessions.delete(session)) session.close();
            resolve(result);
          }
          // Bound discovery and the authenticated GET as a single operation.
          const timer = setTimeout(() => finish({quality: 'UNAVAILABLE'}), 2 * timeout + 100);
          session.on('error', () => finish({quality: 'UNAVAILABLE'}));
          const requested = mode === 'corrupt' ? scalar + '.1' : scalar + '.0';
          session.get([requested], (error, vars) => {
            if (error) return finish({quality: 'UNAVAILABLE'});
            const row = vars?.[0];
            if (vars?.length !== 1 || !row || row.oid !== scalar + '.0' || row.type !== snmp.ObjectType.Integer ||
                !Number.isSafeInteger(row.value)) return finish({quality: 'INVALID', reason: 'SNMP_IDENTITY_OR_VALUE'});
            finish({quality: 'SIMULATED', value: row.value});
          });
        });
      },
      async close() {
        for (const session of sessions) {
          sessions.delete(session);
          session.close();
        }
        await new Promise(resolve => agent.close(resolve));
      }
    };
  } catch (error) {
    try { agent.close(); } catch {}
    throw error;
  }
}

module.exports = {createSnmpV3Fixture};
