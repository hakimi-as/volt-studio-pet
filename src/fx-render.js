'use strict';
// Snow that settles on window tops and the taskbar, fireworks, and a New Year countdown. CSS pixels = DIP.
// Lanternwatch: the pocket realm or a battle strip, drawn at a whole number of device px per scene px.
// Stormbound: the light of a power, drawn from the same clock and pose as the body in the pet window.
/* global LanternRender, VoltEngine, Watch, battleRenderer, LanternSheet, Storm, Stunts */
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const COLORS = ['#ffe431', '#27f4dd', '#ff90af', '#a99aff', '#ffff94', '#f2ffff'];
let scene = { snow: false, fireworksUntil: 0, countdownTo: 0, surfaces: [] };
let W = 0, H = 0, flakes = [], piles = new Map(), floorPile = 0, rockets = [], sparks = [], last = performance.now(), nextRocket = 0;

// ---------------------------------------------------------------- Lanternwatch layer
const LW = { snap: null, got: 0, parallax: 0, painter: null };
{
  const load = (f) => { const i = new Image(); i.src = '../assets/lanternwatch/' + f; return i; };
  // the desktop strip uses the battle renderer's simpler path and no dragons: the pet windows are the dragons
  LW.painter = LanternRender.create({ realms: [0, 1, 2, 3].map((z) => load(`realm-${z}.png`)), sheet: load('combat.png') },
    { combat: battleRenderer, world: Watch, engine: VoltEngine, sheet: LanternSheet });
}
/** Validated layer placement from main (window-local DIP). */
function lanternLayer() {
  const L = scene.lantern, n = (v) => Number.isFinite(v) && Math.abs(v) < 1e5;
  if (!L || !['island', 'strip'].includes(L.view) || !Number.isInteger(L.k) || L.k < 1 || L.k > 6 || !L.rect || !['x', 'y', 'width', 'height'].every((k) => n(L.rect[k]))) return null;
  return L;
}
function drawLantern() {
  const L = lanternLayer();
  if (!L || !LW.snap) return;
  const dpr = devicePixelRatio, ox = Math.round(L.rect.x * dpr), oy = Math.round(L.rect.y * dpr);
  // keep weather moving smoothly between snapshots (never more than a quarter second ahead)
  const snap = LanternRender.clockAt(LanternRender.sanitize(LW.snap), (performance.now() - LW.got) / 1000, 0.25);
  if (!snap) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.beginPath(); ctx.rect(ox, oy, Math.round(L.rect.width * dpr), Math.round(L.rect.height * dpr)); ctx.clip();
  try {
    if (L.view === 'island') { ctx.setTransform(L.k, 0, 0, L.k, ox, oy); LW.painter.draw(ctx, snap, 'island', { parallax: LW.parallax }); }
    else {
      const fl = LanternRender.REALM_FLOOR[snap.zone] || 320;
      ctx.setTransform(L.k, 0, 0, L.k, ox, oy - (fl - LanternRender.STRIP.top) * L.k);
      LW.painter.draw(ctx, snap, 'strip');
    }
  } catch (e) { console.error('lanternwatch draw', e); }
  ctx.restore();
}
window.fx.onLantern?.((m) => { if (m && typeof m === 'object') { LW.snap = m.snap; LW.got = performance.now(); LW.parallax = Number.isFinite(m.parallax) ? Math.max(-40, Math.min(40, m.parallax)) : 0; } });

function resize() {
  W = innerWidth; H = innerHeight;
  cv.width = Math.round(W * devicePixelRatio); cv.height = Math.round(H * devicePixelRatio);
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
}
addEventListener('resize', resize); resize();

const flake = (top = false) => ({ x: Math.random() * W, y: top ? -5 : Math.random() * H, v: 25 + Math.random() * 45, s: Math.random() < 0.3 ? 3 : 2, ph: Math.random() * 6 });

function stepSnow(dt) {
  const want = scene.snow ? Math.round(W / 11) : 0;
  while (flakes.length < want) flakes.push(flake(flakes.length > 0));
  if (flakes.length > want) flakes.length = want;
  const melt = scene.snow ? 0 : dt * 2;
  for (const f of flakes) {
    const y0 = f.y;
    f.y += f.v * dt; f.ph += dt; f.x += Math.sin(f.ph) * 12 * dt;
    let landed = false;
    for (const s of scene.surfaces) {
      if (f.x >= s.left && f.x <= s.right && y0 <= s.top - (piles.get(s.id) || 0) && f.y >= s.top - (piles.get(s.id) || 0)) {
        piles.set(s.id, Math.min(9, (piles.get(s.id) || 0) + 0.04)); landed = true; break;
      }
    }
    if (!landed && f.y >= H - floorPile) { floorPile = Math.min(7, floorPile + 0.004); landed = true; }
    if (landed) Object.assign(f, flake(true));
  }
  for (const [id, d] of piles) {
    if (!scene.surfaces.some((s) => s.id === id)) piles.delete(id);      // window closed: its snow goes with it
    else if (melt) piles.set(id, Math.max(0, d - melt));
  }
  floorPile = Math.max(0, floorPile - melt);
}

