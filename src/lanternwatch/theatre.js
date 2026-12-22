'use strict';
/* global VoltEngine, LanternPalette, LanternRender, Watch, battleRenderer, LanternSheet, soundBank */
// Lanternwatch theatre: draws the shared encounter at a whole-number scale and sends commands.
// Main owns the simulation; this window only renders validated snapshots and asks for actions.
// Keys 1-4, P and Esc work only while this window has focus.
const $ = (id) => document.getElementById(id);
const S = 160, actionIndex = Object.fromEntries(VoltEngine.animations.map((a, i) => [a.name, i]));
const fps = (name) => VoltEngine.animations[actionIndex[name]]?.fps || 8;
let meta = null, snap = null, ui = null, gotAt = 0, painter = null, k = 1, lastKey = '';
const cache = new Map();

// ---------------------------------------------------------------- dragons: the real engine, the real looks
function cleanLook(l) {
  const ok = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
  if (!l || !ok(l.form, 8) || !Array.isArray(l.gear) || l.gear.length !== 6 || !l.gear.every((g) => ok(g, 9)) || !ok(l.dye, 8)) return null;
  return { form: l.form, gear: l.gear.slice(), dye: l.dye };
}
function sprite(role, action, f, { ult } = {}) {
  const look = cleanLook(role === 'hero' ? ui?.looks?.hero : ui?.looks?.friend);
  if (!look || actionIndex[action] === undefined) return null;
  let tint = role === 'hero' ? LanternPalette.cleanTint(ui.looks.tint) : null;
  if (role === 'hero' && ult && !ui.looks.locked) tint = { to: 5, from: 0, mix: 1 };      // finisher colour unless locked
  const key = [role, look.form, look.gear.join(''), look.dye, action, f, tint ? `${tint.from}>${tint.to}@${tint.mix}` : ''].join('|');
  let cv = cache.get(key);
  if (cv) return cv;
  const ai = actionIndex[action];
  let px = VoltEngine.render(look.form, look.gear, look.dye, ai, f);
  if (tint) {
    const zero = [0, 0, 0, 0, 0, 0];
    px = LanternPalette.tintFrame(px, VoltEngine.render(look.form, zero, look.dye, ai, f), VoltEngine.render(look.form, zero, 0, ai, f), look.form, tint.to, tint.mix, tint.from);
  }
  cv = document.createElement('canvas'); cv.width = cv.height = S;
  cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px), S, S), 0, 0);
  cache.set(key, cv);
  if (cache.size > 200) cache.delete(cache.keys().next().value);
  return cv;
}

// ---------------------------------------------------------------- canvas at a whole number of device px per scene px
const stage = $('stage'), sctx = stage.getContext('2d');
function fit() {
  const box = $('screen').getBoundingClientRect(), dpr = devicePixelRatio;
  k = Math.max(1, Math.floor(Math.min((box.width - 8) * dpr / 640, (box.height - 8) * dpr / 360)));
  stage.width = 640 * k; stage.height = 360 * k;
  stage.style.width = 640 * k / dpr + 'px'; stage.style.height = 360 * k / dpr + 'px';
}
addEventListener('resize', fit);
matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener?.('change', fit);

// ---------------------------------------------------------------- controls
const cmd = (type, arg) => window.lw.cmd(type, arg);
// 1-4: a power during an invasion, a move preview at home (previews award nothing)
const power = (i) => cmd(snap && snap.mode === 'home' ? 'preview' : 'cast', i);
for (let i = 0; i < 4; i++) $('skill' + i).onclick = () => power(i);
$('raid').onclick = () => cmd('raid');
$('assist').onchange = () => cmd('assist', $('assist').checked);
$('pin').onchange = () => cmd('pin', $('pin').checked);
$('colour').onchange = () => cmd('colour', Number($('colour').value));
stage.onclick = () => cmd('tap');
addEventListener('keydown', (e) => {
  if (e.repeat || e.altKey || e.metaKey || e.ctrlKey || e.target.tagName === 'SELECT') return;
  if (e.key === 'Escape') { e.preventDefault(); cmd(snap && snap.mode !== 'home' ? 'home' : 'close'); }
  else if (e.key === 'p' || e.key === 'P') cmd('pause');
  else if (['1', '2', '3', '4'].includes(e.key)) power(Number(e.key) - 1);
});

