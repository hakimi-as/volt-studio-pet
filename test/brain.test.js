'use strict';
const test = require('node:test');
const assert = require('node:assert');
const atlas = require('../assets/Atlas.json');
const C = require('../src/config');
const { Brain, step, mulberry32 } = require('../src/brain');

const clips = atlas.animations;
const B = { left: 100, top: 50, right: 1500, floor: 900 };
function brain(seed = 1) {
  const b = new Brain(clips, mulberry32(seed));
  b.px = 2; b.place(800, B.floor); b.bounds = B; b.hour = () => 12;
  return b;
}
function run(b, secs, dt = 1 / 60, each) {
  for (let i = 0, n = Math.round(secs / dt); i < n; i++) { b.update(dt, B); if (each) each(b); }
}

test('one-shots show frames 0..7 and hold frame 7 for its full time', () => {
  for (const name of ['jump', 'blink', 'celebrate']) {
    const b = brain();
    b._interrupt([step(name), step('idle', { dur: 5 })]);
    const shown = []; let t = 0; const dt = 0.001;
    while (b.anim === name) { shown.push([b.frame, t]); b.update(dt, B); t += dt; }
    const frames = shown.map((s) => s[0]).filter((f, i, a) => i === 0 || f !== a[i - 1]);
    assert.deepStrictEqual(frames, [0, 1, 2, 3, 4, 5, 6, 7], name);
    const t7 = shown.filter((s) => s[0] === 7);
    assert.ok(t7[t7.length - 1][1] - t7[0][1] + dt >= 1 / clips[name].fps - 2 * dt, name);
  }
});

test('preview plays every action to completion', () => {
  const b = brain();
  for (const [name, c] of Object.entries(clips)) {
    assert.ok(b.preview(name));
    run(b, (c.loop ? 3 : 1) * 8 / c.fps - 0.05);
    assert.strictEqual(b.anim, name, `${name} ended early`);
    run(b, 0.1);
    assert.ok(b.anim !== name || b.step.tag !== 'preview', `${name} never finished`);
    b.reset(800, B.floor);
  }
});

test('walks in facing direction, slows, turns at the edge, accelerates gently', () => {
  const b = brain();
  b.place(B.right - 150, B.floor); b.facing = 1;
  b._interrupt([step('walk', { dur: 30, motion: 'travel' })]);
  const xs = [], fs = [];
  run(b, 12, 1 / 60, (x) => { xs.push(x.x); fs.push(x.facing); });
  assert.ok(Math.max(...xs) <= B.right);
  assert.ok(xs[5] > xs[0], 'walked right while facing right');
  assert.ok(xs[1] - xs[0] < xs[40] - xs[39], 'eases in');
  assert.ok(fs.includes(-1) && b.log.includes('look_back'));
  const full = C.TRAVEL.walk * b.px / 60;
  const near = xs.slice(0, -1).map((x, i) => [x, xs[i + 1] - x, fs[i]]).filter(([x, , f]) => f === 1 && B.right - x < 10 && B.right - x > 0.5);
  assert.ok(near.length && near.every(([, d]) => d < full * 0.5), 'slows near the edge');
  const i = fs.indexOf(-1);
  assert.ok(xs[i + 60] < xs[i], 'walks left after turning');
  b._interrupt([step('run', { dur: 30, motion: 'travel' })]); b.facing = 1;
  run(b, 10);
  assert.ok(b.log.includes('skid'));
});

test('drag overrides autonomy; release falls, bounces once, lands', () => {
  const b = brain();
  b._interrupt(b._b_sleep());
  run(b, 8);
  b.beginDrag();
  assert.ok(b.mode === 'drag' && !b.sleeping && b.anim === 'picked_up');
  b.dragTo(600, 400, true);
  assert.ok(b.anim === 'drag' && b.facing === -1);
  run(b, 2);
  assert.deepStrictEqual([b.mode, b.x, b.y], ['drag', 600, 400]);
  b.endDrag(0, 0);
  const n0 = b.log.length;
  run(b, 4);
  const seq = b.log.slice(n0);
  assert.strictEqual(seq.filter((a) => a === 'bounce').length, 1, seq.join());
  assert.ok(b.mode === 'ground' && b.y === B.floor && (seq.includes('land') || seq.includes('dizzy')));
});

test('sleep: quiet until clicked; timer also wakes him', () => {
  const b = brain();
  b._interrupt(b._b_sleep());
  run(b, 8);
  assert.ok(b.sleeping);
  b.step.tag = 'rest';
  assert.ok(!b.noticeCursor(b.x, b.y - 40), 'cursor ignored while asleep');
  assert.strictEqual(b.click(), false, 'waking is not petting');
  assert.ok(b.anim === 'wake_up' && !b.sleeping);
  for (let s = 0; s < 5; s++) {
    const c = brain(s); c.cooldowns.sleep = 1e9;
    c._interrupt(c._b_sleep());
    run(c, 130);
    assert.ok(!c.sleeping && c.log.includes('wake_up'), `seed ${s}`);
  }
});

