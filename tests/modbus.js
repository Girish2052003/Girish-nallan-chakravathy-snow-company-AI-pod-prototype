'use strict';

const assert = require('node:assert/strict');
const net = require('node:net');
const {createFrequencyBench, readFrequency} = require('../runtime/modbus');

// Deliberately independent, fixed vectors from the private fixture contract.
const normal = Buffer.from('12340000000501040201f3', 'hex');
const request = Buffer.from('123400000006010400000001', 'hex');

async function checkPeer(serve, expectedQuality, expectedValue = null, timeoutMs = 600) {
  let received = Buffer.alloc(0);
  const sockets = new Set();
  const server = net.createServer(socket => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    socket.on('error', () => socket.destroy());
    socket.on('data', chunk => {
      received = Buffer.concat([received, chunk]);
      if (received.length === request.length) serve(socket);
    });
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  try {
    const actual = await readFrequency(server.address().port, 0x1234, timeoutMs);
    assert.deepEqual(received, request, 'wire request must be one FC04 register read');
    assert.deepEqual(actual, {quantity:'grid_frequency', unit:'Hz', value:expectedValue, quality:expectedQuality});
  } finally {
    for (const socket of sockets) socket.destroy();
    await new Promise(resolve => server.close(resolve));
  }
}

async function main() {
  const bench = await createFrequencyBench();
  try {
    const results = await Promise.all([bench.read(), bench.read()]);
    for (const result of results) assert.deepEqual(result, {quantity:'grid_frequency', unit:'Hz', value:49.9, quality:'SIMULATED'});
  } finally { await bench.close(); }
  assert.equal((await bench.read()).quality, 'UNAVAILABLE');

  await checkPeer(socket => socket.end(normal), 'SIMULATED', 49.9);
  await checkPeer(socket => {
    socket.write(normal.subarray(0, 3));
    setTimeout(() => socket.write(normal.subarray(3, 8)), 5);
    setTimeout(() => socket.end(normal.subarray(8)), 12);
  }, 'SIMULATED', 49.9);
  for (const [offset, byte] of [[0, 255], [3, 1], [5, 6], [6, 2], [7, 3], [8, 1]]) {
    const response = Buffer.from(normal);
    response[offset] = byte;
    await checkPeer(socket => socket.end(response), 'INVALID');
  }
  await checkPeer(socket => socket.end(Buffer.concat([normal, Buffer.from([0])])), 'INVALID');
  await checkPeer(socket => socket.end(normal.subarray(0, 8)), 'INVALID');
  await checkPeer(socket => socket.end(Buffer.from('123400000003018402', 'hex')), 'UNAVAILABLE');
  await checkPeer(socket => socket.end(), 'UNAVAILABLE');
  await checkPeer(socket => socket.write(normal.subarray(0, 3)), 'UNAVAILABLE', null, 60);
  console.log('PASS Modbus/TCP frequency bench: byte-exact read, units, parallel reads, fragmented reply, invalid frames, exception, disconnect, deadline and closure.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