// ---------------------------------------------------------------- sound: opt-in, and only while Volt's Sound setting is on
const SOUNDS = new Set('open thud swing cut tick heavy ward parry warn slam crack rise call beam guns blade heal chime ascend launch boom'.split(' '));
let audio = null, master = null, voices = [];
const synth = soundBank(), buffers = new Map();
const soundOn = () => $('sound').checked && ui?.sound === true;
function play(names) {
  if (!soundOn() || !Array.isArray(names)) return;
  try {
    if (!audio) { audio = new AudioContext(); master = audio.createGain(); master.gain.value = 0.53; const lim = audio.createDynamicsCompressor(); master.connect(lim); lim.connect(audio.destination); }
    for (const n of names.slice(0, 8)) {
      if (!SOUNDS.has(n)) continue;
      if (!buffers.has(n)) { const d = synth(n), b = audio.createBuffer(1, d.length, 24000); b.copyToChannel(d, 0); buffers.set(n, b); }
      const v = audio.createBufferSource(); v.buffer = buffers.get(n); v.connect(master); voices.push(v);
      v.onended = () => { voices = voices.filter((x) => x !== v); }; v.start();
    }
  } catch { /* no audio device: stay silent */ }
}
function silence() { for (const v of voices) try { v.stop(); } catch {} voices = []; }
$('sound').onchange = () => { if (!soundOn()) silence(); };

function button(root, text, fn) { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.onclick = fn; $(root).append(b); return b; }
let tiles = [], edgeButtons = [];
function build(images) {
  tiles = meta.realms.map((r, i) => {
    const b = button('tiles', '', () => cmd('swap', i));
    const cv = document.createElement('canvas'); cv.width = 176; cv.height = 80;
    const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
    const draw = () => c.drawImage(images.realms[i], 0, 100, 640, 260, 0, 0, 176, 72);
    if (images.realms[i].complete) draw(); else images.realms[i].onload = draw;
    const t = document.createElement('span'); t.textContent = r.name;
    b.append(cv, t); b.setAttribute('aria-label', r.name);
    return b;
  });
  edgeButtons = [1, 2, 3, 0, -1, 4, 7, 6, 5].map((e, i) => {
    const b = button('edges', ['↖', '↑', '↗', '←', '✦', '→', '↙', '↓', '↘'][i], () => cmd('peek', e));
    b.title = e < 0 ? 'Any edge' : meta.edges[e]; b.setAttribute('aria-label', b.title);
    return b;
  });
  const sel = $('colour');
  const opt = (v, t) => { const o = document.createElement('option'); o.value = v; o.textContent = t; sel.append(o); };
  opt(-1, 'Living colour'); meta.hues.forEach((h, i) => opt(i, h));
}