test('flight: takeoff, fly, glide/hover, descend, land', () => {
  const b = brain(3);
  b._interrupt(b._b_fly());
  const ys = [];
  run(b, 25, 1 / 60, (x) => ys.push(x.y));
  const order = b.log.filter((a) => ['takeoff', 'fly', 'glide', 'hover', 'descend', 'land'].includes(a));
  assert.deepStrictEqual(order.slice(0, 2), ['takeoff', 'fly']);
  assert.deepStrictEqual(order.slice(-2), ['descend', 'land']);
  assert.ok(Math.min(...ys) < B.floor - 60 * b.px);
  assert.ok(b.mode === 'ground' && b.y === B.floor);
});

test('jump adds no height of its own', () => {
  const b = brain();
  b.doubleClick();
  const ys = new Set();
  run(b, 0.7, 1 / 60, (x) => ys.add(x.y));
  assert.deepStrictEqual([...ys], [B.floor]);
});

test('pet click: affection, then annoyed when overdone', () => {
  const b = brain();
  assert.ok(b.click()); assert.strictEqual(b.anim, 'pet');
  for (let i = 0; i < 4; i++) b.click();
  assert.strictEqual(b.anim, 'annoyed');
});

test('personality: Ronin runs more, Nox sleeps at night, focus keeps still', () => {
  const b = brain(); b.clock = 900; b.lastSleep = 0;
  const base = b._weights();
  b.form = 'Ronin'; assert.ok(b._weights().run > base.run * 2);
  b.form = 'Nox'; const day = b._weights().sleep; b.hour = () => 23; assert.ok(b._weights().sleep > day * 3);
  b.form = 'Volt'; b.focus = true;
  const w = b._weights();
  assert.ok(!('wander' in w) && !('fly' in w) && 'blink' in w);
});

test('long randomized run stays inside bounds; reduced motion never travels', () => {
  for (let seed = 0; seed < 4; seed++) {
    const b = brain(seed); b.reducedMotion = seed === 3; const r = mulberry32(seed + 99);
    run(b, 3600, 1 / 30, (x) => {
      assert.ok(x.x >= B.left - 1e-9 && x.x <= B.right + 1e-9 && x.y >= B.top - 1e-9 && x.y <= B.floor + 1e-9);
      if (x.mode === 'ground') assert.strictEqual(x.y, B.floor);
      if (r() < 0.002) x.noticeCursor(x.x + 50, x.y - 100);
    });
    if (seed === 3) assert.ok(!['walk', 'run', 'fly', 'takeoff'].some((a) => b.played.has(a)));
  }
});

test('seek chases a moving target and stops beside it', () => {
  const b = brain();
  let tx = 1200;
  b.seek(() => tx, { anim: 'run', stop: 10, dur: 20 });
  run(b, 1);
  assert.strictEqual(b.facing, 1);
  tx = 400;                                   // the ball bounced back left
  run(b, 8);
  assert.ok(Math.abs(b.x - 400) <= 10 * b.px + 1 && b.facing === -1, b.x);
  b.seek(() => null);
  run(b, 0.1);
  assert.notStrictEqual(b.step.motion, 'seek', 'vanished target ends the chase');
});

test('perch: flies onto a window top and stands there; loses footing when it goes', () => {
  const b = brain(4);
  b.surfaces = [{ id: 7, left: 500, right: 1100, top: 500 }];
  b._interrupt(b._b_perch());
  // main narrows the floor once surfaceId is set
  const surfB = () => (b.surfaceId === 7 ? { left: 524, top: 50, right: 1076, floor: 500 } : B);
  for (let i = 0; i < 60 * 15; i++) b.update(1 / 60, surfB());
  assert.strictEqual(b.surfaceId, 7);
  assert.ok(b.mode === 'ground' && b.y === 500, `${b.mode} ${b.y}`);
  assert.ok(['takeoff', 'fly', 'descend', 'land'].every((a) => b.log.includes(a)));
  b.surfaces = [];
  b.loseFooting();
  assert.ok(b.mode === 'fall' && b.surfaceId === null);
  run(b, 4);
  assert.ok(b.mode === 'ground' && b.y === B.floor);
});

test('hop down from a window: walk to edge, peek, drop', () => {
  const b = brain(2);
  const S = { left: 524, top: 50, right: 1076, floor: 500 };
  b.surfaceId = 7; b.place(800, 500); b.bounds = S;
  b._interrupt(b._b_hopdown());
  let i = 0;
  while (b.surfaceId !== null && i++ < 60 * 40) b.update(1 / 60, S);
  assert.ok(b.log.includes('ledge_peek') && b.mode === 'fall');
  run(b, 4);
  assert.ok(b.mode === 'ground' && b.y === B.floor);
});

test('away nap until you return', () => {
  const b = brain();
  assert.ok(b.awayNap());
  run(b, 60);
  assert.ok(b.sleeping && b.anim === 'sleep', 'stays asleep while away');
  assert.ok(b.welcomeBack());
  assert.ok(b.anim === 'wake_up' && !b.sleeping);
});

