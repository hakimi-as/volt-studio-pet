'use strict';
// Lanternwatch: deterministic simulation, living colour, peek geometry, renderer, save namespace, brain script mode.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Sim = require('../src/lanternwatch/simulation');
const Pal = require('../src/lanternwatch/palette');
const Peek = require('../src/lanternwatch/peek');
const Render = require('../src/lanternwatch/render');
const Engine = require('../assets/engine/VoltEngine.js');
const atlas = require('../assets/Atlas.json');
const wardrobe = require('../assets/Wardrobe.json');
const { Progress, lanternDefaults } = require('../src/progress');
const { Brain, mulberry32 } = require('../src/brain');

const run = (s, secs, dt = 1 / 40) => { for (let i = 0; i < secs / dt && s.mode === 'raid'; i++) Sim.update(s, dt); };
function noRandom(fn) {                               // the reducer must never reach for Math.random
  const real = Math.random;
  Math.random = () => { throw new Error('Math.random used'); };
  try { return fn(); } finally { Math.random = real; }
}

// ------------------------------------------------------------------ simulation
test('simulation: every boss falls to auto-defence for all 8 forms, with and without a friend', () => noRandom(() => {
  for (let z = 0; z < 4; z++) for (let form = 0; form < 8; form++) for (const friend of [false, true]) {
    const s = Sim.start({ zone: z, form, friend, assist: true, seed: z * 100 + form });
    assert.ok(Sim.raid(s));
    run(s, 70);
    assert.strictEqual(s.mode, 'won', `realm ${z} form ${form} friend ${friend}`);
    assert.ok(s.core > 0 && s.counter >= 1 && s.codex.includes(z));
    Sim.reset(s);
    assert.strictEqual(s.mode, 'home'); assert.ok(s.codex.includes(z));
  }
}));

test('simulation: a friend makes the fight shorter, never longer', () => {
  for (let z = 0; z < 4; z++) {
    const time = (friend) => { const s = Sim.start({ zone: z, friend, seed: 7 }); Sim.raid(s); run(s, 70); return s.rt; };
    assert.ok(time(true) <= time(false), `realm ${z}`);
  }
});

test('simulation: the kit\'s exact timings: ward, arc, beacon, finisher, pause, cooldowns (tests.cjs)', () => {
  const forTime = (s, d) => { for (let k = 0; k < Math.round(60 * d); k++) Sim.update(s, 1 / 60); };
  for (let z = 0; z < 4; z++) {
    const s = Sim.start({ zone: z, assist: false });
    Sim.raid(s); assert.ok(!Sim.cast(s, 3)); s.pause = true; Sim.update(s, 2); assert.strictEqual(s.time, 0); s.pause = false;
    forTime(s, 6.46);
    assert.ok(Sim.cast(s, 0)); assert.ok(!Sim.cast(s, 0));
    forTime(s, 1.55); assert.strictEqual(s.counter, 1); assert.strictEqual(s.core, 100);
    assert.ok(Sim.cast(s, 1)); assert.ok(Sim.cast(s, 2)); s.charges = 100; assert.ok(!Sim.cast(s, 3), 'finisher waits for the squad');
    forTime(s, 3.1); assert.ok(Sim.cast(s, 3));
    const hp = s.hp; forTime(s, 1.55); assert.strictEqual(s.hp, hp); forTime(s, 0.21); assert.strictEqual(s.hp, hp - 44);
    Sim.reset(s); forTime(s, 2); assert.strictEqual(s.queue.length, 0); assert.strictEqual(s.mode, 'home');
    assert.ok(!Sim.cast(s, 7) && !Sim.cast(s, '1') && !Sim.cast(s, -1), 'bad powers are refused');
  }
});

