'use strict';
const test = require('node:test'), assert = require('node:assert');
const { shoulders, onDock, yieldTo, moments } = require('../src/dock');
const g = { visible: true, bounds: [500, 940, 1500, 1020], perches: [[520, 940], [1480, 940]] }, half = (x, y) => ({ x: x / 1.25, y: y / 1.25 });

test('two narrow places to stand, in display units, and none when the dock is away', () => {
  const s = shoulders(g, half); assert.deepStrictEqual(s.map((x) => [x.id, x.left, x.top]), [['breakwater:0', 414, 752], ['breakwater:1', 1182, 752]]);
  assert.deepStrictEqual(shoulders({ ...g, visible: false }, half), []); assert.deepStrictEqual(shoulders({ visible: true, bounds: [0, 0, 1, 1], perches: [['x', 1], null] }, half), []);
});
test('he gives way to the pointer: across if clear, otherwise down', () => {
  const s = shoulders(g, half), id = 'breakwater:0';
  assert.strictEqual(yieldTo(id, s, { x: 900, y: 760 }), undefined); assert.strictEqual(yieldTo(id, s, { x: 430, y: 760 }).id, 'breakwater:1');
  assert.strictEqual(yieldTo(id, s.slice(0, 1), { x: 430, y: 760 }), null); assert.strictEqual(yieldTo(42, s, { x: 430, y: 760 }), undefined); assert(!onDock(null));
});
test('no repeats within 4 s, one reaction in 20 s, unknown events ignored', () => {
  const m = moments(); assert.deepStrictEqual(m('file.staged', 0), ['look_up']); assert.strictEqual(m('file.staged', 3000), null);
  assert.strictEqual(m('playback.started', 10000), null); assert.deepStrictEqual(m('playback.started', 21000), ['happy']); assert.strictEqual(m('constructor', 90000), null);
});
