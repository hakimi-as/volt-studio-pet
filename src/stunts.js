'use strict';
/* The twelve desktop stunts (Stormbound V3 timings). Shared like storm.js:
     main.js        plan() once from live geometry, body() each tick to place the real pet window
     pet.js         sheet(): the usual frame, plus the rare posed one
     fx-render.js   draw(): props and light on the click-through overlay, with the body's exact shape cut out
   Scenes use the study's units: floor at y 423, x forward. map = { ox, oy, k, dir } turns them into screen DIP. */
(function (root, make) { const m = make(typeof require === 'function' ? require('./storm') : root.Storm); if (typeof module === 'object' && module.exports) module.exports = m; else root.Stunts = m; })(this, (Storm) => {
  const { sin, cos, PI, abs, round: R, floor: F, min, max } = Math, TAU = 2 * PI, FLOOR = 423;
  const { s, step, bell, pulse, mix, fract, rand } = Storm.math;
  const arc = (x, y, u, v, h, q) => [mix(x, u, q), mix(y, v, q) - 4 * h * q * (1 - q)];

  const DUR = [4.8, 4.2, 3.6, 7.4, 3.8, 8.6, 12, 5.5, 6.8, 5.8, 9.2, 6.5];
  const ZOOM = [2.05, 2.24, 3, 1.84, 2.2, 2.56, 2.32, 2.54, 2.23, 2.87, 2.31, 2.75];
  const START = [156, 120, 324, 426, 99, 305, 431, 158, 455, 279, 259, 350];                       // where he stands at t = 0
  const EXTENT = [[80, 880], [40, 900], [200, 760], [90, 760], [40, 720], [200, 860], [90, 700], [60, 0], [140, 830], [190, 850], [150, 760], [240, 790]];   // room the scene needs
  const AMBER = '#ffad40', VIOLET = '#b28aff', CYAN = '#46eafa', WHITE = '#fffdf2', INK = '#04071c';

  /** Numbers a scene needs beyond its script. Everything is flat and finite, so a renderer can validate it. */
  const DEFAULTS = { shift: 0, part: 0, l1x: 449, l1y: 313, l1w: 0, l2x: 757, l2y: 204, l2w: 0, edge: 960, l: 0, r: 960, top: -40, seatx: 305, seaty: FLOOR, prize: 0, bonus: 0, still: 0, cx: -999, cy: -999 };

  const trainX = (t, p) => { const stop = 231, run = max(150, min(900, p.r - 480)), a = p.l - 220; return a + (stop - a) * s(0, 1.6, t) + run * s(2.06, 6.08, t) + (p.r + 260 - stop - run) * s(6.53, 7.38, t); };
  const trainEnd = (p) => 231 + max(150, min(900, p.r - 480)) + 180;
  const swing = (t) => bell(0.4, 1.38, 4, 5.19, t) * sin(3.19 * t - 3);
  const portal = (t) => bell(0, 0.62, 3.46, 4.12, t);

  /** His body at time t: feet x, y; action id and frame; facing, tilt; cut = visible scene x range. */
  function body(i, t, p) {
    const f = F(t * 13) % 8, fly = F(t * 17) % 8, once = (a, len) => min(7, max(0, F((t - a) / len * 8))), o = { x: START[i], y: FLOOR, id: 0, f, dir: 1, rot: 0, cut: null };
    if (i === 0) {
      const b = t >= 2.38, u = b ? step(2.38, 4.06, t) : step(0.55, 2.04, t), v = pulse(t - 0.4, 0.16);
      [o.x, o.y] = b ? arc(p.l1x, p.l1y, p.l2x, p.l2y, 142, u) : arc(156, 387, p.l1x, p.l1y, 169, u);
      if (t < 0.55) o.y += 36 * (1 - s(0, 0.18, t)) + 10 * v;
      o.dir = (b ? p.l2x - p.l1x : p.l1x - 156) < 0 ? -1 : 1;
      o.id = u > 0 && u < 1 ? (u < 0.52 ? 13 : 19) : t < 0.55 ? 0 : 14; o.rot = -0.27 * sin(TAU * u) * o.dir;
      if (o.id === 14) o.f = once(b ? 4.06 : 2.04, 0.4);
    } else if (i === 1) {
      const out = t >= 2.02;
      o.x = out ? 530 + 310 * s(2.04, 3.58, t) : 120 + 330 * s(0.57, 1.97, t);
      o.id = out ? (t > 3.46 ? 15 : 9) : t < 0.6 ? 0 : 9; o.f = t > 3.46 ? once(3.46, 0.66) : fly;
      o.cut = out ? [640, 1e4] : [-1e4, 336];
    } else if (i === 2) {
      const v = pulse(t - 1.74, 0.14);
      o.x = 324 - 76 * pulse(t - 1.13, 0.24) + 66 * v - 18 * pulse(t - 2, 0.13);
      o.id = t < 1 ? 38 : t < 1.53 ? 15 : t < 2.2 ? 54 : t < 2.9 ? (p.still ? 1 : 41) : 5; if (t > 2.9) o.f = once(2.9, 0.68);
    } else if (i === 3) {
      const x = trainX(t, p), y = 360 + 3 * sin(x * 0.085), a = s(1.41, 2.07, t), q = s(5.94, 6.59, t);
      o.x = mix(426, x - 45, a) * (1 - q) + q * trainEnd(p); o.y = mix(FLOOR, y - 55, a * (1 - q)) - 104 * (sin(PI * a) + sin(PI * q));
      o.id = q === 1 ? 47 : q > 0 || (a > 0 && a < 1) ? 13 : a > 0 ? 25 : 40; o.rot = -0.1 * sin(PI * a) + 0.09 * bell(5.5, 5.75, 5.85, 5.95, t);
    } else if (i === 4) {
      const v = step(2.53, 3.19, t);
      o.x = 99 + 510 * s(0, 1.68, t); o.y = 239 + 184 * v * v - 29 * pulse(t - 3.41, 0.09) + 184 * (1 - s(0, 0.3, t));
      o.id = t < 1.68 ? 11 : t < 2.53 ? 41 : v < 1 ? 50 : 14; if (v === 1) o.f = once(3.19, 0.53); o.rot = 0.18 * v * (1 - v);
    } else if (i === 5) {
      const pull = bell(4.07, 4.98, 5.6, 6.47, t), u = s(0, 0.5, t), high = p.seaty < FLOOR - 1;
      o.x = p.seatx - 22 * pull; o.y = p.seaty; if (high && u < 1) [o.x, o.y] = arc(305, FLOOR, p.seatx, p.seaty, 60, u);
      o.id = high && u < 1 ? 13 : t < 6.1 ? 25 : 40; o.rot = -0.15 * pull;
    } else if (i === 6) {
      o.id = t < 2.34 ? 54 : t < 3.48 ? 55 : t < 7.73 ? 25 : t < 8.43 ? 27 : t < 11.1 ? 28 : 31;
      if (o.id === 27) o.f = once(7.73, 0.7); if (o.id === 31) o.f = once(11.1, 0.8);
    } else if (i === 7) {
      const out = p.edge + 145;
      o.x = 158 + (out - 158) * s(0, 2.21, t) - (out - (p.edge - 546)) * s(2.56, 4.68, t); o.id = t < 2.34 ? 9 : t < 4.7 ? 8 : 39; o.f = t < 2.34 ? fly : 7 - f;
    } else if (i === 8) {
      const up = s(0, 1, t) * (1 - s(5.7, 6.6, t)), v = swing(t);
      o.x = 455 + 253 * v; o.y = FLOOR - 118 * up - 67 * v * v; o.id = t < 5 ? 48 : 40; o.rot = 0.17 * bell(0.4, 1.38, 4, 5.19, t) * sin(t * 3);
    } else if (i === 9) o.id = t < 1.3 ? 54 : t < 4.8 ? 40 : t < 5.1 ? 39 : 6;
    else if (i === 10) { o.x = 259 + 183 * s(6.1, 7.29, t); o.id = t < 6 ? 40 : t < 7.29 ? 8 : t < 8.23 ? 54 : 41; } else if (i === 11) o.id = t < 3.42 ? 2 : t < 4.77 ? 54 : 47;
    o.x += p.shift * (1 - s(0, 0.5, t));                          // he steps into place when the scene had to move to fit
    return o;
  }
  /** The frame to draw. Only the "don't look down" beat needs its own pose. */
  function sheet(engine, look, i, t, id, f, gear = look.gear, dye = look.dye) {
    engine.pose = i === 4 && t > 1.9 && t < 2.53 ? (q) => { q.angle = 0.49; q.eye = 'big'; q.Y += 8; } : null;
    try { return engine.render(look.form, gear, dye, id, f); } finally { engine.pose = null; }
  }

  // ------------------------------------------------------------------ planning (main process)
  /** area: work area in DIP; me: { x, facing, px }; windows: surfaces { id, left, right, top } on this display. */
  function plan(i, area, me, windows = [], cursor = { x: 0, y: 0 }, roll = Math.random) {
    const k = me.px / ZOOM[i], right = area.x + area.width, floor = area.y + area.height, p = { ...DEFAULTS }, ids = [null, null];
    let dir = me.facing < 0 ? -1 : 1, x0 = START[i];
    const ahead = (d) => (d > 0 ? right - me.x : me.x - area.x), need = (EXTENT[i][1] - x0) * k;
    if (i === 7) dir = me.openLeft && !me.openRight ? 1 : me.openRight && !me.openLeft ? -1 : me.x - area.x < right - me.x ? -1 : 1;   // a seam is a passage, not an edge
    else if (i === 2) dir = cursor.x >= me.x ? 1 : -1;
    else if (i === 3) dir = ahead(1) >= ahead(-1) ? 1 : -1;
    if (i !== 7 && i !== 3 && ahead(dir) < need && ahead(-dir) > ahead(dir)) dir = -dir;
    const map = { ox: me.x - dir * k * x0, oy: floor, k, dir }, inX = (X) => (X - map.ox) / (dir * k), inY = (Y) => FLOOR + (Y - floor) / k;
    if (i !== 7) {
      const [lo, hi] = EXTENT[i], a = map.ox + dir * k * lo, b = map.ox + dir * k * hi, l = min(a, b), r = max(a, b);
      const slide = r - l > area.width ? (area.x + area.width / 2) - (l + r) / 2 : l < area.x ? area.x - l : r > right ? right - r : 0;
      map.ox += slide; p.shift = -slide / (dir * k);
    }
    const ends = [inX(area.x), inX(right)]; p.l = min(...ends); p.r = max(...ends); p.edge = p.r; p.top = inY(area.y);
    const ledges = windows.filter((w) => w.right - w.left > 90 * me.px && w.top > area.y + 110 * me.px && w.top < floor - 30 * me.px && w.left < right && w.right > area.x);
    const spot = (w, near) => min(max(near, max(w.left, area.x) + 45 * me.px), min(w.right, right) - 45 * me.px);
    if (i === 0) {
      const sorted = ledges.map((w) => ({ w, d: abs(spot(w, me.x) - me.x) })).sort((a, b) => a.d - b.d).slice(0, 2).map((v) => v.w);
      if (sorted[1]) { ids[0] = sorted[0].id; ids[1] = sorted[1].id; } else if (sorted[0]) ids[1] = sorted[0].id;
      if (ids[0] === null) p.l1w = 180;
      if (ids[1] === null) p.l2w = 180;
      for (const [n, id] of ids.entries()) if (id !== null) { const w = sorted.find((v) => v.id === id); p[`l${n + 1}x`] = inX(spot(w, map.ox + dir * k * (n ? 757 : 449))); p[`l${n + 1}y`] = inY(w.top); }
    }
    if (i === 5) {                                                   // fish from the end of a window if the pool still fits below it
      const w = ledges.map((v) => ({ v, x: dir > 0 ? min(v.right, right) - 26 * me.px : max(v.left, area.x) + 26 * me.px })).filter(({ v, x }) => { const pool = x + dir * 500 * k; return abs(x - me.x) < 420 * me.px && pool > area.x && pool < right && FLOOR - inY(v.top) < 520; }).sort((a, b) => abs(a.x - me.x) - abs(b.x - me.x))[0];
      if (w) { ids[0] = w.v.id; p.seatx = inX(w.x); p.seaty = inY(w.v.top); }
      p.prize = F(roll() * 3) % 3;
    }
    if (i === 4) p.bonus = roll() < 0.35 ? 1 : 0;
    if (i === 11) p.bonus = roll() < 0.12 ? 1 : 0;
    return { i, map, p, ids };
  }
  const screenX = (m, x) => m.ox + m.dir * m.k * x, screenY = (m, y) => m.oy + m.k * (y - FLOOR);
  /** Follow a tracked window; false once it is gone, minimised or covered at his spot. */
  function track(pl, windows) {
    for (const [n, id] of pl.ids.entries()) if (id !== null) {
      const at = pl.i === 5 ? ['seatx', 'seaty'] : [`l${n + 1}x`, `l${n + 1}y`], X = screenX(pl.map, pl.p[at[0]]), w = windows.find((v) => v.id === id && v.left <= X && v.right >= X);
      if (!w) return false;
      pl.p[at[1]] = FLOOR + (w.top - pl.map.oy) / pl.map.k;
    }
    return true;
  }

  function clean(v) {
    const n = (x, hi) => Number.isFinite(x) && abs(x) <= hi, m = v?.map, l = v?.look;
    return v && v.kind === 'stunt' && Number.isInteger(v.i) && v.i >= 0 && v.i < 12 && n(v.t, 20) && v.t >= 0 && m && n(m.ox, 1e5) && n(m.oy, 1e5) && n(m.k, 20) && m.k > 0.01 && abs(m.dir) === 1
      && n(v.quality, 1) && v.quality >= 0 && v.p && Object.keys(DEFAULTS).every((q) => n(v.p[q], 1e6)) && l && Number.isInteger(l.form) && l.form >= 0 && l.form < 8
      && Array.isArray(l.gear) && l.gear.length === 6 && l.gear.every((g) => Number.isInteger(g) && g >= 0 && g < 9) && Number.isInteger(l.dye) && l.dye >= 0 && l.dye < 8 ? v : null;
  }

  // ------------------------------------------------------------------ props and light (browser only)
  let images = {}, tile = null;
  const picture = (n) => { const m = (images[n] ||= Object.assign(new Image(), { src: `../assets/stormbound/${n}` })); return m.complete && m.naturalWidth ? m : null; };
  const NEEDS = [['spring', 'glass'], ['portal'], ['glove', 'star'], ['train'], ['glass'], ['goose', 'star'], ['tent'], ['chest', 'star'], ['squeegee'], ['goose', 'shard'], ['crane', 'star'], ['parcel', 'heart']];
  function draw(g, engine, v) {
    const { i, t, p, map, look } = v, z = ZOOM[i], C = [6, 7, 10].includes(i) ? AMBER : [1, 9].includes(i) ? VIOLET : CYAN;
    const { oval, line, poly, glow, shine, bolt, pop, ring } = Storm.kit(g, C, v.quality, 0.8 / map.k);
    NEEDS[i].forEach((n) => picture(n + '.png'));
    const prop = (n, x, y, w, ang = 0, a = 1, h = w) => { const m = picture(n + '.png'); if (!m || w <= 0 || h <= 0 || a <= 0) return; g.save(); g.translate(x, y); g.rotate(ang); g.globalAlpha *= min(1, a); g.drawImage(m, -w / 2, -h / 2, w, h); g.restore(); };
    const box = (x, y, w, h, c, a = 1) => { g.save(); g.globalAlpha *= a; g.fillStyle = c; g.fillRect(x, y, w, h); g.restore(); };
    const star = (x, y, sz = 86, a = 1) => { if (sz > 0 && a > 0) { glow(x, y, sz, C, 0.48 * a); prop('star', x, y, sz, t * 0.9, a); } };
    const land = (x, y, at) => { ring(x, y, t - at, C, 103, 0.16); pop(x, y, t - at, C, 0.57, 24, true); };
    const o = body(i, t, p);
    const gear = [...look.gear], px = sheet(engine, look, i, t, o.id, o.f, gear), J = Storm.sockets(engine.joints);
    const at = ([X, Y]) => { const a = (X - 80) * z * o.dir, b = (Y - 133) * z, c = cos(o.rot), d = sin(o.rot); return [o.x + a * c - b * d, o.y + a * d + b * c]; };
    const [bx, by] = at(J.mouth), paw = at(J.paw);
    /** His own window draws the body: clear its exact shape so what was drawn so far stays behind him. */
    const he = () => {
      tile ||= Object.assign(document.createElement('canvas'), { width: 160, height: 160 }); tile.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px), 160, 160), 0, 0);
      g.save(); g.globalCompositeOperation = 'destination-out'; g.imageSmoothingEnabled = false;
      if (o.cut) { g.beginPath(); g.rect(o.cut[0], -1e4, o.cut[1] - o.cut[0], 2e4); g.clip(); }
      g.translate(o.x, o.y); g.rotate(o.rot); g.scale(o.dir * z, z); g.drawImage(tile, -80, -133); g.restore();
    };
    g.save(); g.translate(map.ox, map.oy); g.scale(map.dir * map.k, map.k); g.translate(0, -FLOOR);

    if (i === 0) {
      const v2 = pulse(t - 0.4, 0.16), b = t >= 2.38, u = b ? step(2.38, 4.06, t) : step(0.55, 2.04, t), out = 1 - s(4.3, 4.75, t);
      if (p.l1w) prop('glass', p.l1x, p.l1y + 13, p.l1w, 0, s(0.1, 0.5, t) * (1 - s(2.8, 3.3, t)), 67);
      if (p.l2w) prop('glass', p.l2x, p.l2y + 13, p.l2w, 0, s(1.6, 2.1, t) * out, 67);
      prop('spring', 156, 405 + 8 * v2, 96, 0, s(0, 0.12, t) * (1 - s(1, 1.5, t)), 69 - 24 * v2);
      if (u > 0 && u < 1) for (let j = 0; j < 16; j++) { const q = u - j * 0.012; if (q <= 0) continue; const [a, k] = b ? arc(p.l1x, p.l1y, p.l2x, p.l2y, 142, q) : arc(156, 387, p.l1x, p.l1y, 169, q); glow(a - 36 * o.dir, k - 19, 15, C, 0.5 - j * 0.03); }
      he(); land(156, 403, 0.54); land(p.l1x, p.l1y - 2, 2.04); land(p.l2x, p.l2y, 4.06);
    } else if (i === 1) {
      const a = portal(t), y = 314, doors = p.part === 1 ? [336] : p.part === 2 ? [640] : [336, 640];
      for (const x of doors) { glow(x, y, 137, C, a, 198); oval(x, y, 53 * a, 132 * a, INK); for (let j = 0; j < 3; j++) oval(x, y, (49 + 8 * j) * a, 131 * a, j === 1 ? WHITE : C, a, 2 + j * 0.5, 0.048 * sin(t * 8 + j)); }
      he();
      for (const x of doors) for (let k = 0; k < 38; k++) { const b = TAU * k / 38 + t * 3, u = x + 57 * a * cos(b), w = y + 134 * a * sin(b); if ((x === 640 ? 1 : -1) * cos(b) > 0) glow(u, w, 22, C, a * 0.68); oval(u, w, 2, 3, WHITE, a); }
      if (doors.includes(336)) pop(338, 333, t - 1.38); if (doors.includes(640)) pop(642, 333, t - 2.46);
    } else if (i === 2) {
      const w = pulse(t - 1.74, 0.14), d = t - 1.74, near = 62 / map.k;
      let u = 620 - 150 * pulse(t - 1.15, 0.21) - 90 * w + 98 * pulse(t - 2, 0.24), y = 285 + 32 * cos(4 * t);
      if (Math.hypot(u - p.cx, y - p.cy) < near) { const a = Math.atan2(y - p.cy, u - p.cx || 1); u = p.cx + near * cos(a); y = p.cy + near * sin(a); }   // the proxy never sits on the real pointer
      const here = s(0, 0.3, t) * (1 - s(1.8, 2, t));
      he(); prop('glove', paw[0] + 24 + 41 * w, paw[1] - 22 - 40 * w, 112, -0.28, s(0.1, 0.4, t) * (1 - s(3.2, 3.55, t)));
      star(u, y, 58, here); if (w > 0.1) bolt(paw[0] + 54, paw[1] - 50, u, y, 6, C, w, 3, 0.09, 2); pop(u, y, d); ring(u, y, d);
    } else if (i === 3) {
      const x = trainX(t, p), y = 360 + 3 * sin(x * 0.085), end = trainEnd(p);
      for (let j = 0; j < 22; j++) { const q = fract(t * 1.15 + j / 22); oval(x + 56 - 204 * q, 306 - 166 * q, 6 + 39 * q, 6 + 43 * q, '#abc5e2', 0.36 * (1 - q)); }
      he(); prop('train', x, y, 279); for (let j = 0; j < 4; j++) oval(x - 78 + j * 48 + 9 * cos(x / 18), 398 + 9 * sin(x / 18), 3, 3, '#ffcc65');
      pop(end - 235, 415, t - 5.75, C, 1.2, 44, true); land(end, 420, 6.58);
    } else if (i === 4) {
      for (let j = 0; j < 5; j++) { const xx = 112 + j * 126, a = max(bell(j * 0.24 - 0.27, j * 0.24, 1.46 + j * 0.118, 1.68 + j * 0.118, t), j === 4 && p.bonus ? bell(3.25, 3.4, 3.65, 3.8, t) : 0); glow(xx, 242, 88, C, a * 0.64, 16); prop('glass', xx, 254, 148, 0, a, 67); pop(xx, 243, t - 1.61 - j * 0.12, C, 0.4, 14); }
      he(); land(o.x, 421, 3.19);
    } else if (i === 5) {
      const pull = bell(4.07, 4.98, 5.6, 6.47, t), cast = s(0.56, 1.78, t), up = s(5.04, 6.54, t), pool = p.seatx + 360, x = pool + 9 - 126 * up, off = 1 - s(7.6, 8.4, t), away = s(6.63, 8.51, t);
      oval(pool, FLOOR - 4, 168 * s(0.1, 0.6, t), 23 * s(0.1, 0.6, t), '#0b2740', 0.85 * off); for (let j = 0; j < 4; j++) { const q = fract(t * 0.75 + j / 4); oval(pool + 11, FLOOR - 4, 158 * q, 24 * q, C, (1 - q) * off, 2); }
      he();
      const [px2, py] = paw, rx = px2 + 90 + 94 * cast - 92 * pull, ry = py - 142 - 56 * pull, a = s(0.45, 0.6, t) * off, held = p.prize < 2;
      const ex = mix(rx, x, cast) + (t > 6.55 ? 281 * away : 0), seat = p.seaty - FLOOR, ey = mix(ry + 35, 408 + 7 * sin(t * 6), cast) + (seat * 0.8 - 190) * up - 107 * sin(PI * up) + 53 * away;
      const rod = Array.from({ length: 22 }, (_, j) => arc(px2, py, rx, ry, 48 * pull + 20, j / 21)); line(rod, INK, 10, a); line(rod, '#e5ad58', 5, a); line(rod, '#fff5c0', 1, a);
      line([[rx, ry], [ex, ey]], '#e1f9ff', 1.5, a * (1 - s(6.1, 6.45, t))); oval(ex, ey, 7, 10, '#ff5337', a * (1 - up)); pop(pool, 414, t - 5.14, C, 0.98, 45, true);
      const show = s(4.75, 5.1, t) * (1 - s(8, 8.5, t));
      if (p.prize === 0) prop('goose', ex, ey + 27 + 6 * sin(t * 9), 144, 0.19 * sin(t * 4), show); else if (held) star(ex, ey + 20, 90, show);
      else line([[ex, ey], [ex, ey + 20], [ex - 9, ey + 24], [ex - 14, ey + 14]], '#dfe9f5', 3.5, show);   // an empty hook
    } else if (i === 6) {
      const a = bell(0, 1.91, 10.78, 11.96, t), heat = bell(1.9, 3.22, 9.42, 11.19, t), x = 591;
      prop('tent', 326, 425 - 142 * a, 467, 0, a, 420 * a); glow(x, 375, 230, C, heat * (0.7 + 0.08 * sin(t * 7))); glow(x, 417, 240, C, heat, 40);
      he(); glow(bx, by, 60, C, 0.35 * heat);
      for (let j = 0; j < R(48 * v.quality); j++) { const q = fract(t * 0.56 + rand(j)), u = x + sin(t * 5 + j) * q * 45, w = 411 - 172 * q; glow(u, w, 9, C, heat * (1 - q)); oval(u, w, 2, 2, WHITE, heat * (1 - q)); }
      for (let j = -3; j < 4; j++) { const u = x + 13 * j, h = heat * (91 + sin(t * 12 + j) * 22 - abs(j) * 13); poly([[u - 19, 414], [u + 14 * sin(j + t * 7), 414 - h], [u + 19, 414]], j % 2 ? C : '#ffe796', heat * 0.9); glow(u, 400, 37, C, heat); }
      const fly = bell(4.2, 4.75, 7, 7.9, t); shine(bx + 112 * (1 - fly), by - 15 - 87 * (1 - fly), 10, '#eaff67', fly);
    } else if (i === 7) {
      const w = bell(4.5, 4.96, 5.26, 5.56, t); he();
      if (t > 2.37) { const u = o.x + 218, y = 361 + 3 * sin(o.x * 0.1), a = 1 - s(5.2, 5.5, t); line([paw, [u - 64, y]], '#f7c486', 4, a); prop('chest', u, y, 184, -0.05 * sin(o.x * 0.08), a); shine(u, y - 15, 63, C, w); star(u, y - 94 * w, 84 * w); }
    } else if (i === 8) {
      let lo = 1e9, hi = -1e9; for (let q = 0.9; q <= min(t, 5); q += 0.08) { const X = 455 + 253 * swing(q) + 60; lo = min(lo, X); hi = max(hi, X); }
      const mist = s(0.1, 0.8, t) * (1 - s(5.7, 6.5, t)), hang = s(0, 0.3, t) * (1 - s(6.3, 6.75, t));
      for (let j = 0; j < 110; j++) { const xx = 190 + rand(j) * 600, yy = 60 + rand(j + 15) * 230, wiped = t > 0.9 && xx > lo - 40 && xx < hi + 40 && yy > 90; oval(xx, yy, 30 + 14 * rand(j + 40), 20, '#c7ebff', wiped ? 0.015 * mist : 0.13 * mist); }
      line([[475, p.top], [o.x, o.y - 67]], '#ffd683', 4, hang);
      he(); prop('squeegee', paw[0] + 35, paw[1] - 38, 116, 0.33 * sin(t * 4), hang * (1 - s(5, 5.8, t)));
      for (let j = 0; j < 3; j++) oval(bx + 24 + (j - 1) * 9, by - 3, 6, 9, '#d5ebff', bell(5.5, 5.8, 6.4, 6.75, t) * 0.66);
    } else if (i === 9) {
      const w = bell(1, 2.34, 4.21, 5.26, t), x = 620, y = 253, m = picture('harbour.jpg');
      glow(x, y, 300, C, w * 0.8);
      if (w > 0) { g.save(); g.beginPath(); g.ellipse(x, y, 219 * w, 205 * w, -0.2, 0, TAU); g.clip(); if (m) g.drawImage(m, 216 - 12 * s(2.3, 4.3, t), 12, 869, 489); else box(380, 30, 480, 450, INK); g.restore(); }
      for (let j = 0; j < 3; j++) oval(x, y, (221 + j * 5) * w, (207 + j * 6) * w, j === 1 ? WHITE : C, w, 3);
      prop('goose', x - 78 + 70 * cos(t * 3), y + 65 + 11 * cos(t * 6), 119, 0, w);
      he(); prop('shard', 404, 336, 82, t, s(0, 0.25, t) * (1 - w) * (1 - s(4.6, 5, t))); if (w > 0) bolt(bx, by, 420, 316, 5, C, sin(PI * w), 3, 0.15, 3); pop(417, 318, t - 1.11); pop(617, 263, t - 5.09);
    } else if (i === 10) {
      const rise = s(0, 1, t), ad = s(7.83, 8.52, t), off = 1 - s(8.8, 9.15, t); prop('crane', 385, 422 - 182 * rise, 472, 0, off, 511 * rise);
      for (let j = 0; j < 12; j++) {
        const d = t - 1 - j * 0.45, q = s(0, 0.42, d), x = 580 + 67 * (j % 3), y = 407 - 33 * F(j / 3); if (d < 0) continue;
        let u = mix(508, x, q), w = mix(132, y, q) + 6 * pulse(d - 0.46, 0.048); if (j === 11) u += 16 * (1 - ad); if (j === 5) u += 37 * ad;
        if (q < 1) { line([[u, 96], [u, w - 16]], WHITE, 2); oval(u, w - 18, 6, 6, C, 1, 3); }
        box(u - 33, w - 16, 65, 31, '#164974', off); box(u - 31, w - 14, 61, 27, j % 2 ? '#4fa9b2' : '#698acc', off); box(u - 31, w - 14, 61, 4, '#bcf9ff', off); pop(x, y, d - 0.42, C, 0.34, 13, true);
      }
      he(); const w = s(6.4, 7.1, t); star(649, 241 - 55 * sin(w * PI), 86 * w, off);
    } else if (i === 11) {
      const q = step(0, 2.8, t), h = s(4.78, 5.73, t), fall = 1 - s(2.72, 3.4, t), squash = pulse(t - 3, 0.16), off = 1 - s(6.2, 6.48, t), hat = at(J.horn), S = 1.25, m = picture('parcel.png');
      const x = mix(605 + 137 * sin(t * 3) * (1 - q) ** 1.5, hat[0] + 6, h), y = mix(mix(max(p.top - 60, -386), 380, q * q), hat[1] - 26, h) - 121 * sin(PI * h);
      he();
      if (m) {                                                      // the art is canopy (above y 178) and box (76..204, 178..250)
        g.save(); g.globalAlpha *= off; g.translate(x, y); g.rotate(t < 2.8 ? 0.1 * sin(3 * t) : PI * h);
        if (fall > 0) { g.save(); g.globalAlpha *= fall; g.drawImage(m, 0, 0, 256, 178, -128 * S - 30 * (1 - fall), -36 * S - 178 * S * fall, 256 * S, 178 * S * fall); g.restore(); }
        g.drawImage(m, 76, 178, 128, 72, -52 * S * (1 + 0.1 * squash), (-36 + 14 * squash) * S, 128 * S * (1 + 0.1 * squash), 72 * S * (1 - 0.2 * squash)); g.restore();
      }
      land(606, 415, 2.78);
      const up = s(4.5, 4.96, t); prop(p.bonus ? 'parcel' : 'heart', 586, 310 - 170 * h, (p.bonus ? 60 : 110) * up, 0.14 * sin(t * 3), off); pop(596, 304, t - 4.77, '#ff416b');
    }
    g.restore();
  }
  function forget() { images = {}; tile = null; }

  return { DUR, ZOOM, START, EXTENT, DEFAULTS, body, sheet, plan, track, screenX, screenY, clean, draw, forget };
});