test('simulation: move previews land the kit\'s damage and award nothing (all realms and forms)', () => {
  const forTime = (s, d) => { for (let k = 0; k < Math.round(60 * d); k++) Sim.update(s, 1 / 60); };
  for (let z = 0; z < 4; z++) for (let form = 0; form < 8; form++) for (let i = 0; i < 4; i++) {
    const s = Sim.start({ zone: z, form });
    assert.ok(Sim.preview(s, i)); forTime(s, 0.43); assert.ok(s.started); assert.strictEqual(s.hp, 150);
    forTime(s, [1.6, 1, 2.4, 1.94][i]);
    assert.strictEqual(s.max - s.hp, [z === 1 ? 22 : 13, 12, 17, 44][i]); assert.strictEqual(s.core, 100);
    forTime(s, 4); assert.strictEqual(s.mode, 'home'); assert.strictEqual(s.codex.length, 0);
  }
  const s = Sim.start({}); Sim.raid(s); assert.ok(!Sim.preview(s, 0), 'no preview during an invasion'); assert.ok(!Sim.preview(Sim.start({}), 4));
});

test('simulation: overlapping casts, damage once per contact, and exit during a freeze frame', () => {
  const s = Sim.start({ zone: 1, assist: false });
  Sim.raid(s); for (let k = 0; k < 300; k++) Sim.update(s, 1 / 60);
  assert.ok(Sim.cast(s, 0) && Sim.cast(s, 1) && Sim.cast(s, 2), 'three powers at once');
  const seen = new Map();                                       // every hit signal, keyed by its moment
  for (let k = 0; k < 240; k++) { Sim.update(s, 1 / 60); for (const e of s.fx) if (e.type === 'hit') seen.set(e.t + ':' + e.source + ':' + e.n, e); }
  const of = (src) => [...seen.values()].filter((e) => e.source === src).map((e) => e.n);
  assert.deepStrictEqual(of('arc'), [3, 3, 6], 'chain arc: three strikes, once each');
  assert.deepStrictEqual(of('team'), [3, 5, 2, 7], 'beacon: Pip, Kiko, Momo, Luma, once each');
  // hit-stop: the clock holds, and leaving mid-freeze leaves nothing behind
  const f = Sim.start({ zone: 0, assist: false }); Sim.raid(f);
  for (let k = 0; k < 2000 && !(f.stop > 0); k++) Sim.update(f, 1 / 60);
  assert.ok(f.stop > 0, 'a heavy contact freezes the clock'); const t0 = f.time; Sim.update(f, 0.03); assert.strictEqual(f.time, t0);
  Sim.reset(f); assert.deepStrictEqual([f.mode, f.stop, f.queue.length, f.enemies.length], ['home', 0, 0, 0]);
  const r = Sim.start({ zone: 0, assist: false, reduce: true }); Sim.raid(r);
  for (let k = 0; k < 2000; k++) { Sim.update(r, 1 / 60); assert.strictEqual(r.stop, 0, 'reduced motion: no freeze frames'); if (r.mode !== 'raid') break; }
});

test('simulation: a breach is a visual event: blocked by the ward, five lantern points when open', () => {
  for (const guarded of [false, true]) {
    const s = Sim.start({ zone: 0, assist: false }); Sim.raid(s);
    s.enemies = [{ hp: 5, x: 92, y: 200, age: 0, seed: 0 }]; s.rt = 3; s.assault = 99; s.fire = 99; s.volley = 99;
    if (guarded) Sim.cast(s, 0);
    Sim.update(s, 0.05);
    const b = s.fx.find((e) => e.type === 'breach');
    assert.ok(b && b.blocked === guarded); assert.strictEqual(s.core, guarded ? 100 : 95);
  }
});

test('simulation: losing only dims the lantern, then everyone goes home', () => {
  const s = Sim.start({ zone: 3, assist: false, seed: 9 });
  Sim.raid(s);
  for (let i = 0; i < 6000 && s.mode === 'raid'; i++) { s.hp = 150; Sim.update(s, 0.05); }   // an unbeatable boss
  assert.strictEqual(s.mode, 'retreat');
  for (let i = 0; i < 80; i++) Sim.update(s, 0.1);
  assert.strictEqual(s.mode, 'home'); assert.deepStrictEqual(s.codex, []);
});

