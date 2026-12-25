'use strict';
// The arcade window: input, one clock and all drawing. The rules live in rules.js.
const $ = (id) => document.getElementById(id), body = document.body, view = $('view'), g = view.getContext('2d');
const { TB, SH, RR, SK, PG } = Rules, { sin, cos, PI, min, max, floor: F } = Math, { clamp, s: ease, mix, rand } = Storm.math;
const TEXT = {
  thunderball: { help: 'Drag to aim  /  Release to throw  /  Right-click to reset', rules: ['Drag to aim and release to throw. You get five throws.', 'Clean hoop 60, catch 40, star 20.', 'Keyboard: Up and Down aim, Left and Right set power, Space throws.', 'Right-click while aiming to start the aim again. Esc pauses.'] },
  harvest: { help: 'Catch blue sparks  /  Avoid red mines  /  Gold links the chain', rules: ['Click blue sparks for 20 seconds. Quick catches build a chain worth up to 5 times as much.', 'Gold pulls in up to three sparks near it.', 'Red mines cost 20 points and break the chain.', 'Keyboard: arrow keys choose a target, Space catches it. Esc pauses.'] },
  runner: { help: 'Space or tap to jump, and again in the air  /  Down or swipe down to dive', rules: ['Volt runs by himself. Reach the portal at 600 m.', 'Space or tap jumps, and once more in the air. Down or a downward swipe dives.', 'You have three tries. A fall takes you back to the last checkpoint.', 'Ten shards earn one rescue. Cracked islands drop soon after you land. Esc pauses.'] },
  skybreaker: { help: 'Steer with arrows or drag  /  Space to fire  /  Shift to dodge', rules: ['Fly through three waves of 20 seconds. You can take two hits; the third ends the run.', 'Line up with a drone and hold Space. Three hits break it, for 100 points. A clean hoop is 30.', 'Red rings show where danger will arrive. Move out, or dodge with Shift.', 'Mouse or touch: drag to steer, with Fire and Dodge at the bottom right. Esc pauses.'] },
  guardian: { help: 'Click a warning to shield it, or press 1, 2, 3  /  Click or press R to rescue', rules: ['Guard the inn (1), the pier (2) and the lighthouse (3) for 45 seconds.', 'Click a warning, or press its number, once its ring turns blue. The shield lasts about a second.', 'A guard is 50 points. A missed strike closes that site for the round.', 'Between strikes, click a stranded goose or boat, or press R, for 25. Esc pauses.'] },
};
const art = {};
for (const n of ['ball', 'hoop', 'star', 'spark', 'mine', 'island', 'portal', 'shard', 'drone', 'heart', 'shield', 'goose', 'boat']) { art[n] = new Image(); art[n].src = `../../assets/stormbound/${n}.png`; }
art.night = new Image(); art.night.src = '../../assets/stormbound/night.jpg';
art.harbour = new Image(); art.harbour.src = '../../assets/stormbound/harbour-wide.jpg';

let u = 1, scene = null, sceneOf = null, wide = null, info = { look: { form: 0, gear: [0, 0, 0, 0, 0, 0], dye: 0 }, best: {}, calm: false };
let game = 'thunderball', sim = null, count = 0, last = 0, raf = 0, aiming = null, touch = null, fx = [], trail = [], mood = null, clock = 0;
const keys = new Set(), hero = { x: 640, y: 250, dir: 1, at: 0 };                  // held keys (Skybreaker); where Volt hovers (Guardian)
let firing = false;
const letGo = () => { keys.clear(); firing = false; aiming = touch = null; if (sim?.in) Object.assign(sim.in, { x: 0, y: 0, fire: false, goal: null }); };
const playing = () => body.dataset.screen === 'play', paused = () => body.classList.contains('paused'), live = () => playing() && !paused() && count <= 0;

