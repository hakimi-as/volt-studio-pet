'use strict';
const test = require('node:test');
const assert = require('node:assert');
const R = require('../src/arcade/rules.js');

const seeded = (n) => () => ((n = (n * 1664525 + 1013904223) >>> 0) / 4294967296);
const run = (s, secs, each = () => {}) => { for (let t = 0; t < secs && s.phase !== 'over'; t += 1 / 60) { each(s); R.advance(s, 1 / 60); } return s; };

test('Thunderball: five throws, then over; the score is exactly its catches, hoops and stars', () => {
  const s = R.start('thunderball', seeded(3));
  for (let i = 0; i < 5; i++) { assert.strictEqual(s.phase, 'aim'); assert.ok(R.launch(s)); assert.ok(!R.launch(s)); while (s.phase === 'fly' || s.phase === 'rest') R.advance(s, 1 / 60); }
  assert.strictEqual(s.phase, 'over'); assert.ok(R.clean('thunderball', R.result(s)));
});

test('Thunderball: every throw has a perfect answer, and a weak one scores nothing', () => {
  for (let seed = 1; seed < 9; seed++) {
    let best = 0;
    for (let a = 40; a <= 70 && best < 120; a += 1) for (let p = 0.4; p <= 0.9 && best < 120; p += 0.02) {
      const s = R.start('thunderball', seeded(seed)); s.angle = a; s.power = p; R.launch(s);
      while (s.phase === 'fly') R.advance(s, 1 / 120); best = Math.max(best, s.last);
    }
    assert.strictEqual(best, 120, `seed ${seed}: best ${best}`);
  }
  const s = R.start('thunderball', seeded(1)); s.angle = 20; s.power = 0; R.launch(s); while (s.phase === 'fly') R.advance(s, 1 / 60); assert.strictEqual(s.last, 0);
});

test('Thunderball: a full-power ball cannot skip the hoop, whatever the frame rate', () => {
  for (const dt of [1 / 144, 1 / 60, 1 / 20, 0.1]) {
    const s = R.start('thunderball', seeded(2)); R.launch(s); s.ball.x = 600; s.ball.vx = 1240; s.ball.vy = 0; s.ball.y = R.hoopY(s, s.t + 0.026);
    for (let i = 0; i < 5; i++) R.advance(s, dt);
    assert.ok(s.got.hoop, `dt ${dt}`); assert.strictEqual(s.hoops, 1);
  }
});

test('Thunderball: a bounce keeps 68%, and the preview is the real path', () => {
  const s = R.start('thunderball', seeded(4)); s.angle = 30; s.power = 0; const dots = R.preview(s); R.launch(s);
  let t = 0, worst = 0, before = 0; while (!s.ball.bounces) { before = s.ball.vy; R.advance(s, 1 / 120); t += 1 / 120; const d = dots[Math.round(t / 0.075) - 1]; if (d && Math.abs(t / 0.075 - Math.round(t / 0.075)) < 1e-6) worst = Math.max(worst, Math.hypot(d[0] - s.ball.x, d[1] - s.ball.y)); }
  assert.ok(worst < 8, `preview off by ${worst}`); assert.ok(Math.abs(-s.ball.vy / (before + R.TB.g / 120) - 0.68) < 0.001);
  assert.strictEqual(R.aimAt(150, 550), null); assert.ok(R.aimAt(600, 200).angle > 30);
});

test('Storm Harvest: at most six targets, always 100 apart, no mine under the pointer or before second 5', () => {
  for (let seed = 1; seed < 30; seed++) {
    const s = R.start('harvest', seeded(seed)), seen = new Set(), golds = []; s.pointer = [300 + seed * 25, 300];
    run(s, 25, () => {
      assert.ok(s.targets.length <= 6);
      for (const o of s.targets) {
        const [x, y] = R.at(o); assert.ok(x > 60 && x < 1220 && y > 150 && y < 500);
        for (const q of s.targets) if (q !== o) { const [a, b] = R.at(q); assert.ok(Math.hypot(a - x, b - y) >= 100, `${Math.hypot(a - x, b - y)}`); }
        if (!seen.has(o.id)) { seen.add(o.id); if (o.kind === 'gold') golds.push(s.t); if (o.kind === 'mine') assert.ok(s.t >= 5 && Math.hypot(x - s.pointer[0], y - s.pointer[1]) > 100); }
      }
    });
    assert.strictEqual(s.phase, 'over'); assert.strictEqual(golds.length, 2); assert.ok(Math.abs(golds[0] - 7) < 0.6 && Math.abs(golds[1] - 15) < 0.6, golds.join());
    assert.ok(s.spawned >= 22 && s.spawned <= 32, String(s.spawned)); assert.strictEqual(s.score, 0);
  }
});

