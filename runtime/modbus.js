'use strict';

const net = require('node:net');

// Private bench address space, specified in docs/connector-bench.md.
const HOST = '127.0.0.1';
const UNIT = 1;
const READ_INPUT = 4;
const POINT = Object.freeze({quantity: 'grid_frequency', unit: 'Hz'});
const sample = (quality, value = null) => ({...POINT, value, quality});

function requestFrame(transaction) {
  const frame = Buffer.alloc(12);
  frame.writeUInt16BE(transaction, 0);
  frame.writeUInt16BE(6, 4);
  frame[6] = UNIT;
  frame[7] = READ_INPUT;
  frame.writeUInt16BE(1, 10); // Fixture offset 0, quantity 1.
  return frame;
}

function decodeReply(frame, transaction) {
  if (frame.readUInt16BE(0) !== transaction || frame.readUInt16BE(2) !== 0 || frame[6] !== UNIT) {
    return sample('INVALID');
  }
  if (frame.length === 9 && frame[7] === (READ_INPUT | 0x80) && frame[8] > 0) {
    return sample('UNAVAILABLE');
  }
  if (frame.length !== 11 || frame[7] !== READ_INPUT || frame[8] !== 2) return sample('INVALID');
  return sample('SIMULATED', frame.readUInt16BE(9) / 10);
}

// One request per connection. The deadline includes connection and all partial reads.
function readFrequency(port, transaction, timeoutMs = 500) {
  const request = requestFrame(transaction);
  return new Promise(resolve => {
    const socket = net.createConnection({host: HOST, port});
    let reply = Buffer.alloc(0);
    let settled = false;
    const timer = setTimeout(() => finish(sample('UNAVAILABLE')), timeoutMs);
    function finish(result) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.destroy();
      resolve(result);
    }
    socket.once('connect', () => socket.write(request));
    socket.on('data', chunk => {
      if (reply.length + chunk.length > 11) return finish(sample('INVALID'));
      reply = Buffer.concat([reply, chunk]);
      if (reply.length < 6) return;
      const length = reply.readUInt16BE(4);
      if (![3, 5].includes(length) || reply.length > 6 + length) return finish(sample('INVALID'));
      if (reply.length === 6 + length) finish(decodeReply(reply, transaction));
    });
    socket.on('error', () => finish(sample('UNAVAILABLE')));
    socket.on('close', () => finish(sample(reply.length ? 'INVALID' : 'UNAVAILABLE')));
  });
}

async function createFrequencyBench() {
  const connections = new Set();
  const server = net.createServer(socket => {
    connections.add(socket);
    socket.on('close', () => connections.delete(socket));
    socket.on('error', () => socket.destroy());
    const timer = setTimeout(() => socket.destroy(), 1000);
    socket.once('close', () => clearTimeout(timer));
    let request = Buffer.alloc(0);
    let replied = false;
    socket.on('data', chunk => {
      if (replied || request.length + chunk.length > 12) return socket.destroy();
      request = Buffer.concat([request, chunk]);
      if (request.length < 12) return;
      const transaction = request.readUInt16BE(0);
      if (!request.equals(requestFrame(transaction))) return socket.destroy();
      const reply = Buffer.alloc(11);
      reply.writeUInt16BE(transaction, 0);
      reply.writeUInt16BE(5, 4);
      reply[6] = UNIT;
      reply[7] = READ_INPUT;
      reply[8] = 2;
      reply.writeUInt16BE(499, 9); // Fictional input register = 49.9 Hz.
      replied = true;
      socket.end(reply);
    });
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, HOST, () => { server.removeListener('error', reject); resolve(); });
  });
  const port = server.address().port;
  let closing = null;
  let transaction = 0;
  return {
    read() {
      if (closing) return Promise.resolve(sample('UNAVAILABLE'));
      transaction = (transaction + 1) & 0xffff;
      return readFrequency(port, transaction);
    },
    close() {
      if (!closing) {
        closing = new Promise(resolve => server.close(resolve));
        for (const socket of connections) socket.destroy();
      }
      return closing;
    }
  };
}

module.exports = {createFrequencyBench, readFrequency};
