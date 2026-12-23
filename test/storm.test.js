'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Engine = require('../assets/engine/VoltEngine.js');
const wardrobe = require('../assets/Wardrobe.json');
const atlas = require('../assets/Atlas.json');
const Storm = require('../src/storm.js');
const { Brain, mulberry32 } = require('../src/brain.js');

const KINDS = ['charge', 'breath', 'full'];
const B = { left: 60, top: 0, right: 1500, floor: 800 };
const make = (form = 'Volt') => { const b = new Brain(atlas.animations, mulberry32(3)); b.form = form; b.px = 1.4; b.place(700, 800); b.update(0.01, B); return b; };

test('form order matches the wardrobe; the pose hook leaves normal frames untouched', () => {
  assert.deepStrictEqual(Storm.FORMS, wardrobe.forms.map((f) => f.name));
  const before = Buffer.from(Engine.render(5, wardrobe.forms[5].signature, 0, 36, 4));
  Storm.body(Engine, { form: 5, gear: wardrobe.forms[5].signature, dye: 0 }, Storm.state(5, 'breath', 1));
  assert.ok(!Engine.pose);
  assert.ok(before.equals(Buffer.from(Engine.render(5, wardrobe.forms[5].signature, 0, 36, 4))));
});

for (let i = 0; i < 8; i++) test(`${Storm.FORMS[i]}: every posed frame fits the 160 px cell, in every hat, and the body starts and ends at rest`, () => {
  for (const kind of KINDS) {
    const D = Storm.duration(i, kind);
    for (let t = 0; t <= D; t += 1 / 15) for (const hat of [wardrobe.forms[i].signature[0], Math.floor(t * 15) % 9]) {
      const px = Storm.body(Engine, { form: i, gear: [hat, ...wardrobe.forms[i].signature.slice(1)], dye: 0 }, Storm.state(i, kind, t));
      for (let k = 0; k < 160; k++) for (const o of [k, 159 * 160 + k, k * 160, k * 160 + 159]) assert.ok(!px[o * 4 + 3], `${kind} t=${t.toFixed(2)} hat ${hat} touches the cell edge`);
      const m = Storm.sockets(Engine.joints).mouth;
      assert.ok(m[0] > 80 && m[0] < 159 && m[1] > 0 && m[1] < 140, `mouth ${m}`);
    }
    const a = Storm.offset(i, kind, 0), z = Storm.offset(i, kind, D);
    assert.ok(Math.abs(a.forward) < 0.01 && Math.abs(a.up) < 0.5 && Math.abs(z.up) < 0.5, `${kind} ${JSON.stringify([a, z])}`);
    if (kind === 'charge') assert.ok(Math.abs(z.forward) < 0.01);
  }
});

test('a power is one step: it plays its length, then life goes on from his surface', () => {
  for (const form of Storm.FORMS) for (const what of ['charge', 'lightning_breath']) {
    const b = make(form); b.surfaceId = 7;
    assert.ok(b.command(what));
    const s = b.step.data.storm, D = Storm.duration(s.i, s.kind);
    let t = 0, lifted = 0;
    while (b.step.data.storm && t < 10) { b.update(1 / 30, B); lifted = Math.max(lifted, b.lift); assert.strictEqual(b.y, 800); t += 1 / 30; }
    assert.ok(Math.abs(t - D) < 0.1, `${form} ${what} ${t} vs ${D}`);
    assert.strictEqual(b.lift, 0); assert.strictEqual(b.surfaceId, 7);
    if (form === 'Striker') assert.ok(lifted > 30);
  }
});

test('drag, click, fall, stage and pause all cancel a power; reduced motion keeps the original strips', () => {
  for (const stop of ['beginDrag', 'click', 'loseFooting', 'stopPower', () => 0]) {
    const b = make('Striker'); b.command('lightning_breath'); b.update(0.1, B);
    if (typeof stop === 'string') b[stop](); else b.script('idle');
    assert.ok(!b.step.data.storm && b.lift === 0, String(stop));
  }
  const r = make(); r.reducedMotion = true;
  r.command('charge'); assert.ok(r.anim === 'charge' && !r.step.data.storm);
  r.command('lightning_breath'); assert.ok(r.anim === 'lightning_breath' && !r.step.data.storm);
  assert.strictEqual(r.previewPower(), false);
});

test('a power waits for its overlay, but never for long', () => {
  const b = make(); b.stormReady = () => false; b.command('lightning_breath');
  b.update(0.1, B); assert.strictEqual(b.stepT, 0);
  for (let i = 0; i < 30; i++) b.update(0.1, B);
  assert.ok(b.stepT > 1 || !b.step.data.storm);
});

test('aura director: one reaction per real event, quiet when told, no rare scenes', () => {
  const { createDirector, triggers } = require('../src/aura-director.js');
  const { AURA_EDGES } = require('../src/config.js');
  for (const [form, event] of triggers.entries()) {
    assert.ok(event === 'turn' || Object.values(AURA_EDGES).includes(event), event + ' has a source');
    const d = createDirector(() => 0.1), hit = (now, o = {}) => d.signal({ form, event, now, ...o });
    for (const flag of ['reduced', 'occupied', 'sleeping', 'muted']) assert.strictEqual(hit(0, { [flag]: true }), null);
    assert.strictEqual(hit(1, { event: 'idle' }), null);
    const c = hit(1); assert.ok(c && !c.rare);
    assert.strictEqual(hit(7000), null); assert.ok(hit(8010));
    assert.ok(hit(16011, { event: 'pause' })); assert.strictEqual(hit(25000, { event: 'pause' }), null);
  }
  for (const n of Object.keys(AURA_EDGES)) assert.ok(atlas.animations[n], n);
});

test('renderer messages are validated', () => {
  const ok = { i: 0, kind: 'breath', age: 1, x: 5, y: 5, px: 1.4, dir: -1, room: 300, quality: 0.7, flash: 0.45, look: { form: 0, gear: [0, 0, 0, 0, 0, 0], dye: 0 } };
  assert.ok(Storm.cleanLight(ok));
  const au = { ...ok, kind: 'aura', anim: 3, frame: 2 };
  assert.ok(Storm.cleanAura(au) && !Storm.cleanLight(au) && !Storm.cleanAura(ok) && !Storm.cleanAura({ ...au, anim: 72 }) && !Storm.cleanAura({ ...au, frame: -1 }));
  for (const bad of [null, 7, { ...ok, i: 9 }, { ...ok, kind: 'x' }, { ...ok, age: NaN }, { ...ok, dir: 2 }, { ...ok, px: 0 }, { ...ok, look: null }, { ...ok, look: { ...ok.look, form: 1 } }, { ...ok, look: { ...ok.look, gear: [99, 0, 0, 0, 0, 0] } }]) assert.strictEqual(Storm.cleanLight(bad), null);
});
