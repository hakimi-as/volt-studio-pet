'use strict';
/* Lanternwatch scene renderer, extracted from the prototype's paint.js. A classic script for the
   theatre and overlay windows (window.LanternRender) and a CommonJS module for tests.

   It draws a validated snapshot from simulation.snapshot() in 640x360 scene pixels. Three views:
     theatre  the whole scene, dragons included (the desktop pets are hidden meanwhile)
     strip    a desktop battle along the taskbar: no dragons, the real pet windows stand in the scene
     island   the pocket realm at home: backdrop, weather, lantern, souvenirs, the realm's guardian
   Battles are Volt Cataclysm's renderer (combat.js): full effects in the focused theatre, its simpler
   path on the desktop strip. Scenery, bosses and guardians come from the pre-pixelated PNGs in
   assets/lanternwatch. The caller sets a whole-number scale, so every art pixel stays square and crisp. */
(function (root) {
  const REALM_FLOOR = [320, 331, 318, 324];
  const COLD = ['#66f7ff', '#ffce78', '#5bffc2', '#ffba53'], HOT = ['#ff48bb', '#ff4d61', '#beff51', '#ff652f'];
  const SKY = ['#372674', '#912f52', '#064033', '#771e33'];
  const BOSS = ['VECTOR TALON', 'LORD AKAGANE', 'THE OLD ROOT', 'VHAROS'];
  const ACTIONS_OK = /^[a-z_]{2,20}$/;
  const ISLAND = { w: 360, h: 150, rows: 142 };               // pocket realm, scene px; floor line at y 142
  const STRIP = { top: 252, below: 8 };                       // battle strip: rows floor-252 .. floor+8

  // ------------------------------------------------------------------ validation (trust boundary)
  const num = (v, lo, hi, d = 0) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
  const int = (v, lo, hi, d = 0) => (Number.isInteger(v) && v >= lo && v <= hi ? v : d);
  const FX = ['hit', 'basic', 'ally', 'breach', 'break', 'save'], SOURCES = ['', 'arc', 'team', 'counter', 'ult', 'ally'];
  const T = (v) => num(v, -1e9, 1e9, -20);                    // a moment on the encounter clock
  function sanitize(s) {
    if (!s || typeof s !== 'object') return null;
    const mode = ['home', 'raid', 'won', 'retreat'].includes(s.mode) ? s.mode : 'home';
    const fx = Array.isArray(s.fx) ? s.fx.slice(-60).filter((f) => f && FX.includes(f.type)).map((f) => ({
      type: f.type, t: T(f.t), x: num(f.x, -200, 900, 465), y: num(f.y, -200, 600, 189), n: int(f.n, 0, 999), weight: int(f.weight, 0, 3),
      source: SOURCES.includes(f.source) ? f.source : '', chain: int(f.chain, 0, 999), j: int(f.j, 0, 3), blocked: f.blocked === true, d: num(f.d, 0, 5, 2.1) })) : [];
    const enemies = Array.isArray(s.enemies) ? s.enemies.slice(0, 12).map((e) => ({ x: num(e && e.x, -100, 800), y: num(e && e.y, -100, 500),
      hp: num(e && e.hp, -99, 99, 5), age: num(e && e.age, 0, 1e6), seed: int(e && e.seed, 0, 99) })) : [];
    return {
      time: num(s.time, 0, 1e9), rt: num(s.rt, 0, 1e6), age: num(s.age, 0, 1e9), zone: int(s.zone, 0, 3), form: int(s.form, 0, 7),
      friend: s.friend === true, mode, pause: s.pause === true, reduce: s.reduce === true,
      peek: s.peek && Number.isInteger(s.peek.e) ? { e: int(s.peek.e, 0, 7), t: num(s.peek.t, 0, 1e9) } : null,
      hero: num(s.hero, -100, 800, 200), face: s.face === -1 ? -1 : 1, alt: num(s.alt, -400, 400),
      action: typeof s.action === 'string' && ACTIONS_OK.test(s.action) ? s.action : 'idle', pulse: num(s.pulse, 0, 1e9),
      fx, codex: Array.isArray(s.codex) ? [0, 1, 2, 3].filter((z) => s.codex.includes(z)) : [],
      cool: [0, 1, 2, 3].map((i) => num(Array.isArray(s.cool) ? s.cool[i] : 0, 0, 60)), news: typeof s.news === 'string' ? s.news.slice(0, 60) : '',
      hp: num(s.hp, 0, 999), max: num(s.max, 1, 999, 150), core: num(s.core, 0, 100), charges: num(s.charges, 0, 100), enemies, counter: int(s.counter, 0, 9999),
      guard: T(s.guard), ultUntil: T(s.ultUntil), impact: T(s.impact), wasGuarded: s.wasGuarded === true, assault: num(s.assault, 0, 1e6), after: num(s.after, 0, 1e6),
      ward: T(s.ward), reflect: T(s.reflect), beacon: T(s.beacon), stagger: T(s.stagger), cut: T(s.cut), arc: T(s.arc), lastDmg: T(s.lastDmg),
      force: int(s.force, 0, 3), chain: int(s.chain, 0, 999), stop: num(s.stop, 0, 0.2), demo: int(s.demo, 0, 5), wseed: int(s.wseed, 0, 1e6),
    };
  }

  /** Snapshot time for a frame drawn `elapsed` s after it arrived: one clock, held during pause and hit-stop. */
  function clockAt(s, elapsed, cap) {
    if (!s || s.pause) return s;
    return { ...s, time: s.time + Math.max(0, Math.min(cap, elapsed) - (s.stop || 0)) };
  }

  /**
   * images: { realms: [4 images 640x360], sheet: combat sheet image } ; sheet rects in opts.sheet (combat.json)
   * sprite(role, action, frame, opts) -> canvas 160x160 or null; role 'hero' | 'friend' (theatre only)
   * actionFps(action) -> fps (for frame timing)
   * combat: the battleRenderer factory, world: encounter data (realms, finishers), engine: VoltEngine (form names)
   */
  function create(images, { sprite = () => null, actionFps = () => 8, combat = null, world = null, engine = null, sheet = null } = {}) {
    let c = null;
    const battles = new WeakMap();                              // one battle renderer per 2D context
    let cur = null;                                             // the snapshot being drawn (sprite routing)
    function combatFor(ctx) {
      if (!combat || !world || !engine || !sheet || !images.sheet) return null;
      let b = battles.get(ctx);
      if (!b) {
        const role = (form, action, f) => sprite(form === cur.form ? 'hero' : 'friend', action, f, { ult: cur.time - cur.cut >= 0 && cur.time - cur.cut < 2.78 });
        b = combat({ c: ctx, Engine: engine, W: world, realms: images.realms, rivals: images.sheet, allies: images.sheet, attacks: images.sheet, sheet,
          sprite: role, box, line, shape, circle, star, glow, words, small, bolt });
        battles.set(ctx, b);
      }
      return b;
    }
    const { PI, cos, sin, round: R, min, max, floor } = Math, T = PI * 2;
    const bound = (q, a = 0, b = 1) => min(b, max(q, a)), smooth = (q) => q * q * (3 - 2 * q);
    const box = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(R(x), R(y), R(w), R(h)); };
    function line(x, y, u, v, col, w = 1) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(R(x), R(y)); c.lineTo(R(u), R(v)); c.stroke(); }
    function shape(col, ...a) { c.fillStyle = col; c.beginPath(); c.moveTo(R(a[0]), R(a[1])); for (let i = 2; i < a.length; i += 2) c.lineTo(R(a[i]), R(a[i + 1])); c.closePath(); c.fill(); }
    function circle(x, y, r, col, w = 0, h = r) { if (r <= 0 || h <= 0) return; c.beginPath(); c.ellipse(R(x), R(y), r, h, 0, 0, T); if (w) { c.strokeStyle = col; c.lineWidth = w; c.stroke(); } else { c.fillStyle = col; c.fill(); } }
    function star(x, y, r, col) { box(x - r, y, 2 * r + 1, 1, col); box(x, y - r, 1, 2 * r + 1, col); if (r >= 4) box(x - 1, y - 1, 3, 3, '#ffffff'); }
    function glow(x, y, r, col, a = 0.55) {
      const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, col + '00');
      c.save(); c.globalAlpha *= a; c.globalCompositeOperation = 'screen'; box(x - r, y - r, 2 * r, 2 * r, g); c.restore();
    }
    function words(t, x, y, col = '#ffffff', size = 11, align = 'left') {
      c.save(); c.font = 'bold ' + size + 'px monospace'; c.textAlign = align; c.fillStyle = '#110e24'; c.fillText(t, R(x) + 1, R(y) + 1); c.fillStyle = col; c.fillText(t, R(x), R(y)); c.restore();
    }
    function bolt(x, y, u, v, col, w = 2, seed = 0) {
      let px = x, py = y;
      for (let j = 1; j <= 14; j++) {
        let nx = x + (u - x) * j / 14, ny = y + (v - y) * j / 14;
        if (j < 14) { ny += sin(j * 7.67 + seed) * 11; nx += cos(j * 12.97 + seed) * 6; }
        line(px, py, nx, ny, col + '60', w * 4); line(px, py, nx, ny, col, w * 2); line(px, py, nx, ny, '#ffffff', w * 0.9); px = nx; py = ny;
      }
    }
    /** The procedural small units: scouts (friend=false) and the four guardians Pip, Kiko, Momo, Luma. */
    function small(x, y, kind, friend, t, col) {
      c.save(); c.translate(R(x), R(y)); if (!friend) c.scale(-1, 1);
      const ink = '#110e2a', light = friend ? '#faffea' : '#ffe2bd', high = friend ? '#84fdfb' : '#ff5478', dark = friend ? '#245c8b' : '#6e245a', d = R(4 * sin(t * 8));
      if (kind === 0) {
        for (const i of [-1, 1]) { shape(ink, 7, 0, -20, i * (13 + d), -16, i * 3, -22, i * 2, -4, 0); shape(col, 1, 0, -17, i * (10 + d), -8, i * 2); }
        box(-12, -4, 18, 9, ink); box(-7, -6, 11, 12, dark); box(-6, -4, 14, 6, high); box(-3, -3, 10, 5, ink); box(1, -2, 6, 2, light); box(-17, -1, 7, 2, col);
      } else if (kind === 1) {
        shape(ink, -12, -16, -2, -9, 6, -9, 12, -15, 10, 3, 3, 11, -7, 7);
        shape(light, -10, -13, -2, -6, 6, -7, 10, -11, 8, 1, 2, 8, -6, 5);
        box(-6, -1, 5, 3, ink); box(5, -1, 4, 3, ink); box(1, -7, 3, 5, col); box(-2, 4, 7, 2, dark);
        if (friend) { line(-7, 7, -17, 12 + d, col, 3); line(6, 9, 22, -7 + d, '#ffffff', 2); line(4, 6, 10, 11, '#ffb249', 3); }
      } else if (kind === 2) {
        for (const i of [-1, 1]) { line(i * 3, -4, i * 11, -14 + d, ink, 4); box(i * 9 - 3, -16 + d, 7, 5, col); line(i * 5, 5, i * 12, 9 + i * d, ink, 3); }
        box(-10, -7, 20, 15, ink); box(-7, -9, 14, 18, ink); box(-8, -6, 16, 10, dark); box(-6, -7, 14, 4, col); box(-5, 0, 4, 3, light); box(4, 0, 4, 3, light);
        if (friend) { box(-2, -18, 4, 10, light); box(-5, -15, 10, 4, light); }
      } else {
        for (const i of [-1, 1]) { shape(ink, i * 5, 1, i * 18, -11 - d, i * 15, 6, i * 9, 4); shape(col, i * 6, 0, i * 15, -7 - d, i * 12, 2); }
        shape(ink, 0, -17, 10, -1, 0, 13, -10, -1); shape(col, 0, -12, 7, -1, 0, 10, -7, -1); shape(light, 0, -6, 3, -1, 0, 5, -3, -1);
      }
      c.restore();
    }
    function weather(z, s, m, x0, x1, y0, y1, count) {
      const cold = COLD[z], fl = REALM_FLOOR[z], span = x1 - x0 + 20, tall = y1 - y0;
      for (let j = 0; j < count; j++) {
        const a = j * 35.64 + s.wseed, k = ((j * 191 + m * [92, 24, 14, 47][z]) % tall);
        const x = x0 - 10 + ((j * 179 + sin(a + m) * 9 + span + m * [50, 32, 6, 13][z]) % span), y = z > 1 ? y1 - k : y0 + k;
        if (z === 0) { line(x, y, x - 3, y + 8, '#9eeaff77'); if (j % 7 === 0 && fl + 3 + j % 12 < y1) box(x, fl + 3 + j % 12, 7, 1, cold); }
        if (z === 1) shape(j % 3 ? '#fff2d5' : '#fd889e', x, y, x + 3, y - 3, x + 6, y + sin(a + m) * 2, x + 2, y + 2);
        if (z >= 2) { const col = z === 2 ? '#dcff7b' : '#ff9e40'; glow(x, y, 7, col, 0.6); box(x, y, 2, 2, col); }
      }
    }
    function lantern(lx, floorY, cold) {
      const ly = floorY - 50;
      circle(lx, floorY, 35, '#120f3277', 0, 5); box(lx - 3, ly + 10, 6, 40, '#20152e');
      box(lx - 12, floorY - 5, 24, 6, '#17142b'); box(lx - 7, floorY - 9, 14, 4, '#37305a');
      glow(lx, ly, 49, cold, 0.74); shape('#160f23', lx - 17, ly - 14, lx, ly - 27, lx + 17, ly - 14, lx + 12, ly - 12, lx + 10, ly + 14, lx - 10, ly + 14, lx - 12, ly - 12);
      box(lx - 9, ly - 11, 18, 20, cold); box(lx - 6, ly - 9, 12, 17, '#edffff'); star(lx, ly, 5, '#ffdc61'); box(lx - 13, ly + 11, 26, 3, '#ef9659'); box(lx - 11, ly - 16, 22, 2, '#ffdf78');
      return ly;
    }
    /** Home souvenirs by the lantern, one per realm defended (display only). */
    function souvenirs(lx, floorY, codex, m) {
      const at = (i) => lx + 22 + i * 13;
      if (codex.includes(0)) { const x = at(0); box(x, floorY - 26, 1, 26, '#cfd6ff'); shape('#66f7ff', x, floorY - 26, x + 8 * cos(m), floorY - 23, x, floorY - 20); }   // prism vane
      if (codex.includes(1)) { const x = at(1); box(x - 1, floorY - 22, 3, 2, '#8d6a3a'); for (let i = 0; i < 3; i++) box(x - 3 + i * 3, floorY - 20, 1, 6 + i, '#ffce78'); }   // chime
      if (codex.includes(2)) { const x = at(2); box(x - 2, floorY - 6, 5, 6, '#7a4a22'); box(x - 3, floorY - 8, 7, 3, '#5a3418'); box(x, floorY - 12, 1, 4, '#5bffc2'); box(x + 1, floorY - 13, 2, 1, '#5bffc2'); }   // acorn sprout
      if (codex.includes(3)) { const x = at(3); circle(x, floorY - 8, 5, '#1b1020'); circle(x, floorY - 8, 5, '#ffba53', 1); box(x - 1, floorY - 3, 3, 3, '#3a2a44'); }   // eclipse lens
    }
    function stepMask(w, h, stepPx = 6) {                       // a diorama outline with stepped pixel corners
      c.beginPath();
      const s = stepPx;
      c.moveTo(3 * s, 0); c.lineTo(w - 3 * s, 0); c.lineTo(w - 3 * s, s); c.lineTo(w - 2 * s, s); c.lineTo(w - 2 * s, 2 * s); c.lineTo(w - s, 2 * s); c.lineTo(w - s, 3 * s); c.lineTo(w, 3 * s);
      c.lineTo(w, h); c.lineTo(0, h); c.lineTo(0, 3 * s); c.lineTo(s, 3 * s); c.lineTo(s, 2 * s); c.lineTo(2 * s, 2 * s); c.lineTo(2 * s, s); c.lineTo(3 * s, s); c.closePath();
    }

    /** Theatre & strip share this; island draws its own small scene. */
    function scene(s, view, k) {
      const z = s.zone, floorY = REALM_FLOOR[z], t = s.time, m = s.reduce ? 0 : t, cold = COLD[z];
      const theatre = view === 'theatre', top = theatre ? 0 : floorY - STRIP.top;
      if (s.mode !== 'home') {
        const fight = combatFor(c);
        if (!fight) return { floorY, top };
        if (theatre) fight(s, 0, { low: s.reduce, actors: true });
        else { c.save(); c.translate(0, top); stepMask(640, STRIP.top + STRIP.below); c.clip(); c.translate(0, -top); fight(s, 0, { low: true, actors: false, hudY: top }); c.restore(); }
        return { heroX: 160, heroY: floorY, floorY, top };
      }
      const fighting = false, won = false, home = true, ult = false;
      if (images.realms[z]) {
        if (theatre) c.drawImage(images.realms[z], 0, 0);
        else { c.save(); c.translate(0, top); stepMask(640, STRIP.top + STRIP.below); c.clip(); c.drawImage(images.realms[z], 0, -top); c.restore(); }
      }
      if (home && s.pulse && t - s.pulse < 1) box(0, 0, 640, 360, SKY[z] + R(158 * (1 - (t - s.pulse))).toString(16).padStart(2, '0'));
      weather(z, s, m, 0, 640, theatre ? 0 : top, theatre ? 355 : floorY + STRIP.below, s.reduce ? 9 : theatre ? 66 : 40);
      lantern(55, floorY, cold);
      souvenirs(55, floorY, s.codex, m);
      if (home && !s.peek) small(92, floorY - 30 + R(6 * sin(m * 3)), z, true, m, cold);
      const heroX = s.hero, heroY = floorY - (s.alt || 0);
      if (theatre) dragons(s, heroX, heroY, floorY, fighting, won, home, t, k);
      if (s.news && !s.peek) {
        const width = 16 + s.news.length * 7, cy = theatre ? 30 : top + 30;
        box(320 - width / 2, cy - 14, width, 23, '#0c0b21dc'); words(s.news, 320, cy + 1, '#faffff', 11, 'center');
      }
      return { heroX, heroY, floorY, top };
    }

    function dragons(s, heroX, heroY, floorY, fighting, won, home, t, k) {
      // whole device pixels per dragon pixel at any canvas scale k: hero ~1.5 scene px, friend ~0.6
      const hs = Math.max(1, Math.round(1.5 * k)) / k, fs = Math.max(1, Math.round(0.64 * k)) / k;
      if (s.friend) {
        const action = fighting ? 'hover' : won ? 'happy' : s.action === 'sleep' ? 'sleep' : 'sit';
        const f = floor(t * actionFps(action)) % 8, img = sprite('friend', action, f, {});
        const x = home ? 112 : 247, y = floorY - (fighting ? 78 : 0);
        if (img) c.drawImage(img, R(x - 80 * fs), R(y - 133 * fs), 160 * fs, 160 * fs);
      }
      const ult = s.mode === 'raid' && s.ultUntil > t;
      let act = s.action;
      if (s.reduce && home) { heroX = 203; heroY = floorY; act = 'idle'; }
      const fr = floor(t * actionFps(act)) % 8;
      if (home && s.peek) {
        const a = t - s.peek.t, e = s.peek.e, p = s.reduce ? 1 : smooth(bound(min(a / 0.78, (4.1 - a) / 0.8)));
        const edge = [0, 0, 1, 2, 2, 2, 3, 0][e], along = [178, 81, 320, 81, 178, 286, 320, 286][e];
        const action = a < 1.2 ? 'curious' : a < 1.8 ? 'blink' : a < 2.6 ? 'look_back' : 'happy';
        const tile = sprite('hero', action, floor(a * 8) % 8, { ult });
        c.save();
        if (edge === 0 || edge === 2) { c.translate(edge === 0 ? 0 : 640, along); c.scale(edge === 0 ? 1 : -1, 1); if (e === 1 || e === 3) c.rotate(0.38); if (e === 7 || e === 5) c.rotate(-0.38); }
        else { c.translate(along, edge === 1 ? 0 : 360); if (edge === 1) c.scale(1, -1); c.rotate(-0.07); }
        const side = edge === 0 || edge === 2, dx = side ? -295 + R(117 * p) : -160, dy = side ? -186 : 6 - R(218 * p);
        if (tile) c.drawImage(tile, dx, dy, 320, 320);
        if (p > 0.75) for (const i of [-1, 1]) {
          const xx = side ? 3 : 20 + i * 29, yy = side ? i * 28 : -7;
          box(xx - 6, yy - 6, 14, 15, '#151129'); box(xx - 5, yy - 5, 11, 12, '#5648a3'); for (let j = -1; j <= 1; j++) box(xx + 3 + j * 4, yy + 3, 3, 5, '#fff3cf');
        }
        c.restore();
        return;
      }
      if (!s.alt || !home) circle(heroX, floorY + 1, 51, '#0b072657', 0, 6);
      const tile = sprite('hero', act, fr, { ult });
      c.save(); c.translate(R(heroX), R(heroY)); c.scale(home ? s.face : 1, 1);
      if (tile) c.drawImage(tile, -80 * hs, -133 * hs, 160 * hs, 160 * hs);
      c.restore();
    }

    /** Pocket realm diorama in island-local px (360 x 150); par: parallax shift in scene px. */
    function island(s, par = 0) {
      const z = s.zone, fl = REALM_FLOOR[z], t = s.time, m = s.reduce ? 0 : t, cold = COLD[z], W = ISLAND.w, H = ISLAND.h, F = ISLAND.rows;
      c.save(); stepMask(W, H); c.clip();
      const sx = R(140 + bound(par, -40, 40)), sy = fl - F;
      if (images.realms[z]) c.drawImage(images.realms[z], sx, sy, W, H, 0, 0, W, H);
      c.save(); c.translate(-sx * 0.6, -sy); weather(z, s, m * 0.8, sx * 0.6, sx * 0.6 + W, sy, sy + H, s.reduce ? 4 : 18); c.restore();
      c.restore();
      c.strokeStyle = '#0b0a22'; c.lineWidth = 2; stepMask(W, H); c.stroke();
      lantern(34, F, cold);
      souvenirs(34, F, s.codex, m);
      small(76, F - 34 + R(4 * sin(m * 3)), z, true, m, cold);
    }

    return {
      /** view: 'theatre' | 'strip' | 'island'. ctx transform is the caller's (whole-number scale). */
      draw(ctx2d, raw, view = 'theatre', opts = {}) {
        const s = sanitize(raw);
        if (!s) return null;
        c = ctx2d; cur = s; c.save(); c.imageSmoothingEnabled = false;
        let out;
        const k = Number.isInteger(opts.k) && opts.k > 0 ? opts.k : 2;
        try { out = view === 'island' ? (island(s, opts.parallax || 0), { island: ISLAND }) : scene(s, view, k); } finally { c.restore(); }
        return out;
      },
    };
  }

  const api = { create, sanitize, clockAt, REALM_FLOOR, ISLAND, STRIP, COLD, HOT, BOSS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LanternRender = api;
})(typeof self !== 'undefined' ? self : this);
