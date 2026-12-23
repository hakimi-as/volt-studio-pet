'use strict';
/* Thunderball, Storm Harvest and Rift Runner: rules only, no drawing, no clocks. Shared by the arena window, main (validation) and the tests.
   Units are the 1280 x 720 layout. Every form plays by the same numbers. */
(function (root, make) { const m = make(); if (typeof module === 'object' && module.exports) module.exports = m; else root.Rules = m; })(this, () => {
  const { sin, cos, PI, min, max, hypot, abs, floor: F } = Math, STEP = 1 / 120, clamp = (v, a, b) => max(a, min(b, v));
  const TITLES = { thunderball: 'Thunderball', harvest: 'Storm Harvest', runner: 'Rift Runner' };

  // ------------------------------------------------------------------ Thunderball
  const TB = { throws: 5, g: 940, r: 34, vmin: 540, vmax: 1240, floor: 590, x: 145, y: 556, hoopX: 632, hoopR: 48, starR: 26, life: 4, rest: 1.25,
    catchR: 62, speed: 260, near: 800, far: 1090, reach: 440, home: 1000 };                 // Volt: how far his catch reaches, how fast and where he flies
  const newBall = () => ({ x: TB.x, y: TB.y, vx: 0, vy: 0, rot: 0, bounces: 0 });
  function thunderball(rand = Math.random) {
    const s = { game: 'thunderball', phase: 'aim', t: 0, n: 0, score: 0, catches: 0, hoops: 0, stars: 0, best: 0, angle: 55, power: 0.55, slow: 0, events: [], volt: { x: TB.home, y: TB.reach }, rand };
    nextThrow(s);
    return s;
  }
  function nextThrow(s) {
    s.phase = 'aim'; s.age = 0; s.got = { hoop: false, star: false, catch: false, clear: false }; s.ball = newBall();
    s.phi = s.rand() * 2 * PI;
    s.star = { x: 800 + 80 * s.rand(), y: 275 + 50 * s.rand() };
  }
  const hoopY = (s, t = s.t) => 268 + 54 * sin(t * 1.5 + s.phi);
  /** Pointer position -> aim. Null when it is too close to the ball to mean anything. */
  function aimAt(x, y) {
    const dx = x - TB.x, dy = TB.y - y, d = hypot(dx, dy);
    return d < 45 ? null : { angle: clamp(Math.atan2(dy, dx) * 180 / PI, 5, 85), power: clamp((d - 60) / 440, 0, 1) };
  }
  function velocity({ angle, power }) { const v = TB.vmin + (TB.vmax - TB.vmin) * clamp(power, 0, 1), a = clamp(angle, 5, 85) * PI / 180; return [v * cos(a), -v * sin(a)]; }
  function launch(s) {
    if (s.phase !== 'aim') return false;
    [s.ball.vx, s.ball.vy] = velocity(s); s.phase = 'fly'; s.age = 0; s.events.push('throw');
    return true;
  }
  /** Dots for the aiming preview: the same path the ball will take up to the floor. */
  function preview(s, n = 30, every = 0.075) {
    const [vx, vy] = velocity(s), out = [];
    for (let i = 1; i <= n; i++) { const t = i * every, y = TB.y + vy * t + TB.g * t * t / 2, x = TB.x + vx * t; if (y > TB.floor - TB.r || x > 1280) break; out.push([x, y]); }
    return out;
  }
  function endThrow(s) {
    const p = (s.got.catch ? 40 : 0) + (s.got.hoop ? 60 : 0) + (s.got.star ? 20 : 0);
    s.score += p; s.best = max(s.best, p); s.phase = 'rest'; s.age = 0; s.last = p; s.events.push(p ? 'scored' : 'missed');
  }
  function stepThunderball(s, dt) {
    if (s.phase === 'over') return;
    if (s.slow > 0) { s.slow = max(0, s.slow - dt); dt *= 0.35; }
    s.t += dt; s.age += dt;
    const b = s.ball, v = s.volt;
    let goal = TB.home;
    if (s.phase === 'fly') {
      const x0 = b.x, y0 = b.y;
      b.vy += TB.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vx / TB.r * dt;
      if (!s.got.clear && x0 < TB.hoopX && b.x >= TB.hoopX) {                               // swept: judged exactly at the hoop's plane
        s.got.clear = true;
        const y = y0 + (b.y - y0) * (TB.hoopX - x0) / (b.x - x0);
        if (abs(y - hoopY(s)) < TB.hoopR) { s.got.hoop = true; s.hoops++; s.events.push('hoop'); }
      }
      if (!s.got.star && hypot(b.x - s.star.x, b.y - s.star.y) < TB.r + TB.starR) { s.got.star = true; s.stars++; s.events.push('star'); }
      const drop = TB.reach - b.y, q = b.vy * b.vy + 2 * TB.g * drop;                       // where will it come down to his height?
      goal = clamp(q > 0 ? b.x + b.vx * (-b.vy + Math.sqrt(q)) / TB.g : b.x, TB.near, TB.far);
      if (hypot(b.x - v.x, b.y - v.y) < TB.catchR) {
        s.got.catch = true; s.catches++; s.events.push('catch'); if (s.got.hoop) { s.slow = 0.5; s.events.push('perfect'); } endThrow(s);
      } else if (b.y > TB.floor - TB.r && b.vy > 0) {
        b.y = TB.floor - TB.r; b.vy *= -0.68; s.events.push('bounce'); if (++b.bounces >= 2) endThrow(s);
      }
      if (s.phase === 'fly' && (b.x > 1280 + TB.r || b.x < -TB.r || s.age >= TB.life)) endThrow(s);
    } else if (s.phase === 'rest') {
      if (s.got.catch) goal = v.x;
      if (s.age >= TB.rest) { if (++s.n >= TB.throws) { s.phase = 'over'; s.events.push('over'); } else nextThrow(s); }
    }
    v.x += clamp(goal - v.x, -TB.speed * dt, TB.speed * dt);
    v.y = TB.reach + 8 * sin(s.t * 2.4);
  }

  // ------------------------------------------------------------------ Storm Harvest
  const SH = { length: 20, life: 1.8, cap: 6, gap: 130, chain: 1.3, pull: 250, r: 40, gold: [7, 15], mineFrom: 5, burst: 1.6, area: [100, 175, 1180, 450], volt: [640, 565] };
  function harvest(rand = Math.random) {
    return { game: 'harvest', phase: 'play', t: 0, score: 0, caught: 0, spawned: 0, chain: 0, best: 0, since: 9, next: 0.3, mine: SH.mineFrom + 0.4, golds: 0, targets: [], pick: null, events: [], pointer: null, id: 0, rand };
  }
  const every = (t) => (t < 6 ? 0.9 : t < 14 ? 0.7 : 0.55);
  const at = (o) => [o.x + 14 * sin(o.age * 1.9 + o.id), o.y + 9 * sin(o.age * 2.6 + o.id * 2)];   // a small drift: targets kept 130 apart stay 100 apart
  function spawn(s, kind) {
    if (s.targets.length >= SH.cap) return false;
    const [l, t, r, b] = SH.area;
    for (let i = 0; i < 40; i++) {
      const x = l + (r - l) * s.rand(), y = t + (b - t) * s.rand();
      if (abs(x - SH.volt[0]) < 160 && y > 360) continue;                                  // not on top of Volt
      if (s.targets.some((o) => hypot(o.x - x, o.y - y) < SH.gap)) continue;
      if (kind === 'mine' && s.pointer && hypot(s.pointer[0] - x, s.pointer[1] - y) < 150) continue;
      s.targets.push({ id: ++s.id, kind, x, y, age: 0 });
      if (kind === 'spark') s.spawned++;
      return true;
    }
    return false;
  }
  function spark(s, o) {
    s.chain = s.since <= SH.chain ? min(5, s.chain + 1) : 1; s.since = 0; s.best = max(s.best, s.chain); s.caught++; s.score += 10 * s.chain;
    s.targets.splice(s.targets.indexOf(o), 1);
  }
  function collect(s, o) {
    if (s.phase !== 'play' || !s.targets.includes(o)) return false;
    const [x, y] = at(o);
    if (o.kind === 'spark') { spark(s, o); s.events.push({ type: 'spark', x, y, chain: s.chain }); }
    else if (o.kind === 'mine') { s.targets.splice(s.targets.indexOf(o), 1); s.chain = 0; s.since = 9; s.score = max(0, s.score - 20); s.events.push({ type: 'mine', x, y }); }
    else {                                                                                 // gold: up to three nearby sparks join the chain
      s.targets.splice(s.targets.indexOf(o), 1);
      const near = s.targets.filter((q) => q.kind === 'spark').map((q) => [q, at(q)]).map(([q, p]) => [q, p, hypot(p[0] - x, p[1] - y)]).filter((q) => q[2] <= SH.pull).sort((p, q) => p[2] - q[2]).slice(0, 3);
      for (const [q] of near) spark(s, q);
      if (s.chain) s.since = 0;
      s.events.push({ type: 'gold', x, y, from: near.map((q) => q[1]), chain: s.chain });
    }
    return true;
  }
  /** Pointer press. r: hit radius in layout units (the window widens it when it is small). */
  function tap(s, x, y, r = SH.r) {
    let hit = null, d = r;
    for (const o of s.targets) { const [a, b] = at(o), q = hypot(a - x, b - y); if (q <= d) { d = q; hit = o; } }
    return !!hit && collect(s, hit);
  }
  /** Arrow keys walk the targets from left to right. */
  function cycle(s, dir) {
    const list = [...s.targets].sort((a, b) => a.x - b.x || a.y - b.y), i = list.findIndex((o) => o.id === s.pick);
    s.pick = list.length ? list[i < 0 ? (dir > 0 ? 0 : list.length - 1) : (i + dir + list.length) % list.length].id : null;
  }
  const picked = (s) => s.targets.find((o) => o.id === s.pick) || null;
  function stepHarvest(s, dt) {
    if (s.phase === 'over') return;
    s.t += dt;
    if (s.phase === 'burst') { if (s.t >= SH.length + SH.burst) { s.phase = 'over'; s.targets = []; s.events.push({ type: 'over' }); } return; }
    if (s.t >= SH.length) { s.phase = 'burst'; s.targets = s.targets.filter((o) => o.kind === 'spark'); s.pick = null; s.events.push({ type: 'burst', chain: s.best }); return; }
    if ((s.since += dt) > SH.chain) s.chain = 0;
    for (const o of s.targets) o.age += dt;
    s.targets = s.targets.filter((o) => o.age < SH.life);
    if (s.golds < SH.gold.length && s.t >= SH.gold[s.golds] && spawn(s, 'gold')) s.golds++;
    if (s.t >= s.mine && spawn(s, 'mine')) s.mine = s.t + 1.7 + 0.8 * s.rand();
    if (s.t >= s.next) { spawn(s, 'spark'); s.next += every(s.t); }
  }

  // ------------------------------------------------------------------ Rift Runner
  const RR = { goal: 7200, metre: 12, g: 1500, jump: 615, air: 540, dive: 950, vmin: 240, vmax: 420, tries: 3, crack: 0.9, every: 1200, foot: 14, coyote: 0.08, wait: 0.8 };
  const speed = (x) => RR.vmin + (RR.vmax - RR.vmin) * clamp(x / RR.goal, 0, 1);
  /** Seconds in the air for one ground jump that lands `up` px higher. */
  const airtime = (up) => (RR.jump + Math.sqrt(RR.jump * RR.jump - 2 * RR.g * up)) / RR.g;
  /** The whole course. A platform is accepted only if a single jump from the very edge before it lands on it. */
  function course(rand) {
    const list = [{ x: -500, w: 1000, y: 470, cp: 0 }], shards = [];
    let cp = 1;
    while (list[list.length - 1].x + list[list.length - 1].w < RR.goal + 300) {
      const a = list[list.length - 1], end = a.x + a.w, v = speed(end), broad = cp * RR.every - end < 650;      // the next one carries the checkpoint
      let b = null;
      for (let i = 0; i < 200 && !b; i++) {
        const gap = 70 + 80 * rand(), y = clamp(a.y - 70 + 150 * rand(), 400, 550), reach = v * airtime(a.y - y), w = broad ? cp * RR.every + 330 - end - gap : 180 + 140 * rand();
        if (reach >= gap + 30 && reach <= gap + w - 30) b = { x: end + gap, w, y };
      }
      b ||= { x: end + 110, w: broad ? cp * RR.every + 220 - end : 320, y: a.y };
      if (broad) b.cp = cp++;
      else if (b.x > 200 * RR.metre && b.w < v * 0.75 && rand() < 0.45) b.crack = true;
      const kind = rand();                                                                  // over the island, over the gap, or both
      if (b.x < RR.goal - 400 && kind < 0.7) shards.push({ x: b.x + b.w / 2, y: b.y - 75 - 60 * rand() });
      if (b.x < RR.goal - 400 && kind > 0.35) shards.push({ x: (end + b.x) / 2, y: min(a.y, b.y) - 130 - 20 * rand() });
      list.push(b);
    }
    return { list, shards };
  }
  function runner(rand = Math.random) {
    return { game: 'runner', phase: 'play', t: 0, x: 0, y: 470, vy: 0, on: 0, since: 0, air: 1, far: 0, tries: RR.tries, cp: 0, got: 0, rescue: false, wait: 0, won: false, events: [], ...course(rand) };
  }
  const metres = (s) => min(RR.goal / RR.metre, F(s.far / RR.metre));
  const total = (s) => metres(s) + 25 * s.got;
  function jump(s) {
    if (s.phase !== 'play') return false;
    if (s.on !== null || s.since < RR.coyote) { s.vy = -RR.jump; s.on = null; s.since = 9; s.events.push('jump'); return true; }
    if (s.air < 1) return false;
    s.air--; s.vy = -RR.air; s.events.push('flap');
    return true;
  }
  function dive(s) { if (s.phase !== 'play' || s.on !== null) return false; s.vy = max(s.vy, RR.dive); s.events.push('dive'); return true; }
  function stepRunner(s, dt) {
    if (s.phase === 'over') return;
    s.t += dt;
    for (const p of s.list) if (p.hit !== undefined) p.hit += dt;
    if (s.phase !== 'play') {
      if ((s.wait -= dt) > 0) return;
      if (s.won || !s.tries) { s.phase = 'over'; s.events.push('over'); return; }
      const i = s.list.findIndex((p) => p.cp === s.cp);
      for (const p of s.list) delete p.hit;                                                 // broken platforms are whole again
      Object.assign(s, { phase: 'play', x: s.cp * RR.every, y: s.list[i].y, vy: 0, on: i, air: 1, since: 0 }); s.events.push('back');
      return;
    }
    const gone = (p) => p.crack && p.hit >= RR.crack, over = (p) => s.x > p.x - RR.foot && s.x < p.x + p.w + RR.foot;
    s.x += speed(s.x) * dt; s.far = max(s.far, s.x);
    if (s.on !== null) { if (gone(s.list[s.on]) || !over(s.list[s.on])) { s.on = null; s.since = 0; s.vy = 0; } }
    if (s.on === null) {
      const y0 = s.y; s.since += dt; s.vy += RR.g * dt; s.y += s.vy * dt;
      const i = s.vy < 0 ? -1 : s.list.findIndex((p) => y0 <= p.y && s.y >= p.y && over(p) && !gone(p));   // swept, from above only
      if (i >= 0) {
        const p = s.list[i]; s.on = i; s.y = p.y; s.vy = 0; s.air = 1; s.events.push('land'); if (p.crack) p.hit ??= 0;
        if (p.cp > s.cp) { s.cp = p.cp; s.events.push('checkpoint'); }
      }
    }
    for (const q of s.shards) if (!q.got && hypot(q.x - s.x, q.y - (s.y - 45)) < 54) { q.got = true; s.got++; s.events.push('shard'); if (s.got % 10 === 0 && !s.rescue) { s.rescue = true; s.events.push('ready'); } }
    if (s.x >= RR.goal) { s.won = true; s.phase = 'end'; s.wait = 1.3; s.events.push('won'); return; }
    if (s.y > 700) {
      if (s.rescue) { s.rescue = false; s.y = 690; s.vy = -1050; s.air = 1; s.events.push('rescue'); }
      else { s.tries--; s.phase = 'end'; s.wait = RR.wait; s.events.push('fall'); }
    }
  }

  // ------------------------------------------------------------------ results: the only thing the arena window reports
  const int = (v, hi) => Number.isInteger(v) && v >= 0 && v <= hi;
  function result(s) { return s.game === 'runner' ? { score: total(s), metres: metres(s), shards: s.got } : s.game === 'thunderball' ? { score: s.score, catches: s.catches, hoops: s.hoops, stars: s.stars } : { score: s.score, caught: s.caught, spawned: s.spawned, chain: s.best }; }
  function clean(game, r) {
    if (!r || typeof r !== 'object') return null;
    if (game === 'thunderball') { const { score, catches, hoops, stars } = r; return [catches, hoops, stars].every((v) => int(v, 5)) && score === 40 * catches + 60 * hoops + 20 * stars ? { score, catches, hoops, stars } : null; }
    if (game === 'harvest') { const { score, caught, spawned, chain } = r; return int(spawned, 60) && int(caught, spawned) && int(chain, 5) && int(score, 50 * caught) && score % 10 === 0 ? { score, caught, spawned, chain } : null; }
    if (game === 'runner') { const { score, metres: m, shards } = r; return int(m, 600) && int(shards, 60) && score === m + 25 * shards ? { score, metres: m, shards } : null; }
    return null;
  }
  const start = (game, rand) => ({ harvest, runner }[game] || thunderball)(rand);
  /** Long frames are cut into 1/120 s steps so a fast ball never skips the hoop. */
  function advance(s, dt) { const f = { harvest: stepHarvest, runner: stepRunner }[s.game] || stepThunderball; for (let left = min(dt, 0.1); left > 1e-9; left -= STEP) f(s, min(STEP, left)); }

  return { TITLES, TB, SH, RR, speed, airtime, metres, total, jump, dive, start, advance, result, clean, hoopY, aimAt, launch, preview, spawn, at, tap, cycle, picked, collect };
});
