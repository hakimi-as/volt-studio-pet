'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { encodeGif, lzw } = require('../src/gif');
const Engine = require('../assets/engine/VoltEngine.js');

// Reference GIF LZW decoder for round-trip checks.
function unlzw(bytes, minCode, count) {
  const clear = 1 << minCode, eoi = clear + 1;
  let size = minCode + 1, dict, next, prev = null, pos = 0, bit = 0;
  const out = [];
  const reset = () => { dict = []; for (let i = 0; i < clear; i++) dict[i] = [i]; next = eoi + 1; size = minCode + 1; prev = null; };
  reset();
  while (out.length < count) {
    let code = 0;
    for (let i = 0; i < size; i++) { code |= ((bytes[pos] >> bit) & 1) << i; if (++bit === 8) { bit = 0; pos++; } }
    if (code === clear) { reset(); continue; }
    if (code === eoi) break;
    let entry = dict[code] || (code === next && prev ? [...prev, prev[0]] : null);
    if (!entry) throw new Error('bad code ' + code);
    out.push(...entry);
    if (prev && next < 4096) { dict[next++] = [...prev, entry[0]]; if (next === (1 << size) && size < 12) size++; }
    prev = entry;
  }
  return out;
}

test('LZW round-trips, including dictionary resets', () => {
  for (const [n, colors, minCode] of [[50, 3, 2], [9000, 4, 2], [70000, 200, 8]]) {
    let x = 1; const data = Array.from({ length: n }, () => (x = (x * 48271) % 2147483647) % colors);
    assert.deepStrictEqual(unlzw(lzw(data, minCode), minCode, n), data);
  }
});

test('GIF of a real Volt clip: header, size, frames, transparency', () => {
  const frames = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => Engine.render(0, [0, 0, 0, 0, 0, 0], 0, 0, i));
  const gif = encodeGif(frames, { width: 160, height: 160, scale: 2, delayMs: 166 });
  assert.strictEqual(gif.toString('ascii', 0, 6), 'GIF89a');
  assert.deepStrictEqual([gif.readUInt16LE(6), gif.readUInt16LE(8)], [320, 320]);
  assert.strictEqual(gif[gif.length - 1], 0x3b);
  let gce = 0; for (let i = 0; i < gif.length - 3; i++) if (gif[i] === 0x21 && gif[i + 1] === 0xf9 && gif[i + 2] === 4) gce++;
  assert.ok(gce >= 8);
});
