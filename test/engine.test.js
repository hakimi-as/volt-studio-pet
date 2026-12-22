'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const fs = require('fs');
const Engine = require('../assets/engine/VoltEngine.js');
const atlas = require('../assets/Atlas.json');
const wardrobe = require('../assets/Wardrobe.json');
const { decodePng } = require('./png');

const S = 160;
const opaque = (px, x, y) => px[(y * S + x) * 4 + 3] > 0;

test('engine actions match Atlas.json (names, cells, fps, loop)', () => {
  assert.strictEqual(Engine.animations.length, 72);
  for (const a of Engine.animations) {
    const b = atlas.animations[a.name];
    assert.ok(b, a.name);
    assert.deepStrictEqual([a.x, a.y, a.fps, a.loop], [b.x, b.y, b.fps, b.loop], a.name);
  }
});

test('all 576 source rects per sheet sit inside 3840x3840 on the 160 grid', () => {
  const seen = new Set();
  for (const [name, a] of Object.entries(atlas.animations)) {
    for (let i = 0; i < 8; i++) {
      const x = a.x + 160 * i;
      assert.ok(x >= 0 && x + 160 <= 3840 && a.y >= 0 && a.y + 160 <= 3840, name);
      assert.strictEqual(x % 160, 0); assert.strictEqual(a.y % 160, 0);
      seen.add(`${x},${a.y}`);
    }
  }
  assert.strictEqual(seen.size, 576);
});

test('every form/action/frame renders inside the cell with a clear 1 px border (no clipping bleed)', () => {
  for (let form = 0; form < 8; form++) {
    const sig = wardrobe.forms[form].signature;
    for (let ai = 0; ai < 72; ai++) for (let f = 0; f < 8; f++) {
      const px = Engine.render(form, sig, 0, ai, f);
      assert.strictEqual(px.length, S * S * 4);
      for (let k = 0; k < S; k++) {
        assert.ok(!opaque(px, k, 0) && !opaque(px, k, S - 1) && !opaque(px, 0, k) && !opaque(px, S - 1, k),
          `${wardrobe.forms[form].name} ${Engine.animations[ai].name} f${f} touches the edge`);
      }
    }
  }
});

test('every item in every slot renders on every form', () => {
  for (let form = 0; form < 8; form++) for (let slot = 0; slot < 6; slot++) for (let item = 0; item < 9; item++) {
    const gear = [0, 0, 0, 0, 0, 0]; gear[slot] = item;
    for (const ai of [0, 17, 28]) {
      const px = Engine.render(form, gear, item % 8, ai, 3);
      let n = 0; for (let i = 3; i < px.length; i += 4) if (px[i]) n++;
      assert.ok(n > 300, `form ${form} slot ${slot} item ${item}`);
    }
  }
});

test('feet sit on the anchor row (80,133) in idle (bare body; auras may drift below)', () => {
  for (let form = 0; form < 8; form++) {
    const px = Engine.render(form, [0, 0, 0, 0, 0, 0], 0, 0, 0);
    let bottom = -1;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (opaque(px, x, y)) bottom = Math.max(bottom, y);
    assert.strictEqual(bottom, 133, `${wardrobe.forms[form].name} lowest pixel ${bottom}`);
  }
});

test('engine output matches the pre-rendered signature sheets', () => {
  const dir = path.join(__dirname, '..', 'assets', 'signature');
  for (let form = 0; form < 8; form++) {
    const f = path.join(dir, wardrobe.forms[form].name + '.png');
    if (!fs.existsSync(f)) continue;
    const sheet = decodePng(f);
    assert.deepStrictEqual([sheet.width, sheet.height], [3840, 3840]);
    let diff = 0, total = 0;
    for (let ai = 0; ai < 72; ai += 7) for (let i = 0; i < 8; i += 3) {
      const a = Engine.animations[ai], px = Engine.render(form, wardrobe.forms[form].signature, 0, ai, i);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const s = ((a.y + y) * 3840 + a.x + 160 * i + x) * 4, e = (y * S + x) * 4;
        total++;
        if (sheet.data[s + 3] !== px[e + 3] || (px[e + 3] && (sheet.data[s] !== px[e] || sheet.data[s + 1] !== px[e + 1] || sheet.data[s + 2] !== px[e + 2]))) diff++;
      }
    }
    assert.strictEqual(diff, 0, `${wardrobe.forms[form].name}: ${diff}/${total} pixels differ`);
  }
});