test('Storm Harvest: chain to five, gold links three, a mine breaks it, a blank miss and the final burst change nothing', () => {
  const s = R.start('harvest', seeded(5)), put = (kind, x, y = 300) => { const o = { id: ++s.id, kind, x, y, age: 0 }; s.targets.push(o); if (kind === 'spark') s.spawned++; return o; };
  s.next = 99; s.mine = 99; s.golds = 2;
  for (let i = 0; i < 6; i++) { assert.ok(R.collect(s, put('spark', 200))); } assert.strictEqual(s.score, 10 + 20 + 30 + 40 + 50 + 50);
  assert.ok(!R.tap(s, 900, 300)); assert.strictEqual(s.chain, 5);
  R.collect(s, put('mine', 400)); assert.deepStrictEqual([s.score, s.chain], [180, 0]);
  for (const x of [500, 640, 760, 700]) put('spark', x, x === 700 ? 420 : 300); put('spark', 1100);
  R.collect(s, put('gold', 620, 200)); assert.strictEqual(s.targets.length, 2); assert.strictEqual(s.score, 180 + 60); assert.strictEqual(s.chain, 3);
  run(s, 1.5); R.collect(s, put('spark', 300)); assert.strictEqual(s.chain, 1);
  const o = put('spark', 300); s.t = 19.99; R.advance(s, 0.05); assert.strictEqual(s.phase, 'burst'); assert.ok(!R.collect(s, o)); assert.strictEqual(s.score, 250);
});

test('Storm Harvest: arrows walk the targets left to right; the pointer picks the nearest', () => {
  const s = R.start('harvest', seeded(6)); for (const [id, x] of [[1, 700], [2, 200], [3, 1000]]) s.targets.push({ id, kind: 'spark', x, y: 300, age: 0 });
  const order = []; for (let i = 0; i < 4; i++) { R.cycle(s, 1); order.push(s.pick); } assert.deepStrictEqual(order, [2, 1, 3, 2]); R.cycle(s, -1); assert.strictEqual(R.picked(s).id, 3);
  assert.ok(R.tap(s, ...R.at(s.targets[0]))); assert.strictEqual(s.targets.length, 2);
});

test('results are validated before anything is awarded', () => {
  assert.ok(R.clean('thunderball', { score: 120, catches: 1, hoops: 1, stars: 1 })); assert.ok(R.clean('harvest', { score: 150, caught: 5, spawned: 9, chain: 5 })); assert.ok(R.clean('runner', { score: 700, metres: 600, shards: 4 }));
  for (const [g, r] of [['thunderball', { score: 600, catches: 1, hoops: 1, stars: 1 }], ['thunderball', { score: 240, catches: 6, hoops: 0, stars: 0 }], ['harvest', { score: 9000, caught: 5, spawned: 9, chain: 5 }], ['harvest', { score: 10, caught: 9, spawned: 5, chain: 1 }], ['harvest', null], ['runner', { score: 700, metres: 601, shards: 4 }], ['runner', { score: 900, metres: 600, shards: 4 }], ['chess', { score: 0 }]]) assert.strictEqual(R.clean(g, r), null);
});

/** Jumps from the last step of every platform, once. */
const edgeBot = (s) => { const p = s.on === null ? null : s.list[s.on]; if (p && s.x > p.x + p.w - 6) R.jump(s); };

test('Rift Runner: every course can be finished with single jumps, inside the size limits', () => {
  let shards = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const s = R.start('runner', seeded(seed)); let cracks = 0;
    s.list.forEach((p, i) => {
      const a = s.list[i - 1]; if (!a) return;
      const gap = p.x - a.x - a.w; assert.ok(gap >= 69.9 && gap <= 150.1 && a.y - p.y <= 70.1, `gap ${gap} up ${a.y - p.y}`);
      if (p.cp === undefined) assert.ok(p.w >= 180 && p.w <= 320); else assert.ok(p.x < p.cp * 1200 - 20 && p.x + p.w > p.cp * 1200 + 200, 'checkpoint has no room');
      if (p.crack) { cracks++; assert.ok(p.x > 2400 && p.cp === undefined); }
    });
    assert.deepStrictEqual(s.list.filter((p) => p.cp !== undefined).map((p) => p.cp), [0, 1, 2, 3, 4, 5, 6]);
    while (s.phase !== 'over' && s.t < 60) { edgeBot(s); R.advance(s, 1 / 120); }
    assert.ok(s.won && s.tries === 3, `seed ${seed} fell at ${R.metres(s)} m`); assert.ok(R.clean('runner', R.result(s))); assert.strictEqual(R.result(s).metres, 600); shards += s.shards.length;
  }
  assert.ok(shards / 200 >= 15, `only ${shards / 200} shards on average`);
});