test('simulation: identical to the kit\'s world.js (parity), and the kit\'s own parity with the old one', () => {
  const Kit = require('./fixtures/cataclysm/world.js'), Old = require('./fixtures/cataclysm/original-world.js'), Enc = require('../src/lanternwatch/encounter.js');
  const keys = ['hp', 'core', 'guard', 'charges', 'time', 'rt', 'mode', 'counter', 'chain', 'stop', 'impact', 'stagger', 'cut', 'turn', 'assault'];
  let steps = 0;
  for (let form = 0; form < 8; form++) for (let zone = 0; zone < 4; zone++) for (const assist of [true, false]) for (const reduce of [true, false]) {
    const o = { form, zone, assist, reduce, friend: !!(form % 2) }, a = Old.start(o), b = Kit.start(o), c = Enc.start(o);
    Old.raid(a); Kit.raid(b); Enc.raid(c);
    for (let j = 0; j < 2700 && b.mode === 'raid'; j++) {
      const dt = 1 / [30, 60, 40][j % 3]; Old.update(a, dt); Kit.update(b, dt); Enc.update(c, dt);
      for (const k of keys) { assert.strictEqual(c[k], b[k], k); assert.strictEqual(a[k], b[k], k); }
      assert.deepStrictEqual(c.fx, b.fx); assert.deepStrictEqual(c.audio, b.audio); assert.deepStrictEqual(a.enemies, b.enemies);
      a.audio = []; b.audio = []; c.audio = []; steps++;
    }
  }
  assert.ok(steps > 100000, String(steps));
});

test('simulation: deterministic per seed; long gaps are capped, never replayed', () => {
  const trace = (seed) => { const s = Sim.start({ seed, auto: true }); for (let i = 0; i < 4000; i++) Sim.update(s, 0.05); return JSON.stringify(Sim.snapshot(s)); };
  assert.strictEqual(trace(42), trace(42));
  assert.notStrictEqual(trace(42), trace(43));
  const s = Sim.start({}); Sim.raid(s); Sim.update(s, 3600);
  assert.ok(s.time <= 0.1 + 1e-9 && s.rt <= 0.1 + 1e-9);
  Sim.update(s, -5); Sim.update(s, NaN); assert.ok(s.time <= 0.1 + 1e-9);
});

test('simulation: scene peeks in all 8 directions; hero actions exist in the atlas', () => {
  for (let e = 0; e < 8; e++) { const s = Sim.start({ auto: false }); assert.ok(Sim.peek(s, e)); Sim.update(s, 4.2); for (let i = 0; i < 42; i++) Sim.update(s, 0.1); assert.strictEqual(s.peek, null); }
  assert.ok(!Sim.peek(Sim.start({}), 8));
  const names = new Set(Object.keys(atlas.animations));
  for (let z = 0; z < 4; z++) {
    const s = Sim.start({ zone: z, seed: z }); for (let i = 0; i < 450; i++) { Sim.update(s, 0.05); assert.ok(names.has(Sim.heroAction(s)), Sim.heroAction(s)); }
    Sim.raid(s); for (let i = 0; i < 1200 && s.mode !== 'home'; i++) { Sim.update(s, 0.05); assert.ok(names.has(Sim.heroAction(s)), Sim.heroAction(s)); }
    assert.ok(names.has(Sim.REALMS[z].play));
  }
});

// ------------------------------------------------------------------ living colour
const idx = (n) => Engine.animations.findIndex((a) => a.name === n);
test('living colour: only scale pixels change; outfit, eyes and outline stay; inputs untouched', () => {
  for (let form = 0; form < 8; form++) {
    const gear = wardrobe.forms[form].signature, dye = form % 3, ai = idx('walk');
    const full = Engine.render(form, gear, dye, ai, 2), bare = Engine.render(form, [0, 0, 0, 0, 0, 0], dye, ai, 2), bare0 = Engine.render(form, [0, 0, 0, 0, 0, 0], 0, ai, 2);
    const before = Array.from(full);
    const out = Pal.tintFrame(full, bare, bare0, form, 4, 1, 0);
    assert.deepStrictEqual(Array.from(full), before, 'input untouched');
    let changed = 0;
    for (let i = 0; i < out.length; i += 4) {
      const differs = out[i] !== full[i] || out[i + 1] !== full[i + 1] || out[i + 2] !== full[i + 2];
      assert.strictEqual(out[i + 3], full[i + 3], 'alpha never changes');
      if (!differs) continue;
      changed++;
      assert.ok(full[i] === bare[i] && full[i + 1] === bare[i + 1] && full[i + 2] === bare[i + 2], 'a covered (outfit) pixel was recoloured');
    }
    assert.ok(changed > 300, `form ${form}: ${changed} scale pixels`);
    const same = Pal.tintFrame(full, bare, bare0, form, 0, 1, 0);
    assert.deepStrictEqual(Array.from(same), before, 'Native is the identity');
  }
});

