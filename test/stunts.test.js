'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Engine = require('../assets/engine/VoltEngine.js');
const Stunts = require('../src/stunts.js');
const { modes } = require('../src/legend/lore.js');

const AREAS = [{ x: 0, y: 0, width: 1536, height: 816 }, { x: -1440, y: 100, width: 1440, height: 780 }, { x: 0, y: 0, width: 1024, height: 536 }];
const each = (fn) => { for (let i = 0; i < 12; i++) for (const a of AREAS) for (const at of [0.06, 0.5, 0.94]) for (const facing of [1, -1]) fn(i, a, { x: a.x + a.width * at, facing, px: 1.4 }); };

test('twelve stunts, each with its own length', () => {
  assert.strictEqual(Stunts.DUR.length, modes.length);
  assert.ok(new Set(Stunts.DUR).size >= 11);
});

test('from any spot, facing and screen: starts where he stands, stays reachable, ends inside on the floor', () => each((i, a, me) => {
  const pl = Stunts.plan(i, a, me, [], { x: me.x + 200, y: a.y + 300 }, () => 0.5), label = `${modes[i]} ${JSON.stringify([a.width, me])}`;
  for (let t = 0; t <= Stunts.DUR[i]; t += 1 / 20) {
    const o = Stunts.body(i, t, pl.p), X = Stunts.screenX(pl.map, o.x), Y = Stunts.screenY(pl.map, o.y);
    assert.ok(o.id >= 0 && o.id < 72 && o.f >= 0 && o.f < 8 && Number.isInteger(o.f), `${label} t=${t} ${JSON.stringify(o)}`);
    assert.ok(Y <= a.y + a.height + 8 && Y > a.y, `${label} t=${t.toFixed(2)} y=${Y}`);
    if (i !== 7) assert.ok(X > a.x - 10 && X < a.x + a.width + 10, `${label} t=${t.toFixed(2)} x=${X}`);
    if (t === 0) assert.ok(Math.abs(X - me.x) < 2 && Math.abs(Y - a.y - a.height) < 3, `${label} jumps at start: ${X - me.x}, ${Y - a.y - a.height}`);
  }
  const e = Stunts.body(i, Stunts.DUR[i] - 0.001, pl.p), X = Stunts.screenX(pl.map, e.x);
  assert.ok(X >= a.x && X <= a.x + a.width, `${label} ends outside`);
  if (i) assert.ok(Math.abs(Stunts.screenY(pl.map, e.y) - a.y - a.height) < 4, `${label} ends in the air`);
}));

test('no teleporting: his path is continuous except through the portals', () => each((i, a, me) => {
  const pl = Stunts.plan(i, a, me, [], { x: 0, y: 0 }, () => 0);
  for (let t = 0; t < Stunts.DUR[i] - 0.02; t += 0.02) {
    const p = Stunts.body(i, t, pl.p), q = Stunts.body(i, t + 0.02, pl.p);
    if (i === 1 && t < 2.02 && t + 0.02 >= 2.0) continue;
    assert.ok(Math.hypot(q.x - p.x, q.y - p.y) * pl.map.k < 60, `${modes[i]} t=${t.toFixed(2)} ${JSON.stringify([p, q])}`);
  }
}));

test('expedition leaves by the nearest edge and never through a seam', () => {
  const a = AREAS[0], go = (o) => Stunts.plan(7, a, { x: 300, facing: 1, px: 1.4, ...o });
  assert.strictEqual(go({}).map.dir, -1); assert.strictEqual(go({ openLeft: true }).map.dir, 1);
  const pl = go({}); assert.ok(Math.min(...[2, 2.2, 2.4].map((t) => Stunts.screenX(pl.map, Stunts.body(7, t, pl.p).x))) < -60);
});

test('parkour and fishing use real windows, follow them, and notice when they go', () => {
  const a = AREAS[0], me = { x: 400, facing: 1, px: 1.4 }, wins = [{ id: 'a', left: 450, right: 760, top: 560 }, { id: 'b', left: 800, right: 1200, top: 420 }];
  const pl = Stunts.plan(0, a, me, wins); assert.deepStrictEqual(pl.ids, ['a', 'b']);
  const end = () => { const e = Stunts.body(0, 4.79, pl.p); return [Stunts.screenX(pl.map, e.x), Stunts.screenY(pl.map, e.y)]; };
  assert.ok(Math.abs(end()[1] - 420) < 1 && end()[0] > 800 && end()[0] < 1200);
  assert.ok(Stunts.track(pl, wins.map((w) => ({ ...w, top: w.top + 30 })))); assert.ok(Math.abs(end()[1] - 450) < 1);
  assert.strictEqual(Stunts.track(pl, [wins[0]]), false);
  const f = Stunts.plan(5, a, me, wins, undefined, () => 0.9);
  assert.ok(f.ids[0]); assert.ok(Math.abs(Stunts.screenY(f.map, Stunts.body(5, 3, f.p).y) - wins.find((w) => w.id === f.ids[0]).top) < 1);
});

test('messages are validated; the posed frame renders and unhooks', () => {
  const pl = Stunts.plan(4, AREAS[0], { x: 500, facing: 1, px: 1.4 }), ok = { kind: 'stunt', i: 4, t: 1, p: pl.p, map: pl.map, quality: 0.7, look: { form: 0, gear: [0, 0, 0, 0, 0, 0], dye: 0 } };
  assert.ok(Stunts.clean(ok));
  for (const bad of [null, { ...ok, i: 12 }, { ...ok, t: NaN }, { ...ok, p: { ...pl.p, edge: Infinity } }, { ...ok, p: {} }, { ...ok, map: { ...pl.map, dir: 3 } }, { ...ok, look: { ...ok.look, form: 8 } }]) assert.strictEqual(Stunts.clean(bad), null);
  assert.ok(Stunts.sheet(Engine, ok.look, 4, 2.2, 41, 0).length && !Engine.pose);
});