test('Rift Runner: the same course at 20 frames a second still never drops him through a platform', () => {
  const s = R.start('runner', seeded(7)); while (s.x < 400) R.advance(s, 0.05); assert.strictEqual(s.y, 470); assert.notStrictEqual(s.on, null);
});

test('Rift Runner: two jumps, a dive, three falls from the last checkpoint', () => {
  const s = R.start('runner', seeded(3)); assert.ok(!R.dive(s)); assert.ok(R.jump(s)); R.advance(s, 0.1); assert.ok(R.jump(s)); assert.ok(!R.jump(s)); assert.ok(R.dive(s)); assert.ok(s.vy >= 950);
  while (s.cp < 1) { edgeBot(s); R.advance(s, 1 / 120); }
  for (let left = 2; left >= 0; left--) { const best = R.total(s); while (s.phase === 'play') R.advance(s, 1 / 120); assert.strictEqual(s.tries, left); assert.ok(R.total(s) >= best); while (s.phase === 'end') R.advance(s, 1 / 120); if (left) assert.strictEqual(s.x, 1200); }
  assert.strictEqual(s.phase, 'over'); assert.ok(!s.won);
});

test('Rift Runner: ten shards buy one rescue, and a cracked platform holds 0.9 s', () => {
  const s = R.start('runner', seeded(4)); s.shards = Array.from({ length: 20 }, () => ({ x: 20, y: 425 })); R.advance(s, 0.05); assert.strictEqual(s.got, 20); assert.strictEqual(s.rescue, true);
  s.on = null; s.y = 699; s.vy = 300; R.advance(s, 0.02); assert.ok(!s.rescue && s.tries === 3 && s.vy < -900);
  const c = R.start('runner', seeded(4)); c.list = [{ x: -500, w: 9000, y: 470, cp: 0, crack: true }]; c.on = null; c.y = 469; R.advance(c, 0.05); assert.strictEqual(c.on, 0); let t = 0; while (c.on === 0) { R.advance(c, 1 / 120); t += 1 / 120; } assert.ok(Math.abs(t - 0.88) < 0.05, String(t));
});

/** Shoots what is lined up, leaves the path of anything about to arrive, otherwise flies to a drone or hoop. Acts on what is on screen only. */
function skyBot(s) {
  const near = [...s.bolts.map((b) => [b.x, b.y, R.SK.boltR]), ...s.objs.filter((o) => o.kind === 'drone' && !o.holds && o.z * R.SK.ramTime < 0.6).map((o) => [o.x, o.y, R.SK.ramR])];
  const free = (x, y) => near.every(([a, b, r]) => Math.hypot(a - x, b - y) > r + 12), t = s.objs.find((o) => o.kind === 'drone') || s.objs.find((o) => o.kind === 'hoop');
  let goal = t ? [t.x, t.y] : [640, 400];
  if (!free(...goal)) { goal = [s.x, s.y]; let best = 1e9; for (let x = 130; x <= 1150; x += 20) for (let y = 175; y <= 560; y += 20) { const d = Math.hypot(x - s.x, y - s.y); if (d < best && free(x, y)) { best = d; goal = [x, y]; } } }
  s.in.goal = goal; s.in.fire = true;
}

test('Skybreaker: three waves can be flown without a scratch and without dodging; the result is valid', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const s = run(R.start('skybreaker', seeded(seed)), 90, skyBot);
    assert.strictEqual(s.phase, 'over'); assert.strictEqual(s.waves, 3); assert.strictEqual(s.hull, 3, `seed ${seed} was hit`); assert.ok(Math.abs(s.t - 69) < 0.2, String(s.t));
    assert.ok(s.drones >= 6, `seed ${seed}: ${s.drones} drones`); assert.ok(R.clean('skybreaker', R.result(s)), JSON.stringify(R.result(s)));
  }
});

test('Skybreaker: wave 1 is only hoops, wave 2 drones ram, wave 3 drones hold and shoot; sitting still loses', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = R.start('skybreaker', seeded(seed));
    run(s, 90, () => { if (s.wave === 1) assert.ok(s.objs.every((o) => o.kind === 'hoop') && !s.bolts.length); if (s.wave === 2) assert.ok(!s.bolts.length); });
    assert.ok(s.phase === 'over' && s.waves < 3 && s.hull === 0, `seed ${seed} survived idle`);
  }
});