test('living colour: the wave travels from tail to horns; tint messages are validated', () => {
  const ai = idx('idle'), z = [0, 0, 0, 0, 0, 0];
  const full = Engine.render(0, z, 0, ai, 0), bare0 = full;
  const at = (mix) => Pal.tintFrame(full, full, bare0, 0, 2, mix, 0);
  const n = (a) => { let c = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== full[i]) c++; return c; };
  assert.ok(n(at(0)) < n(at(0.5)) && n(at(0.5)) <= n(at(1)));
  assert.strictEqual(Pal.cleanTint({ to: 9, from: 0, mix: 1 }), null);
  assert.strictEqual(Pal.cleanTint('x'), null);
  assert.strictEqual(Pal.cleanTint({ to: 0, from: 0, mix: 1 }), null);
  assert.deepStrictEqual(Pal.cleanTint({ to: 3, from: 1, mix: 0.52 }), { to: 3, from: 1, mix: 0.5 });
});

// ------------------------------------------------------------------ peek geometry
const D = (id, x, y, w, h, wa = {}, scaleFactor = 1) => ({ id, scaleFactor, bounds: { x, y, width: w, height: h }, workArea: { x, y, width: w, height: h - 48, ...wa } });
const layouts = {
  single: [D(1, 0, 0, 1536, 864)],
  negativeLeft: [D(1, -1920, -200, 1920, 1080), D(2, 0, 0, 1536, 864)],
  stacked: [D(1, 0, -1080, 1920, 1080, { height: 1080 }), D(2, 0, 0, 1920, 1080)],
  verticalTaskbar: [D(1, 0, 0, 1920, 1080, { x: 62, width: 1858, height: 1080 })],
};
test('peeks: seams are passages, taskbar edges are work-area edges, negative origins work', () => {
  const kinds = (l, i) => Object.fromEntries(Peek.edgesFor(l[i], l, 224).map((e) => [e.edge, e.kind]));
  assert.deepStrictEqual(Object.keys(kinds(layouts.single, 0)).map(Number), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.strictEqual(kinds(layouts.single, 0)[6], 'workarea');
  assert.strictEqual(kinds(layouts.single, 0)[2], 'screen');
  assert.deepStrictEqual(Object.keys(kinds(layouts.negativeLeft, 0)).map(Number), [0, 1, 2, 6, 7], 'right seam skipped');
  assert.deepStrictEqual(Object.keys(kinds(layouts.negativeLeft, 1)).map(Number), [2, 3, 4, 5, 6], 'left seam skipped');
  assert.ok(!Object.keys(kinds(layouts.stacked, 1)).map(Number).some((e) => [1, 2, 3].includes(e)), 'top seam skipped');
  assert.strictEqual(kinds(layouts.verticalTaskbar, 0)[0], 'workarea');
  assert.strictEqual(Peek.edgesFor(D(1, 0, 0, 200, 150), [D(1, 0, 0, 200, 150)], 224).length, 0, 'too small: no peeks');
  const ledges = Peek.edgesFor(layouts.single[0], layouts.single, 224, [{ id: 7, left: 200, right: 900, top: 500 }, { id: 8, left: 0, right: 900, top: 100 }]);
  assert.strictEqual(ledges.filter((e) => e.kind === 'ledge').length, 1, 'a ledge needs headroom for the window');
});

test('peeks: the window always stays inside its work area at every DPI, edge and lean', () => {
  for (const [name, l] of Object.entries(layouts)) for (const d of l) for (const scale of [1, 1.25, 1.5, 1.75, 2]) {
    const px = 1.75 / scale, side = Math.ceil(160 * px);
    for (const info of Peek.edgesFor(d, l, side, [{ id: 1, left: d.workArea.x + 100, right: d.workArea.x + 900, top: d.workArea.y + 500 }])) {
      for (let p = 0; p <= 1; p += 0.125) for (const along of [0, 0.5, 1]) {
        const pose = Peek.edgePose(info.edge, p, info.clip, { side: 40, top: 48 }, px, along);
        const { win, pose: wp } = Peek.placeWindow(pose, side, px, info.clip);
        const c = info.clip;
        assert.ok(win.x >= c.x - 1 && win.y >= c.y - 1 && win.x + win.width <= c.x + c.width + 1 && win.y + win.height <= c.y + c.height + 1, `${name} edge ${info.edge} scale ${scale}`);
        assert.ok(Number.isInteger(win.x) && Number.isInteger(win.y));
        assert.ok(Math.abs(win.x + wp.ax * px - pose.ax) < 1e-6 && Math.abs(win.y + wp.ay * px - pose.ay) < 1e-6, 'sprite offset compensates the clamp');
      }
    }
  }
});

test('peeks: hidden at lean 0, visible at lean 1, smaller with reduced motion; timeline uses real actions', () => {
  const d = layouts.single[0], m = { side: 40, top: 48 }, px = 1.4, wa = d.workArea;
  for (let e = 0; e < 9; e++) {
    const clip = e === 8 ? { ...wa, height: 500 } : wa;
    const hiddenPose = Peek.edgePose(e, 0, clip, m, px), shown = Peek.edgePose(e, 1, clip, m, px);
    // the body's front point (anchor +- side, head height) is past the edge at 0 and inside at 1
    const inside = (p) => { const hx = p.ax + p.fx * m.side * 0.9 * px, hy = p.ay - p.fy * (133 - m.top) * 0.5 * px; return hx > clip.x && hx < clip.x + clip.width && hy > clip.y && hy < clip.y + clip.height; };
    if ([0, 2, 4, 6, 8].includes(e)) assert.ok(!inside(hiddenPose), `edge ${e} is out of sight at lean 0`);
    assert.ok(inside(shown), `edge ${e} shows him`);
  }
  const names = new Set(Object.keys(atlas.animations));
  for (const a of Peek.ACTIONS) assert.ok(names.has(a), a);
  const r = mulberry32(1);
  for (let e = 0; e < 9; e++) {
    const pl = Peek.plan(e, r, { px: 1.4, dist: 500 });
    for (const s of pl.steps) assert.ok(names.has(s.anim), s.anim);
    assert.ok(pl.steps.some((s) => s.phase === 'out') && pl.total < 14);
    const enter = pl.steps.find((s) => s.phase === 'enter'), watch = pl.steps.filter((s) => s.phase === 'watch');
    assert.ok(Math.abs(enter.t1 - enter.t0 - 0.6) < 1e-9, '~600 ms in');
    const w = watch.reduce((a, s) => a + s.t1 - s.t0, 0); assert.ok(w >= 1 && w <= 3, 'watch 1-3 s');
    assert.ok(Math.abs(pl.steps.find((s) => s.phase === 'exit').t1 - pl.steps.find((s) => s.phase === 'exit').t0 - 0.4) < 1e-9, '400 ms out');
    assert.strictEqual(Peek.at(pl, pl.total + 0.01), null);
    const red = Peek.plan(e, r, { px: 1.4, dist: 500, reduced: true });
    assert.ok(!red.steps.some((s) => s.phase === 'out') && Math.max(...red.steps.map((s) => s.p1)) < 1);
  }
});

// ------------------------------------------------------------------ renderer
function mockCtx(log) {
  const grad = { addColorStop() {} };
  return new Proxy({ canvas: { width: 640, height: 360 } }, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => grad;
      if (k === 'drawImage') return (...a) => log.push(a);
      return () => {};
    },
    set(t, k, v) { t[k] = v; return true; },
  });
}
const reviewScenes = require('./fixtures/cataclysm/showcase.js'), battleRenderer = require('../src/lanternwatch/combat.js');
const Watch = require('../src/lanternwatch/encounter.js'), sheet = require('../assets/lanternwatch/combat.json');
function painter(asked) {
  const img = (w, h) => ({ width: w, height: h });
  return Render.create({ realms: [0, 1, 2, 3].map(() => img(640, 360)), sheet: img(sheet.w, sheet.h) },
    { sprite: (role, action, f) => { asked.push([role, action, f]); return img(160, 160); }, actionFps: () => 8, combat: battleRenderer, world: Watch, engine: Engine, sheet });
}
const inSheet = (log) => log.filter((a) => a.length === 9 && a[0].width === sheet.w).every((a) => a[1] >= 0 && a[2] >= 0 && a[1] + a[3] <= sheet.w && a[2] + a[4] <= sheet.h);

