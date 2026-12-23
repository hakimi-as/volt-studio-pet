'use strict';
/* global VoltEngine, LanternPalette, Storm, Stunts */
// Draws Volt with the supplied engine. Main decides what to show; this only renders and hit-tests.

const S = 160;
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const tile = document.createElement('canvas');
tile.width = tile.height = S;
const tctx = tile.getContext('2d');
const actionIndex = Object.fromEntries(VoltEngine.animations.map((a, i) => [a.name, i]));

let zoom = 2, look = null, cur = { action: 'idle', frame: 0, flip: false }, img = null, pose = null, tint = null, storm = null, stunt = null;
let cache = new Map();            // current look only: 'action|frame|tint' -> ImageData (recent ones)
let clickThrough = false, pressed = false, over = false, mouse = null;
let rendered = 0;

function frameData(action, f) {
  const k = `${action}|${f}|${tint ? tint.from + '>' + tint.to + '@' + tint.mix : ''}`;
  let data = cache.get(k);
  if (data) { cache.delete(k); cache.set(k, data); return data; }
  const ai = actionIndex[action];
  let px = VoltEngine.render(look.form, look.gear, look.dye, ai, f);
  if (tint) {                                   // Lanternwatch living colour: scales only, outfit untouched
    const zero = [0, 0, 0, 0, 0, 0];
    px = LanternPalette.tintFrame(px, VoltEngine.render(look.form, zero, look.dye, ai, f), VoltEngine.render(look.form, zero, 0, ai, f), look.form, tint.to, tint.mix, tint.from);
  }
  data = new ImageData(new Uint8ClampedArray(px), S, S);
  rendered++;
  cache.set(k, data);
  if (cache.size > 120) cache.delete(cache.keys().next().value);    // keep recent frames only
  return data;
}

/** A power's frame: the live outfit and tint on the posed body. Never cached: every tick differs. */
function powerFrame() {
  const zero = [0, 0, 0, 0, 0, 0], q = storm && Storm.state(storm.i, storm.kind, storm.age);
  const paint = storm ? (gear, dye) => Storm.body(VoltEngine, look, q, gear, dye) : (gear, dye) => Stunts.sheet(VoltEngine, look, stunt.i, stunt.t, actionIndex[cur.action], cur.frame, gear, dye);
  let px = paint();
  if (tint) px = LanternPalette.tintFrame(px, paint(zero), paint(zero, 0), look.form, tint.to, tint.mix, tint.from);
  rendered++;
  return new ImageData(new Uint8ClampedArray(px), S, S);
}

/** Peek / battle pose from main, validated: anchor inside a sane range, mirror is +-1, small tilt. */
function cleanPose(p) {
  if (!p || typeof p !== 'object') return null;
  const num = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
  if (!num(p.ax, -400, 560) || !num(p.ay, -400, 560) || !num(p.rot, -3.2, 3.2) || Math.abs(p.fx) !== 1 || Math.abs(p.fy) !== 1) return null;
  return { ax: p.ax, ay: p.ay, rot: p.rot, fx: p.fx, fy: p.fy, hidden: p.hidden === true,
    cut: Array.isArray(p.cut) && p.cut.length === 2 && p.cut.every((v) => num(v, -1e5, 1e5)) ? p.cut : null };
}
/** Window art px -> sheet px through the current pose (the click mask follows the drawing exactly). */
function toSheet(wx, wy) {
  const p = pose || { ax: 80, ay: 133, rot: 0, fx: cur.flip ? -1 : 1, fy: 1 };
  const dx = wx - p.ax, dy = wy - p.ay, c = Math.cos(-p.rot), s = Math.sin(-p.rot);
  return [Math.floor((dx * c - dy * s) * p.fx + 80), Math.floor((dx * s + dy * c) * p.fy + 133)];
}

function resize() {
  canvas.width = canvas.height = Math.round(S * zoom);            // device pixels per art pixel (nearest neighbour)
  const css = (S * zoom) / window.devicePixelRatio + 'px';
  canvas.style.width = canvas.style.height = css;
  draw();
}

