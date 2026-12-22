'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { computeSurfaces, segmentFor, surfaceBelow } = require('../src/world');

const area = [{ x: 0, y: 0, width: 1536, height: 816 }];

test('a lone window offers its top edge', () => {
  const s = computeSurfaces([{ id: 1, left: 200, top: 300, right: 900, bottom: 700 }], area);
  assert.deepStrictEqual(s, [{ id: 1, left: 200, right: 900, top: 300 }]);
});

test('windows above hide parts of a lower window top', () => {
  const s = computeSurfaces([
    { id: 2, left: 400, top: 200, right: 600, bottom: 500 },   // covers the middle of 1's top edge
    { id: 1, left: 200, top: 300, right: 900, bottom: 700 },
  ], area);
  assert.deepStrictEqual(s.filter((x) => x.id === 1).map((x) => [x.left, x.right]), [[200, 400], [600, 900]]);
  assert.ok(s.some((x) => x.id === 2));
});

test('maximised, too-narrow and too-low tops are skipped; negative coords work', () => {
  const two = [...area, { x: -1920, y: 0, width: 1920, height: 1040 }];
  const s = computeSurfaces([
    { id: 1, left: 0, top: 0, right: 1536, bottom: 816 },        // maximised: no headroom
    { id: 2, left: 100, top: 400, right: 180, bottom: 600 },     // narrow
    { id: 3, left: 100, top: 790, right: 900, bottom: 816 },     // basically at the floor
    { id: 4, left: -1500, top: 500, right: -300, bottom: 900 },  // left monitor
  ], two);
  assert.deepStrictEqual(s.map((x) => x.id), [4]);
});

test('lookups: segment under x, landing surface below a point', () => {
  const s = [{ id: 1, left: 200, right: 400, top: 300 }, { id: 1, left: 600, right: 900, top: 300 }, { id: 2, left: 100, right: 1000, top: 500 }];
  assert.strictEqual(segmentFor(s, 1, 700).left, 600);
  assert.strictEqual(segmentFor(s, 1, 450).left, 200);
  assert.strictEqual(surfaceBelow(s, 700, 100).id, 1);
  assert.strictEqual(surfaceBelow(s, 500, 100).id, 2);
  assert.strictEqual(surfaceBelow(s, 700, 400).id, 2);
  assert.strictEqual(surfaceBelow(s, 50, 100), null);
});

test('neighbouring screens: side by side only, not stacked or far apart', () => {
  const { neighbours } = require('../src/world');
  const a = { x: 0, y: 0, width: 1536, height: 816 }, b = { x: 1536, y: -200, width: 1920, height: 1040 };
  const above = { x: 0, y: -1080, width: 1920, height: 1040 }, far = { x: 5000, y: 0, width: 800, height: 600 };
  assert.deepStrictEqual(neighbours(a, [a, b, above, far]), { left: null, right: b });
  assert.deepStrictEqual(neighbours(b, [a, b]), { left: a, right: null });
});