test('renderer: every view, realm, mode and form draws; dragons only in the theatre; actions by name', () => {
  const names = new Set(Object.keys(atlas.animations)), asked = [], r = painter(asked);
  for (const view of ['theatre', 'strip', 'island']) for (let z = 0; z < 4; z++) for (let form = 0; form < 8; form += 1) for (const friend of [false, true]) for (const reduce of [false, true]) {
    const s = Sim.start({ zone: z, form, friend, seed: form, reduce });
    const log = [], ctx = mockCtx(log);
    asked.length = 0;
    for (let i = 0; i < 30; i++) Sim.update(s, 0.1);
    r.draw(ctx, Sim.snapshot(s), view);
    Sim.raid(s);
    for (let i = 0; i < 900 && s.mode !== 'home'; i++) { Sim.update(s, 0.1); if (i % 23 === 0) r.draw(ctx, Sim.snapshot(s), view); }
    assert.ok(inSheet(log), 'every combat crop comes from inside the sheet');
    if (view === 'theatre') assert.ok(asked.length > 0 && asked.every(([, a, f]) => names.has(a) && f >= 0 && f < 8), JSON.stringify(asked.find(([, a]) => !names.has(a))));
    else assert.strictEqual(asked.length, 0, `${view} must not draw a second copy of a dragon`);
  }
  assert.strictEqual(Render.sanitize(null), null);
  const bad = Render.sanitize({ zone: 99, mode: 'evil', action: 'x(); alert(1)', fx: [{ type: 'hit', x: 1e12, source: 'evil()' }, { type: 'zap' }], codex: [0, 'a', 7], news: 5, stop: 9 });
  assert.deepStrictEqual([bad.zone, bad.mode, bad.action, bad.fx.length, bad.fx[0].x, bad.fx[0].source, bad.codex, bad.news, bad.stop], [0, 'home', 'idle', 1, 900, '', [0], '', 0.2]);
});