test('two dragons: invitations and the social behaviour', () => {
  const a = brain(1), f = brain(2);
  a.friend = f; f.friend = a;
  f.place(1100, B.floor);
  assert.ok(f.invite('play', a));
  assert.strictEqual(f.facing, -1, 'turns to face the friend');
  run(f, 0.1);
  f.reset(1100, B.floor);
  a.clock = 1000; a.lastSleep = 1000;
  a._interrupt(a._b_social());
  run(a, 12, 1 / 60, () => f.update(1 / 60, B));
  assert.ok(a.log.includes('play_ball') || a.log.includes('laugh') || a.log.includes('sleep'), a.log.slice(-8).join());
  f._interrupt(f._b_sleep()); run(f, 8);
  assert.ok(!f.invite('play', a), 'a sleeping friend declines');
});

test('mood: petting cheers him; high mood follows the cursor', () => {
  const b = brain(9);
  b.mood = 50;
  b.click();
  assert.ok(b.mood > 50);
  b.mood = 95; b.cursor = { x: 1300, y: B.floor - 20 };
  assert.ok('follow' in b._weights());
  b.mood = 40;
  assert.ok(!('follow' in b._weights()));
  b.mood = 95;
  b._interrupt(b._b_follow());
  run(b, 6);
  assert.ok(b.x > 1100, b.x);
});

test('tricks play their routine; clumsy practice ends in a wobble, mastery in a flourish', () => {
  for (const name of ['spin', 'bow', 'play_dead', 'roar', 'sparkle_show']) {
    for (const skill of [0, 1, 2]) {
      const b = brain(skill + 3);
      b.log = [];
      assert.ok(b.trick(name, skill), name);
      run(b, 12);
      assert.strictEqual(b.mode, 'ground');
      const tail = b.log.filter((a) => ['dizzy', 'confused', 'sneeze', 'celebrate', 'proud', 'happy'].includes(a));
      if (skill === 0) assert.ok(tail.some((a) => ['dizzy', 'confused', 'sneeze'].includes(a)), name + ' clumsy');
      if (skill === 2) assert.ok(tail.some((a) => ['celebrate', 'proud'].includes(a)), name + ' flourish');
    }
  }
  const b = brain();
  const f0 = b.facing; b.trick('spin'); run(b, 3);
  assert.strictEqual(b.facing, f0, 'a spin turns all the way round');
});

test('whistle: he runs to the cursor, even from a nap', () => {
  const b = brain();
  b._interrupt(b._b_sleep()); run(b, 8);
  assert.ok(b.sleeping);
  assert.ok(b.comeHere(() => 300));
  run(b, 12);
  assert.ok(!b.sleeping && Math.abs(b.x - 300) <= 18 * b.px + 1, `x=${b.x}`);
});

test('dance only starts from a quiet rest', () => {
  const b = brain();
  b._interrupt([step('idle', { dur: 5, tag: 'rest' })]);
  assert.ok(b.dance());
  assert.strictEqual(b.anim, 'music');
  assert.ok(!b.dance(), 'not while already dancing');
});

test('wall climb: sometimes clings and climbs back down to the floor', () => {
  let down = 0;
  for (let seed = 1; seed < 40 && !down; seed++) {
    const b = brain(seed);
    b._interrupt(b._b_edge());
    let climbedDown = false, top = B.floor;
    run(b, 40, 1 / 60, (x) => { top = Math.min(top, x.y); if (x.step.motion === 'climbDown') climbedDown = true; });
    if (climbedDown) { down++; assert.strictEqual(b.y, B.floor); assert.strictEqual(b.mode, 'ground'); assert.ok(top < B.floor - 40); }
  }
  assert.ok(down, 'some seed climbs down');
});

test('a narrow perch (the dock): he lands on its middle, flies across when asked, and climbs down when there is nowhere else', () => {
  const b = brain(), a = { id: 'breakwater:0', left: 498, right: 502, top: 830 }, c = { id: 'breakwater:1', left: 1098, right: 1102, top: 830 };
  b.surfaces = [a, c];
  const at = () => { const s = b.surfaces.find((x) => x.id === b.surfaceId); return s ? { left: 500 + (s === c ? 600 : 0), right: 500 + (s === c ? 600 : 0), top: 50, floor: 830 } : B; };
  const go = (done) => { let i = 0; while (!done() && i++ < 60 * 40) b.update(1 / 60, at()); return done(); };
  assert.strictEqual(b.giveWay(c), false);
  b._interrupt(b._b_perch(a)); assert.ok(go(() => b.surfaceId === a.id && b.mode === 'ground')); assert.ok(Math.abs(b.x - 500) < 1 && Math.abs(b.y - 830) < 1, `${b.x} ${b.y}`);
  assert.ok(b.giveWay(c)); assert.ok(go(() => b.surfaceId === c.id && b.mode === 'ground')); assert.ok(Math.abs(b.x - 1100) < 1, `${b.x}`);
  assert.ok(b.giveWay(null)); assert.ok(go(() => b.surfaceId === null && b.mode === 'ground' && b.y === B.floor), `${b.mode} ${b.surfaceId} ${b.y}`);
});
