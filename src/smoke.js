'use strict';
// End-to-end smoke test inside real Electron: `npm run smoke`. Prints PASS/FAIL lines, exits 0 on success.
const fs = require('fs');
const path = require('path');
const { screen } = require('electron');
const { spawn } = require('child_process');
const C = require('./config');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function check(name, ok, detail = '') {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`);
}
async function until(fn, ms = 5000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await fn()) return true; await wait(50); }
  return false;
}
const labels = (menu) => menu.items.map((i) => i.label);
/** VOLT_CAPTURE=<dir>: save screenshots of windows for a human to look at. */
async function capture(win, name) {
  const dir = process.env.VOLT_CAPTURE;
  if (dir && win && !win.isDestroyed()) fs.writeFileSync(path.join(dir, name + '.png'), (await win.webContents.capturePage()).toPNG());
}

/** VOLT_SHOWCASE=<dir>: dev only. Stage Volt on the real desktop over a plain backdrop and save full-screen shots for the README. */
async function showcase(x) {
  const { BrowserWindow, desktopCapturer } = require('electron');
  const dir = process.env.VOLT_SHOWCASE, d = screen.getPrimaryDisplay(), wa = d.workArea;
  // the backdrop hides the user's own windows and wallpaper; pets and overlays sit above it at 'screen-saver' level
  const back = new BrowserWindow({ ...wa, frame: false, focusable: false, skipTaskbar: true, resizable: false, show: false, backgroundColor: '#0f5c8f' });
  back.setAlwaysOnTop(true, 'floating'); back.setIgnoreMouseEvents(true);
  back.loadURL('data:text/html,' + encodeURIComponent('<body style="margin:0;height:100vh;background:radial-gradient(ellipse at 30% 20%,#7fc4f0 0%,#2f7fc0 45%,#123f70 100%)"></body>'));
  await until(() => !back.webContents.isLoading(), 5000); back.showInactive();
  const shot = async (name) => {
    const [src] = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: Math.round(d.size.width * d.scaleFactor), height: Math.round(d.size.height * d.scaleFactor) } });
    fs.writeFileSync(path.join(dir, name + '.png'), src.thumbnail.toPNG());
  };
  await until(() => x.pet && x.pet.isVisible()); await wait(1500);
  x.setBuddy(true); await wait(4000);
  const lw = x.lw; lw.setEnabled(true); lw.set('ribbon', true); lw.set('realm', 0); await wait(5000);
  x.main.think('heart', 30); x.buddy.think('spark', 30); await wait(1500);
  await shot('desktop-home');
  lw.startBattle('showcase'); await wait(3500); await shot('desktop-battle');
  await wait(2500); await shot('desktop-battle-2');
  lw.cancelAll('showcase'); await wait(1500);
  lw.setEnabled(false); x.setBuddy(false); x.setSandbox(true);
  for (const i of [0, 5, 7]) { x.setForm(i); await wait(1500); x.main.brain.previewPower(); await until(() => x.brain.stepT > require('./storm').CUES[i] - 0.15, 9000); await shot('desktop-charge-' + i); await until(() => x.brain.stepT > require('./storm').CUES[i] + 0.3, 3000); await shot('desktop-power-' + i); await wait(3500); }
  x.fx.setSnow(true); await wait(9000); await shot('desktop-snow');
  x.fx.setSnow(false); back.destroy(); x.app.quit();
}

/** Stormbound powers: one actor, one overlay, one reward, clean cancel. VOLT_SMOKE=powers runs only this, VOLT_SMOKE=rest everything else. */
async function powers(x) {
  const { brain, progress } = x;
  const main = x.main, pst = () => x.pet.webContents.executeJavaScript('window.__volt.stats()');
  const fst = async () => { const w = [...x.fx.wins.values()][0]; return w && !w.webContents.isLoading() ? w.webContents.executeJavaScript('window.__fx.stats()') : { storms: 0 }; };
  const quiet = async () => { await until(() => !main.script && brain.mode === 'ground', 5000); brain.stopPower(); await until(() => !x.fx.storms.size, 2000); };
  const sandbox0 = progress.data.prefs.sandbox, form0 = progress.data.form, look0 = JSON.stringify(progress.data.looks);
  x.setSandbox(true);
  const bad = [], times = [];
  for (let i = 0; i < 8; i++) for (const what of ['charge', 'lightning_breath']) {
    if (progress.data.form !== i) x.setForm(i);
    await quiet();
    x.command(what);
      const synced = await until(async () => { const [p, f] = await Promise.all([pst(), fst()]); return p.storm?.i === i && f.storms === 1; }, 3000);
    const cue = require('./storm').CUES[i];
    await until(() => !brain.step.data.storm || brain.stepT > (what === 'charge' ? cue * 0.8 : 0.45 + 0.5), 5000);
    if (what === 'lightning_breath') { const f = await fst(); times.push(+f.stormP95?.toFixed(1)); await capture([...x.fx.wins.values()][0], 'power-' + i); await capture(x.pet, 'power-body-' + i); }
    const r = x.pet.getBounds(), onIt = Math.abs(r.x + 80 * main.px - brain.x) <= 1 && Math.abs(r.y + 133 * main.px - (brain.y - brain.lift)) <= 1;
    if (!synced || !onIt) bad.push([i, what, synced, onIt].join());
  }
  check('all eight Charges and Breaths play: body and light together, window on the moving feet', !bad.length, bad.join(' ') || 'draw p95 ms ' + times.join());
  check('power light draws within a 33 ms tick (p95)', times.every((t) => t < 33), times.join());
  await quiet(); x.setForm(0); await quiet();
  { progress.cooldowns = {}; const px = progress.data.xp; x.command('charge'); const a = progress.data.xp; await until(() => !brain.step.data.storm, 5000); check('one Charge gives exactly one reward', progress.data.xp === a && a - px === C.XP.charge[0], `${px} -> ${a}`); }
  for (const [name, stop] of [['dragging', () => { x.onPress(); return until(() => brain.mode === 'drag', 1500); }], ['pausing', () => x.setPaused(true)], ['hiding', () => main.setHidden(true)]]) {
    await quiet(); x.command('lightning_breath'); await until(async () => (await fst()).storms === 1, 3000);
    await stop();
    const cleared = await until(async () => !x.fx.storms.size && !(await pst()).storm && !(await fst()).storms, 1500);
    check(`${name} mid-power clears body pose and light`, cleared && brain.lift === 0);
    if (name === 'dragging') { x.onRelease(); await until(() => brain.mode === 'ground', 4000); }
    x.setPaused(false); main.setHidden(false);
  }
  await quiet(); x.setPaused(true);                                   // no ticks: send one tinted power frame ourselves
  x.pet.webContents.send('frame', { action: 'charge', frame: 0, flip: false, storm: { i: 0, kind: 'charge', age: 1 }, tint: { to: 3, from: 3, mix: 1 } });
  await wait(150);
  { const p = await pst(); check('living colour stays on during a power', !!p.storm && p.tint?.to === 3 && p.opaque > 500); }
  x.setPaused(false); await quiet();
  progress.data.prefs.effects = 'off'; x.command('charge'); await wait(400);
  check('Power effects off: the pose plays, no overlay light', !!(await pst()).storm && !x.fx.storms.size);
  progress.data.prefs.effects = 'balanced'; await quiet();
  // natural auras: his own behaviour goes on, the light plays once and leaves
  const missing = [];
  for (let i = 0; i < 8; i++) {
    x.setForm(i); await quiet(); main.aura = null; await until(() => !x.fx.storms.size, 1500);
    x.startAura(main);
    if (!await until(async () => (await fst()).storms === 1, 2500)) missing.push(i);
    await wait(900); await capture([...x.fx.wins.values()][0], 'aura-' + i);
    if ((await pst()).storm) missing.push('pose' + i);
  }
  check('all eight natural auras draw without taking over his body', !missing.length, missing.join());
  check('an aura plays once and tidies up', await until(() => !main.aura && !x.fx.storms.size, 4000));
  x.startAura(main); x.setPaused(true); check('pause clears an aura', !main.aura && !x.fx.storms.size); x.setPaused(false);
  x.startAura(main); await wait(100); x.command('charge'); await wait(200); check('a power replaces an aura', !main.aura && !!brain.step.data.storm);
  await quiet(); x.setForm(5); await quiet(); main.aura = null; brain.facing = -brain.facing;
  check('a real event (Nox turning) starts one', await until(() => !!main.aura, 1000));
  progress.data.prefs.aura = 'off'; await wait(100); check('Natural aura off stops it', !main.aura); progress.data.prefs.aura = 'dynamic';
  x.setForm(form0); x.setSandbox(sandbox0);
  check('powers never touched outfits or form', JSON.stringify(progress.data.looks) === look0 && progress.data.form === form0);
}

/** Every desktop stunt in the live app. VOLT_SMOKE=stunts runs only this. */
async function stunts(x) {
  const { brain } = x, main = x.main, S = require('./stunts'), names = require('./legend/lore').modes;
  const home = async () => { if (main.script) main.endScript('cancel'); await until(() => !main.script && brain.mode === 'ground' && brain.surfaceId === null, 6000); };
  const bad = [];
  for (let i = 0; i < 12; i++) {
    await home(); x.stuntStart(i);
    if (!await until(() => !!x.stunt, 3000)) { bad.push(names[i] + ' never started'); continue; }
    const seen = await until(async () => { const w = [...x.fx.wins.values()][0]; return w && x.fx.ready(x.stunt?.d) && (await w.webContents.executeJavaScript('window.__fx.stats()')).storms === 1; }, 3000);
    if (!seen) bad.push(names[i] + ' has no props');
    const half = S.DUR[i] * 0.5; await until(() => !x.stunt || x.stunt.age >= half, 9000);
    if (x.stunt) { const w = [...x.fx.wins.values()][0]; await capture(w, 'stunt-' + i); if (i % 3) x.stunt.age = S.DUR[i] - 0.7; }      // a third play in full, the rest skip to their last beat
    if (!await until(() => !x.stunt && !main.script, 9000)) bad.push(names[i] + ' never ended');
    await wait(60);
    const wa = x.displayFor(brain.x, brain.y).workArea;
    if (x.fx.storms.has('stunt') || brain.x < wa.x || brain.x > wa.x + wa.width || !['ground', 'fall'].includes(brain.mode)) bad.push(`${names[i]} left ${JSON.stringify([[...x.fx.storms.keys()], brain.x, brain.mode])}`);
  }
  check('all twelve stunts play in the live app and hand him back safely', !bad.length, bad.join('; '));
  const stops = [];
  for (const [n, stop] of [['End stunt', () => x.petMenu().items.find((it) => it.label === 'Desktop stunts').submenu.items.find((it) => it.label === 'End stunt').click()],
    ['touch', () => x.onPress()], ['pause', () => x.setPaused(true)], ['size', () => { const z = x.state().zoom; x.setZoom(z === 2 ? 1.5 : 2); setTimeout(() => x.setZoom(z), 300); }], ['effects off', () => { x.progress.data.prefs.effects = 'off'; }]]) {
    for (const at of [0.2, 2.9]) {
      await home(); x.stuntStart(4); await until(() => x.stunt?.age > at, 5000); stop(); await wait(250);
      if (n === 'effects off') { if (x.fx.storms.has('stunt') || !x.stunt) stops.push(n); x.progress.data.prefs.effects = 'balanced'; } else if (x.stunt || main.script || x.fx.storms.has('stunt')) stops.push(`${n}@${at}`);
      x.setPaused(false); main.press = null;
      if (n !== 'effects off' && !await until(() => brain.mode === 'ground' && brain.y === x.displayFor(brain.x, brain.y).workArea.y + x.displayFor(brain.x, brain.y).workArea.height, 5000)) stops.push(`${n}@${at} stranded`);
    }
  }
  check('stunts stop cleanly from the menu, a touch, pause and a size change; Effects off keeps only the moves', !stops.length, stops.join('; '));
  await home();
}

/** Hands on the arena window: real mouse and key events, and what it shows. */
function arenaTools(x) {
  const { main } = x, d = x.progress.data, A = x.arcade, labels = (m) => m.items.map((i) => i.label);
  const js = (s) => A.win.webContents.executeJavaScript(s), text = (id) => js(`document.getElementById('${id}').textContent`), screenIs = (n) => until(() => js(`document.body.dataset.screen === '${n}'`), 4000);
  const key = async (keyCode) => { for (const type of keyCode === 'Enter' ? ['keyDown', 'char', 'keyUp'] : ['keyDown', 'keyUp']) A.win.webContents.sendInputEvent({ type, keyCode }); await wait(40); };
  const at = (X, Y) => js(`(() => { const r = document.getElementById('view').getBoundingClientRect(); return { x: Math.round(r.left + ${X} * r.width / 1280), y: Math.round(r.top + ${Y} * r.height / 720) }; })()`);
  const mouse = async (type, X, Y, button = 'left') => { A.win.webContents.sendInputEvent({ type, ...(await at(X, Y)), button, clickCount: 1 }); await wait(30); };
  const press = (id) => js(`document.getElementById('${id}').click()`), ready = () => until(() => js('__arena.sim && __arena.count <= 0 && !__arena.paused'), 5000);
  const stats = () => [d.stats.games, d.stats.fetches, d.stats.sparks, d.stats.wishes].join();
  const play = async (n) => { x.petMenu().items.find((i) => i.label === 'Games').submenu.items[n].click(); await until(() => A.win && !A.win.webContents.isLoading(), 6000); A.win.focus(); await screenIs('intro'); };
  return { main, d, A, labels, js, text, screenIs, key, at, mouse, press, ready, stats, play };
}

/** Skybreaker and Pebblewick Guardian, played the same way. VOLT_SMOKE=arcade2 runs only this. */
async function arcade2(x) {
  const { main, d, A, js, text, screenIs, key, at, mouse, press, ready, stats, play } = arenaTools(x);
  const limit = require('electron').powerMonitor.isOnBatteryPower() ? 60 : 30, send = (type, keyCode) => A.win.webContents.sendInputEvent({ type, keyCode });
  const p95 = () => js("new Promise((ok) => { const v = []; let p = performance.now(); const f = (n) => { v.push(n - p); p = n; v.length < 90 ? requestAnimationFrame(f) : ok(v.slice(5).sort((a, b) => a - b)[80]); }; requestAnimationFrame(f); })");

  await play(3); check('Skybreaker shows its instructions first', await text('introTitle') === 'Skybreaker' && !A.playing); await capture(A.win, 'sky-intro');
  await key('Enter'); await ready();
  const x0 = await js('__arena.sim.x'); send('keyDown', 'Right'); await wait(300); const x1 = await js('__arena.sim.x'); send('keyUp', 'Right'); await wait(60); const x2 = await js('__arena.sim.x'); await wait(150);
  check('arrows steer while held and stop when released', x1 > x0 + 80 && await js('__arena.sim.x') === x2, [x0, x1, x2].join());
  await mouse('mouseDown', 300, 300); await until(() => js('Math.hypot(__arena.sim.x - 300, __arena.sim.y - 300) < 1'), 2500); const dragged = await js('[__arena.sim.x, __arena.sim.y].map(Math.round).join()'); await mouse('mouseUp', 300, 300);
  check('dragging steers him to the pointer', dragged === '300,300', dragged);
  send('keyDown', 'Space'); await wait(400); const shots = await js('__arena.sim.shots.length'); send('keyUp', 'Space');
  check('holding Space fires', shots >= 2, String(shots));
  send('keyDown', 'Shift'); send('keyUp', 'Shift'); await wait(40); check('Shift dodges', await js('__arena.sim.cool > 2'));
  const b = await js("(() => { const r = document.getElementById('fire').getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), h: r.height }; })()");
  await js("__arena.sim.shots = []; void 0"); await wait(450);
  A.win.webContents.sendInputEvent({ type: 'mouseDown', x: b.x, y: b.y, button: 'left', clickCount: 1 }); await wait(400); const byButton = await js('__arena.sim.shots.length'); A.win.webContents.sendInputEvent({ type: 'mouseUp', x: b.x, y: b.y, button: 'left', clickCount: 1 }); await wait(500);
  check('the Fire button fires only while held, and leaves the keyboard with the game', byButton >= 1 && b.h >= 36 && await js("!__arena.sim.shots.length && document.activeElement.id === 'view'"), JSON.stringify([byButton, b.h]));
  send('keyDown', 'Left'); await wait(50); await key('Escape'); const held = await js('[__arena.paused, __arena.sim.t].join()'); await wait(250); const still = await js('[__arena.paused, __arena.sim.t].join()'); send('keyUp', 'Left'); await key('Escape'); await ready(); const a0 = await js('__arena.sim.x'); await wait(150);
  check('pausing freezes the flight and lets go of held keys', held === still && held.startsWith('true') && a0 === await js('__arena.sim.x'), held);
  await until(() => js("__arena.sim.objs.some((o) => o.z < 0.25 && o.z > 0)"), 6000); await capture(A.win, 'sky-hoops');
  await js('Object.assign(__arena.sim, { wave: 2, waves: 1, w: 0, next: 0, hoop: 0.1, objs: [], hull: 3 }); void 0'); await until(() => js("__arena.sim.objs.some((o) => o.kind === 'drone' && o.z < 0.22)"), 6000); await capture(A.win, 'sky-ram');
  await js('Object.assign(__arena.sim, { wave: 3, waves: 2, w: 0, next: 0, hoop: 0.1, objs: [], hull: 3 }); void 0'); const fps = p95(); await until(() => js('__arena.sim.bolts.length > 1 && __arena.sim.bolts[0].age > 0.5'), 9000); await capture(A.win, 'sky-volley');
  const pace = await fps, cost = await js('__arena.cost()'), games = d.stats.games;
  await js('Object.assign(__arena.sim, { hull: 3, grace: 5, w: 19.9 }); void 0'); await wait(1900); await capture(A.win, 'sky-won'); await screenIs('done'); await wait(100); await capture(A.win, 'sky-done');
  check('three waves end the flight with one saved result', /All three waves/.test(await text('highlight')) && d.stats.games === games + 1 && d.best.skybreaker === Number((await text('points')).split(' ')[0]) && main.win.isVisible(), JSON.stringify([await text('highlight'), d.best]));
  await press('again'); await ready(); await js('__arena.sim.hull = 1; __arena.sim.bolts.push({ x: __arena.sim.x, y: __arena.sim.y, sx: 640, sy: 300, age: 0.5 }); void 0'); await screenIs('done');
  check('the last hit ends the flight', /Down in the first wave/.test(await text('highlight')), await text('highlight'));
  check('Skybreaker keeps a steady frame rate', pace < limit && cost < 8, `p95 ${pace.toFixed(1)} ms between frames, ${cost.toFixed(1)} ms to draw one`);
  await js("document.querySelector('#done [data-back]').click()"); await wait(200); await capture(A.win, 'arcade-menu-five');
  check('Games lists all five without scrolling', await js("document.querySelectorAll('#cards button').length === 5 && document.getElementById('menu').scrollHeight <= document.getElementById('menu').clientHeight && document.activeElement.dataset.game === 'skybreaker'"));

  await play(4); await capture(A.win, 'guard-intro'); await key('Enter'); await ready();
  const site = async () => { await until(() => js('__arena.sim.warns[0]?.age > 0.85 && !__arena.sim.shield'), 12000); return js('__arena.sim.warns[0]?.site'); };
  const i = await site(); await key(String(i + 1)); await wait(150); await capture(A.win, 'guard-shield'); await until(() => js('__arena.sim.guards === 1'), 3000);
  check('a number key shields the warned site', await js('__arena.sim.guards === 1 && __arena.sim.score === 50'));
  await until(() => js('Boolean(__arena.sim.lost?.age > 0.2)'), 9000); await capture(A.win, 'guard-stranded'); const l = await js('__arena.sim.lost'); if (l) { await mouse('mouseDown', l.x, l.y); await mouse('mouseUp', l.x, l.y); } await until(() => js('__arena.sim.rescues === 1'), 2000);
  check('a click sends Volt on a rescue', await js('__arena.sim.rescues === 1'));
  const [, X, Y] = await js(`Rules.PG.sites[${await site()}]`); await mouse('mouseDown', X, Y); await mouse('mouseUp', X, Y); const clicked = await js('Boolean(__arena.sim.shield)'); await until(() => js('__arena.sim.guards === 2'), 2500);
  check('a click shields it too', clicked && await js('__arena.sim.guards === 2'));
  await until(() => js('__arena.sim.safe.includes(false)'), 12000); await wait(200); await capture(A.win, 'guard-closed');
  const size = A.win.getContentSize(); A.win.setContentSize(660, 372); await wait(250); const fit = await js("document.getElementById('stop').getBoundingClientRect().right <= document.getElementById('top').getBoundingClientRect().right"); check('every control fits a small window, long title included', fit); await capture(A.win, 'guard-small'); A.win.setContentSize(...size); await wait(150);
  const pace2 = await p95(), cost2 = await js('__arena.cost()'), g0 = d.stats.games; await js('Object.assign(__arena.sim, { t: 44.9, plan: [], warns: [], lost: null, going: null }); void 0'); await screenIs('done'); await wait(100); await capture(A.win, 'guard-done');
  check('a shift ends with the sites saved, once', /of 3 sites saved/.test(await text('highlight')) && d.stats.games === g0 + 1 && d.best.guardian >= 125, JSON.stringify([await text('highlight'), d.best]));
  check('Pebblewick Guardian keeps a steady frame rate', pace2 < limit && cost2 < 8, `p95 ${pace2.toFixed(1)} ms between frames, ${cost2.toFixed(1)} ms to draw one`);
  const end = stats(); await press('again'); await ready(); await press('stop'); check('stopping a shift awards nothing', await until(() => !A.playing && main.win.isVisible(), 2000) && stats() === end);
  A.win.close(); await until(() => !A.win, 2000);
}

/** Thunderball and Storm Harvest in their real window, played with real mouse and key events. VOLT_SMOKE=arcade runs only this. */
async function arcade(x) {
  const { main, d, A, labels, js, text, screenIs, key, at, mouse, press, ready, stats, play } = arenaTools(x);

  // a laptop on battery slows its graphics chip to about 30 frames a second; the rules run in fixed steps either way
  const battery = require('electron').powerMonitor.isOnBatteryPower(), limit = battery ? 60 : 30;

  await play(0);
  check('Games opens the arena with instructions first; nothing has started', await text('introTitle') === 'Thunderball' && !A.playing && main.win.isVisible());
  await capture(A.win, 'arcade-intro');
  const before = stats(); x.setWish('ball');
  await key('Enter');                                                       // Start has the focus
  check('Start moves Volt into the arena and offers Stop in his menu', await until(() => A.playing && !main.win.isVisible(), 3000) && labels(x.petMenu()).includes('Stop Thunderball'));
  await ready();
  await mouse('mouseDown', 145, 556); await mouse('mouseMove', 420, 200); await capture(A.win, 'thunderball-aim');
  await js("dispatchEvent(new MouseEvent('contextmenu', { cancelable: true }))"); await mouse('mouseUp', 420, 200);
  check('right-click cancels an aim without using a throw', await js("__arena.sim.phase === 'aim' && __arena.sim.n === 0"));
  await mouse('mouseDown', 145, 556); await mouse('mouseMove', 365, 240); await mouse('mouseUp', 365, 240);
  check('drag and release throws', await js("__arena.sim.phase !== 'aim'"));
  await wait(450); await capture(A.win, 'thunderball-fly');
  await key('Escape'); const t0 = await js('__arena.sim.t'); await wait(400);
  check('Escape freezes the round', await js('__arena.paused') && await js('__arena.sim.t') === t0); await capture(A.win, 'arcade-paused');
  await key('Escape'); const c = await js('__arena.count'); await ready();
  check('resuming counts down first', c > 1, String(c));
  A.win.emit('blur'); await until(() => js('__arena.paused'), 2000);
  check('losing focus pauses', await js('__arena.paused')); await press('resume');
  const size = A.win.getContentSize(), n0 = await js('__arena.sim.n'); A.win.setContentSize(660, 372); await wait(300);
  const small = await js("(() => { const h = (id) => document.getElementById(id).getBoundingClientRect(); return { help: h('helpButton').height, stop: h('stop').height, right: h('stop').right, w: innerWidth, n: __arena.sim.n, phase: __arena.sim.phase }; })()");
  await capture(A.win, 'arcade-small');
  check('a small window keeps the round, with a Help button and full-size controls', small.help >= 36 && small.stop >= 36 && small.right <= small.w && small.n >= n0, JSON.stringify(small));
  A.win.setContentSize(...size); await wait(200);
  await ready();
  const gaps = await js("new Promise((ok) => { const v = []; let p = performance.now(); const f = (n) => { v.push(n - p); p = n; v.length < 90 ? requestAnimationFrame(f) : ok(v.slice(5).sort((a, b) => a - b)[80]); }; requestAnimationFrame(f); })");
  const cost = await js('__arena.cost()');
  await until(() => js("__arena.sim.phase === 'aim'"), 9000); await js('__arena.sim.n = 4; __arena.sim.hoops = 1; __arena.sim.catches = 2; __arena.sim.score = 140; void 0');
  const wished = d.stats.wishes; await key('Space');
  check('Space throws', await js("__arena.sim.phase !== 'aim'"));
  await screenIs('done'); await wait(100); await capture(A.win, 'arcade-done');
  const won = Number((await text('points')).split(' ')[0]), dF = d.stats.fetches - Number(before.split(',')[1]);
  check('a completed round is one game, its catches, the wish and a best score; Volt is back', d.stats.games === Number(before.split(',')[0]) + 1 && dF >= 2 && dF <= 3 && d.stats.wishes === wished + 1 && d.best.thunderball === won && won >= 140 && !A.playing && main.win.isVisible(), JSON.stringify([before, stats(), won, d.best]));
  const once = stats(), again = await js('window.arcade.end({ score: 40, catches: 1, hoops: 0, stars: 0 })');
  check('a result cannot be claimed twice', again === null && stats() === once);
  await press('again'); await ready(); await press('stop');
  check('Stop ends at once, brings Volt back and awards nothing', await until(() => !A.playing && main.win.isVisible(), 2000) && stats() === once && await screenIs('menu')); await wait(200); await capture(A.win, 'arcade-menu');

  await play(1); await key('Enter'); await ready();
  let caught = 0; for (let i = 0; i < 60 && caught < 3; i++) { if (await js('Boolean(__arena.sim.targets.length)')) { await key('Right'); await key('Space'); } await wait(70); caught = await js('__arena.sim.caught'); }
  check('Storm Harvest plays from the keyboard alone', caught >= 3, String(caught));
  const p = await until(() => js("(() => { const s = __arena.sim, o = s.targets.find((q) => q.kind === 'spark' && q.age < 0.6); return o ? Rules.at(o) : null; })()"), 4000), was = await js('__arena.sim.caught');
  if (p) { const [X, Y] = await js("(() => { const o = __arena.sim.targets.find((q) => q.kind === 'spark'); return Rules.at(o); })()"); await mouse('mouseDown', X, Y); await mouse('mouseUp', X, Y); }
  check('a click catches a spark', await js('__arena.sim.caught') === was + 1);
  const m0 = await js('[__arena.sim.score, __arena.sim.caught].join()'); await mouse('mouseDown', 40, 700); await mouse('mouseUp', 40, 700);
  check('a miss does nothing', await js('[__arena.sim.score, __arena.sim.caught].join()') === m0);
  await until(() => js("__arena.sim.targets.some((o) => o.kind === 'mine' && o.age < 0.8) && __arena.sim.t > 7.2"), 12000); await capture(A.win, 'harvest');
  await js('__arena.sim.t = 19.8; void 0'); await screenIs('done'); await wait(100); await capture(A.win, 'harvest-done');
  check('its sparks are counted once and the result names the best chain', d.stats.sparks === Number(once.split(',')[2]) + await js("Number(/with (\\d+) of/.exec(document.getElementById('highlight').textContent)[1])") && d.best.harvest > 0, stats());

  await press('stop'); await js("document.querySelector('#done [data-back]').click()");
  await play(2); await capture(A.win, 'runner-intro'); await key('Enter'); await ready();
  await key('Space'); const j1 = await js('[__arena.sim.on, __arena.sim.air].join()'); await key('Space'); const j2 = await js('__arena.sim.air'); await key('Down'); const j3 = await js('__arena.sim.vy >= 950 || __arena.sim.on !== null');
  check('Rift Runner: Space jumps, once more in the air, and Down dives', j1 === ',1' && j2 === 0 && j3, JSON.stringify([j1, j2, j3]));
  await until(() => js('__arena.sim.on !== null'), 3000); await mouse('mouseDown', 700, 300); await mouse('mouseUp', 700, 300); const tap = await js('__arena.sim.on === null && __arena.sim.air === 1');
  await until(() => js('__arena.sim.on !== null'), 3000); await mouse('mouseDown', 700, 300); A.win.webContents.sendInputEvent({ type: 'mouseMove', ...(await at(700, 380)), button: 'left', modifiers: ['leftButtonDown'] }); await mouse('mouseUp', 700, 380);
  check('a tap jumps and a downward swipe does not', tap && await js('__arena.sim.air === 1 && __arena.sim.on !== null'));
  await js("(() => { const f = () => { const s = __arena.sim; if (!s || s.game !== 'runner') return; const p = s.on === null ? null : s.list[s.on]; if (p && !window.__lazy && s.x > p.x + p.w - 14) dispatchEvent(new KeyboardEvent('keydown', { key: ' ' })); requestAnimationFrame(f); }; f(); })()");
  const cps = await js('__arena.sim.x > 1200 ? 1 : 0'); await until(() => js('__arena.sim.x > 2900 || __arena.sim.phase === "end"'), 14000); await capture(A.win, 'runner');
  const seen = await js('({ x: __arena.sim.x, tries: __arena.sim.tries, cp: __arena.sim.cp })'); await js('window.__lazy = true; void 0');
  await until(() => js('__arena.sim.tries < 3 && __arena.sim.phase === "play"'), 6000); const back = await js('({ x: __arena.sim.x, tries: __arena.sim.tries, cp: __arena.sim.cp })');
  check('a fall costs one try and returns him to the last checkpoint', seen.tries === 3 && seen.x > 2900 && back.tries === 2 && back.x >= back.cp * 1200 && back.x < back.cp * 1200 + 400, JSON.stringify([cps, seen, back]));
  await js('window.__lazy = false; Object.assign(__arena.sim, { x: 6000, far: 6000, cp: 5, on: __arena.sim.list.findIndex((p) => p.cp === 5), y: __arena.sim.list.find((p) => p.cp === 5).y, vy: 0 }); void 0');
  const games = d.stats.games, fps = await js("new Promise((ok) => { const v = []; let p = performance.now(); const f = (n) => { v.push(n - p); p = n; v.length < 90 ? requestAnimationFrame(f) : ok(v.slice(5).sort((a, b) => a - b)[80]); window.__mid = v.slice().sort((a, b) => a - b)[v.length >> 1]; }; requestAnimationFrame(f); })"), runMid = await js('window.__mid'), runCost = await js('__arena.cost()');
  await until(() => js('__arena.sim?.won'), 9000); await wait(250); await capture(A.win, 'runner-portal'); await screenIs('done'); await wait(100); await capture(A.win, 'runner-done');
  check('the portal ends the run with one saved result', /reached the portal/.test(await text('highlight')) && d.stats.games === games + 1 && d.best.runner >= 600 && main.win.isVisible(), JSON.stringify(d.best));
  check('Rift Runner keeps a steady frame rate', fps < limit && runCost < 8, `median ${runMid.toFixed(1)}, p95 ${fps.toFixed(1)} ms between frames, ${runCost.toFixed(1)} ms to draw one${battery ? ', on battery' : ''}`);
  const end = stats(); await press('again'); await until(() => A.playing, 3000); A.win.close();
  check('closing the window mid-round awards nothing and leaves no window', await until(() => !A.win && !A.playing && main.win.isVisible(), 3000) && stats() === end);
  check('the arena keeps a steady frame rate, with no snow over it', gaps < limit && cost < 8, `p95 ${gaps.toFixed(1)} ms between frames, ${cost.toFixed(1)} ms to draw one`);
}

async function run(x) {
  if (process.env.VOLT_SHOWCASE) return showcase(x);
  const { app, brain, progress } = x;
  try {
    await until(() => x.pet && x.pet.isVisible());
    await wait(800);
    const only = { powers, stunts, arcade, arcade2 }[process.env.VOLT_SMOKE];
    if (only) { await only(x); const bad = results.filter((r) => !r).length; console.log(bad ? `${bad} FAILED` : 'ALL PASS'); app.exit(bad ? 1 : 0); return; }
    const st = await x.pet.webContents.executeJavaScript('window.__volt.stats()');
    check('renderer runs VoltEngine in a sandbox', st.engine === 'object' && st.actions === 72 && st.opaque > 500, JSON.stringify({ engine: st.engine, opaque: st.opaque }));
    check('nearest-neighbour canvas at the chosen size', !st.smoothing && st.canvas[0] === C.FRAME * x.state().zoom, `canvas ${st.canvas}`);
    check('preload exposes no Node', await x.pet.webContents.executeJavaScript('typeof require === "undefined" && typeof process === "undefined"'));

    const s = x.state(), d = x.displayFor(brain.x, brain.y), wa = d.workArea, r = x.pet.getBounds();
    check('window flags', x.pet.isAlwaysOnTop() && !x.pet.isFocusable() && x.pet.isVisible());
    x.pet.setAlwaysOnTop(false);          // what Windows did when Photos/Explorer came to the front
    check('always on top is re-asserted if Windows drops it', await until(() => x.pet.isAlwaysOnTop(), 2000));
    check('window size = 160 * zoom device px', Math.abs(r.width - Math.ceil(C.FRAME * s.px)) <= 1, `${r.width}x${r.height} px=${s.px}`);
    check('feet on the work-area floor', brain.y === wa.y + wa.height && Math.abs(r.y + C.ANCHOR[1] * s.px - brain.y) <= 1, `y=${brain.y} floor=${wa.y + wa.height}`);
    check('inside the work area horizontally', r.x >= d.bounds.x - C.FRAME * s.px && r.x + r.width <= d.bounds.x + d.bounds.width + C.FRAME * s.px);

    const opaque = await x.pet.webContents.executeJavaScript(`(() => { for (let y = 60; y < 140; y++) for (let x = 40; x < 120; x++) if (window.__volt.hitAt(x, y)) return [x, y]; return null; })()`);
    const corner = await x.pet.webContents.executeJavaScript('window.__volt.hitAt(1, 1)');
    check('hit test: opaque catches, transparent passes', !!opaque && !corner, `opaque at ${opaque}`);

    // timing: a one-shot runs through frame 7
    brain.preview('celebrate');
    const seen = new Set();
    await until(() => { if (brain.anim === 'celebrate') seen.add(brain.frame); return brain.anim !== 'celebrate'; }, 3000);
    check('one-shot plays through frame 7 in real time', seen.has(7) && seen.size >= 6, [...seen].join(','));

    // drag: hold to pick up, release to fall
    x.onPress();
    await until(() => brain.mode === 'drag', 1000);
    check('hold picks him up (drag overrides autonomy)', brain.mode === 'drag' && ['picked_up', 'drag'].includes(brain.anim));
    brain.y -= 200;
    x.onRelease();
    check('release falls under gravity', brain.mode === 'fall');
    await until(() => brain.mode === 'ground', 4000);
    check('lands back on the floor', brain.mode === 'ground' && brain.y === wa.y + wa.height && brain.log.includes('bounce'));

    // menus and recovery
    const tray = labels(x.trayMenu());
    const need = ['Show Volt', 'Wardrobe…', 'Size', 'Pause', 'Reduced motion', 'Click-through', 'Reset position', 'Quit'];
    check('tray menu has recovery items', need.every((n) => tray.includes(n)), tray.join(' | '));
    {
      const pm = x.petMenu(), sub = (n) => pm.items.find((i) => i.label === n)?.submenu;
      check('pet menu has care + developer picker', ['Feed', 'Play'].every((n) => labels(sub('Care')).includes(n)) && labels(pm).includes('Wardrobe…') && labels(sub('Developer')).includes('Developer: actions'));
      // fits a 1024×576 screen: Windows menu rows are ~22 px (separators ~9 px) at 100% scaling
      const rows = pm.items.filter((i) => i.visible !== false), px = rows.reduce((a, i) => a + (i.type === 'separator' ? 9 : 22), 0);
      check('pet menu fits a 576 px tall screen', px <= 536, `${rows.length} rows, ~${px} px`);
    }
    x.setClickThrough(true);
    check('click-through on', x.state().clickThrough);
    x.setClickThrough(false);
    check('click-through recovered from tray', !x.state().clickThrough);
    x.setPaused(true);
    const f0 = `${brain.anim}${brain.frame}${brain.x}`;
    await wait(400);
    check('pause freezes him', brain.paused && `${brain.anim}${brain.frame}${brain.x}` === f0);
    x.setPaused(false);
    x.pet.hide();
    brain.place(-99999, -99999);
    x.resetPosition();
    await wait(100);
    const p = screen.getPrimaryDisplay().workArea, rb = x.pet.getBounds();
    check('reset position brings him back', x.pet.isVisible() && rb.x >= p.x && rb.x + rb.width <= p.x + p.width);
    x.setZoom(3);
    await wait(200);
    check('size 3x resizes window', Math.abs(x.pet.getBounds().width - Math.ceil(C.FRAME * x.state().px)) <= 1 && x.state().zoom === 3);
    x.setZoom(2);

    // edges: walk into the right edge
    const b = x.boundsFor(x.displayFor(brain.x, brain.y));
    brain.place(b.right - 30, b.floor); brain.facing = 1;
    brain.command('play');
    brain._interrupt([{ ...require('./brain').step('walk', { dur: 30, motion: 'travel' }) }]);
    await until(() => brain.facing === -1, 6000);
    check('turns at the screen edge', brain.facing === -1 && brain.x <= b.right + 0.01);

    // stages, sandbox, wardrobe
    let locked = false;
    try { x.setForm(7); } catch { locked = true; }
    check('Zenith locked at level 1', locked && progress.level === 1);
    x.setSandbox(true);
    x.setForm(7);
    check('sandbox unlocks every form', progress.data.form === 7);
    x.setSandbox(false);
    check('turning sandbox off returns to an earned form', progress.data.form === 0);
    let bad = false;
    try { x.setLook({ version: 2, form: 0, gear: [9, 0, 0, 0, 0, 0], dye: 0 }); } catch { bad = true; }
    check('invalid look rejected', bad);
    let locked2 = false;
    try { x.setLook({ version: 2, form: 0, gear: [8, 2, 7, 0, 3, 7], dye: 3 }); } catch { locked2 = true; }
    check('unearned items are locked at level 1', locked2);
    x.setSandbox(true);
    x.setLook({ version: 2, form: 0, gear: [8, 2, 7, 0, 3, 7], dye: 3 });
    await wait(300);
    const st2 = await x.pet.webContents.executeJavaScript('window.__volt.stats()');
    check('look change reaches the renderer', JSON.stringify(st2.look.gear) === '[8,2,7,0,3,7]' && st2.look.dye === 3);
    x.setSandbox(false);
    check('sandbox off: locked pieces fall back to the signature', JSON.stringify(progress.look(0).gear) === JSON.stringify(x.A.wardrobe.forms[0].signature));
    const xp0 = progress.data.xp;
    x.command('feed');
    check('care awards XP', progress.data.xp > xp0, `${xp0} -> ${progress.data.xp}`);

    // ---- walk on windows: a real window from another process
    check('window detection (koffi) loads', require('./winapi').available());
    const fx = process.env.VOLT_FIXTURE_DIR || path.join(__dirname, '..', 'test', 'fixtures', 'window');
    const wa2 = screen.getPrimaryDisplay().workArea;
    const rect = [wa2.x + 40, wa2.y + Math.round(wa2.height * 0.5), 520, 240];
    const child = spawn(process.env.VOLT_FIXTURE_ELECTRON || process.execPath, [fx, '--rect=' + rect.join(',')], { stdio: ['ignore', 'pipe', 'ignore'] });
    await until(() => { x.senseWorld(); return x.world().surfaces.some((sf) => Math.abs(sf.top - rect[1]) < 12); }, 10000);
    const surf = x.world().surfaces.find((sf) => Math.abs(sf.top - rect[1]) < 12);
    check('sees the top of another app\'s window', !!surf, JSON.stringify(x.world().surfaces));
    if (surf) {
      brain.reset(Math.min(surf.right - 100, Math.max(surf.left + 100, brain.x)), wa2.y + wa2.height);
      brain.cooldowns = {};
      brain.surfaces = [surf];                 // aim for the test window (others may be open)
      brain._interrupt(brain._b_perch());
      await until(() => brain.surfaceId !== null && brain.mode === 'ground', 15000);
      check('flies up and stands on the window', brain.surfaceId === surf.id && Math.abs(brain.y - surf.top) < 1, `y=${brain.y} top=${surf.top} mode=${brain.mode}`);
      brain.paused = false;
      child.kill();
      await until(() => brain.surfaceId === null && brain.mode === 'ground' && brain.y === wa2.y + wa2.height, 8000);
      check('window closed: he falls back to the taskbar', brain.surfaceId === null && brain.y === wa2.y + wa2.height, `${brain.mode} y=${brain.y}`);
    } else child.kill();

    // ---- a friend
    x.setBuddy(true);
    await until(() => x.buddy?.win?.isVisible(), 5000);
    check('friend appears in its own window', !!x.buddy?.win?.isVisible() && x.buddy.brain.friend === brain && brain.friend === x.buddy.brain);
    x.setBuddy(false);
    check('friend leaves cleanly', !x.buddy && brain.friend === null);

    // ---- games
    if (process.env.VOLT_SMOKE !== 'rest') { await arcade(x); await arcade2(x); }

    // ---- daily outfit
    const before = JSON.stringify(progress.look(progress.data.form));
    x.applyDailyOutfit(true);
    check('daily outfit applies and can be undone', !!progress.data.daily.prev && JSON.stringify(progress.data.daily.prev) === before);

    // ---- thought bubbles and the evolution glow reach the renderer
    const pst = () => x.pet.webContents.executeJavaScript('window.__volt.stats()');
    brain.reset(brain.x, brain.bounds.floor);
    x.main.think('ball', 5);
    check('thought bubble shows', await until(async () => (await pst()).thought === 'ball', 2000));
    await capture(x.pet, 'bubble');
    x.main.evolve('out');
    check('evolution glow plays', await until(async () => (await pst()).evo === 'out', 2000));
    await wait(900); await capture(x.pet, 'evolve-out');
    x.main.evolve('in');
    await wait(250); await capture(x.pet, 'evolve-in');
    await until(async () => (await pst()).evo === null, 3000);

    // ---- tricks: three quick clicks practise, double-click performs once learned
    const clickN = async (n) => { for (let i = 0; i < n; i++) { x.onPress(); x.onRelease(); await wait(60); } await wait(C.CLICK_GAP_MS + 150); };
    brain.reset(brain.x, brain.bounds.floor);
    await clickN(3);
    check('triple click practises a trick', progress.data.tricks.spin === 1 && brain.log.slice(-6).includes('hop'), JSON.stringify(progress.data.tricks));
    progress.data.tricks.spin = C.TRICK_PRACTICE;
    brain.reset(brain.x, brain.bounds.floor);
    brain.log = [];
    await clickN(2);
    check('double click asks for a learned trick', progress.data.tricks.spin === C.TRICK_PRACTICE + 1 && brain.log.includes('hop'), brain.log.join(' '));
    const pets0 = progress.data.stats.pets;
    brain.reset(brain.x, brain.bounds.floor); brain.pets = [];
    await clickN(1);
    check('single click still pets', progress.data.stats.pets === pets0 + 1);

    // ---- wishes
    x.setWishSoon(); x.tickWish();
    const w0 = x.wish, wishes0 = progress.data.stats.wishes;
    check('he makes a wish', !!w0);
    if (w0) x.grantWish(w0.kind);
    check('granting it counts', !x.wish && progress.data.stats.wishes === wishes0 + 1, `${wishes0} -> ${progress.data.stats.wishes}`);

    // ---- treasure, whistle, music level, file snack
    for (let i = 0; i < 60 && !Object.keys(progress.data.treasures).length; i++) brain.emit('treasure');
    check('treasure lands on the shelf', Object.keys(progress.data.treasures).length === 1 && progress.data.stats.treasures >= 1);
    brain.reset(brain.x, brain.bounds.floor);
    x.whistle();
    check('whistle: he heads for the cursor', brain.step.motion === 'seek' || brain.queue.some((q) => q.motion === 'seek'));
    const peak = require('./winapi').audioPeak();
    check('speaker level is readable', typeof peak === 'number' && peak >= 0 && peak <= 1, String(peak));
    brain.reset(brain.x, brain.bounds.floor);
    await wait(300);
    const dropped = await x.pet.webContents.executeJavaScript(`(() => {
      const z = window.__volt.stats().canvas[0] / 160;
      for (let ay = 70; ay < 140; ay += 2) for (let ax = 40; ax < 120; ax += 2) if (window.__volt.hitAt(ax, ay)) {
        const dt = new DataTransfer(); dt.items.add(new File(['x'], 'note.txt'));
        const cx = ((ax + 0.5) * z) / devicePixelRatio, cy = ((ay + 0.5) * z) / devicePixelRatio;
        window.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: cx, clientY: cy, bubbles: true, cancelable: true }));
        return true;
      }
      return false; })()`);
    check('dropping a file on him: he munches it', dropped && await until(() => progress.data.stats.files === 1, 2000) && brain.log.slice(-4).includes('eat'));

    // ---- screen effects
    progress.data.prefs.seasonal = false;
    x.setPreviewSnow(true); x.tickSeasons();
    await until(() => x.fx.wins.size > 0 && [...x.fx.wins.values()].every((w) => w.isVisible()), 5000);
    const fxw = [...x.fx.wins.values()][0];
    check('snow overlay opens and ignores the mouse', !!fxw && !fxw.isFocusable());
    await wait(2500);
    const fs1 = await fxw.webContents.executeJavaScript('window.__fx.stats()');
    await capture(fxw, 'snow');
    check('snow falls', fs1.flakes > 50, JSON.stringify(fs1));
    const metric = (pid) => x.app.getAppMetrics().find((m) => m.pid === pid);
    const fxPid = fxw.webContents.getOSProcessId();
    metric(fxPid); await wait(3000);
    const cpu = metric(fxPid)?.cpu.percentCPUUsage;
    const gpu = x.app.getAppMetrics().filter((m) => m.type === 'GPU').reduce((a, m) => a + m.cpu.percentCPUUsage, 0);
    console.log(`INFO snow: renderer ~${cpu?.toFixed(1)}%, GPU process ~${gpu.toFixed(1)}% of one core`);
    x.celebrateBig(2);
    check('fireworks launch', await until(async () => (await fxw.webContents.executeJavaScript('window.__fx.stats()')).sparks > 0, 4000));
    x.setPreviewSnow(false); x.tickSeasons();
    await wait(2200); x.tickSeasons();
    check('overlay closes when the effects end', x.fx.wins.size === 0);

    // ---- Lanternwatch (opt-in expansion)
    {
      const lw = x.lw, L = progress.data.lanternwatch, main = x.main, Peek = require('./lanternwatch/peek');
      const lst = () => x.pet.webContents.executeJavaScript('window.__volt.stats()');
      const fxStats = (w) => w.webContents.executeJavaScript('window.__fx.stats()');
      // user report: unticking Seasonal effects while paused (or with preview snow on) left snow falling
      x.setPreviewSnow(true); x.setSeasonal(true); x.setPaused(true);
      x.setSeasonal(false);
      check('unticking Seasonal effects stops snow at once, even while paused', x.fx.snow === false);
      x.setPaused(false); x.setSeasonal(true);
      if (process.env.VOLT_SMOKE !== 'rest') { await powers(x); await stunts(x); }
      // The Living Legend: both menus, sandboxed window, look import, no writes to the pet's save, stunts cancel cleanly
      {
        check('Living Legend and Desktop stunts are in the pet and tray menus', ['The Living Legend…', 'Desktop stunts'].every((n) => labels(x.petMenu()).includes(n) && labels(x.trayMenu()).includes(n)));
        x.flushSave?.(); const saveFile = path.join(app.getPath('userData'), 'volt-save.json');
        await wait(1700); const before = fs.readFileSync(saveFile, 'utf8');
        x.openHaven();
        const hw = x.haven, wc = hw.webContents;
        await until(() => !wc.isLoading(), 15000); await wait(1500);
        const wp = wc.getLastWebPreferences();
        check('Legend window is sandboxed, isolated and in its own session', wp.sandbox && wp.contextIsolation && !wp.nodeIntegration && wc.session !== x.main.win.webContents.session);
        const r = await wc.executeJavaScript('(async()=>({req:typeof require,proc:typeof process,p:await window.haven.profile(),ls:Object.keys(localStorage)}))()');
        check('Legend imports the desktop look through its preload only', r.req === 'undefined' && r.proc === 'undefined' && r.p && r.p.form === progress.data.form && r.p.look.length === 6, JSON.stringify(r.p));
        const err = await wc.executeJavaScript('document.title + "|" + !!document.querySelector("canvas")');
        check('Legend window renders its scene', /Living Legend/.test(err) && err.endsWith('true'), err);
        await wait(1700);
        check('opening Legend never writes into the pet save', fs.readFileSync(saveFile, 'utf8') === before && r.ls.every((k) => k.startsWith('volt.livinglegend')), r.ls.join());
        if (process.env.VOLT_CAPTURE) { hw.setSize(1430, 940); await wait(4000); await capture(hw, 'legend-home'); }
        hw.close(); await until(() => !x.haven, 3000);
        const main = x.main, x0 = main.brain.x;
        x.stuntStart(0);
        const started = !!x.stunt && !!main.script;
        await wait(1200);
        x.petMenu().items.find((it) => it.label === 'Desktop stunts').submenu.items.find((it) => it.label === 'End stunt').click();
        await wait(300);
        check('a desktop stunt starts and End stunt restores Volt', started && !x.stunt && !main.script && ['ground', 'fall'].includes(main.brain.mode), JSON.stringify({ started, x0, x: main.brain.x }));
      }
      check('Lanternwatch is off by default and adds nothing', !L.enabled && !x.fx.lantern && !main.script && !main.tint && labels(x.petMenu()).includes('Lanternwatch') && !lw.canPeek(main));
      const xp0 = progress.data.xp, look0 = JSON.stringify(progress.data.looks), form0 = progress.data.form;
      lw.setEnabled(true);
      const pwa = x.displayFor(brain.x, brain.y).workArea, floorY = pwa.y + pwa.height;
      const home = (f = 0.6) => brain.reset(pwa.x + pwa.width * f, floorY);
      if (!x.wish) check('he may peek on his own once it is on (weighted behaviour)', lw.canPeek(main));
      const edges = main.peekEdges([]).map((e) => e.edge);
      let inside = true, posed = 0, masks = 0, restored = true;
      for (const e of edges) {
        home(); await wait(60);
        const ax = brain.x;
        if (!lw.previewPeek(e)) { inside = false; continue; }
        main.script.t = main.script.plan.steps.find((st) => st.phase === 'watch').t0 + 0.05;    // jump to the watching beat
        await wait(260);
        const r = x.pet.getBounds();
        if (!(r.x >= pwa.x - 1 && r.y >= pwa.y - 1 && r.x + r.width <= pwa.x + pwa.width + 1 && r.y + r.height <= pwa.y + pwa.height + 1)) inside = false;
        const st = await lst();
        if (st.pose && !st.pose.hidden) posed++;
        if (await x.pet.webContents.executeJavaScript('(() => { for (let y = 0; y < 160; y += 2) for (let x = 0; x < 160; x += 2) if (window.__volt.hitAt(x, y)) return true; return false; })()')) masks++;
        if (e === 2) await capture(x.pet, 'lanternwatch-peek-top');
        main.endScript('test');
        if (Math.abs(brain.x - ax) > 1 || brain.mode !== 'ground' || brain.y !== floorY) restored = false;
      }
      check(`peeks at all ${edges.length} free edges stay inside the work area`, edges.length >= 5 && inside && posed === edges.length, `edges ${edges} posed ${posed}`);
      check('the click mask follows the peek pose', masks === edges.length, `${masks}/${edges.length}`);
      check('cancelling a peek restores his spot on the floor', restored);
      home(0.5); await wait(60);
      const ax2 = brain.x, phases = new Set();
      lw.previewPeek(6);
      await until(() => { if (main.script) phases.add(Peek.at(main.script.plan, main.script.t)?.phase); return !main.script; }, 16000);
      await wait(150);
      check('a whole peek plays out and hands him back', !main.script && brain.mode === 'ground' && Math.abs(brain.x - ax2) < 1 && ['prep', 'out', 'gone', 'enter', 'watch', 'exit', 'in'].every((p) => phases.has(p))
        && (await lst()).pose === null && lw.lastPeek?.reason === 'done', `${[...phases]} ${lw.lastPeek?.reason}`);
      lw.previewPeek(0); await wait(300); x.whistle();
      check('recall (Ctrl+Alt+V) ends a peek', !main.script && (brain.step.motion === 'seek' || brain.queue.some((q) => q.motion === 'seek')));
      await wait(200); home(); lw.previewPeek(2); await wait(300); main.setHidden(true);
      check('hiding ends a peek', !main.script);
      x.resetPosition(); await wait(200); home(); lw.previewPeek(4); await wait(300); x.onPress();
      check('touching him mid-peek calls him back (that press is swallowed)', !main.script && brain.mode === 'ground' && !main.press);
      x.onRelease(); await wait(C.CLICK_GAP_MS + 100);
      lw.previewPeek(7); await wait(300); lw.cancelAll('lock');
      check('lock / suspend / fullscreen cancel a peek', !main.script);

      lw.setColour(3);
      check('living colour reaches the renderer', await until(async () => { const t = (await lst()).tint; return t && t.to === 3 && t.mix === 1; }, 8000));
      await capture(x.pet, 'lanternwatch-jade');
      check('the colour is temporary: saved form, dye and outfits unchanged', JSON.stringify(progress.data.looks) === look0 && progress.data.form === form0);
      lw.setColour(0);
      check('Native lock returns his own colours', await until(async () => (await lst()).tint === null, 8000));
      lw.setColour(-1);

      // the realm menu: pinning a realm while the pocket realm is off must show it (user report)
      const lwMenu = () => x.petMenu().items.find((i) => i.label === 'Lanternwatch').submenu.items;
      lwMenu().find((i) => i.label === 'Realm').submenu.items.find((i) => i.label === 'Pin KL Afterglow').click();
      check('Realm ▸ Pin KL Afterglow shows the pocket realm with that realm', L.realm === 0 && L.ribbon === true
        && await until(() => x.fx.lantern?.view === 'island' && x.fx.wins.get(x.fx.lantern.displayId)?.isVisible(), 6000) && lw.sim.zone === 0, JSON.stringify({ realm: L.realm, ribbon: L.ribbon }));
      lw.set('realm', -1);
      lw.set('ribbon', true);
      await until(() => x.fx.lantern && x.fx.wins.get(x.fx.lantern.displayId)?.isVisible(), 6000);
      const fw = x.fx.wins.get(x.fx.lantern?.displayId);
      await wait(1500);
      const fi = fw ? await fxStats(fw) : {};
      check('pocket realm: a click-through overlay on his display', !!fw && !fw.isFocusable() && fi.lantern === 'island' && fi.lanternTime > 0, JSON.stringify(fi));
      const ir = x.fx.lantern.rect;
      check('pocket realm sits inside the work area, on its floor', ir.x >= pwa.x && ir.x + ir.width <= pwa.x + pwa.width && ir.y >= pwa.y && ir.y + ir.height >= floorY - 2, JSON.stringify(ir));
      await capture(fw, 'lanternwatch-island');

      home(0.55); await wait(120);
      const bx0 = brain.x, xpB = progress.data.xp;
      check('a desktop battle starts on request', lw.startBattle('test') && main.script?.kind === 'stage' && x.fx.lantern?.view === 'strip');
      check('battle menu offers the four powers and a stop', ['Prism ward', 'Chain arc', 'Beacon', 'Stop this battle'].every((n) => labels(x.petMenu().items.find((i) => i.label === 'Lanternwatch').submenu).some((l) => l.startsWith(n))));
      await wait(1500);
      const sw = x.fx.wins.get(x.fx.lantern.displayId), ss = await fxStats(sw), pr = x.pet.getBounds(), feet = pr.y + (await lst()).pose.ay * x.state().px;
      check('Volt himself stands in the battle (one copy) and the strip ignores the mouse', ss.lantern === 'strip' && brain.mode === 'script' && !sw.isFocusable()
        && Math.abs(feet - floorY) <= 3 && pr.y + pr.height <= floorY + 1, `feet ${feet} floor ${floorY} ${JSON.stringify(pr)}`);
      await until(() => lw.sim.rt > 7, 9000);
      await capture(sw, 'lanternwatch-battle'); await capture(x.pet, 'lanternwatch-battle-pet');
      lw.sim.hp = 4;
      await until(() => lw.sim.mode === 'won', 9000);
      await wait(100);
      check('the lantern holds: keepsake kept, no XP or outfit change', L.codex.length === 1 && L.log.length === 1 && progress.data.xp === xpB && JSON.stringify(progress.data.looks) === look0, JSON.stringify(L.codex));
      await until(() => !lw.battle, 9000);
      await wait(150);
      check('after the battle he is back where he was', !main.script && brain.mode === 'ground' && Math.abs(brain.x - bx0) < 2 && x.fx.lantern?.view !== 'strip', `${brain.x} vs ${bx0}`);

      x.setBuddy(true);
      await until(() => x.buddy?.win?.isVisible(), 5000); await wait(300);
      lw.startBattle('test'); await wait(500);
      check('the friend joins the defence', x.buddy.script?.kind === 'stage' && lw.sim.friend === true);
      x.buddy.onPress();
      check('touching either dragon ends the battle for both, no record', !lw.battle && !main.script && !x.buddy.script && lw.sim.mode === 'home' && L.log.length === 1);
      x.setBuddy(false);
      home(0.55); await wait(150);
      lw.startBattle('test');
      const froze = await until(() => lw.sim.stop > 0, 20000);
      lw.onDisplayChange();
      await wait(100);
      check('a monitor change during a freeze frame ends the battle and restores him', froze && !lw.battle && !main.script && lw.sim.mode === 'home' && lw.sim.stop === 0 && x.fx.lantern?.view !== 'strip' && brain.mode === 'ground', `froze ${froze}`);
      home(); await wait(150);

      lw.set('ribbon', false);
      const tw = lw.openTheatre();
      await until(() => tw && !tw.isDestroyed() && !tw.webContents.isLoading(), 8000); await wait(1500);
      const ts = await tw.webContents.executeJavaScript('window.__lw.stats()');
      check('theatre: a focusable window at a whole-number scale; desktop pets hidden (one copy each)', tw.isFocusable() && Number.isInteger(ts.k) && (ts.k >= 2 || pwa.width * x.displayFor(brain.x, brain.y).scaleFactor < 1700) && !ts.smoothing && ts.canvas[0] === 640 * ts.k && main.hidden && ts.sprites > 0, JSON.stringify(ts));
      if (process.env.VOLT_CAPTURE) { await wait(2500); await capture(tw, 'theatre-home'); }
      await tw.webContents.executeJavaScript("window.lw.cmd('raid')");
      await until(() => lw.sim.mode === 'raid', 2000);
      tw.focus(); await wait(200);
      tw.webContents.sendInputEvent({ type: 'keyDown', keyCode: '2' });
      check('keys 1-4 work in the focused theatre', await until(() => lw.sim.cool[1] > 0, 2000));
      await until(() => lw.sim.rt > 7, 9000); await capture(tw, 'lanternwatch-theatre');
      check('the theatre refuses junk commands', (await tw.webContents.executeJavaScript("Promise.all([window.lw.cmd('cast', 9), window.lw.cmd('swap', '1'), window.lw.cmd('rm -rf', 1)])")).every((v) => v === false || v === null));
      tw.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });
      check('Esc in the theatre returns home', await until(() => lw.sim.mode === 'home', 2000));
      const st = () => tw.webContents.executeJavaScript('window.__lw.stats()');
      check('battle sound is opt-in: off when the theatre opens', (await st()).sound === false);
      const codex0 = L.codex.length;
      tw.webContents.sendInputEvent({ type: 'keyDown', keyCode: '4' });
      check('at home, key 4 previews the finisher (Cataclysm limit break)', await until(() => lw.sim.demo === 4, 2000));
      await tw.webContents.executeJavaScript('window.__lw.resetPerf()');
      const cutAt = () => lw.sim.demo === 4 && lw.sim.cut >= lw.sim.demoStart ? lw.sim.time - lw.sim.cut : -1;    // age of this preview's limit break
      check('the limit break lands at 1.62 s for 44', await until(() => cutAt() > 1.75, 5000) && lw.sim.max - lw.sim.hp === 44, `hp ${lw.sim.hp}`);
      await capture(tw, 'cataclysm-finisher');
      await wait(1500);
      const pace = (await st()).frame;
      console.log(`INFO theatre frame pacing during a finisher: frame p50 ${pace.p50} ms, p95 ${pace.p95} ms, draw p95 ${pace.drawP95} ms`);
      check('the finisher renders without stalls (p95 frame < 50 ms)', pace.p95 !== null && pace.p95 < 50, JSON.stringify(pace));
      check('previews award nothing and end at home', await until(() => lw.sim.mode === 'home' && !lw.sim.demo, 6000) && L.codex.length === codex0);
      if (process.env.VOLT_CAPTURE) {                                       // README stills: real looks, real renderer
        x.setSandbox(true);
        for (const [form, zone] of [[4, 1], [5, 3], [7, 3], [6, 0]]) {        // four more limit breaks
          x.setForm(form); lw.command('swap', zone); await wait(300);
          lw.command('preview', 3); await until(() => cutAt() > [1.75, 1.7, 1.66, 1.72][[4, 5, 7, 6].indexOf(form)], 6000);
          await capture(tw, 'cataclysm-finisher-' + form);
          await until(() => lw.sim.mode === 'home', 8000);
        }
        x.setForm(0); x.setSandbox(false); await wait(300);
        const shots = [['cataclysm-ward', 0, 0, 1.05], ['cataclysm-arc', 1, 1, 0.55], ['cataclysm-beacon', 2, 2, 1.6]];
        for (const [name, zone, power, at] of shots) {
          if (lw.sim.mode === 'home') lw.command('swap', zone); await wait(120);
          lw.command('preview', power); await until(() => lw.sim.demo && lw.sim.time - lw.sim.demoStart > 0.32 + at, 6000); await capture(tw, name);
          await until(() => lw.sim.mode === 'home', 8000);
        }
      }
      tw.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });
      check('Esc again closes it and the pets come back', await until(() => !lw.theatre, 3000) && !main.hidden && x.pet.isVisible());

      // a size change mid-battle keeps the fight (user report: the battle vanished)
      home(); await wait(300);
      if (lw.startBattle('test')) {
        await wait(800);
        const b0 = lw.battle, z0 = x.state().zoom, t0 = lw.sim.time;
        x.setZoom(z0 >= 3 ? 1.75 : 3); await wait(800);
        check('a size change keeps the battle and re-lays the strip', lw.battle === b0 && main.script?.kind === 'stage' && x.fx.lantern?.view === 'strip'
          && x.fx.lantern.rect.width === b0.rect.width && lw.sim.mode !== 'home' && lw.sim.time > t0, JSON.stringify({ k: b0.k, rect: x.fx.lantern?.rect }));
        x.setZoom(z0); await wait(300); lw.endBattle('test');
      } else check('a size change keeps the battle and re-lays the strip', false, 'battle did not start');
      // the wardrobe preview shows the living colour actually on the scales
      lw.setColour(3); await wait(1200);
      x.openWardrobe('main'); const ww = x.wardrobe;
      await until(() => !ww.webContents.isLoading(), 6000);
      const tn = await until(async () => ww.webContents.executeJavaScript('!document.getElementById("tintNote").hidden && document.getElementById("tintText").textContent.includes("Jade")'), 4000);
      const wb = ww.getBounds(), wwa = screen.getDisplayMatching(wb).workArea;
      check('wardrobe shows the effective living colour, and fits the screen', tn && wb.height <= wwa.height, `${wb.width}x${wb.height}`);
      if (process.env.VOLT_CAPTURE) { ww.show(); ww.focus(); await wait(1500); await capture(ww, 'wardrobe-living-colour'); }
      ww.close(); lw.setColour(-1);
      lw.set('ribbon', true); lw.setColour(4); home(); lw.previewPeek(0); await wait(400);
      lw.setEnabled(false); await wait(300);
      check('turning it off is instant: no overlay, tint or peek left', !x.fx.lantern && !main.tint && !main.script && !lw.battle && !L.enabled);
      check('nothing of Lanternwatch took keyboard focus', ![x.pet, ...x.fx.wins.values()].some((w) => !w.isDestroyed() && w.isFocused()));
      check('Lanternwatch never awarded XP', progress.data.xp === xp0);
      home(); await wait(200);
    }

    // ---- journal
    x.openJournal();
    await until(() => x.journal && !x.journal.webContents.isLoading(), 5000);
    await wait(500);
    const jr = await x.journal.webContents.executeJavaScript(`(async () => {
      const s = await window.ward.name('main', 'Sparky');
      return { cards: document.querySelectorAll('.card').length, title: document.getElementById('title').textContent, name: s.journal.names.main };
    })()`);
    await wait(300);
    const title = await x.journal.webContents.executeJavaScript("document.getElementById('title').textContent");
    check('journal shows stickers and takes a name', jr.cards === require('./progress').STICKERS.length && jr.name === 'Sparky' && title.startsWith('Sparky'), JSON.stringify(jr) + ' ' + title);
    await capture(x.journal, 'journal');
    if (process.env.VOLT_CAPTURE) { x.journal.setContentSize(1024, 536); await wait(600); await capture(x.journal, 'journal-1024x576'); }
    check('menus use his name', labels(x.petMenu())[0].startsWith('Sparky the '));
    x.journal.destroy();

    x.openWardrobe();
    await until(() => x.wardrobe && !x.wardrobe.webContents.isLoading(), 5000);
    if (process.env.VOLT_CAPTURE) { await wait(700); await capture(x.wardrobe, 'wardrobe'); }
    await wait(800);
    const w = await x.wardrobe.webContents.executeJavaScript(`({ forms: document.querySelectorAll('#forms button').length,
      locked: document.querySelectorAll('#forms button:disabled').length, slots: document.querySelectorAll('#slots select').length,
      actions: document.querySelectorAll('#action option').length })`);
    check('wardrobe lists forms, slots and all actions', w.forms === 8 && w.locked === 7 && w.slots === 6 && w.actions === 72, JSON.stringify(w));
  } catch (e) {
    check('smoke run threw', false, e.stack);
  }

  const file = path.join(app.getPath('userData'), 'volt-save.json');
  app.once('will-quit', () => {
    const okSave = fs.existsSync(file) && JSON.parse(fs.readFileSync(file, 'utf8')).version === require('./progress').SAVE_VERSION;
    check('quit saves progress with a version field', okSave);
    const failed = results.filter((r) => !r).length;
    console.log(failed ? `${failed} FAILED` : 'ALL PASSED');
    app.exit(failed ? 1 : 0);                     // exitCode alone is lost by Electron
  });
  x.quit();
}

module.exports = { run };