test('renderer: one clock: frames between snapshots hold through pause and hit-stop', () => {
  const s = { time: 10, stop: 0.06, pause: false };
  assert.strictEqual(Render.clockAt(s, 0.05, 0.1).time, 10, 'frozen during the hold');
  assert.ok(Math.abs(Render.clockAt(s, 0.09, 0.1).time - 10.03) < 1e-9, 'then the clock resumes');
  assert.strictEqual(Render.clockAt({ ...s, pause: true }, 1, 0.1).time, 10);
  assert.ok(Render.clockAt({ time: 1, stop: 0 }, 9, 0.25).time <= 1.25);
});

test('renderer: all 29 screening-room scenes play through the app renderer, full and simpler paths', () => {
  const R = reviewScenes(Watch, Engine), names = new Set(Object.keys(atlas.animations));
  assert.strictEqual(R.scenes.length, 29);
  R.scenes.forEach((sc, n) => {
    for (const reduce of [false, true]) {
      const asked = [], r = painter(asked), log = [], ctx = mockCtx(log), s = R.start(n);
      s.reduce = reduce;
      let contactDrawn = false;
      for (let f = 0; f < sc.frames; f++) {
        R.step(s, n);
        if (f === sc.contact || f % 9 === 0) { const out = r.draw(ctx, Sim.snapshot(s), 'theatre'); if (f === sc.contact) contactDrawn = !!out; }
        assert.ok(names.has(Sim.heroAction(s)), Sim.heroAction(s));
      }
      assert.ok(contactDrawn, sc.title);
      assert.ok(inSheet(log), sc.title);
      assert.ok(asked.length > 0 && asked.every(([, a]) => names.has(a)), sc.title);
    }
  });
});