test('Skybreaker: three hits a drone, 180 ms a shot, 280 ms a dodge every 2.4 s, one second of grace', () => {
  const s = R.start('skybreaker', seeded(2)); s.hoop = s.next = 99; s.in.fire = true; R.advance(s, 0.1); R.advance(s, 0.1); assert.strictEqual(s.shots.length, 2); s.in.fire = false; s.shots = []; s.events = [];
  const d = { kind: 'drone', x: s.x, y: s.y, z: 0.5, age: 0, hp: 3 }; s.objs = [d]; s.in.fire = true; let t = 0; while (d.hp && t < 2) { R.advance(s, 1 / 60); t += 1 / 60; }
  assert.strictEqual(s.score, 100); assert.strictEqual(s.events.filter((e) => e.type === 'hit').length, 3); s.in.fire = false; s.shots = [];
  const bolt = () => s.bolts.push({ x: s.x, y: s.y, age: 0.899 });
  assert.ok(R.evade(s)); assert.ok(!R.evade(s)); bolt(); R.advance(s, 0.02); assert.strictEqual(s.hull, 3);
  for (let i = 0; i < 4; i++) R.advance(s, 0.1); bolt(); R.advance(s, 0.02); assert.strictEqual(s.hull, 2); bolt(); R.advance(s, 0.02); assert.strictEqual(s.hull, 2);
  for (let i = 0; i < 21; i++) R.advance(s, 0.1); assert.ok(R.evade(s));
});

test('Skybreaker: a hoop is judged only at the near plane, whatever the frame rate', () => {
  for (const dt of [1 / 144, 1 / 60, 0.1]) for (const [off, n] of [[60, 1], [90, 0]]) {
    const s = R.start('skybreaker', seeded(2)); s.hoop = 99; s.objs = [{ kind: 'hoop', x: s.x + off, y: s.y, z: 0.1, age: 0 }];
    R.advance(s, dt); assert.strictEqual(s.hoops, 0); for (let i = 0; i < 0.4 / dt; i++) R.advance(s, dt); assert.strictEqual(s.hoops, n); assert.strictEqual(s.score, 30 * n);
  }
});

test('Pebblewick Guardian: impacts are 1.4 s apart, rescues never overlap a warning, and a perfect shift is possible', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const s = R.start('guardian', seeded(seed)), hits = []; let asked = 0;
    run(s, 60, () => {
      for (const e of s.events.splice(0)) { if (e.type === 'guarded') hits.push(s.t); if (e.type === 'stranded') asked++; }
      if (s.lost || s.going) assert.strictEqual(s.warns.length, 0, `seed ${seed}: a rescue overlaps a warning`);
      if (s.lost?.age > 1.5) R.rescue(s);
      const w = s.warns[0]; if (w && w.age > 0.9 && !s.shield) assert.ok(R.guard(s, w.site));
    });
    for (let i = 1; i < hits.length; i++) assert.ok(hits[i] - hits[i - 1] >= 1.38, `seed ${seed}: ${hits[i] - hits[i - 1]}`);
    assert.strictEqual(R.saved(s), 3); assert.ok(asked >= 4 && s.rescues === asked && s.guards >= 11, `${s.guards} ${s.rescues}/${asked}`); assert.ok(s.t > 45 && s.t < 47); assert.ok(R.clean('guardian', R.result(s)));
  }
});

test('Pebblewick Guardian: one shield for 1.1 s, a miss closes the site, no site left ends the shift', () => {
  const s = R.start('guardian', seeded(1)); assert.ok(!R.guard(s, 0)); s.plan = []; s.warns = [{ site: 0, age: 0 }];
  assert.ok(R.guard(s, 0)); for (let i = 0; i < 19; i++) R.advance(s, 0.1); assert.deepStrictEqual([s.safe[0], s.guards], [false, 0]);      // raised too early
  s.warns = [{ site: 1, age: 1 }, { site: 2, age: 0 }]; assert.ok(R.select(s, 1120, 520)); assert.ok(R.guard(s, 2)); assert.strictEqual(s.shield.site, 2); assert.ok(!R.guard(s, 0)); assert.ok(!R.select(s, 640, 300));
  for (let i = 0; i < 9; i++) R.advance(s, 0.1); assert.strictEqual(R.saved(s), 1); for (let i = 0; i < 12; i++) R.advance(s, 0.1);
  assert.strictEqual(s.phase, 'end'); for (let i = 0; i < 15; i++) R.advance(s, 0.1); assert.strictEqual(s.phase, 'over'); assert.strictEqual(R.result(s).saved, 0);
});

test('Skybreaker and Guardian results are validated too', () => {
  assert.ok(R.clean('skybreaker', { score: 230, drones: 2, hoops: 1, waves: 2 })); assert.ok(R.clean('guardian', { score: 125, guards: 2, rescues: 1, saved: 3 }));
  for (const [g, r] of [['skybreaker', { score: 999, drones: 2, hoops: 1, waves: 2 }], ['skybreaker', { score: 4100, drones: 41, hoops: 0, waves: 3 }], ['skybreaker', { score: 0, drones: 0, hoops: 0, waves: 4 }], ['guardian', { score: 126, guards: 2, rescues: 1, saved: 3 }], ['guardian', { score: 0, guards: 0, rescues: 0, saved: 4 }]]) assert.strictEqual(R.clean(g, r), null);
});