// ------------------------------------------------------------------ screens
function show(screen) {
  body.dataset.screen = screen; body.dataset.game = game; body.classList.remove('paused', 'help');
  if (screen !== 'play') { cancelAnimationFrame(raf); raf = 0; sim = null; }
  if (screen === 'menu') for (const b of document.querySelectorAll('button[data-game]')) b.querySelector('i').textContent = info.best[b.dataset.game] ? `Best ${info.best[b.dataset.game]}` : '';
  draw();
}
function choose(name) {
  if (!Object.hasOwn(Rules.TITLES, name)) return menu();
  game = name; $('introTitle').textContent = Rules.TITLES[name]; $('rules').replaceChildren(...TEXT[name].rules.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  show('intro'); $('start').focus();
}
function menu() { show('menu'); document.querySelector(`button[data-game=${game}]`).focus(); }
async function start() {
  const st = await window.arcade.begin(game);
  if (!st) return;
  info = st; info.calm ||= matchMedia('(prefers-reduced-motion: reduce)').matches; sprites.clear();
  $('title').textContent = Rules.TITLES[game]; $('help').textContent = TEXT[game].help;
  sim = Rules.start(game); fx = []; trail = []; aiming = touch = null; mood = null; clock = 0;
  show('play'); sim = Rules.start(game); Object.assign(hero, { x: 640, y: 250, dir: 1, at: 0 }); letGo(); resume();
}
function resume() { if (!playing()) return; body.classList.remove('paused', 'help'); $('helpButton').setAttribute('aria-expanded', 'false'); count = 1.8; last = performance.now(); view.focus(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); }
function pause() {
  if (!playing() || paused()) return;
  letGo(); body.classList.add('paused'); cancelAnimationFrame(raf); raf = 0; draw(); $('resume').focus();
}
function stop() { if (!playing()) return; window.arcade.end(null); menu(); }
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
async function finish() {
  cancelAnimationFrame(raf); raf = 0;
  const r = Rules.result(sim), name = game, old = info.best[name] || 0, perfect = sim.best === 120, out = await window.arcade.end(r);
  if (!out) return menu();                                                       // stopped from the menu in the same moment
  info.best = out.best;
  $('doneTitle').textContent = Rules.TITLES[name]; $('points').textContent = `${r.score} points`;
  $('best').textContent = r.score > old ? 'A new best score!' : `Best ${out.best[name]}`;
  $('highlight').textContent = name === 'skybreaker' ? `${r.waves === 3 ? 'All three waves cleared' : r.waves ? `${r.waves} of 3 waves cleared` : 'Down in the first wave'}, with ${plural(r.drones, 'drone')} and ${plural(r.hoops, 'hoop')}.`
    : name === 'guardian' ? `${r.saved} of 3 sites saved and ${plural(r.rescues, 'rescue')} completed.` : name === 'runner' ? `${r.metres === 600 ? 'You reached the portal' : `You ran ${r.metres} m`} with ${r.shards} ${r.shards === 1 ? 'shard' : 'shards'}.` : name === 'harvest' ? (r.caught ? `Best chain × ${r.chain}, with ${r.caught} of ${r.spawned} sparks caught.` : 'No sparks this time. Volt ate the leftovers.')
    : perfect ? 'You made a perfect throw: hoop, star and catch.' : r.hoops ? `${r.hoops} clean ${r.hoops === 1 ? 'hoop' : 'hoops'} and ${r.catches} of 5 caught.` : r.catches ? `Volt caught ${r.catches} of 5.` : 'No catches this time. Try a higher arc.';
  show('done'); $('again').focus();
}

// ------------------------------------------------------------------ clock
function frame(now) {
  raf = requestAnimationFrame(frame);
  const dt = min(0.1, max(0, (now - last) / 1000)); last = now;
  if (count > 0) count -= dt;
  else {
    if (touch && (touch.held += dt) > 0.09) { touch = null; Rules.jump(sim); }      // a short wait tells a tap from a swipe
    if (sim.in) { sim.in.x = keys.has('ArrowRight') - keys.has('ArrowLeft'); sim.in.y = keys.has('ArrowDown') - keys.has('ArrowUp'); sim.in.fire = firing || keys.has(' ') || $('auto').checked; }
    Rules.advance(sim, dt); clock += dt;
    if (sim.game === 'thunderball' && sim.phase === 'fly') { trail.push([sim.ball.x, sim.ball.y]); if (trail.length > 18) trail.shift(); }
    for (const e of sim.events.splice(0)) event(e);
    fx = fx.filter((e) => (e.age += dt) < e.life);
    if (sim.phase === 'over') return finish();
  }
  draw();
}
const add = (life, paint) => fx.push({ life, age: 0, paint });
const say = (text, x, y, color = '#fff2d3') => add(0.95, (a) => label(text, x, y - (info.calm ? 0 : 46 * a), 26, color, 1 - ease(0.55, 0.95, a)));
function label(text, x, y, size, color, alpha = 1) { g.save(); g.globalAlpha *= alpha; g.font = `700 ${size}px "Segoe UI",system-ui,sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = '#081127'; g.strokeText(text, x, y); g.fillStyle = color; g.fillText(text, x, y); g.restore(); }
const color = () => Storm.COLORS[info.look.form] || '#5bf3ff';
function event(e) {
  const b = sim.ball, C = color(), at = b && [b.x, b.y];
  if (sim.game === 'runner') return runnerEvent(e);
  if (sim.game === 'skybreaker') return skyEvent(e);
  if (sim.game === 'guardian') return guardEvent(e);
  if (e === 'throw') { trail = []; window.arcade.sfx('chirp'); }
  else if (e === 'hoop') { say('Hoop +60', at[0], at[1] - 70); add(0.6, (a) => k.ring(at[0], at[1], a, '#ffd76a', 110)); window.arcade.sfx('boing'); }
  else if (e === 'star') { say('Star +20', sim.star.x, sim.star.y - 40, '#ffd76a'); add(0.6, (a) => k.pop(sim.star.x, sim.star.y, a, '#ffbc45')); }
  else if (e === 'bounce') { window.arcade.sfx('thump'); add(0.5, (a) => k.ring(at[0], TB.floor, a, C, 90, 0.2)); }
  else if (e === 'catch') { say('Catch +40', at[0], at[1] - 90, '#7bfaf2'); mood = { id: 33, until: clock + 1.2 }; add(0.6, (a) => k.pop(at[0], at[1], a, C)); }
  else if (e === 'perfect') { mood = { id: 71, until: clock + 1.6 }; flourish(...at); window.arcade.sfx('fanfare'); }
  else if (e === 'missed') { mood = { id: 41, until: clock + 1.1 }; say('Missed', clamp(at[0], 90, 1190), clamp(at[1] - 50, 170, 560), '#cbd7ee'); }
  else if (e.type === 'spark') { say(`+${10 * e.chain}`, e.x, e.y - 34, '#7bfaf2'); add(0.6, (a) => k.pop(e.x, e.y, a, C)); if (e.chain >= 3) mood = { id: 33, until: clock + 0.7 }; window.arcade.sfx('zap'); }
  else if (e.type === 'mine') { say('Chain lost', e.x, e.y - 40, '#ff9aa5'); add(0.7, (a) => { k.pop(e.x, e.y, a, '#ff416b'); k.ring(e.x, e.y, a, '#ff416b', 95); }); mood = { id: 39, until: clock + 0.9 }; window.arcade.sfx('thump'); }
  else if (e.type === 'gold') {
    say(e.from.length ? `Linked × ${e.chain}` : 'Nothing near', e.x, e.y - 48, '#ffd76a'); mood = { id: 33, until: clock + 0.9 }; window.arcade.sfx('fanfare');
    add(0.6, (a) => { const q = ease(0, 0.4, a); k.ring(e.x, e.y, a, '#ffd76a', 100); for (const [x, y] of e.from) { k.bolt(x, y, e.x, e.y, 3, '#9ff7ff', 1 - q); if (q < 1) prop('spark', mix(x, e.x, q), mix(y, e.y, q), 84 * (1 - q)); } });
  } else if (e.type === 'burst') add(1.6, (a) => { for (let j = 0; j < 1 + e.chain; j++) k.pop(640 + 95 * (j - e.chain / 2), 300 + 40 * sin(j * 2), a - 0.12 * j, j % 2 ? '#ffd76a' : C); });
}
function runnerEvent(e) {
  const C = color(), wx = sim.x, y = sim.y, put = (life, paint) => add(life, (a) => { g.save(); g.translate(wx - sim.x, 0); paint(a); g.restore(); });      // stays with the ground
  if (e === 'jump' || e === 'flap') { window.arcade.sfx('chirp'); put(0.4, (a) => k.ring(RX, y, a, C, e === 'jump' ? 60 : 90, 0.25)); }
  else if (e === 'land') put(0.35, (a) => k.ring(RX, y, a, '#cfe9d0', 70, 0.18));
  else if (e === 'shard') { say('+25', RX, y - 120, '#e4a8ff'); put(0.5, (a) => k.pop(RX, y - 50, a, '#c46bff')); window.arcade.sfx('zap'); }
  else if (e === 'ready') say('Rescue ready', RX, y - 160, '#ffd76a');
  else if (e === 'checkpoint') { say(`${sim.cp * 100} m`, RX, y - 150, '#7bfaf2'); window.arcade.sfx('boing'); }
  else if (e === 'rescue') { say('Rescued', RX, 520, '#ffd76a'); put(0.8, (a) => { k.ring(RX, 600, a, '#ffd76a', 160, 0.4); k.pop(RX, 600, a, '#ffd76a'); }); window.arcade.sfx('fanfare'); }
  else if (e === 'fall') { say(sim.tries ? `${sim.tries} ${sim.tries === 1 ? 'try' : 'tries'} left` : 'Out of tries', RX + 80, 480, '#ff9aa5'); window.arcade.sfx('thump'); }
  else if (e === 'won') { window.arcade.sfx('fanfare'); put(1.3, (a) => { k.ring(RX, y - 80, a, C, 190); k.pop(RX, y - 80, a - 0.1, '#ffd76a'); }); }
}
function skyEvent(e) {
  const C = color(), [x, y, q] = e.x === undefined ? [sim.x, sim.y, 1] : Rules.project(e.x, e.y, e.z || 0);
  if (e.type === 'hoop') { say('Hoop +30', x, y - 90); add(0.6, (a) => k.ring(x, y, a, '#ffd76a', 170)); window.arcade.sfx('boing'); }
  else if (e.type === 'hit') add(0.25, (a) => k.glow(x, y, 120 * q, '#fffdf2', 1 - a / 0.25));
  else if (e.type === 'drone') { say('Drone +100', x, y - 60, '#ffd76a'); add(0.7, (a) => { k.pop(x, y, a, '#ffae17'); k.ring(x, y, a, C, 110); }); window.arcade.sfx('zap'); }
  else if (e.type === 'hurt') { say(sim.hull ? `${plural(sim.hull, 'hit')} left` : 'Down', x, y - 90, '#ff9aa5'); add(0.7, (a) => { k.pop(x, y, a, '#ff416b'); k.ring(x, y, a, '#ff416b', 130); }); window.arcade.sfx('thump'); }
  else if (e.type === 'dodge') window.arcade.sfx('squeak');
  else if (e.type === 'clear') { add(2.4, (a) => label(`Wave ${sim.waves} clear`, 640, 250, 52, '#fff2d3', 1 - ease(1.9, 2.4, a))); window.arcade.sfx('fanfare'); }
  else if (e.type === 'won') {                                                     // the last drone becomes a constellation
    window.arcade.sfx('fanfare'); const star = Array.from({ length: 9 }, (_, j) => [420 + 55 * j + 30 * rand(j), 250 + 90 * sin(j * 1.9)]);
    add(3, (a) => { const p = ease(0.1, 1.1, a), out = 1 - ease(2.5, 3, a), at = star.map(([u2, v]) => [mix(x, u2, p), mix(y, v, p)]); g.save(); g.globalAlpha *= out * ease(0.9, 1.5, a); g.strokeStyle = '#bfe9ff'; g.lineWidth = 2; g.beginPath(); at.forEach((s) => g.lineTo(...s)); g.stroke(); g.restore(); at.forEach(([u2, v], j) => k.glow(u2, v, 24 + 8 * sin(a * 5 + j), j % 3 ? '#ffd76a' : C, out)); label('Sky cleared', 640, 440, 52, '#fff2d3', out * ease(0.6, 1, a)); });
  }
}
function guardEvent(e) {
  const C = color(), [, x, y] = PG.sites[e.site] || [0, e.x, e.y];
  if (e.type === 'warn') window.arcade.sfx('chirp');
  else if (e.type === 'guarded') { say('Guarded +50', x, y - 80, '#7bfaf2'); add(0.5, (a) => { k.bolt(x - 260, 105, x, y - 20, 6, '#dff6ff', 1 - a / 0.5, 3); k.ring(x, y, a, C, 130); }); window.arcade.sfx('zap'); }
  else if (e.type === 'struck') { say('Missed', x, y - 80, '#ff9aa5'); add(0.6, (a) => { k.bolt(x - 260, 105, x, y, 8, '#ffd0d6', 1 - a / 0.6, 5); k.pop(x, y, a, '#ff416b'); }); window.arcade.sfx('thump'); }
  else if (e.type === 'rescued') { say('Rescued +25', x, y - 60, '#ffd76a'); add(0.6, (a) => k.pop(x, y, a, '#ffd76a')); window.arcade.sfx(e.kind === 'goose' ? 'squeak' : 'boing'); }
  else if (e.type === 'held') { window.arcade.sfx('fanfare'); add(1.3, (a) => label('The harbour is safe', 640, 330, 52, '#fff2d3', 1 - ease(1, 1.3, a))); }
}
/** A perfect catch looks different for each form. It never changes the score. */
function flourish(x, y) {
  const f = info.look.form, C = color();
  add(1.2, (a) => {
    const out = 1 - ease(0.8, 1.2, a), q = ease(0, 0.3, a);
    if (f === 5) { g.save(); g.globalAlpha *= out; g.fillStyle = '#04071c'; g.beginPath(); g.ellipse(x, y, 34 * q, 62 * q, 0, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = C; g.stroke(); g.restore(); }
    else if (f === 4) for (const d of [-1, 1]) for (let j = 0; j < 9; j++) k.glow(x - j * 26, y + d * (8 + j * 9 * q), 22, C, out * (1 - j / 9));
    else if (f === 6) { g.save(); g.globalAlpha *= out * 0.55; g.fillStyle = C; g.beginPath(); for (let j = 0; j <= 40; j++) { const t = j / 40 * 2 * PI, r = (52 + 5 * sin(t * 5 + a * 9)) * q; g.lineTo(x + r * cos(t), y + r * sin(t)); } g.fill(); g.restore(); }
    else { k.ring(x, y, a, C, 150); k.ring(x, y, a - 0.15, '#fffdf2', 110); }
  });
}

// ------------------------------------------------------------------ drawing
let k = Storm.kit(g, '#5bf3ff', 0.7, 1);
const sprites = new Map();
function sprite(id, f) {
  const key = id * 8 + f;
  if (!sprites.has(key)) { const c = Object.assign(document.createElement('canvas'), { width: 160, height: 160 }), l = info.look; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(VoltEngine.render(l.form, l.gear, l.dye, id, f)), 160, 160), 0, 0); if (sprites.size > 80) sprites.clear(); sprites.set(key, c); }
  return sprites.get(key);
}
function volt(x, y, id, dir, z) { g.save(); g.imageSmoothingEnabled = false; g.translate(x, y); g.scale(dir * z, z); g.drawImage(sprite(id, F(clock * 9) % 8), -80, -133); g.restore(); }
function prop(name, x, y, size, rot = 0, alpha = 1, sx = 1, sy = 1) { const m = art[name]; if (!m.complete || size <= 0) return; g.save(); g.globalAlpha *= clamp(alpha, 0, 1); g.translate(x, y); g.scale(sx, sy); g.rotate(rot); g.drawImage(m, -size / 2, -size / 2, size, size); g.restore(); }
function shadow(x, y, w, a) { g.save(); g.globalAlpha *= a; g.fillStyle = '#02050f'; g.beginPath(); g.ellipse(x, y, w, w * 0.16, 0, 0, 7); g.fill(); g.restore(); }
function hoop(y, near) { g.save(); g.beginPath(); g.rect(near ? TB.hoopX - 200 : TB.hoopX, y - 200, 200, 400); g.clip(); prop('hoop', TB.hoopX, y, 226, 0, 1, 0.62); g.restore(); }

function stats(text) { if ($('stats').textContent !== text) $('stats').textContent = text; }
function drawThunderball() {
  const s = sim, b = s.ball, C = color(), v = s.volt, y = Rules.hoopY(s), flat = s.got.clear && !s.got.hoop;
  g.fillStyle = C; g.globalAlpha = 0.75; g.fillRect(105, TB.floor, 1070, 2.5); g.globalAlpha = 1;
  shadow(v.x + 34, TB.floor + 6, 78, 0.5);
  if (!s.got.star) prop('star', s.star.x, s.star.y, 74, 0.14 * sin(clock * 3));
  hoop(y, false); if (flat) hoop(y, true);
  const id = mood && mood.until > clock ? mood.id : 18, held = s.phase === 'rest' && s.got.catch;
  volt(v.x + 34, v.y + 74, id, -1, 2.3);
  if (s.phase === 'aim') {
    const pull = 1 + 0.06 * sin(clock * 5);
    Rules.preview(s).forEach(([px, py], i) => { g.globalAlpha = 0.95 - i * 0.022; g.fillStyle = i % 2 ? '#dff6ff' : C; g.beginPath(); g.arc(px, py, 4, 0, 7); g.fill(); }); g.globalAlpha = 1;
    g.fillStyle = '#081127'; g.fillRect(77, 606, 136, 10); g.fillStyle = '#7bfaf2'; g.fillRect(77, 606, 136 * (0.06 + 0.94 * s.power), 10);
    label(aiming ? 'Release' : 'Drag to aim', b.x, b.y - 52, 20, '#7bfaf2'); shadow(b.x, TB.floor + 6, 34, 0.5); prop('ball', b.x, b.y, 74 * pull, b.rot);
  } else if (!held || s.age < 0.35) {
    const h = clamp((TB.floor - b.y) / 480, 0, 1), dent = info.look.form === 3 && held ? 1 - 0.35 * sin(PI * s.age / 0.35) : 1;
    shadow(b.x, TB.floor + 6, 36 * (1 - 0.55 * h), 0.55 * (1 - 0.6 * h));
    trail.forEach(([x, y2], i) => k.glow(x, y2, 26, C, 0.5 * i / trail.length));
    prop('ball', b.x, b.y, 74, b.rot, held ? 1 - s.age / 0.35 : s.phase === 'rest' ? 1 - ease(0.4, 1, s.age) : 1, dent, 1);
  }
  if (!flat) hoop(y, true);
  stats(`${min(TB.throws, s.n + 1)} / ${TB.throws} throws   •   ${s.score} pts`);
}
function drawHarvest() {
  const s = sim, C = color(), eating = s.phase === 'burst', q = eating ? ease(0.1, 1, s.t - SH.length) : 0, [vx, vy] = SH.volt;
  shadow(vx, vy + 40, 96, 0.5); volt(vx, vy + 40, eating ? (s.targets.length ? 60 : 71) : mood && mood.until > clock ? mood.id : 2, 1, 2.3);
  for (const o of s.targets) {
    const [x0, y0] = Rules.at(o), x = mix(x0, vx + 60, q), y = mix(y0, vy - 45, q), a = ease(0, 0.18, o.age) * (eating ? 1 - ease(0.8, 1, q) : 1 - ease(SH.life - 0.25, SH.life, o.age)), pop = 0.7 + 0.3 * ease(0, 0.18, o.age);
    k.glow(x, y, 58, o.kind === 'mine' ? '#ff416b' : o.kind === 'gold' ? '#ffae17' : C, 0.75 * a);
    prop(o.kind === 'gold' ? 'star' : o.kind, x, y, 88 * pop, o.kind === 'mine' ? o.age * 0.6 : 0.12 * sin(o.age * 4), a);
    if (o.id === s.pick) { g.strokeStyle = '#fffdf2'; g.lineWidth = 4; g.setLineDash([12, 8]); g.beginPath(); g.arc(x, y, 54, 0, 7); g.stroke(); g.setLineDash([]); }
  }
  if (s.chain > 1) label(`Chain × ${s.chain}`, 640, 158, 32, '#ffd98a', 1 - 0.6 * ease(0.7, SH.chain, s.since));
  stats(`00:${String(max(0, Math.ceil(SH.length - s.t))).padStart(2, '0')}   •   ${s.score} pts`);
}
const RX = 360;                                                                    // where he runs on the layout
/** Islands: the art scaled to the platform's width; long ones overlap several. */
function island(x, w, y, alpha = 1) {
  const m = art.island; if (!m.complete) return;
  const n = Math.ceil(w / 330), one = n > 1 ? min(w, w / n * 1.18) : w, S = one * 256 / 238;
  g.save(); g.globalAlpha *= alpha;
  for (let i = 0; i < n; i++) g.drawImage(m, x - 9 * S / 256 + (n > 1 ? i * (w - one) / (n - 1) : 0), y - 0.29 * S, S, S);
  g.restore();
}
function drawRunner() {
  const s = sim, C = color(), X = (x) => x - s.x + RX, out = s.phase === 'end' && !s.won;
  if (!info.calm) for (let j = 0; j < 14; j++) { const x = j * 430 + 240 * rand(j) - 0.65 * s.x; if (x > -200 && x < 1300) island(x, 100 + 20 * F(3 * rand(j + 30)), 190 + 130 * rand(j + 60), 0.22); }
  s.list.forEach((p) => {
    const x = X(p.x); if (x > 1300 || x + p.w < -40) return;
    const late = p.crack && p.hit >= RR.crack ? p.hit - RR.crack : 0, shake = p.crack && p.hit < RR.crack && !info.calm ? 3 * sin(p.hit * 60) : 0, y = p.y + 700 * late * late;
    if (y > 1000) return;
    island(x + shake, p.w, y, 1 - ease(0.3, 0.8, late));
    if (p.crack) { g.save(); g.lineJoin = 'round'; for (const c of [0.36, 0.64]) for (const [w, col] of [[9, '#1a0b18'], [3.5, p.hit !== undefined ? '#ff5a4d' : '#ffb36b']]) { g.globalAlpha = 1 - ease(0.3, 0.8, late); g.lineWidth = w; g.strokeStyle = col; g.beginPath(); g.moveTo(x + shake + p.w * c - 8, y - 12); g.lineTo(x + shake + p.w * c + 9, y + 9); g.lineTo(x + shake + p.w * c - 7, y + 27); g.lineTo(x + shake + p.w * c + 6, y + 48); g.stroke(); } g.restore(); }
    if (p.cp && p.cp < 6) { const f = X(p.cp * RR.every), on = s.cp >= p.cp; g.fillStyle = '#081127'; g.fillRect(f - 4, y - 104, 8, 106); g.fillStyle = on ? '#7bfaf2' : '#6f7f9e'; g.beginPath(); g.moveTo(f + 4, y - 102); g.lineTo(f + 62, y - 84); g.lineTo(f + 4, y - 62); g.fill(); label(`${p.cp * 100} m`, f, y - 116, 18, on ? '#7bfaf2' : '#e8eefc'); }
    if (p.cp === 6) { k.glow(X(RR.goal), y - 92, 150, C, 0.7); prop('portal', X(RR.goal), y - 92, 210); }
  });
  for (const q of s.shards) { const x = X(q.x); if (!q.got && x > -60 && x < 1340) { k.glow(x, q.y, 46, '#c46bff', 0.6); prop('shard', x, q.y + 6 * sin(clock * 3 + q.x), 66, 0.12 * sin(clock * 2 + q.x)); } }
  if (!out) {
    const id = s.won ? 71 : s.on !== null ? 9 : s.vy >= RR.dive - 1 ? 20 : s.vy < 0 ? 13 : 19;
    if (!s.won && !info.calm) for (let j = 1; j < 7; j++) k.glow(RX - 26 * j, s.y - 48, 24 - 2 * j, C, 0.32 * (1 - j / 7));
    if (s.on !== null) shadow(RX, s.y + 2, 62, 0.4);
    volt(RX, s.y + 2, id, 1, s.won ? 1.9 * (1 - ease(0.5, 0, s.wait)) : 1.9);
  }
  stats(`${Rules.metres(s)} m   •   ${s.got} ${s.got === 1 ? 'shard' : 'shards'}   •   ${s.tries} ${s.tries === 1 ? 'try' : 'tries'}${s.rescue ? ' + rescue' : ''}`);
}
/** Everything in the air, farthest first; what has passed him is drawn over him. */
function drawSkybreaker() {
  const s = sim, C = color(), draws = [];
  if (!info.calm) { g.strokeStyle = '#a9c8ff'; g.lineWidth = 1.5; for (let j = 0; j < 26; j++) { const q = (rand(j) + clock * 0.55) % 1, b = 2 * PI * rand(j + 50), r = 120 + 900 * q * q, r2 = r + 90 * q; g.globalAlpha = 0.3 * q; g.beginPath(); g.moveTo(SK.van[0] + r * cos(b), SK.van[1] + r * 0.6 * sin(b)); g.lineTo(SK.van[0] + r2 * cos(b), SK.van[1] + r2 * 0.6 * sin(b)); g.stroke(); } g.globalAlpha = 1; }
  const warn = (x, y, left, r) => { const p = clamp(left / SK.warn, 0, 1); g.save(); g.lineWidth = 4; g.strokeStyle = '#ff6a4d'; g.globalAlpha = 0.95; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.lineWidth = 3; g.globalAlpha = 0.6; g.beginPath(); g.arc(x, y, r * (1 + 1.1 * p), 0, 7); g.stroke(); g.restore(); };
  for (const o of s.objs) draws.push([o.z, () => {
    const [x, y, q] = Rules.project(o.x, o.y, o.z), a = ease(0, 0.35, o.age) * (o.z < 0 ? 1 + o.z / 0.12 : 1);
    if (o.kind === 'hoop') return prop('hoop', x, y, 300 * q, 0, a);
    const locked = Math.hypot(o.x - s.x, o.y - s.y) < SK.aim && o.z > 0;
    prop('drone', x, y + (info.calm ? 0 : 5 * q * sin(o.age * 7)), 300 * q, 0, a);
    if (o.z > 0) { g.save(); g.globalAlpha = 0.9 * a; g.strokeStyle = locked ? '#7bfaf2' : '#ffb36b'; g.lineWidth = locked ? 4 : 2; g.beginPath(); g.arc(x, y, 165 * q, 0, 7); g.stroke(); for (let j = 0; j < 3; j++) { g.fillStyle = j < o.hp ? '#ffd76a' : '#39435c'; g.fillRect(x - 25 + 18 * j, y + 175 * q + 6, 14, 6); } g.restore(); }
    if (!o.holds && o.z > 0 && o.z * SK.ramTime < SK.warn) warn(o.x, o.y, o.z * SK.ramTime, 78);
  }]);
  for (const q of s.shots) draws.push([q.z, () => { const [x, y, z] = Rules.project(q.x, q.y, q.z); k.glow(x, y, 60 * z, C); k.glow(x, y, 24 * z, '#fffdf2'); }]);
  draws.push([0, () => {
    if (s.phase === 'end' && !s.hull) { g.save(); g.globalAlpha *= clamp(s.wait, 0, 1); volt(s.x, s.y + 62 + 160 * (1.3 - s.wait), 41, 1, 1.9); g.restore(); return; }
    if (s.phase === 'play') { const [x, y] = Rules.project(s.x, s.y, SK.hold); g.save(); g.strokeStyle = C; g.globalAlpha = 0.75; g.lineWidth = 2.5; g.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + 7 * a, y + 7 * b); g.lineTo(x + 18 * a, y + 18 * b); } g.stroke(); g.restore(); }      // where his shots go
    if (s.dodge > 0) for (const d of [-44, 44]) { g.save(); g.globalAlpha *= 0.35; volt(s.x + d, s.y + 62, 17, 1, 1.9); g.restore(); }
    g.save(); g.globalAlpha *= s.dodge > 0 ? 0.5 : s.grace > 0 ? (info.calm ? 0.6 : 0.65 + 0.3 * sin(clock * 24)) : 1; volt(s.x, s.y + 62, 17, 1, 1.9); g.restore();
  }]);
  draws.sort((a, b) => b[0] - a[0]).forEach((d) => d[1]());
  for (const b of s.bolts) { const p = b.age / SK.warn, [x0, y0, q] = Rules.project(b.sx, b.sy, SK.hold), x = mix(x0, b.x, p * p), y = mix(y0, b.y, p * p); warn(b.x, b.y, SK.warn - b.age, 44); k.glow(x, y, mix(60 * q, 74, p * p), '#ff416b'); k.glow(x, y, mix(24 * q, 30, p * p), '#ffe3d0'); }
  for (let j = 0; j < SK.hull; j++) prop('heart', 62 + 46 * j, 142, 50, 0, j < s.hull ? 1 : 0.2);
  $('dodge').classList.toggle('wait', s.cool > 0);
  stats(`Wave ${s.wave} / ${SK.waves}   •   ${s.hull} ${s.hull === 1 ? 'hit' : 'hits'} left   •   ${s.score} pts`);
}
function drawGuardian() {
  const s = sim, C = color(), left = max(0, Math.ceil(PG.length - s.t));
  g.fillStyle = '#060a22'; g.globalAlpha = 0.34; g.fillRect(0, 0, 1280, 720); g.globalAlpha = 1;                        // the storm
  PG.sites.forEach(([name, x, y], i) => {
    const w = s.warns.find((o) => o.site === i), up = s.shield?.site === i;
    if (!s.safe[i]) { g.save(); const m = g.createRadialGradient(x, y, 20, x, y, 130); m.addColorStop(0, '#04060fe6'); m.addColorStop(1, '#04060f00'); g.fillStyle = m; g.fillRect(x - 130, y - 130, 260, 260); g.restore(); label(`${name} closed`, x, y + 8, 22, '#ff9aa5'); return; }
    label(`${i + 1}  ${name}`, x, y + 96, 20, w ? '#fff2d3' : '#cbd7ee', w || up ? 1 : 0.85);
    if (w) {
      const rest = PG.warn - w.age, now = rest <= PG.shield, c = now ? '#7bfaf2' : '#ffb36b';
      g.save(); g.lineWidth = 5; g.strokeStyle = c; g.beginPath(); g.arc(x, y, 70, 0, 7); g.stroke(); g.lineWidth = 9; g.beginPath(); g.arc(x, y, 82, -PI / 2, -PI / 2 + 2 * PI * rest / PG.warn); g.stroke(); g.restore();
      if (!up) label(now ? 'Now' : 'Wait', x, y + 9, 28, c);
    }
    if (up) { k.glow(x, y, 120, C, 0.5); prop('shield', x, y, 118 * (0.8 + 0.2 * ease(0, 0.12, PG.shield - s.shield.left))); g.save(); g.strokeStyle = C; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 60, -PI / 2, -PI / 2 + 2 * PI * s.shield.left / PG.shield); g.stroke(); g.restore(); }
  });
  if (s.lost) { const { kind, x, y, age } = s.lost, a = ease(0, 0.2, age) * (1 - ease(PG.stay - 0.25, PG.stay, age)); k.glow(x, y, 90, '#ffd76a', 0.6 * a); prop(kind, x, y + (info.calm ? 0 : 5 * sin(clock * 6)), kind === 'boat' ? 110 : 84, 0, a); label('R', x, y - 56, 24, '#ffd76a', a); }
  const go = s.going, spot2 = go ? [go.x, go.y - 40] : [[560, 330], [980, 440], [1040, 260]][s.place], q = go ? ease(0, PG.rescue * 0.8, go.age) : 1;
  const near = go ? q : 1 - Math.exp(-8 * (clock - hero.at)), fx2 = mix(hero.x, spot2[0], near), fy = mix(hero.y, spot2[1], near); hero.at = clock;
  if (Math.abs(fx2 - hero.x) > 1.5) hero.dir = fx2 > hero.x ? 1 : -1; else if (!go) hero.dir = PG.sites[s.place][1] > hero.x ? 1 : -1;
  hero.x = fx2; hero.y = fy;
  if (go) prop(go.kind, go.x, go.y, go.kind === 'boat' ? 110 : 84);
  volt(hero.x, hero.y + 62 + (info.calm ? 0 : 7 * sin(clock * 2.4)), go ? 17 : 18, hero.dir, 1.9);
  stats(`00:${String(left).padStart(2, '0')}   •   ${Rules.saved(s)} / 3 safe   •   ${s.score} pts`);
}
function draw() {
  const d = u * devicePixelRatio;
  g.setTransform(d, 0, 0, d, 0, 0); g.globalAlpha = 1;
  const place = playing() && sim?.game === 'guardian' ? art.harbour : art.night;
  if (sceneOf !== place) scene = wide = null;
  if (!scene && place.complete) {                                            // scaled once per window size, not once per frame
    scene = Object.assign(document.createElement('canvas'), { width: view.width, height: view.height });
    const c = scene.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(place, 0, 0, scene.width, scene.height); sceneOf = place;
  }
  if (scene) {
    if (sim?.game === 'runner' && !info.calm) {
      if (!wide) {                                                                 // two views blended over 200 units, long enough for the whole run
        const px = scene.width / 1280, fade = Object.assign(document.createElement('canvas'), { width: scene.width, height: scene.height }), f = fade.getContext('2d'), m = f.createLinearGradient(0, 0, 200 * px, 0);
        f.drawImage(scene, 0, 0); m.addColorStop(0, '#0000'); m.addColorStop(1, '#000'); f.globalCompositeOperation = 'destination-in'; f.fillStyle = m; f.fillRect(0, 0, fade.width, fade.height);
        wide = Object.assign(document.createElement('canvas'), { width: Math.round(2360 * px), height: scene.height }); const c = wide.getContext('2d'); c.drawImage(scene, 0, 0); c.drawImage(fade, Math.round(1080 * px), 0);
      }
      g.drawImage(wide, -min(1080, max(0, sim.x) * 0.15), 0, 2360, 720);
    } else g.drawImage(scene, 0, 0, 1280, 720);
  }
  if (!playing() || !sim) return;
  k = Storm.kit(g, color(), info.calm ? 0.35 : 0.8, 1 / d);
  ({ harvest: drawHarvest, runner: drawRunner, skybreaker: drawSkybreaker, guardian: drawGuardian }[sim.game] || drawThunderball)();
  for (const e of fx) e.paint(e.age);
  if (count > 0 && !paused()) label(String(Math.ceil(count / 0.6)), 640, 390, 120, '#fff2d3');
}
function layout() {
  u = min(innerWidth / 1280, innerHeight / 720);
  const st = $('stage').style, w = Math.round(1280 * u), h = Math.round(720 * u);
  st.width = w + 'px'; st.height = h + 'px'; st.left = Math.round((innerWidth - w) / 2) + 'px'; st.top = Math.round((innerHeight - h) / 2) + 'px';
  document.documentElement.style.setProperty('--u', u + 'px'); body.classList.toggle('small', u < 0.62);
  scene = wide = null; view.width = Math.round(w * devicePixelRatio); view.height = Math.round(h * devicePixelRatio); draw();
}

// ------------------------------------------------------------------ input (only while this window has focus)
const spot = (e) => { const r = view.getBoundingClientRect(); return [(e.clientX - r.left) / u, (e.clientY - r.top) / u]; };
const steer = (e) => { const a = Rules.aimAt(...spot(e)); aiming = { ok: !!a }; if (a) Object.assign(sim, a); };
view.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || !live()) return;
  view.focus();
  if (sim.in) { view.setPointerCapture(e.pointerId); aiming = { id: e.pointerId }; sim.in.goal = spot(e); }
  else if (sim.game === 'guardian') Rules.select(sim, ...spot(e), max(PG.r, 28 / u));
  else if (sim.game === 'runner') touch = { held: 0, y: spot(e)[1] };
  else if (sim.game === 'harvest') Rules.tap(sim, ...spot(e), max(SH.r, 28 / u));
  else if (sim.phase === 'aim') { view.setPointerCapture(e.pointerId); steer(e); }
});
view.addEventListener('pointermove', (e) => { if (!live()) return; if (touch && spot(e)[1] - touch.y > 24) { touch = null; Rules.dive(sim); } if (sim.in) { if (aiming?.id === e.pointerId) sim.in.goal = spot(e); } else if (sim.game === 'harvest') sim.pointer = spot(e); else if (aiming && sim.phase === 'aim') steer(e); });
view.addEventListener('pointerup', (e) => { if (sim?.in) { if (aiming?.id === e.pointerId) { aiming = null; sim.in.goal = null; } return; } if (e.button === 0 && touch && live()) { touch = null; Rules.jump(sim); } if (e.button === 0 && aiming && live()) { const ok = aiming.ok; aiming = null; if (ok) Rules.launch(sim); } });
view.addEventListener('pointercancel', () => { aiming = touch = null; if (sim?.in) sim.in.goal = null; });
view.addEventListener('mousedown', (e) => { if (e.button === 2 && !sim?.in) aiming = null; });
addEventListener('contextmenu', (e) => { e.preventDefault(); if (!sim?.in) aiming = null; });
addEventListener('keydown', (e) => {
  if (!playing()) { if (e.key === 'Escape' && body.dataset.screen !== 'menu') menu(); return; }
  if (e.key === 'Escape') { if (aiming && !sim.in) aiming = null; else if (paused()) resume(); else pause(); return; }
  if (!live() || e.target.closest?.('button')) return;
  if (sim.in) {
    if (e.key.startsWith('Arrow') || e.key === ' ') { e.preventDefault(); keys.add(e.key); } else if (e.key === 'Shift' && !e.repeat) Rules.evade(sim);
    return;
  }
  if (sim.game === 'guardian') { if (!e.repeat) { if ('123'.includes(e.key)) Rules.guard(sim, e.key - 1); else if (e.key.toLowerCase() === 'r') Rules.rescue(sim); } return; }
  const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
  if (dir) {
    e.preventDefault();
    if (sim.game === 'runner') { if (!e.repeat) { if (dir[1] < 0) Rules.dive(sim); else if (dir[1] > 0) Rules.jump(sim); } }
    else if (sim.game === 'harvest') Rules.cycle(sim, dir[0] || -dir[1]);
    else if (sim.phase === 'aim') { sim.power = clamp(sim.power + dir[0] * 0.02, 0, 1); sim.angle = clamp(sim.angle + dir[1] * 1.5, 5, 85); }
  } else if (e.key === ' ') {
    e.preventDefault(); if (e.repeat) return;
    if (sim.game === 'runner') Rules.jump(sim);
    else if (sim.game === 'harvest') { const o = Rules.picked(sim); if (o) { Rules.collect(sim, o); Rules.cycle(sim, 1); } } else if (!aiming) Rules.launch(sim);
  }
});
addEventListener('keyup', (e) => keys.delete(e.key));
$('act').addEventListener('mousedown', (e) => e.preventDefault());                    // the keyboard stays with the game
$('fire').addEventListener('pointerdown', (e) => { if (e.button === 0 && live()) { firing = true; $('fire').setPointerCapture(e.pointerId); } });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) $('fire').addEventListener(n, () => { firing = false; });
$('dodge').addEventListener('pointerdown', (e) => { if (e.button === 0 && live()) Rules.evade(sim); });
for (const b of document.querySelectorAll('button[data-game]')) b.addEventListener('click', () => choose(b.dataset.game));
for (const b of document.querySelectorAll('[data-back]')) b.addEventListener('click', menu);
$('start').addEventListener('click', start); $('again').addEventListener('click', start);
$('pause').addEventListener('click', pause); $('resume').addEventListener('click', resume);
$('stop').addEventListener('click', stop); $('stop2').addEventListener('click', stop);
$('helpButton').addEventListener('click', () => { pause(); body.classList.toggle('help'); $('helpButton').setAttribute('aria-expanded', body.classList.contains('help')); });
window.arcade.on('open', (name) => { if (!playing()) choose(name); });
window.arcade.on('pause', pause);
window.arcade.on('stop', () => { if (playing()) menu(); });
addEventListener('resize', layout);
for (const m of Object.values(art)) m.addEventListener('load', () => { if (!raf) draw(); });
window.arcade.state().then((st) => { if (st) info = st; layout(); if (st?.first) choose(st.first); else menu(); });
window.__arena = { get sim() { return sim; }, get count() { return count; }, get paused() { return paused(); }, cost: () => { const t = performance.now(); for (let i = 0; i < 20; i++) draw(); g.getImageData(0, 0, 1, 1); return (performance.now() - t) / 20; } };