function sync() {
  const r = meta.realms[snap.zone], busy = snap.mode !== 'home';
  const key = [snap.zone, snap.mode, snap.form, ui.assist, ui.pinned, ui.colour, snap.pause, ui.sound].join();
  if (key !== lastKey) {
    lastKey = key;
    $('place').textContent = r.name; $('weather').textContent = r.weather;
    $('raid').textContent = busy ? 'Return home' : 'Start invasion';
    $('ultimate').textContent = meta.finishers[snap.form];
    $('tip').textContent = busy ? `${r.boss}: ${r.tip} ${r.ally} the ${r.role.toLowerCase()} helps: ${r.perk}`
      : `${r.ally} keeps the lantern company here. Keepsakes recovered: ${ui.codex.length} / 4. Nothing here can cost ${meta.forms[snap.form]} anything.`;
    tiles.forEach((b, i) => { b.disabled = busy; b.classList.toggle('active', i === snap.zone); b.setAttribute('aria-pressed', String(i === snap.zone)); });
    edgeButtons.forEach((b) => { b.disabled = busy; });
    $('assist').checked = ui.assist; $('pin').checked = ui.pinned; $('colour').value = String(ui.colour);
    $('sound').disabled = ui.sound !== true; if (ui.sound !== true) $('sound').checked = false;
  }
  $('state').textContent = snap.pause ? 'Paused' : snap.demo ? 'Move preview' : ({ home: 'At home', raid: snap.rt < 3.4 ? 'Scouts' : 'Defending', won: 'Safe', retreat: 'Regroup' })[snap.mode];
  const t = ui.looks.tint; $('shift').textContent = meta.hues[t ? (t.mix >= 0.5 ? t.to : t.from) : 0];
  for (let i = 0; i < 4; i++) {
    const cool = snap.cool[i], fight = snap.mode === 'raid' && !snap.demo, charge = Math.min(100, Math.floor(snap.charges || 0)), home = snap.mode === 'home';
    const t = snap.time, wait = t - snap.beacon < 2.55 || t - snap.arc < 0.9 || t - snap.reflect < 0.85, casting = snap.ultUntil > t;
    const locked = home ? snap.pause : !fight || snap.pause || casting || cool > 0 || (i === 3 && (charge < 100 || snap.rt < 3.4 || wait));
    $('skill' + i).disabled = locked;
    $('cd' + i).textContent = home ? ['Shield & return', 'Triple strike', 'Squad combo', 'Finisher'][i] + ' · preview' : !fight ? '—'
      : cool > 0 ? cool.toFixed(1) + 's' : casting ? 'Casting' : i === 3 && locked ? charge + '%' : 'Ready';
  }
}

const perf = { gaps: [], draws: [], last: 0 };
function frame(now) {
  requestAnimationFrame(frame);
  if (!snap || !painter) return;
  if (perf.last) { perf.gaps.push(now - perf.last); if (perf.gaps.length > 240) perf.gaps.shift(); }
  perf.last = now;
  const t0 = performance.now();
  sctx.setTransform(k, 0, 0, k, 0, 0);
  sctx.imageSmoothingEnabled = false;
  sctx.clearRect(0, 0, 640, 360);
  painter.draw(sctx, LanternRender.clockAt(snap, (performance.now() - gotAt) / 1000, 0.1), 'theatre', { k });
  perf.draws.push(performance.now() - t0); if (perf.draws.length > 240) perf.draws.shift();
}

(async function init() {
  try {
    meta = await cmd('meta');
    const load = (f) => { const i = new Image(); i.src = '../../assets/lanternwatch/' + f; return i; };
    const images = { realms: [0, 1, 2, 3].map((z) => load(`realm-${z}.png`)), sheet: load('combat.png') };
    painter = LanternRender.create(images, { sprite, actionFps: fps, combat: battleRenderer, world: Watch, engine: VoltEngine, sheet: LanternSheet });
    build(images);
    fit();
    window.lw.onState((m) => {
      if (!m || typeof m !== 'object' || !m.ui || typeof m.ui !== 'object') return;
      const clean = LanternRender.sanitize(m.snap);
      if (!clean) return;
      snap = clean; ui = m.ui; gotAt = performance.now();
      sync(); play(m.audio);
      if (snap.pause || snap.mode === 'home' && !snap.demo) silence();
    });
    $('loading').hidden = true;
    requestAnimationFrame(frame);
  } catch (err) { $('loading').textContent = 'The theatre could not start.'; console.error(err); }
})();

// read-only numbers for the smoke test
const pct = (a, p) => { const b = [...a].sort((x, y) => x - y); return b.length ? Math.round(b[Math.min(b.length - 1, Math.floor(p * b.length))] * 10) / 10 : null; };
window.__lw = { stats: () => ({ k, canvas: [stage.width, stage.height], mode: snap?.mode || null, zone: snap?.zone ?? null, demo: snap?.demo || 0, sprites: cache.size,
  smoothing: sctx.imageSmoothingEnabled, sound: $('sound').checked, frame: { p50: pct(perf.gaps, 0.5), p95: pct(perf.gaps, 0.95), drawP95: pct(perf.draws, 0.95) } }),
  resetPerf: () => { perf.gaps = []; perf.draws = []; perf.last = 0; } };
