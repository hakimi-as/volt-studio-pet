'use strict';
const test = require('node:test'), assert = require('node:assert'), net = require('net');
const { connect, encode, decoder, pipeName } = require('../src/breakwater');

test('frames survive being cut into pieces, and bad ones are refused', () => {
  const got = [], read = decoder((m) => got.push(m)), all = Buffer.concat([encode({ v: 1, type: 'a' }), encode({ v: 1, type: 'b' }), encode({ v: 2, type: 'c' })]);
  for (const b of all) read(Buffer.from([b]));
  assert.deepStrictEqual(got.map((m) => m.type), ['a', 'b']);
  assert.throws(() => decoder(() => {})(Buffer.from([0, 0, 0, 0x7f])));
});
test('the pipe name matches the dock', () => assert.strictEqual(pipeName(1, 'S-1-5-21-1'), '\\\\.\\pipe\\breakwater.tide.1.' + require('crypto').createHash('sha256').update('S-1-5-21-1').digest('hex').slice(0, 12)));
test('it says hello, sends a snapshot, hears messages and notices the dock leaving', { skip: process.platform !== 'win32' }, async () => {
  const name = '\\\\.\\pipe\\bw-test-' + process.pid, heard = [], told = []; let c;
  const server = net.createServer((s) => { s.on('error', () => {}); s.on('data', decoder((m) => { heard.push(m); if (m.type === 'hello') { s.write(encode({ v: 1, type: 'hello' })); s.write(encode({ v: 1, type: 'dock.event', event: 'x' })); } if (m.type === 'snap') s.destroy(); })); });
  await new Promise((ok) => server.listen(name, ok));
  await new Promise((ok) => { c = connect({ source: 'volt', name, hello: () => c.send('snap'), message: (m) => told.push(m.event), closed: ok }); });
  c.close(); server.close();
  assert.deepStrictEqual(heard.map((m) => [m.type, m.source, m.seq]), [['hello', 'volt', 1], ['snap', 'volt', 2]]); assert.deepStrictEqual(told, ['x']);
});