function draw() {
  if (!look || actionIndex[cur.action] === undefined) return;
  img = null;
  if (storm || stunt) try { img = powerFrame(); } catch (e) { console.error('power frame', e); }
  img ||= frameData(cur.action, cur.frame);                       // fallback: the original strip
  tctx.putImageData(img, 0, 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;                              // nearest neighbour
  if (pose?.hidden) { if (mouse) hitTest(mouse.x, mouse.y); return; }
  if (pose) {                                                     // peek: crop is the window edge, tilt about the feet
    ctx.setTransform(zoom, 0, 0, zoom, 0, 0);
    if (pose.cut) { ctx.save(); ctx.beginPath(); ctx.rect(pose.cut[0], -S, pose.cut[1] - pose.cut[0], 3 * S); ctx.clip(); }   // half through a portal
    ctx.translate(pose.ax, pose.ay); ctx.rotate(pose.rot); ctx.scale(pose.fx, pose.fy);
    ctx.drawImage(tile, -80, -133, S, S);
    if (pose.cut) ctx.restore();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  } else {
    if (cur.flip) { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }   // mirror the whole frame
    ctx.drawImage(tile, 0, 0, S * zoom, S * zoom);
  }
  drawEffects();
  if (cur.thought && !pose) drawBubble(cur.thought, cur.headY ?? 30);
  if (mouse) hitTest(mouse.x, mouse.y);
}

function alphaAt(cssX, cssY) {
  if (!img || pose?.hidden) return 0;
  if (pose?.cut) { const wx = (cssX * window.devicePixelRatio) / zoom; if (wx < pose.cut[0] || wx > pose.cut[1]) return 0; }
  const [x, y] = toSheet((cssX * window.devicePixelRatio) / zoom, (cssY * window.devicePixelRatio) / zoom);
  if (x < 0 || y < 0 || x >= S || y >= S) return 0;
  return img.data[(y * S + x) * 4 + 3];
}

function hitTest(x, y) {
  const now = alphaAt(x, y) > 0;
  if (now !== over && !clickThrough) { over = now; window.volt.hit(over || pressed); }
}

window.addEventListener('mousemove', (e) => { mouse = { x: e.clientX, y: e.clientY }; hitTest(e.clientX, e.clientY); });
window.addEventListener('mouseleave', () => { mouse = null; if (over && !pressed) { over = false; window.volt.hit(false); } });
canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || !over) return;
  pressed = true;
  canvas.setPointerCapture(e.pointerId);                          // release arrives even off the window
  window.volt.press();
});
canvas.addEventListener('pointerup', (e) => {
  if (e.button !== 0 || !pressed) return;
  pressed = false;
  window.volt.release();
});
window.addEventListener('contextmenu', (e) => { e.preventDefault(); if (over) window.volt.menu(); });
matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`).addEventListener?.('change', resize);

window.volt.on('init', (d) => { zoom = d.zoom; look = d.look; resize(); });
window.volt.on('zoom', (d) => { zoom = d.zoom; resize(); });
window.volt.on('look', (l) => { look = l; cache = new Map(); draw(); });
window.volt.on('frame', (f) => {
  cur = f;
  pose = cleanPose(f.pose);
  storm = look && f.storm?.i === look.form ? Storm.clean(f.storm) : null;
  stunt = look && f.stunt && Number.isInteger(f.stunt.i) && Number.isFinite(f.stunt.t) ? f.stunt : null;
  const t = typeof LanternPalette !== 'undefined' ? LanternPalette.cleanTint(f.tint) : null;
  if ((t && t.to + '/' + t.from + '/' + t.mix) !== (tint && tint.to + '/' + tint.from + '/' + tint.mix)) tint = t;
  draw();
});
window.volt.on('clickThrough', (on) => { clickThrough = on; over = false; });

// ---------------------------------------------------------------- thought bubbles (pixel icons, drawn here)
const PAL = { k: '#0b0a22', w: '#f2ffff', r: '#ff4f7b', p: '#ff90af', y: '#ffe431', l: '#ffff94', c: '#27f4dd', d: '#078898',
  b: '#9a5b2e', n: '#e7c39a', v: '#8f6bff', g: '#5b4ab8' };
const ICONS = {
  heart: ['.rr..rr..', 'rpprrrrr.', 'rprrrrrr.', 'rrrrrrrr.', '.rrrrrr..', '..rrrr...', '...rr....'],
  snack: ['....bbb..', '...bbbbb.', '...bbbbb.', '...bbbb..', '..nn.....', '.nn......', 'nnn......'],
  drop: ['...c.....', '..ccc....', '.cwccc...', '.cwccc...', '.ccccd...', '..cdd....'],
  ball: ['..ccc....', '.cyccc...', 'cwcycdd..', 'cccdydd..', '.cdddy...', '..ddd....'],
  spark: ['....yy...', '...yl....', '..yly....', '.yyyyy...', '...ly....', '..ly.....', '..y......'],
  note: ['...kkkk..', '...k..k..', '...k..k..', '...k..k..', '.kkk.kkk.', '.kkk.kkk.'],
  book: ['vvvv.vvvv', 'vwwv.vwwv', 'vwwvvvwwv', 'vwwvvvwwv', 'vvvvvvvvv'],
  question: ['.kkkk....', 'kk..kk...', '....kk...', '...kk....', '..kk.....', '.........', '..kk.....'],
  star: ['....y....', '...yly...', 'yyyllyyyy', '.yyllly..', '..yy.yy..', '.yy...yy.'],
  gift: ['...r.r...', '..r.r....', 'yyyryyy..', 'yyyryyy..', 'yyyryyy..', 'yyyryyy..'],
};
function artRect(x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(Math.round(x * zoom), Math.round(y * zoom), Math.round((x + w) * zoom) - Math.round(x * zoom), Math.round((y + h) * zoom) - Math.round(y * zoom)); }
function drawBubble(name, headY) {
  const icon = ICONS[name];
  if (!icon) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const W = 17, H = 14, bx = cur.flip ? S - 104 - W : 104, by = Math.max(1, headY - 20);
  artRect(bx, by + 1, W, H - 2, PAL.k); artRect(bx + 1, by, W - 2, H, PAL.k);           // outline
  artRect(bx + 1, by + 1, W - 2, H - 2, PAL.w);
  const tx = cur.flip ? bx + W - 3 : bx + 1;                                          // little tail toward his head
  artRect(tx, by + H + 1, 3, 2, PAL.k); artRect(tx + 0.5, by + H + 1.5, 2, 1, PAL.w);
  const ox = bx + Math.floor((W - icon[0].length) / 2), oy = by + Math.floor((H - icon.length) / 2);
  icon.forEach((row, y) => [...row].forEach((ch, x) => { if (PAL[ch]) artRect(ox + x, oy + y, 1, 1, PAL[ch]); }));
}

// ---------------------------------------------------------------- evolution glow
let evo = null;   // { phase: 'out' | 'in', t0, parts }
function bodyBox() {
  let x0 = S, y0 = S, x1 = 0, y1 = 0;
  if (img) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (img.data[(y * S + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return x1 ? { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 } : { cx: 80, cy: 95 };
}
function drawEffects() {
  if (!evo) return;
  const t = (performance.now() - evo.t0) / 1000;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-atop';                       // tint only Volt's own pixels
  const a = evo.phase === 'out' ? Math.min(1, t / 1.1) * (0.75 + 0.25 * Math.sin(t * 18)) : Math.max(0, 1 - t / 0.9);
  ctx.fillStyle = `rgba(242,255,255,${a})`;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = 'source-over';
  if (evo.phase === 'in') for (const p of evo.parts) {
    const d = p.v * t, life = 1 - t / 1.1;
    if (life > 0) { ctx.globalAlpha = life; artRect(p.x + Math.cos(p.a) * d, p.y + Math.sin(p.a) * d, 2, 2, p.c); }
  }
  ctx.globalAlpha = 1;
  if (t > (evo.phase === 'out' ? 3 : 1.2)) evo = null;                 // 'out' waits for the new look
}
function animateEffects() { if (evo) { draw(); requestAnimationFrame(animateEffects); } }
window.volt.on('evolve', (phase) => {
  const { cx, cy } = bodyBox();
  evo = { phase, t0: performance.now(), parts: phase === 'in' ? Array.from({ length: 28 }, (_, i) => ({ x: cx, y: cy, a: (i / 28) * Math.PI * 2,
    v: 40 + Math.random() * 30, c: ['#ffe431', '#27f4dd', '#f2ffff', '#ffff94'][i % 4] })) : [] };
  requestAnimationFrame(animateEffects);
});

// ---------------------------------------------------------------- drop a file on him: he munches it (never opened or read)
window.addEventListener('dragover', (e) => {
  e.preventDefault();
  hitTest(e.clientX, e.clientY);
  e.dataTransfer.dropEffect = alphaAt(e.clientX, e.clientY) > 0 ? 'copy' : 'none';
});
window.addEventListener('drop', (e) => {
  e.preventDefault();
  if (alphaAt(e.clientX, e.clientY) > 0 && e.dataTransfer.types.includes('Files')) window.volt.fed();
});

// Read-only stats for the smoke test.
window.__volt = {
  stats: () => {
    let opaque = 0;
    if (img) for (let i = 3; i < img.data.length; i += 4) if (img.data[i]) opaque++;
    return { pose, tint, storm: storm && { ...storm }, evo: evo?.phase || null, thought: cur.thought || null, engine: typeof VoltEngine, actions: VoltEngine.animations.length, rendered, opaque, cached: cache.size,
      canvas: [canvas.width, canvas.height], dpr: window.devicePixelRatio, look, cur, smoothing: ctx.imageSmoothingEnabled };
  },
  hitAt: (artX, artY) => alphaAt(((artX + 0.5) * zoom) / window.devicePixelRatio, ((artY + 0.5) * zoom) / window.devicePixelRatio) > 0,
};

// ---------------------------------------------------------------- sound (synthesised; main only sends when enabled)
let audio = null;
function tone(type, f0, f1, dur, vol = 0.12, delay = 0) {
  audio ||= new AudioContext();
  const t = audio.currentTime + delay, o = audio.createOscillator(), g = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(audio.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.08, delay = 0, hp = 800) {
  audio ||= new AudioContext();
  const len = Math.floor(audio.sampleRate * dur), buf = audio.createBuffer(1, len, audio.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = audio.createBufferSource(), g = audio.createGain(), f = audio.createBiquadFilter();
  f.type = 'highpass'; f.frequency.value = hp;
  s.buffer = buf; g.gain.value = vol;
  s.connect(f).connect(g).connect(audio.destination);
  s.start(audio.currentTime + delay);
}
const SOUNDS = {
  chirp: () => { tone('sine', 900, 1500, 0.08); tone('sine', 1200, 1900, 0.07, 0.1, 0.09); },
  boing: () => tone('triangle', 220, 660, 0.18, 0.14),
  thump: () => tone('sine', 140, 50, 0.14, 0.2),
  munch: () => { noise(0.05, 0.06, 0); noise(0.05, 0.06, 0.12); noise(0.05, 0.06, 0.24); },
  zap: () => { tone('sawtooth', 1800, 200, 0.16, 0.06); noise(0.12, 0.05, 0, 2000); },
  sneeze: () => { tone('sine', 600, 900, 0.12, 0.06); noise(0.15, 0.1, 0.14, 1200); },
  roar: () => { tone('sawtooth', 110, 70, 0.5, 0.08); noise(0.4, 0.04, 0, 300); },
  squeak: () => tone('square', 1400, 2200, 0.07, 0.04),
  fanfare: () => [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.16, 0.1, i * 0.11)),
};
window.volt.on('sfx', (name) => { try { SOUNDS[name]?.(); } catch { /* audio unavailable */ } });