// ------------------------------------------------------------------ save namespace
const tmp = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'volt-lw-')), 'save.json');
test('save: old saves get Lanternwatch defaults (off); bad values are cleaned; round trip', () => {
  const f = tmp();
  fs.writeFileSync(f, JSON.stringify({ version: 2, xp: 500, form: 1 }));
  const p = new Progress(f, wardrobe); p.load();
  assert.deepStrictEqual(p.data.lanternwatch, lanternDefaults());
  assert.strictEqual(p.data.lanternwatch.enabled, false);
  assert.strictEqual(p.data.xp, 500);
  fs.writeFileSync(f, JSON.stringify({ version: 2, lanternwatch: { enabled: 'yes', colour: 99, realm: -7, raids: true, codex: [2, 2, 9, '1'], log: [{ zone: 3, counters: 2 }, { zone: 'x' }], raidDay: '2026-01-01', raidsToday: 99 } }));
  p.load();
  const l = p.data.lanternwatch;
  assert.deepStrictEqual([l.enabled, l.colour, l.realm, l.raids, l.codex, l.log.length, l.raidDay], [false, -1, -1, true, [2], 1, null]);
  l.enabled = true; l.colour = 3; l.codex = [0, 3]; p.save();
  const q = new Progress(f, wardrobe); q.load();
  assert.deepStrictEqual([q.data.lanternwatch.enabled, q.data.lanternwatch.colour, q.data.lanternwatch.codex], [true, 3, [0, 3]]);
  assert.deepStrictEqual(q.data.looks, p.data.looks, 'outfits untouched');
});

test('save: a corrupt save never overwrites a good backup', () => {
  const f = tmp();
  const p = new Progress(f, wardrobe); p.load(); p.data.xp = 777; p.save(); p.data.xp = 778; p.save();   // .bak = 777
  fs.writeFileSync(f, '\uFEFF{ not json');
  const q = new Progress(f, wardrobe); q.load();
  assert.strictEqual(q.data.xp, 777, 'loaded from the backup');
  q.save();
  assert.strictEqual(JSON.parse(fs.readFileSync(f + '.bak', 'utf8')).xp, 777, 'backup kept, not replaced by the corrupt file');
  assert.strictEqual(JSON.parse(fs.readFileSync(f, 'utf8')).xp, 777);
});

// ------------------------------------------------------------------ brain script mode
const clips = Object.fromEntries(Object.entries(atlas.animations).map(([n, a]) => [n, { fps: a.fps, loop: a.loop }]));
test('brain: script mode only animates; drag wins; endScript returns to a normal rest', () => {
  const b = new Brain(clips, mulberry32(3)), bounds = { left: 0, right: 1000, top: 0, floor: 600 };
  b.place(300, 600);
  assert.ok(b.script('curious', -1));
  b.x = -50; b.y = 120;                                   // main may put him anywhere
  for (let i = 0; i < 60; i++) b.update(0.05, bounds);
  assert.deepStrictEqual([b.x, b.y, b.anim, b.mode, b.facing], [-50, 120, 'curious', 'script', -1], 'no motion, no clamp, held action');
  assert.ok(!b.command('feed') && !b.perform(['celebrate']) && !b.comeHere(() => 0) && !b.click(), 'scripted moments are not interrupted from inside');
  b.endScript(300, 600);
  assert.deepStrictEqual([b.mode, b.x, b.y], ['ground', 300, 600]);
  for (let i = 0; i < 200; i++) b.update(0.05, bounds);
  assert.ok(b.x >= 0 && b.x <= 1000 && b.y === 600);
  b.script('idle'); b.beginDrag();
  assert.strictEqual(b.mode, 'drag', 'a drag overrides a script');
  assert.ok(!b.script('idle'), 'no script during a drag');
});

test('brain: peeks are a weighted behaviour that only fires when main allows it', () => {
  const b = new Brain(clips, mulberry32(11)), bounds = { left: 0, right: 2000, top: 0, floor: 600 };
  b.place(900, 600);
  let asked = 0, started = 0;
  b.canPeek = () => { asked++; return true; };
  b.onPeek = () => { started++; return b.script('sneak'); };
  for (let i = 0; i < 20000 && !started; i++) b.update(0.05, bounds);
  assert.ok(asked > 0 && started === 1 && b.mode === 'script');
  const q = new Brain(clips, mulberry32(11)); q.place(900, 600); q.canPeek = () => false; q.onPeek = () => { throw new Error('must not start'); };
  for (let i = 0; i < 20000; i++) q.update(0.05, bounds);
  q.focus = true; assert.ok(!('peek' in q._weights()), 'focus timer: no peeks');
});
