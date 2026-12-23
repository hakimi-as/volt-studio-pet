'use strict';
/* Stormbound: each form's Charge and Lightning breath. One file, three users:
     brain.js       durations, travel and lift (plain Node, no canvas)
     pet.js         the body: the usual engine frame with pose() applied before it is rasterised
     fx-render.js   the light: draw() on the click-through overlay, from the same clock and pose
   Ported from the V3 motion study (Storm.js). "Scene" units are its 960x540 stage: floor at y 423, body scaled by Z.
   Desktop version: no stage, mine, rain, reflection, zoom or shake. Times are seconds. */
(function (root, make) { const m = make(); if (typeof module === 'object' && module.exports) module.exports = m; else root.Storm = m; })(this, () => {
  const { sin, cos, PI, hypot, abs, round: R, floor: F, min, max, exp, sqrt } = Math, TAU = 2 * PI;
  const clamp = (x) => max(0, min(1, x)), step = (a, b, x) => clamp((x - a) / (b - a)), s = (a, b, x) => { const v = step(a, b, x); return v * v * (3 - 2 * v); };
  const bell = (a, b, d, e, x) => s(a, b, x) * (1 - s(d, e, x)), pulse = (x, w) => exp(-x * x / (w * w)), mix = (a, b, p) => a + (b - a) * p;
  const fract = (x) => x - F(x), rand = (x) => fract(sin(x * 63.238 + 12) * 42524.775);

  // engine form order: Volt, Dash, Striker, Bastion, Ronin, Nox, Tide, Zenith
  const COLORS = ['#35eaff', '#49ff9b', '#448bff', '#ff922c', '#ff1b43', '#ab54ff', '#0df2cd', '#ffc444'], WHITE = '#fffdf2', INK = '#04071c';
  const CUES = [1.64, 1.12, 1.81, 2.03, 1.78, 2.45, 1.79, 2.58];           // release
  const ENDS = [3.9, 3.6, 4.2, 4.6, 3.8, 4.8, 4.4, 5.6];
  const LIFE = [0.66, 0.83, 0.96, 1.1, 0.51, 1.02, 1.25, 1.38], HIT = [0.43, 0.64, 0.48, 0.75, 0.41, 0.94, 0.97, 1.02];
  const HOP = [38, 98, 158, 0, 0, 90, 48, 76], Z = [3.48, 3, 2.82, 3.32, 3.16, 3.12, 3.12, 3.07], AIM = [239, 239, 154, 300, 239, 239, 239, 239];
  const FORMS = ['Volt', 'Dash', 'Striker', 'Bastion', 'Ronin', 'Nox', 'Tide', 'Zenith'];
  const KINDS = ['charge', 'breath', 'full'], HOLD = 0.08, EASE = 0.36, PREP = 0.45, FLOOR = 423, HOME = 221;

  const known = (i, kind) => Number.isInteger(i) && i >= 0 && i < 8 && KINDS.includes(kind);
  const start = (i, kind) => (kind === 'breath' ? CUES[i] - PREP : 0);
  /** Charge stops just before release and eases to neutral; breath takes the last 0.45 s of preparation. */
  const duration = (i, kind) => (kind === 'charge' ? CUES[i] - HOLD + EASE : ENDS[i] - start(i, kind));

  function travel(i, d, wind, kick) {
    const drift = i === 1 ? -70 + 242 * s(-0.87, 0.61, d) - 74 * s(0.72, 1.24, d) : i === 4 ? 74 * s(0.32, 0.46, d) : 0;
    return drift + 18 * wind + 12 * kick - (i === 0 ? 92 : 27) * s(0.02, 0.41, d) + 18 * s(LIFE[i] + 0.28, LIFE[i] + 1.12, d);
  }
  const windAt = (i, d) => bell(-CUES[i] + 0.22, -0.13, -0.04, 0.12, d), kickAt = (d) => pulse(d - 0.115, 0.125);

  /** Everything the body and the light need at one moment. */
  function state(i, kind, age) {
    const cue = CUES[i], life = LIFE[i], peak = cue - HOLD;
    const t = kind === 'charge' ? min(age, peak) : start(i, kind) + age, d = t - cue;
    const w = kind === 'charge' ? 1 - s(0, EASE, age - peak) : kind === 'breath' ? s(0, 0.16, age) : 1;
    const wind = windAt(i, d), kick = kickAt(d), d0 = start(i, kind) - cue;
    return { i, kind, age, t, d, w, life, a: d - HIT[i], z: Z[i],
      pre: w * bell(-cue + 0.12, -0.54, -0.17, 0.06, d), compress: w * pulse(d + cue * 0.58, 0.23), wind: w * wind, kick: w * kick,
      fire: kind === 'charge' ? 0 : bell(-0.095, 0.044, life - 0.12, life + 0.23, d), after: bell(life - 0.02, life + 0.18, life + 0.32, life + 0.8, d),
      rest: s(life + 0.28, life + 1.12, d), blink: pulse(d - life - 0.27, 0.09),
      hop: w * HOP[i] * bell(-0.48, 0.21, life - 0.2, life + 0.43, d),
      dx: w * (travel(i, d, wind, kick) - travel(i, d0, windAt(i, d0), kickAt(d0))) };
  }
  /** Where the feet are relative to the start, in art px: forward (facing) and up. */
  function offset(i, kind, age) { const q = state(i, kind, age); return { forward: q.dx / q.z, up: q.hop / q.z }; }

  function pose(q) {
    const { i, t, w, pre, wind, fire, kick, after, rest, blink, compress, hop } = q;
    return (p) => {
      const coil = compress + after * 0.65, lean = i === 4 ? pre * 0.32 : pre;
      p.hx += R(-4 * lean + 3 * fire); p.hy += R(7 * coil + 3 * fire - 4 * lean);
      p.sy += R(9 * coil - 6 * lean + 3 * fire - 7 * kick); p.sx += R(-7 * lean + 6 * fire - 7 * kick);
      p.X += R(-15 * lean + 9 * fire - 6 * kick + 3 * after); p.Y += R(14 * coil - (i === 4 ? 0 : 14) * lean - 5 * kick + fire * (i === 2 ? -7 : i === 5 ? 9 : 2 * sin(t * 22)));
      p.angle += 0.26 * coil - 0.42 * lean + fire * [0.03, -0.03, -0.15, 0.08, 0.04, 0.21, 0.01, -0.22][i] - 0.17 * kick;
      p.mouth = R((i === 4 ? 2 : 6) * fire + 2 * pre); p.ear -= wind * 0.42;
      if ((i === 0 && (pre > 0.65 || kick > 0.54)) || blink > 0.4 || (i === 4 && wind > 0.2)) p.eye = 'shut';
      if (i === 5 && rest > 0.6 && rest < 1) p.eye = 'big';
      p.ty += R(23 * lean - 13 * coil - 18 * kick + sin(t * 9) * fire * 8); p.tx += R(5 * lean + w * sin(t * 4) * 3 * (1 - rest)); p.sw += R(4 * fire * sin(t * 6));
      p.open += i === 4 ? 0 : 0.72 * pre + 0.85 * fire - 0.17 * coil; p.tilt += 0.25 * pre - 0.31 * kick + 0.14 * fire * sin(13 * t);
      const fly = hop / 150;
      p.legs.forEach((leg, j) => { leg[0] += R((j % 2 ? 1 : -1) * (4 * wind + 7 * fire) + fly * (j % 2 ? 4 : -5)); leg[1] -= R(fly * (j % 2 ? 6 : 13) + (j === 1 ? lean * 8 : 0)); });
    };
  }
  /** One posed engine frame (RGBA). Cosmetic auras rest while a power plays. */
  function body(engine, look, q, gear = look.gear, dye = look.dye) {
    engine.pose = pose(q);
    try { return engine.render(look.form, [...gear.slice(0, 5), 0], dye, 0, F(q.t * 9) % 8); } finally { engine.pose = null; }
  }
  /** Mouth, horn and tail of the last body(), in sheet px. */
  function sockets(p) {
    const at = (X, Y) => [X + 32, Y + 46], m = 4.5 + 0.52 * p.mouth, a = p.angle;
    return { mouth: at(p.X + 8 * cos(a) - m * sin(a), p.Y + 8 * sin(a) + m * cos(a)), horn: at(p.X - 4, p.Y - 13), tail: at(p.tx, p.ty), chest: at(p.sx, p.sy), paw: at(p.sx + 1 + p.legs[1][0], 85 + p.legs[1][1] + (p.lift || 0)) };
  }

  /** Renderers trust nothing that arrives by message. */
  function clean(v) {
    const n = (x, lo, hi) => Number.isFinite(x) && x >= lo && x <= hi;
    return v && typeof v === 'object' && known(v.i, v.kind) && n(v.age, 0, 20) ? v : null;
  }
  function cleanLight(v) {
    const n = (x, lo, hi) => Number.isFinite(x) && x >= lo && x <= hi, l = v?.look;
    return clean(v) && n(v.x, -1e5, 1e5) && n(v.y, -1e5, 1e5) && n(v.px, 0.05, 20) && abs(v.dir) === 1 && n(v.room, 0, 1e5)
      && n(v.quality, 0, 1) && n(v.flash, 0, 1) && l && l.form === v.i && Array.isArray(l.gear) && l.gear.length === 6
      && l.gear.every((g) => Number.isInteger(g) && g >= 0 && g < 9) && Number.isInteger(l.dye) && l.dye >= 0 && l.dye < 8 ? v : null;
  }

  // ------------------------------------------------------------------ light (browser only)
  let g, C, thin = 1, dens = 1, tile = null, textures = {};
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const alpha = (a) => { g.globalAlpha *= clamp(a); };
  function oval(x, y, r, h, col, a = 1, w = 0, ang = 0) {
    if (r <= 0 || h <= 0 || a <= 0) return;
    g.save(); alpha(a); g.beginPath(); g.ellipse(x, y, r, h, ang, 0, TAU);
    if (w > 0) { g.strokeStyle = col; g.lineWidth = max(w, thin); g.stroke(); } else { g.fillStyle = col; g.fill(); }
    g.restore();
  }
  function line(pts, col, w = 1, a = 1, fill = false) {
    if (a <= 0 || w <= 0) return;
    g.save(); alpha(a); g.beginPath(); pts.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y)));
    if (fill) { g.fillStyle = col; g.fill(); } else { g.lineJoin = g.lineCap = 'round'; g.strokeStyle = col; g.lineWidth = max(w, thin); g.stroke(); }
    g.restore();
  }
  const poly = (p, c, a = 1) => line(p, c, 1, a, true);
  function glow(x, y, r, col = C, a = 1, h = r, ang = 0) {
    if (a <= 0.002 || r < 0.01 || h < 0.01) return;
    if (!textures[col]) {
      const d = canvas(192, 192), k = d.getContext('2d'), v = k.createRadialGradient(96, 96, 0, 96, 96, 96);
      [1, 0.67, 0.344, 0.16, 0.062, 0.016, 0].forEach((u, j) => v.addColorStop(j / 6, col + R(255 * u).toString(16).padStart(2, '0')));
      k.fillStyle = v; k.fillRect(0, 0, 192, 192); textures[col] = d;
    }
    g.save(); g.translate(x, y); g.rotate(ang); g.globalCompositeOperation = 'lighter'; alpha(a); g.drawImage(textures[col], -r, -h, r * 2, h * 2); g.restore();
  }
  function shine(x, y, r, col = C, a = 1) { glow(x, y, 4 * r, col, a * 0.65); glow(x, y, r, WHITE, a); glow(x, y, 7 * r, col, a, r * 0.15); glow(x, y, 3 * r, WHITE, a, r * 0.08); oval(x, y, r * 0.25, r * 0.24, WHITE, a); }
  function trench(pts, w, col = C, a = 1) { if (w <= 0 || a <= 0) return; line(pts, col, w * 5, a * 0.08); line(pts, col, w * 2, a * 0.36); line(pts, col, w, a); line(pts, WHITE, w * 0.42, a); }
  function bolt(x, y, u, v, width, col = C, a = 1, seed = 0, jitter = 0.09, forks = 3) {
    if (width <= 0.03 || a <= 0.006) return;
    const dx = u - x, dy = v - y, L = hypot(dx, dy) || 1, n = max(6, F(L / 8)), nx = -dy / L, ny = dx / L, pts = [];
    for (let j = 0; j <= n; j++) {
      const p = j / n, r = (sin(p * 11 + seed) * 0.58 + sin(p * 21 - seed * 0.8) * 0.34 + (rand(seed + F(j / 3)) - 0.5) * 0.71 + (rand(seed + j) - 0.5) * 0.36) * sin(PI * p) ** 0.65 * jitter * L;
      pts.push([x + dx * p + nx * r, y + dy * p + ny * r]);
    }
    for (let j = 0; j < forks; j++) {
      const k = 1 + F(rand(seed + j * 32) * (n - 2)), [xx, yy] = pts[k], f = (0.08 + 0.24 * rand(k + j)) * (j % 2 ? 1 : -1), q = 0.04 + 0.22 * rand(k - j);
      bolt(xx, yy, xx + dx * q - f * dy, yy + dy * q + f * dx, width * (0.14 + rand(k) * 0.16), col, a * 0.84, seed + j + 11, 0.14, 0);
    }
    if (width < 3.1) { trench(pts, width, col, a); return; }
    const left = [], right = [];                                    // a bright channel of varying width
    for (let j = 0; j <= n; j++) {
      const [px, py] = pts[j], r = width * (0.34 + 0.49 * rand(j + seed * 132)) * (0.65 + 0.48 * sin(PI * j / n));
      left.push([px + nx * r, py + ny * r]); right.push([px - nx * r, py - ny * r]);
      if (j % 3 === 0) glow(px, py, r * 5.5, col, 0.38 * a);
      if (j % 6 === 0) glow(px, py, r * 1.7, WHITE, 0.54 * a);
    }
    line(pts, col, width * 2.6, a * 0.14); poly(left.concat(right.reverse()), col, a * 0.88); line(pts, WHITE, width * 0.32, a);
  }
  function pop(x, y, d, col = C, power = 1, count = 62, ground = false) {
    if (d < 0 || d > 1.4) return;
    count = R(count * dens);
    for (let j = 0; j < count; j++) {
      const k = j + 71, b = rand(k) * TAU, life = 0.22 + rand(k * 4) * 0.92;
      if (d > life) continue;
      const v = (85 + rand(k * 11) ** 1.8 * 840) * power, dx = cos(b) * v, dy = ground ? -abs(sin(b) * v) : sin(b) * v, dt = d / (1 + d * 1.9), xx = x + dt * dx, yy = y + dt * dy + 160 * d * d, h = (1 - d / life) ** 0.7;
      if (ground && yy > y) continue;
      line([[xx, yy], [xx + dx * h * 0.036, yy + (dy + 300 * d) * h * 0.036]], j % 3 ? col : WHITE, 1 + rand(j) * 3, h);
      if (j % 3 === 0) glow(xx, yy, 14, col, h);
    }
  }
  function ring(x, y, d, col = C, r = 154, h = 0.84, tilt = 0) {
    if (d < 0 || d > 0.66) return;
    const p = d / 0.66, v = r * (1 - (1 - p) ** 3);
    oval(x, y, v, v * h, col, 0.36 * (1 - p), 11 * (1 - p), tilt); oval(x, y, v * 0.97, v * 0.97 * h, WHITE, 0.85 * (1 - p), 2 * (1 - p), tilt);
  }

  /** v: cleanLight() message. x, y = his feet in canvas px; room = free px ahead of his feet on this display. */
  function draw(ctx, engine, v) {
    const q = state(v.i, v.kind, v.age), { i, t, d, w, a, z, wind, fire, kick, life, hop, pre } = q, k = v.px / z;
    const sheet = body(engine, v.look, q), J = sockets(engine.joints);
    tile ||= canvas(160, 160); tile.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(sheet), 160, 160), 0, 0);
    g = ctx; C = COLORS[i]; dens = v.quality; thin = 0.8 / k;
    const x = HOME + q.dx, y = FLOOR - hop, flash = v.flash, seed = F(t * (flash < 1 ? 6 : 11)) * 71 + 5, shut = v.kind === 'charge' ? 1 - w : 0;
    const at = ([X, Y]) => [x + (X - 80) * z, y + (Y - 133) * z], [mx, my] = at(J.mouth), [hx, hy] = at(J.horn), [tx, ty] = at(J.tail), chest = at(J.chest);
    const X = max(mx + 40, min(742 + 17 * sin(t * 1.75) + 32 * fire, x + v.room / k)), Y = AIM[i] + 19 * cos(t * 3 + i), fit = min(1, (X - mx) / 210);
    const show = (xx, yy, al, lit) => { g.save(); g.imageSmoothingEnabled = false; alpha(al); if (lit) g.globalCompositeOperation = 'lighter'; g.drawImage(tile, xx - 80 * z, yy - 133 * z, 160 * z, 160 * z); g.restore(); };
    g.save();
    g.translate(v.x, v.y); g.scale(v.dir * k, k); g.translate(-x, -y);

    // ---- behind him
    glow(x, 290, 230, C, 0.34 * wind + 0.3 * fire * flash); glow(x, 420, 265, C, 0.42 * wind + 0.5 * fire, 30);
    if (i === 7) for (let j = 0; j < 3; j++) {                      // three pairs of backlit pinions unfold in turn
      const u = w * bell(-1.4 + j * 0.25, -0.95 + j * 0.25, 1.12 + j * 0.1, 1.84, d);
      for (const dir of [-1, 1]) for (let b = 0; b < 11; b++) {
        const r = u * (230 - 8 * b - 15 * j), ang = -1.33 + j * 0.41 + b * 0.042, ex = x + dir * r * cos(ang), ey = y - 123 + r * sin(ang);
        poly([[x, y - 111], [ex - dir * 23, ey + 18], [ex, ey], [ex + dir * 2, ey + 32], [x, y - 94]], b % 2 ? '#ffbf36' : '#fff6ab', 0.5 * u);
        line([[x, y - 111], [ex, ey]], WHITE, 1.5, 0.85 * u); glow(ex, ey, 34, C, u * 0.45);
      }
    }
    if (i === 3) for (let j = 0; j < 29; j++) {                     // loose stone lifts
      const u = w * bell(-1.56 + rand(j) * 0.9, -0.12, 0.26 + rand(j) * 0.43, 1.1, d), X0 = x - 199 + rand(j + 9) * 540 * fit, b = 416 - (68 + rand(j + 6) * 228) * u, h = (3 + rand(j + 31) * 14) * u;
      poly([[X0 - h, b], [X0, b - h], [X0 + h, b - 3], [X0 + h * 0.3, b + h]], '#39213a'); line([[X0 - h, b], [X0, b - h], [X0 + h, b - 3]], C, 2, u);
    }
    if (i === 5) show(x - 66 * w * bell(-2, -1.37, 0.65, 1.5, d), y + 8, 0.22 * w * bell(-2, -1.37, 0.65, 1.5, d));
    if (i === 1 && d > -0.92 && d < 1.32) for (let j = 5; j; j--) show(x - j * 32 * w, y + j * 8 * (hop / 98), (6 - j) * 0.082 * w * bell(-0.92, -0.7, 1.1, 1.32, d), true);
    if (i === 4) for (let j = 0; j < 11; j++) { const u = x + 480 - fract((196 * t - j * 132 + 1452) / 1452) * 760, b = 48 + 91 * t + 34 * sin(j + t * 4) - j * 15; if (b < 410) oval(u, b, 10, 3, '#fe375e', 0.93 * w * (1 - q.rest) * s(0, 0.4, t), 0, j + t * 4); }
    if (i === 6) for (let j = 0; j < 7; j++) { const u = fract(t * 0.76 + j / 7); oval(x, 416, 243 * u, 29 * u, C, (wind + fire) * (1 - u), 2); }
    if (i === 7 || i === 2) {
      const u = w * bell(-1.28, -0.53, 0.75, 1.27, d), xx = i === 7 ? mix(x, X, 0.85) : hx, yy = i === 7 ? 127 : hy;
      for (let j = 0; j < 3; j++) oval(xx, yy, 114 * u, 34 * u, C, 0.84 * u, 2, j * PI / 3 + t);
      if (i === 7) { glow(xx, yy, 240, C, u); oval(xx, yy, 55 * u, 55 * u, INK); oval(xx, yy, 56 * u, 56 * u, WHITE, u, 3); shine(xx - 35 * u, yy - 43 * u, 23, C, u); }
      if (i === 2 && d > -0.55 && d < 0.17) bolt(hx, hy, hx + 84, -70, 10, C, w * pulse(d + 0.16, 0.29), seed, 0.19, 7);
    }
    // the pet window draws the body itself: leave its exact shape clear so he stays in front of all that
    g.save(); g.globalCompositeOperation = 'destination-out'; show(x, y, 1); g.restore();

    // ---- in front: charge travels up the spine and gathers at the jaw
    if (wind > 0.004) {
      const p = s(-CUES[i] + 0.16, -0.47, d), u = mix(tx, hx, p), n = mix(ty, hy, p) - 64 * sin(PI * p);
      const near = s(-0.6, -0.16, d), fx = mix(mix(hx, mx + 18, near), chest[0], shut), fy = mix(mix(hy, my, near), chest[1], shut);
      if (i !== 4 && p < 1) { shine(u, n, 12, C, wind); bolt(tx, ty, u, n, 3, C, wind, seed, 0.15, 2); }
      const N = i === 4 ? 9 : R(55 * dens);
      for (let j = 0; j < N; j++) {
        const f = fract(t * (0.61 + rand(j) * 1.19) + rand(j + 19)), b = j * 2.4 + f * f * 4, r = (1 - f) ** 1.8 * 315 + 9, xx = fx + cos(b) * r, yy = fy + sin(b) * r * 0.8, al = sin(PI * f) * wind;
        line([[xx, yy], [xx + cos(b) * r * 0.105, yy + sin(b) * r * 0.086]], j % 3 ? C : WHITE, 1.7, al); glow(xx, yy, 12, C, al);
      }
      if (i === 4) { glow(hx, hy + 40, 152, C, wind, 4, -0.13); shine(hx + 24, hy + 40, 9, C, wind); }
      else {
        const c = wind ** 1.3, rad = (13 + 24 * c) * (1 + 0.07 * sin(t * 36) * flash) * (1 - 0.6 * shut);
        glow(fx, fy, 149, C, c); oval(fx, fy, rad, rad, C, wind * 0.83);
        for (let j = 0; j < 3; j++) {
          const b = rand(seed + j) * TAU, r = 40 + 78 * rand(seed + j + 8);
          if (i < 3) bolt(fx, fy, fx + r * cos(b), fy + r * sin(b), 3.6, C, c, seed + j, 0.2, 2); else oval(fx, fy, rad * (1.3 + j * 0.48), rad * 0.74, C, wind, 2, j * 2.1 + 3 * t);
        }
        shine(fx, fy, rad * 1.36, C, wind);
      }
    }
    if (v.kind !== 'charge') release();
    g.restore();

    function release() {
      if (d >= 0 && d < life + 0.24) {
        const power = fire * min(1, 0.28 + d * 14), len = s(0, 0.11, d), ex = mix(mx, X, len), ey = mix(my, Y, len), dist = hypot(ex - mx, ey - my), angle = Math.atan2(ey - my, ex - mx);
        glow(mix(mx, X, 0.5), 419, 300 * fit, C, power * 0.45, 26);
        if (i === 0 || i === 2 || i === 3 || i === 7) {
          const thick = [16, 0, 22, 12, 0, 0, 0, 19][i] * (1 + 0.17 * sin(t * 42) * flash) * power;
          glow((ex + mx) / 2, (ey + my) / 2, dist * 0.93, C, power * 0.77, 87, angle);
          for (let j = -1; j <= 1; j++) bolt(mx, my, ex, ey + (i === 3 ? j * 88 * fit : 0), thick * (j === 0 ? 1 : 0.47), C, power, seed + 34 * j, i === 2 ? 0.035 : j === 0 ? 0.069 : 0.195, j === 0 ? 8 : 4);
          if (i === 2) for (let j = 0; j < 4; j++) { const u = fract(t * 2 + j / 4); oval(mix(mx, ex, u), mix(my, ey, u), 14 + u * 14, 24 + u * 87, WHITE, power * sin(u * PI), 4, angle); }
          if (i === 3) {
            for (let c = 0; c < 3; c++) { const xx = mx + (78 + c * 105) * fit, yy = my + (Y - my) * c / 3, r = 53 + c * 13; trench(Array.from({ length: 7 }, (_, j) => [xx + cos(j * PI / 3 + t) * r * 0.4, yy + sin(j * PI / 3 + t) * r]), 4, C, power); }
            for (let j = 0; j < 6; j++) { const u = mx + j * 88 * fit; bolt(u, FLOOR, u + 47 * fit, 416 - 76 * pulse(d - j * 0.09, 0.18), 5, C, power, seed + j, 0.14, 1); }
          }
          if (i === 7 && d > 0.29) { const cx = mix(x, X, 0.85); for (let j = -2; j <= 2; j++) bolt(cx + j * 60 * fit, 60, X, Y, j === 0 ? 22 : 5, C, power, seed + j, 0.06, 3); shine(cx, 115, 61, C, power); }
        }
        if (i === 1) for (let j = 0; j < 3; j++) {                  // three lanes, 241 ms apart
          const b = d - j * 0.241, u = bell(0, 0.06, 0.142, 0.31, b);
          if (u) { const xx = mx - 37 * (2 - j) + 86, yy = my + (j - 1) * 114; bolt(mx, my, xx, yy, 6, C, u, seed, 0.05, 2); bolt(xx, yy, X, Y, 13, C, u, seed + 20, 0.058, 5); ring(X, Y, b - 0.08, C, 109); shine(X, Y, 36, C, u * flash); }
        }
        if (i === 4) {                                              // a fine ray, then the cut 400 ms later
          const u = bell(0, 0.05, 0.12, 0.26, d), b = bell(0.32, 0.4, 0.475, 0.72, d);
          trench([[mx, my], [X, Y], [X + 278 * fit, Y + (Y - my) * 0.7]], 3, C, u); shine(X, Y, 24, C, u);
          glow(X, Y, 525 * fit, C, b, 64, -0.83); poly([[X - 375 * fit, Y + 184], [X + 28, Y - 6], [X + 302 * fit, Y - 250], [X - 17, Y + 4]], C, b); trench([[X - 355 * fit, Y + 172], [X + 287 * fit, Y - 247]], 9, WHITE, b);
        }
        if (i === 5 || i === 6) {
          for (let j = 0; j < 4; j++) {
            const pts = [];
            for (let c = 0; c <= 52; c++) { const u = c / 52, r = sin(u * PI) ** 0.67 * (21 + 43 * u), b = u * 11 + j * PI * 0.5 - 11 * t; pts.push([mix(mx, ex, u) + cos(b) * r * 0.28, mix(my, ey, u) + sin(b) * r]); }
            trench(pts, j % 2 ? 4 : 11, j % 2 ? '#73caff' : C, power * (j % 2 ? 0.86 : 0.72));
          }
          bolt(mx, my, ex, ey, 5, C, power, seed, 0.055, 3);
          if (i === 6) {
            for (let j = 0; j < R(125 * dens); j++) { const u = fract(rand(j) + t * 1.4), b = rand(j + 198) * TAU, r = 16 + 117 * u * u; oval(mix(mx, X, u) + cos(b) * r * 0.5, mix(my, Y, u) + sin(b) * r, max(thin, 1 + j % 5), max(thin, 1 + j % 3), j % 2 ? C : WHITE, power * sin(u * PI), 0, b); }
            for (let j = 0; j < 6; j++) ring(X, Y, d - j * 0.154, C, 208 * fit, 0.44, -0.64);
          }
        }
        shine(mx, my, i === 4 ? 11 : 28, C, power);
        if (i !== 4 && i !== 5) { shine(ex, ey, 47, C, power); pop(ex, ey, fract(d * 3) * 0.4, C, 0.9, 38); }
      }
      if (i === 5) {                                                // an opaque void that snaps shut
        const u = w * bell(-0.96, 0.23, 0.64, 0.97, d), r = 89 * u;
        glow(X, Y, r * 3, C, u);
        for (let j = 0; j < R(160 * dens); j++) { const c = fract(rand(j) + t * 0.73), b = j + 6 * c, o = r * (0.96 + 2.3 * (1 - c) ** 3); oval(X + o * cos(b), Y + o * sin(b) * 0.67, max(3, thin), max(1.3, thin / 2), j % 3 ? C : WHITE, u * c, 0, b); }
        oval(X, Y, r, r, '#020111'); oval(X, Y, r, r, WHITE, u, 2.5);
        for (let c = 0; c < 7; c++) oval(X, Y, r * (1.45 + c * 0.076), r * (0.25 + c * 0.015), c % 2 ? C : WHITE, u * (1 - c * 0.11), 2, -0.28);
        shine(X - r * 0.97, Y + r * 0.25, 23, C, u);
      }
      if (a >= 0) {
        const hit = pulse(a, 0.17) * flash;
        ring(X, Y, a, C, 185); ring(X, Y, a - 0.092, WHITE, 136, 0.94); pop(X, Y, a, C, 1.2, 100); shine(X, Y, 72, C, hit);
        if (i === 5 || i === 7) glow(X, Y, 633 * fit, WHITE, hit, 6);
      }
      pop(x, 417, d - 0.06, C, 0.84, 34, true);
      if (hop || i === 2 || i === 5 || i === 7) pop(x, 419, d - life - 0.35, C, 0.72, 24, true);
      if (i === 0 && d > 1.05) { const p = s(1.05, 1.98, d); shine(mix(mx, mx + 209 * fit, p), mix(my, 415, p) - 372 * p * (1 - p) - 41 * abs(sin(TAU * p)) * p, 12, C, 1 - p); }   // one spark bounces away
    }
  }
  // ------------------------------------------------------------------ natural auras: one short reaction laid over whatever he is doing
  const AURA_FROM = [0.6, 0.6, 0.6, 1, 0.6, 0.6, 1.05, 0.6], AURA_END = 3;     // the clip starts at its trigger, not at the study's lead-in
  function cleanAura(v) {
    const lit = v && v.kind === 'aura' && cleanLight({ ...v, kind: 'breath' });
    return lit && Number.isInteger(v.anim) && v.anim >= 0 && v.anim < 72 && Number.isInteger(v.frame) && v.frame >= 0 && v.frame < 8 ? v : null;
  }
  /** v: cleanAura() message; its overlay stays behind the pet window, so he is always in front. */
  function drawAura(ctx, engine, v) {
    const i = v.i, t = v.age, z = 3.28, k = v.px / z, x = 434, y = FLOOR;
    const p = s(0.67, 2.44, t), e = bell(0.62, 1.17, 2.22, 2.97, t);
    const sheet = engine.render(i, [...v.look.gear.slice(0, 5), 0], v.look.dye, v.anim, v.frame), J = sockets(engine.joints);
    const at = ([X, Y]) => [x + (X - 80) * z, y + (Y - 133) * z];
    g = ctx; C = COLORS[i]; dens = v.quality; thin = 0.8 / k;
    g.save(); g.translate(v.x, v.y); g.scale(v.dir * k, k); g.translate(-x, -y); alpha(0.5 + 0.5 * v.quality);
    if (i === 0) { const [u, h] = at(J.mouth), X = u + 91 * p, Y = h - 118 * sin(PI * p); shine(X, Y, 16, C, e); if (p > 0 && p < 0.54) bolt(u, h, X, Y, 3, C, e, F(t * 6), 0.24, 1); }
    if (i === 1 || i === 5) {
      tile ||= canvas(160, 160); tile.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(sheet), 160, 160), 0, 0);
      g.imageSmoothingEnabled = false;
      for (let j = i === 1 ? 4 : 1; j; j--) {
        const back = i === 1 ? sin(PI * step(0.68, 2.14, t)) * j * 56 : 164 * bell(0.62, 1.38, 1.91, 2.66, t);
        g.save(); alpha(0.38 * e); g.drawImage(tile, x - back - 80 * z, y - 133 * z, 160 * z, 160 * z); g.restore();
      }
      if (i === 1) pop(x + 80, 417, t - 1.44, C, 1.12, 31, true);
    }
    if (i === 2) {
      for (let j = 0; j < 13; j++) oval(x + 57 + cos(j * 4) * 71 + 38 * e, y - 262 + sin(j) * 17, 38, 24, '#526497', e * 0.84);
      if (t > 1.35 && t < 1.61) bolt(x + 76, y - 250, ...at(J.horn), 4, C, 1, 3, 0.12, 2);
    }
    if (i === 3) {
      ring(x, 420, t - 1.01, C, 275, 0.16);
      for (let j = 0; j < 22; j++) { const u = step(1, 1.65 + rand(j) * 0.92, t), xx = x + (j % 2 ? 1 : -1) * (84 + rand(j * 3) * 215 * u), yy = 418 - 4 * u * (1 - u) * (53 + rand(j * 4) * 116), r = rand(j) * 11 * e; poly([[xx - r, yy], [xx, yy - r], [xx + r, yy], [xx, yy + r]], '#995236'); line([[xx - r, yy], [xx, yy - r], [xx + r, yy]], C, 2, e); }
    }
    if (i === 4) { const xx = x + 409 - 366 * p + 34 * sin(12 * p), yy = 95 + 295 * p; oval(xx, yy, 16, 6, C, e, 0, p * 13); line([[xx, yy], [xx + 22 * cos(13 * p), yy + 22 * sin(13 * p)]], '#ffbcae', 1.5, e); }
    if (i === 6) for (let j = 0; j < 7; j++) {
      const d = t - 1.07 - j * 0.066, u = step(0, 0.76, d), [a, b] = at(J.tail), X = x - 285 + j * 33;
      oval(mix(a, X, u), mix(b, 421, u) - 4 * (56 + j * 8) * u * (1 - u), 6, 8, C, s(0, 0.1, d) * (1 - u)); ring(X, 421, d - 0.76, C, 64, 0.2);
    }
    if (i === 7) for (let j = 0; j < 3; j++) { const u = bell(0.68 + j * 0.18, 1.26 + j * 0.18, 2.16, 2.86, t); oval(x, y - 175, u * 239, u * 70, C, u, 3, (j - 1) * 1.07 * (1 - s(1.3, 2.39, t)) - 0.29); shine(x + 226 * u, y - 204, 14, C, u); }
    g.restore();
  }
  /** The same brushes for another scene (stunts, games). */
  function kit(ctx, color, density, hairline) { g = ctx; C = color; dens = density; thin = hairline; return { oval, line, poly, glow, shine, trench, bolt, pop, ring }; }
  /** Forget textures between powers. */
  function forget() { textures = {}; tile = null; }

  return { math: { clamp, s, step, bell, pulse, mix, fract, rand }, kit, FORMS, COLORS, CUES, ENDS, HIT, duration, state, offset, body, sockets, clean, cleanLight, draw, forget, AURA_FROM, AURA_END, cleanAura, drawAura };
});