function drawSnow() {
  ctx.fillStyle = '#f2ffff';
  for (const f of flakes) ctx.fillRect(Math.round(f.x), Math.round(f.y), f.s, f.s);
  const pile = (l, r, top, d) => {
    if (d < 0.5) return;
    ctx.fillStyle = '#f2ffff';
    ctx.fillRect(l, top - d, r - l, d);
    ctx.fillStyle = '#dff6ff';                                          // lumpy top edge
    for (let x = l; x < r; x += 6) { const bump = ((x * 7919) % 5) / 5 * Math.min(3, d / 2); ctx.fillRect(x, top - d - bump, 6, bump); }
    ctx.fillStyle = '#bfe7f7'; ctx.fillRect(l, top - 1, r - l, 1);
  };
  for (const s of scene.surfaces) pile(s.left, s.right, s.top, piles.get(s.id) || 0);
  pile(0, W, H, floorPile);
}

function stepFireworks(dt, now) {
  if (Date.now() < scene.fireworksUntil && now >= nextRocket) {
    rockets.push({ x: W * (0.15 + Math.random() * 0.7), y: H, vy: -(H * 0.9 + Math.random() * H * 0.4), c: COLORS[Math.floor(Math.random() * COLORS.length)] });
    nextRocket = now + 250 + Math.random() * 700;
  }
  for (const r of rockets) {
    r.vy += 520 * dt; r.y += r.vy * dt;
    if (r.vy >= -40) {
      r.done = true;
      const n = 36 + Math.floor(Math.random() * 20);
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, v = 90 + Math.random() * 110; sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1.4, c: i % 5 ? r.c : '#f2ffff' }); }
    }
  }
  rockets = rockets.filter((r) => !r.done);
  for (const p of sparks) { p.vy += 120 * dt; p.vx *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  sparks = sparks.filter((p) => p.life > 0);
}

function drawFireworks() {
  for (const r of rockets) { ctx.fillStyle = r.c; ctx.fillRect(Math.round(r.x), Math.round(r.y), 3, 6); }
  for (const p of sparks) { ctx.globalAlpha = Math.min(1, p.life); ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x), Math.round(p.y), 3, 3); }
  ctx.globalAlpha = 1;
}

// 3x5 pixel digits for the countdown
const DIGITS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001',
  '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111'];
function drawCountdown() {
  const left = Math.ceil((scene.countdownTo - Date.now()) / 1000);
  if (left < 1 || left > 10) return;
  const str = String(left), P = Math.round(Math.min(W, H) / 22), gap = P;
  const w = str.length * 3 * P + (str.length - 1) * gap;
  let x0 = Math.round((W - w) / 2);
  const y0 = Math.round(H * 0.22);
  for (const ch of str) {
    const bits = DIGITS[+ch];
    for (let i = 0; i < 15; i++) if (bits[i] === '1') {
      const x = x0 + (i % 3) * P, y = y0 + Math.floor(i / 3) * P;
      ctx.fillStyle = '#0b0a22'; ctx.fillRect(x + 4, y + 4, P, P);
      ctx.fillStyle = '#ffe431'; ctx.fillRect(x, y, P, P);
    }
    x0 += 3 * P + gap;
  }
}

let frameAt = 0;
let storms = [], stormMs = [];
window.fx.onStorm((l) => {
  storms = Array.isArray(l) ? l.slice(0, 3).filter((v) => Storm.cleanLight(v) || Storm.cleanAura(v) || Stunts.clean(v)) : [];
  if (!storms.length) { Storm.forget(); Stunts.forget(); }
  frameAt = 0;                                                       // draw on the very next frame, together with the body
});
function drawStorms() {
  for (const v of storms) {
    const t0 = performance.now();
    ctx.save();
    try { (v.kind === 'stunt' ? Stunts.draw : v.kind === 'aura' ? Storm.drawAura : Storm.draw)(ctx, VoltEngine, v); } catch (e) { console.error('storm draw', e); }
    ctx.restore();
    stormMs.push(performance.now() - t0); if (stormMs.length > 600) stormMs.shift();
  }
}
function loop(now) {
  requestAnimationFrame(loop);
  const L = lanternLayer();
  const busy = storms.length || rockets.length || sparks.length || scene.countdownTo > Date.now() || L?.view === 'strip';
  if (now - frameAt < (busy ? 33 : scene.snow ? 50 : 80)) return;   // snow alone 20 fps, pocket realm alone ~12 fps: low GPU cost
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now; frameAt = now;
  stepSnow(dt); stepFireworks(dt, now);
  ctx.clearRect(0, 0, W, H);
  drawLantern(); drawSnow(); drawFireworks(); drawCountdown(); drawStorms();
}
requestAnimationFrame(loop);
window.fx.onScene((s) => { scene = s; });
window.__fx = { stats: () => ({ storms: storms.length, stormP95: [...stormMs].sort((a, b) => a - b)[Math.floor(stormMs.length * 0.95)] ?? null, lantern: lanternLayer()?.view || null, lanternTime: LW.snap?.time ?? null, flakes: flakes.length, piles: [...piles.values()], floorPile, rockets: rockets.length, sparks: sparks.length }) };
