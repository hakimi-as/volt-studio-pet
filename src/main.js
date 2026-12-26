'use strict';
const { app, BrowserWindow, Menu, Tray, screen, ipcMain, dialog, nativeImage, Notification, powerMonitor, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');
const C = require('./config');
const { Progress, parseLookText, signatureLook, xpForLevel, today, TRICKS, TRICK_NAMES, TREASURES, diaryText } = require('./progress');
const { Fx } = require('./fx');
const Storm = require('./storm');
const { createDirector } = require('./aura-director');
const { loadAssets, AssetError } = require('./assets');
const { Companion } = require('./companion');
const { Arcade } = require('./arcade/host');
const { computeSurfaces } = require('./world');
const { encodeGif } = require('./gif');
const winapi = require('./winapi');
const breakwater = require('./breakwater');
const Dock = require('./dock');
const { createLanternwatch } = require('./lanternwatch/adapter');

const ROOT = path.join(__dirname, '..');
const ASSETS = path.join(ROOT, 'assets');
const SMOKE = process.argv.includes('--smoke');
const udArg = process.argv.find((a) => a.startsWith('--user-data='));
// one save folder whether run from source or installed (the installer names the app "Volt");
// the smoke test never touches it: without --user-data it gets a throwaway folder
app.setPath('userData', udArg ? udArg.slice('--user-data='.length)
  : SMOKE ? path.join(require('os').tmpdir(), `volt-smoke-${process.pid}`) : path.join(app.getPath('appData'), 'volt-studio-pet'));

let A, Engine, progress, mainC = null, buddyC = null, arcade = null, fx = null, tray = null, wardrobe = null, journal = null, lw = null;
let paused = false, clickThrough = false, quitting = false, fullscreenHidden = false, away = false;
let zoom = C.DEFAULT_ZOOM;
let lastTick = process.hrtime.bigint();
let world = { cursor: { x: 0, y: 0 }, windows: [], surfaces: [] };
let worldAcc = 0, slowAcc = 0, focusUntil = 0, breakTimer = null, saveTimer = null, dlWatcher = null, dlDebounce = 0;
let wardTarget = 'main';
let wish = null, nextWishAt = Date.now() + 3 * 60_000, musicSecs = 0, danceReadyAt = 0, previewSnow = false, hotkeyTrouble = [];
const WISHES = { snack: ['a snack', 'snack'], drink: ['a drink', 'drop'], ball: ['a game of Thunderball', 'ball'], game: ['a round of Storm Harvest', 'spark'],
  pets: ['some pets', 'heart'], music: ['music', 'note'], read: ['a story', 'book'] };

// -------------------------------------------------------------------- helpers
const prefs = () => progress.data.prefs;
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const nextWishDelay = () => 1000 * (C.WISH_EVERY[0] + Math.random() * (C.WISH_EVERY[1] - C.WISH_EVERY[0]));
const companions = () => [mainC, buddyC].filter(Boolean);
const formName = () => A.wardrobe.forms[progress.data.form].name;
/** The name you gave a dragon, or its form's name. */
const nameOf = (role = 'main') => progress.data.names[role] || A.wardrobe.forms[role === 'main' ? progress.data.form : progress.data.buddy.form].name;
function pushState() { for (const w of [wardrobe, journal]) w?.webContents.send('state', publicState()); }
const scheduleSave = () => { clearTimeout(saveTimer); saveTimer = setTimeout(save, 1500); };
function save() {
  clearTimeout(saveTimer);
  if (mainC) { progress.data.pos = { x: mainC.brain.x, y: mainC.brain.y }; progress.data.mood = Math.round(mainC.brain.mood); }
  try { progress.save(); } catch (e) { console.error('save failed', e); }
}
function notify(body) {
  if (SMOKE || !Notification.isSupported()) return;
  new Notification({ title: nameOf(), body, silent: true }).show();
}
const secure = (preload) => ({ preload: path.join(__dirname, preload), sandbox: true, contextIsolation: true,
  nodeIntegration: false, webSecurity: true, spellcheck: false, backgroundThrottling: false });
/** No navigation, popups or permissions: everything is local. */
function lockDown(win) {
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.session.setPermissionRequestHandler((_wc, _p, cb) => cb(false));
}

function bgra(rgba, w, h, scale = 1, flip = false) {
  const W = w * scale, H = h * scale, out = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const sx = flip ? w - 1 - Math.floor(x / scale) : Math.floor(x / scale), s = (Math.floor(y / scale) * w + sx) * 4, d = (y * W + x) * 4;
    out[d] = rgba[s + 2]; out[d + 1] = rgba[s + 1]; out[d + 2] = rgba[s]; out[d + 3] = rgba[s + 3];
  }
  return nativeImage.createFromBitmap(out, { width: W, height: H });
}
function trayIcon(rgba) { return bgra(rgba, 160, 160).crop({ x: 24, y: 24, width: 112, height: 112 }).resize({ width: 32, height: 32, quality: 'good' }); }

function refreshLook(c) {
  const rgba = c.pushLook();
  if (c === mainC && tray) { tray.setImage(trayIcon(rgba)); tray.setToolTip(`${nameOf()} · level ${progress.level}`); }
  pushState();
}

// -------------------------------------------------------------------- shared services for companions & toys
const ctx = {
  get A() { return A; }, get Engine() { return Engine; }, get progress() { return progress; },
  prefs, zoom: () => zoom, clickThrough: () => clickThrough, secure, lockDown, scheduleSave, refreshMenus: () => refreshMenus(),
  main: () => mainC,
  care: (action, c) => care(action, c),
  event: (c, name) => onBrainEvent(c, name),
  doubleClick: (c) => { const known = progress.learnedTricks(); if (known.length) doTrick(c, pick(known)); else c.brain.doubleClick(); },
  tripleClick: (c) => doTrick(c, progress.nextTrick() || pick(progress.learnedTricks())),   // teach the next trick
  sfx: (c, name) => { if (prefs().sound && c.win) c.win.webContents.send('sfx', name); },
  sfxMain: (name) => { if (prefs().sound && mainC?.win) mainC.win.webContents.send('sfx', name); },
  peek: { can: (c) => !!lw?.canPeek(c), start: (c) => !!lw?.startPeek(c) },     // Lanternwatch edge peeks (weighted behaviour)
  raisePets: () => companions().forEach((c) => { if (c.win && !c.hidden) c.win.moveTop(); }),
  stormReady: (c) => prefs().effects === 'off' || fx.ready(c.displayFor(c.brain.x, c.brain.y).id),
  storm: (c) => syncStorm(c),
  aura: (c, event) => auraEvent(c, event),
  fullscreen: () => fullscreenHidden,
  /** One completed arcade round: the same care, wish and statistics the old ball and spark games used. */
  gameOver: (game, r) => {
    progress.data.mood = mainC.brain.mood;
    mainC.brain.cheer(C.MOOD.game);
    if (game === 'thunderball') {
      mainC.brain.perform(r.catches >= 3 ? ['celebrate'] : ['laugh']);
      if (r.catches) { care('fetch'); if (r.catches > 1) note('fetches', r.catches - 1); }      // care() itself counts the first
      grantWish('ball');
    } else if (game === 'runner') {
      mainC.brain.perform(r.metres === 600 ? ['celebrate'] : ['laugh']);
      if (r.metres >= 100) care('game');                                                          // past the first checkpoint
    } else if (game === 'skybreaker' || game === 'guardian') {
      mainC.brain.perform((game === 'skybreaker' ? r.waves : r.saved) === 3 ? ['celebrate'] : ['laugh']);
      if (r.score) care('game');
    } else {
      mainC.brain.perform(r.caught >= Math.max(5, r.spawned * 0.6) ? ['celebrate'] : ['laugh']);
      if (r.caught) { care('game'); note('sparks', r.caught); }
      grantWish('game');
    }
    note('games');
    const best = progress.data.best; best[game] = Math.max(best[game], r.score);
    scheduleSave();
    return { best: { ...best } };
  },
};

// -------------------------------------------------------------------- world sensing
function senseWorld() {
  if (!prefs().windowWalking || process.platform !== 'win32') { world.windows = []; world.surfaces = []; return; }
  const areas = screen.getAllDisplays().map((d) => d.workArea);
  world.windows = winapi.listWindows().map((w) => {
    const r = screen.screenToDipRect(null, { x: w.left, y: w.top, width: w.right - w.left, height: w.bottom - w.top });
    return { id: w.id, left: r.x, top: r.y, right: r.x + r.width, bottom: r.y + r.height };
  });
  world.surfaces = computeSurfaces(world.windows, areas);
  const spots = dock.perch ? Dock.shoulders(dock.geometry, (x, y) => screen.screenToDipPoint({ x, y })) : [];
  world.windows.push(...spots); world.surfaces.push(...spots);
  if (dock.ack !== dock.geometry?.revision && spots.length) { dock.ack = dock.geometry.revision; dock.link.send('geometry.ack', { revision: dock.ack, perches: spots.length }); }
}
function senseAll() { senseWorld(); if (fx && (fx.active || fx.wins.size)) fx.sync(world.surfaces); }   // also closes finished effects

function checkFullscreen() {
  if (!prefs().hideFullscreen || !mainC) return setFullscreenHidden(false);
  const r = winapi.foregroundRect();
  if (!r) return setFullscreenHidden(false);
  const dip = screen.screenToDipRect(null, { x: r.left, y: r.top, width: r.right - r.left, height: r.bottom - r.top });
  const d = screen.getDisplayMatching(dip).bounds;
  setFullscreenHidden(dip.x <= d.x && dip.y <= d.y && dip.x + dip.width >= d.x + d.width && dip.y + dip.height >= d.y + d.height);
}
function setFullscreenHidden(on) {
  if (on === fullscreenHidden) return;
  fullscreenHidden = on;
  if (on) lw?.cancelAll('fullscreen');
  companions().forEach((c) => c.setHidden(on || (c === mainC && !!arcade?.playing)));
  fx?.setHidden(on);
}

function checkAway() {
  if (SMOKE) return;                               // the test machine is 'idle' by definition
  const idle = powerMonitor.getSystemIdleTime();
  if (!away && idle >= C.AWAY_SECONDS) { away = true; companions().forEach((c) => c.brain.awayNap()); }
  else if (away && idle < 3) { away = false; companions().forEach((c) => c.brain.welcomeBack()); }
}

// -------------------------------------------------------------------- the Breakwater dock, when it runs
// It offers two shoulders to stand on and names a few moments. He decides; none of it wakes him or breaks into anything.
const dock = { link: null, geometry: null, ack: -1, perch: true, effects: true, sleep: false, told: '', yieldAt: 0, react: Dock.moments() };
const dockFocus = (on) => { if (on === dock.sleep) return; dock.sleep = on; companions().forEach((c) => { c.brain.focus = on || !!focusUntil; }); };
function dockHeard(m) {
  if (m.type === 'dock.geometry') { dock.geometry = m; return; }
  if (m.type === 'dock.event') {
    const act = dock.effects && !dock.sleep && prefs().effects !== 'off' && availableStunt() && !mainC.script && !mainC.brain.sleeping && !wish ? dock.react(m.event, Date.now()) : null;
    if (act) mainC.brain.perform(act);
    return;
  }
  if (m.type !== 'scene.request') return;
  let result = 'unavailable';
  if (m.toggle === true) { if (!fullscreenHidden && !arcade?.playing) { toggleHidden(); result = 'accepted'; } }
  else if (typeof m.profile === 'string') { dock.effects = m.effects !== false; dock.perch = m.perch !== false; dockFocus(m.sleep === true); result = availableStunt() ? 'accepted' : 'partial'; }
  dock.link.send('scene.reply', { corr: String(m.corr).slice(0, 64), result }); dockTell();
}
function dockTell(fresh) {
  if (!dock.link?.live || !mainC) return;
  const b = mainC.brain, now = { visible: !mainC.hidden, state: mainC.hidden ? 'hidden' : b.sleeping ? 'sleeping' : !availableStunt() || mainC.script ? 'busy' : Dock.onDock(b.surfaceId) ? 'perched' : 'available', monitor: String(mainC.displayFor(b.x, b.y).id) }, key = JSON.stringify(now);
  if (fresh || key !== dock.told) { dock.told = key; dock.link.send('pet.state', now); }
}
function dockYield() {
  for (const c of companions()) {
    const to = Dock.onDock(c.brain.surfaceId) && Date.now() > dock.yieldAt ? Dock.yieldTo(c.brain.surfaceId, world.surfaces.filter((s) => Dock.onDock(s.id)), world.cursor) : undefined;
    if (to !== undefined && c.brain.giveWay(to)) dock.yieldAt = Date.now() + 8000;
  }
}
function dockGone() { Object.assign(dock, { geometry: null, ack: -1, perch: true, effects: true }); dockFocus(false); }

// -------------------------------------------------------------------- loop
function tick() {
  const now = process.hrtime.bigint();
  const dt = Number(now - lastTick) / 1e9;
  lastTick = now;
  if (!mainC || paused) return;
  world.cursor = screen.getCursorScreenPoint();
  worldAcc += dt; slowAcc += dt;
  if (worldAcc >= 0.4) { worldAcc = 0; senseAll(); dockYield(); }
  if (slowAcc >= 1) {
    slowAcc = 0;
    checkFullscreen();
    checkAway();
    dockTell();
    if (focusUntil && Date.now() >= focusUntil) endFocus(true);
    for (const c of companions()) {                                  // mood drifts gently back to neutral
      const m = c.brain.mood, n = C.MOOD.neutral, step = C.MOOD.driftPerMin / 60;
      c.brain.mood = Math.abs(m - n) < step ? n : m + (m < n ? step : -step);
    }
    if (prefs().dailyOutfit) applyDailyOutfit();
    tickWish(); tickDance(); tickSeasons();
    const h = new Date().getHours();
    if (formName() === 'Nox' && (h >= 21 || h < 6) && !progress.data.diary[today()]?.noxNights) note('noxNights');
  }
  if (fullscreenHidden) return;
  stuntTick(dt);
  lw?.tick(dt);                                   // Lanternwatch shares this one clock
  for (const c of companions()) c.tick(dt, world);
}

// -------------------------------------------------------------------- Stormbound: the light of a running power
const QUALITY = { low: 0.35, balanced: 0.7, ultra: 1 }, FLASH = { off: 0, reduced: 0.45, full: 1 };
function syncStorm(c) {
  let p = prefs().effects === 'off' ? null : c.power();
  if (p) c.aura = null;                            // anything bigger discards a running reaction; it never comes back later
  else if (c.aura) {
    if (!auraOk(c) || c.aura.i !== c.formIndex) c.aura = null;
    else {
      if (!fx.ready(c.displayFor(c.brain.x, c.brain.y).id) && Date.now() - c.aura.asked < 1500) c.aura.from = performance.now();   // overlay still opening
      const age = Storm.AURA_FROM[c.aura.i] + (performance.now() - c.aura.from) / 1000;
      if (age < Storm.AURA_END) p = { i: c.aura.i, kind: 'aura', age, anim: Engine.animations.findIndex((a) => a.name === c.brain.anim), frame: c.brain.frame }; else c.aura = null;
    }
  }
  if (!p) return fx?.setStorm(c.role, null);
  const under = p.kind === 'aura';
  const d = c.displayFor(c.brain.x, c.brain.y), wa = d.workArea, at = c.corner(), dir = c.brain.facing;
  const x = at.x + C.ANCHOR[0] * c.px, y = at.y + C.ANCHOR[1] * c.px, l = c.look();
  fx.setStorm(c.role, { displayId: d.id, under, raised: c.stormStep === fx.storms.get(c.role)?.step && fx.storms.get(c.role)?.raised, step: c.stormStep,
    light: { ...p, x: x - wa.x, y: y - wa.y, px: c.px, dir, room: Math.max(0, (dir > 0 ? wa.x + wa.width - x : x - wa.x) - 14),
      look: { form: l.form, gear: l.gear, dye: l.dye }, quality: Math.min(1, QUALITY[prefs().effects] * (under ? { subtle: 0.5, dynamic: 1, cinematic: 1.4 }[prefs().aura] ?? 1 : 1)), flash: FLASH[prefs().flash] } });
}
/** Natural auras: AuraDirector decides, once per real event. Long rare scenes aren't built, so rareAvailable stays false. */
const directors = { main: createDirector(), buddy: createDirector() }, RATE = { rare: 0.5, normal: 1, frequent: 2 };
const auraOk = (c) => prefs().aura !== 'off' && prefs().effects !== 'off' && !c.hidden && !c.script && !c.dragging && !c.brain.sleeping && !paused && !fullscreenHidden
  && !prefs().reducedMotion && !focusUntil && !away && !arcade?.playing && !lw?.battle && !lw?.theatre && !fx?.celebrating;
function auraEvent(c, event) {
  const hit = directors[c.role].signal({ form: c.formIndex, event, now: performance.now() * RATE[prefs().auraRate], occupied: !!c.aura || !!c.power() || !auraOk(c) });
  if (hit) startAura(c);
}
function startAura(c) { c.aura = { i: c.formIndex, from: performance.now(), asked: Date.now() }; }
function stopPowers() { companions().forEach((c) => c.stopPower()); }

// -------------------------------------------------------------------- care, XP, evolution
const CARE_STATS = { pet: 'pets', feed: 'feeds', fetch: 'fetches' };
const CARE_WISHES = { feed: 'snack', snack: 'snack', drink: 'drink', pet: 'pets', music: 'music', read: 'read', fetch: 'ball', play: 'ball' };
function care(action, c = mainC) {
  if (CARE_STATS[action]) note(CARE_STATS[action]);
  if (CARE_WISHES[action]) grantWish(CARE_WISHES[action]);
  if (action === 'pet' && Math.random() < 0.3) c?.think('heart', 2.5);
  const { gained, levelUps, keepsakes } = progress.award(action);
  if (!gained) return;
  scheduleSave();
  for (const L of levelUps) levelUp(L);
  for (const k of keepsakes) {
    mainC.brain.perform(['wing_display', 'proud']);
    notify(`${k.form} earned a keepsake: the ${k.item}! Any form, Zenith included, can now wear it.`);
  }
  pushState();
  tray?.setToolTip(`${nameOf()} · level ${progress.level}`);
}

/** Count something for stickers and the diary; announce new stickers. */
function note(stat, n = 1) {
  announceStickers(progress.note(stat, n));
}
function announceStickers(list) {
  for (const st of list) {
    notify(`New sticker: ${st.title}! See it in the journal.`);
    mainC?.think('star', 4);
  }
  scheduleSave();
  pushState();
}

function onBrainEvent(c, name) {
  if (name === 'climb' && c === mainC) note('climbs');
  else if (name === 'perch' && c === mainC) note('perches');
  else if (name === 'friend' && c === mainC) note('friendPlays');
  else if (name === 'treasure' && (c.formName === 'Tide' || Math.random() < 0.25)) {   // Tide always finds something
    const t = progress.findTreasure();
    c.think('gift', 4);
    note('treasures');
    care('treasure', c);
    notify(`${nameOf(c.role)} dug up ${/^[aeiou]/i.test(t.name) ? 'an' : 'a'} ${t.name}!${t.isNew ? ' It\'s new for the shelf.' : ''}`);
  }
}

// -------------------------------------------------------------------- tricks
function doTrick(c, name) {
  if (!name) return;
  const r = progress.useTrick(name);
  if (!c.brain.trick(name, r.skill)) return;
  care('trick', c);
  if (r.skill === 0) c.think('question', 2.5);
  if (r.justLearned) {
    c.think('star', 4);
    notify(`${nameOf(c.role)} learned "${TRICK_NAMES[name]}"! Double-click to ask for a trick.`);
  }
  announceStickers(progress.newStickers());
}

// -------------------------------------------------------------------- wishes (granting one is a bonus; ignoring costs nothing)
function tickWish() {
  const b = mainC.brain, now = Date.now();
  if (wish && now >= wish.until) { wish = null; nextWishAt = now + nextWishDelay(); mainC.think(null); refreshMenus(); return; }
  if (wish) { if ((now - wish.since) % 20_000 < 1000) mainC.think(WISHES[wish.kind][1], 4); return; }   // remind now and then
  if (now < nextWishAt || b.sleeping || away || paused || fullscreenHidden || focusUntil || mainC.hidden) return;
  const kinds = Object.keys(WISHES);
  wish = { kind: kinds[Math.floor(Math.random() * kinds.length)], since: now, until: now + C.WISH_LASTS * 1000 };
  mainC.think(WISHES[wish.kind][1], 5);
  if (b.step.tag === 'rest') b.perform(['beg']);
  refreshMenus();
}
function grantWish(kind) {
  if (!wish || wish.kind !== kind) return;
  wish = null;
  nextWishAt = Date.now() + nextWishDelay();
  mainC.think('heart', 4);
  mainC.brain.cheer(10);
  progress.award('wish');
  note('wishes');
  refreshMenus();
}

// -------------------------------------------------------------------- music: he dances when something's playing
function tickDance() {
  if (!prefs().dance) return;
  const peak = winapi.audioPeak();
  musicSecs = peak !== null && peak > C.MUSIC_PEAK ? musicSecs + 1 : 0;
  if (musicSecs < 3 || Date.now() < danceReadyAt) return;
  let danced = false;
  for (const c of companions()) if (c.brain.dance()) { c.think('note', 5); danced = true; }
  if (danced) { danceReadyAt = Date.now() + C.DANCE_COOLDOWN * 1000; note('dances'); care('dance'); }
}

// -------------------------------------------------------------------- seasons: snow, New Year, hatch day
const snowSeason = (d) => (d.getMonth() === 11 && d.getDate() >= 10) || (d.getMonth() === 0 && d.getDate() <= 10);
function tickSeasons() {
  const d = new Date(), t = today(d), ev = progress.data.events, on = prefs().seasonal;
  const snow = !arcade?.playing && (previewSnow || (on && snowSeason(d)));      // never over a game; it returns with him
  if (snow !== fx.snow) fx.setSnow(snow);
  if (snow && on && ev.snow !== t) { ev.snow = t; note('snow'); }
  if (!on) return;
  if (d.getMonth() === 11 && d.getDate() === 31 && d.getHours() === 23 && d.getMinutes() === 59 && d.getSeconds() >= 49 && !fx.countdownTo) {
    fx.countdown(new Date(d.getFullYear() + 1, 0, 1).getTime());
    mainC.brain.perform(['look_up']);
  }
  if (d.getMonth() === 0 && d.getDate() === 1 && d.getHours() === 0 && d.getMinutes() < 15 && ev.newYear !== t) {
    ev.newYear = t; fx.countdownTo = 0;
    celebrateBig(60, 'Happy New Year!');
    note('newYears');
  }
  const years = progress.hatchAnniversary(d);
  if (years > 0) {
    ev.hatch = t;
    celebrateBig(20, `Happy hatch day! ${nameOf()} is ${years} year${years > 1 ? 's' : ''} old today.`);
    note('hatchDays');
  }
}
function celebrateBig(seconds, message) {
  fx.fireworks(seconds);
  for (const c of companions()) c.brain.perform(['look_up', 'celebrate', 'roar', 'happy']);
  ctx.sfxMain('fanfare');
  if (message) notify(message);
}
function previewCountdown() {
  fx.countdown(Date.now() + 10_500);
  mainC.brain.perform(['look_up']);
  setTimeout(() => { fx.countdownTo = 0; celebrateBig(20); }, 10_500);
}

// -------------------------------------------------------------------- whistle & hide hotkeys (only these two key combos are watched)
function whistle() {
  showPet();
  const cur = screen.getCursorScreenPoint(), d = screen.getDisplayNearestPoint(cur);
  for (const c of companions()) {
    const b = c.brain;
    if (c.displayFor(b.x, b.y).id !== d.id) {           // on another screen: pop over to this one
      c.applyScale(d, true);
      const sb = c.screenBounds(d);
      b.reset(Math.min(Math.max(cur.x, sb.left), sb.right), sb.floor);
      b.perform(['land']);
    }
    const go = () => b.comeHere(() => screen.getCursorScreenPoint().x + (c === buddyC ? -60 * c.px : 0));
    if (!go()) { if (b.surfaceId !== null) b.loseFooting(); setTimeout(go, 1600); }
    c.think('heart', 2.5);
  }
}
function toggleHidden() { if (mainC.hidden) showPet(); else companions().forEach((c) => c.setHidden(true)); }
function setHotkeys(on) {
  prefs().hotkeys = on;
  globalShortcut.unregisterAll();
  hotkeyTrouble = [];
  if (on && !SMOKE) for (const [key, fn] of [['Control+Alt+V', whistle], ['Control+Alt+H', toggleHidden]]) {
    try { if (!globalShortcut.register(key, fn)) hotkeyTrouble.push(key); } catch { hotkeyTrouble.push(key); }
  }
  scheduleSave(); refreshMenus();
}

function levelUp(L) {
  mainC.brain.perform(formName() === 'Zenith' ? ['wing_display', 'celebrate'] : ['celebrate']);
  ctx.sfxMain('fanfare');
  const fresh = progress.newlyUnlockedAt(L).map((i) => A.wardrobe.forms[i]);
  if (fresh.some((f) => f.stage === 'Adult') && !SMOKE) return chooseRoute(L);
  notify(fresh.length ? `Level ${L}! ${fresh.map((f) => f.name).join(', ')} unlocked. Open the wardrobe to evolve.` : `Level ${L}! New outfit pieces may be waiting in the wardrobe.`);
}

async function chooseRoute(L) {
  const adults = progress.adults, names = adults.map((i) => A.wardrobe.forms[i].name);
  const r = await dialog.showMessageBox({
    type: 'question', title: 'Volt is ready to grow up', buttons: [...names, 'Later'], cancelId: names.length,
    message: `Level ${L}: choose a path. You can switch between adult forms any time in the wardrobe.`,
    detail: adults.map((i) => `${A.wardrobe.forms[i].name}: ${A.wardrobe.forms[i].description}`).join('\n'),
  });
  if (r.response < names.length) setForm(adults[r.response]);
}

function command(c, what) { if (c.script) c.endScript('command'); if (c.brain.command(what)) care(what); }

function setForm(i, target = 'main') {
  if (target === 'buddy') {
    if (!progress.unlocked(i)) throw new Error(`${A.wardrobe.forms[i].name} unlocks at level ${A.wardrobe.forms[i].level}.`);
    const changed = progress.data.buddy.form !== i;
    progress.data.buddy.form = i;
    if (buddyC) evolve(buddyC, changed);
  } else {
    const changed = progress.data.form !== i;
    progress.setForm(i);
    evolve(mainC, changed);
    if (changed) note('evolutions');
  }
  scheduleSave();
  refreshMenus();
}

/** Glow white, burst into the new form. */
function evolve(c, changed) {
  if (!changed || SMOKE) { refreshLook(c); c.brain.perform(['sparkle']); return; }
  c.evolve('out');
  c.brain.perform(['charge']);
  ctx.sfx(c, 'zap');
  setTimeout(() => {
    if (!c.win) return;
    refreshLook(c);
    c.evolve('in');
    c.brain.perform(['wing_display', 'proud']);
    ctx.sfx(c, 'fanfare');
  }, 1300);
}

function setLook(raw) {
  const clean = progress.setLook(raw);
  for (const c of companions()) if (c.formIndex === clean.form) refreshLook(c);
  pushState();
  scheduleSave();
  return clean;
}

function applyDailyOutfit(force = false) {
  const d = today();
  if (!force && progress.data.daily.date === d) return;
  const form = progress.data.form, prev = progress.look(form);
  try {
    setLook(progress.dailyLook(form, d));
    progress.data.daily = { date: d, prev };
    if (!force) mainC.brain.perform(['wing_display']);
  } catch (e) { console.warn('daily outfit skipped:', e.message); progress.data.daily.date = d; }
  scheduleSave();
}

// -------------------------------------------------------------------- settings
function setPaused(on) {
  paused = on;
  if (on) { arcade?.pause(); stuntNext = null; if (stunt) mainC.endScript('pause'); lw?.cancelAll('pause'); stopPowers(); }
  companions().forEach((c) => { c.brain.paused = on; });
  dockTell();
  lastTick = process.hrtime.bigint();
  refreshMenus();
}
function setClickThrough(on) {
  clickThrough = on;
  for (const c of companions()) {
    c.win?.setIgnoreMouseEvents(true, { forward: !on });   // off: forwarded moves let the renderer re-enable hits
    c.win?.webContents.send('clickThrough', on);
  }
  if (on && tray) tray.displayBalloon?.({ title: 'Volt', content: 'Click-through is on. Use the tray icon to turn it off.' });
  refreshMenus();
}
function setZoom(z) {
  zoom = z; prefs().zoom = z;
  companions().forEach((c) => c.applyScale(c.displayFor(c.brain.x, c.brain.y), true));
  lw.onZoom();
  scheduleSave(); refreshMenus();
}
function setPref(k, v) { prefs()[k] = v; scheduleSave(); refreshMenus(); }
// applied at once: the season tick doesn't run while paused, and preview snow must not outlive the switch
function setSeasonal(on) { setPref('seasonal', on); if (!on) previewSnow = false; tickSeasons(); }
// Windows can sink a no-activate topmost window under an app that comes to the front (seen with Photos and Explorer):
// re-assert topmost and raise the dragons whenever the foreground window changes, or if the flag was dropped. Runs while paused too.
let lastForeground = '';
function showMenuFrom(win, menu) {
  // a menu owned by a window that can't take focus can open behind other apps: hand it focus just for the menu
  win.setFocusable(true); win.focus();
  menu.popup({ window: win, callback: () => { if (!win.isDestroyed()) { win.setFocusable(false); win.blur(); } } });
}
function keepOnTop() {
  if (!prefs().alwaysOnTop) return;
  const pets = companions().filter((c) => c.win && !c.win.isDestroyed() && !c.hidden && c.win.isVisible());
  const fg = winapi.foregroundId(), lost = pets.some((c) => !c.win.isAlwaysOnTop());
  if (fg === lastForeground && !lost) return;
  lastForeground = fg;
  for (const c of pets) { c.win.setAlwaysOnTop(true, 'screen-saver'); c.win.moveTop(); }
  fx?.raiseStorms();
}
function setOnTop(on) { setPref('alwaysOnTop', on); companions().forEach((c) => c.win?.setAlwaysOnTop(on, 'screen-saver')); }
function setReduced(on) { setPref('reducedMotion', on); if (on) stopPowers(); companions().forEach((c) => { c.brain.reducedMotion = on; }); }
function setSandbox(on) {
  setPref('sandbox', on);
  if (!progress.unlocked(progress.data.form)) setForm(0);
  if (!progress.unlocked(progress.data.buddy.form)) setForm(0, 'buddy');
  // looks with now-locked pieces fall back to the signature
  progress.data.looks.forEach((l, i) => { if (progress.lockedPiece(l)) progress.data.looks[i] = signatureLook(A.wardrobe, i); });
  companions().forEach(refreshLook);
  pushState();
}
function setBreaks(on) {
  setPref('breakReminders', on);
  clearInterval(breakTimer); breakTimer = null;
  if (on) breakTimer = setInterval(() => {
    mainC.brain.perform(formName() === 'Tide' ? ['treasure', 'beg'] : ['beg']);
    notify(formName() === 'Tide' ? 'Tide nudges you: time for a short break and some water.' : 'Time for a short break?');
  }, C.BREAK_MINUTES * 60_000);
}
function setDownloads(on) {
  setPref('downloads', on);
  dlWatcher?.close(); dlWatcher = null;
  if (!on) return;
  const dir = app.getPath('downloads');
  try {
    // Only notices that a finished file appeared; names are never shown or stored.
    dlWatcher = fs.watch(dir, (ev, name) => {
      if (ev !== 'rename' || !name || /^\.|\.(crdownload|part|partial|tmp|download|opdownload)$/i.test(name)) return;
      setTimeout(() => {
        try { if (!fs.statSync(path.join(dir, name)).size || Date.now() < dlDebounce) return; } catch { return; }
        dlDebounce = Date.now() + 10_000;
        mainC.brain.perform(['look_up', 'celebrate']);
        notify('A download just finished!');
      }, 1500);
    });
  } catch (e) { console.warn('download watch failed', e.message); }
}
function setBuddy(on) {
  progress.data.buddy.on = on;
  if (on && !buddyC) {
    buddyC = new Companion(ctx, 'buddy');
    const b = mainC.brain;
    buddyC.brain.speed = b.speed; buddyC.brain.reducedMotion = b.reducedMotion; buddyC.brain.paused = paused;
    const d = buddyC.displayFor(b.x, b.y);
    buddyC.applyScale(d, true);
    buddyC.measure();
    buddyC.brain.form = buddyC.formName;
    const sb = buddyC.screenBounds(d);
    buddyC.brain.bounds = sb;
    buddyC.brain.place(Math.min(Math.max(b.x - 200, sb.left), sb.right), sb.floor);
    buddyC.brain.facing = 1;
    buddyC.create();
    buddyC.brain.friend = b; b.friend = buddyC.brain;
    buddyC.brain.perform(['wake_up', 'happy']);
  } else if (!on && buddyC) {
    mainC.brain.friend = null;
    buddyC.destroy(); buddyC = null;
  }
  scheduleSave(); refreshMenus();
}
function startFocus() {
  focusUntil = Date.now() + C.FOCUS_MINUTES * 60_000;
  companions().forEach((c) => { c.brain.focus = true; });
  mainC.brain.perform(formName() === 'Bastion' ? ['proud'] : ['sit_down']);
  notify(`${formName()} will keep still for ${C.FOCUS_MINUTES} minutes.`);
  refreshMenus();
}
function endFocus(done) {
  focusUntil = 0;
  companions().forEach((c) => { c.brain.focus = dock.sleep; });
  if (done) { mainC.brain.perform(['celebrate']); notify('Focus session complete!'); }
  refreshMenus();
}
const loginOpts = () => ({ path: process.execPath, args: app.isPackaged ? [] : [ROOT] });
function setAutostart(on) { app.setLoginItemSettings({ openAtLogin: on, ...loginOpts() }); refreshMenus(); }
const autostart = () => app.getLoginItemSettings(loginOpts()).openAtLogin;

function resetPosition() {
  lw?.onRecover();
  const d = screen.getPrimaryDisplay();
  companions().forEach((c, i) => {
    c.applyScale(d, true);
    const b = c.screenBounds(d);
    c.brain.bounds = b; c.perchRect = null;
    c.brain.reset(b.left + (b.right - b.left) * (0.75 - i * 0.12), b.floor);
  });
  showPet();
}
function showPet() {
  lw?.onRecover();                                 // recall: any peek, battle or theatre ends; he comes back
  setFullscreenHidden(false);
  for (const c of companions()) {
    if (!c.win) continue;
    const r = c.win.getBounds();
    const onScreen = screen.getAllDisplays().some((d) => {
      const w = d.workArea;
      return r.x < w.x + w.width && r.x + r.width > w.x && r.y < w.y + w.height && r.y + r.height > w.y;
    });
    if (!onScreen) return resetPosition();
    c.setHidden(false);
  }
}

// -------------------------------------------------------------------- menus
function radio(items, current, set, fmt) {
  return items.map((v) => ({ label: fmt(v), type: 'radio', checked: v === current, click: () => set(v) }));
}
const check = (label, checked, fn) => ({ label, type: 'checkbox', checked, click: (m) => fn(m.checked) });

function settingsItems() {
  return [
    { label: 'Size', submenu: radio(C.ZOOMS, zoom, setZoom, (z) => `${z}x`) },
    { label: 'Speed', submenu: radio(C.SPEEDS, mainC.brain.speed, (s) => { companions().forEach((c) => { c.brain.speed = s; }); setPref('speed', s); }, (s) => `${s}x`) },
    check('Pause', paused, setPaused),
    check('Reduced motion', prefs().reducedMotion, setReduced),
    check('Always on top', prefs().alwaysOnTop, setOnTop),
    check('Click-through', clickThrough, setClickThrough),
    { label: 'Fun', submenu: [
      check('Walk on windows', prefs().windowWalking, (v) => { setPref('windowWalking', v); if (!v) companions().forEach((c) => c.brain.surfaceId !== null && c.brain.loseFooting()); }),
      { label: 'Auras and powers', submenu: [
        { label: 'Natural aura', submenu: choice('aura', { off: 'Off', subtle: 'Subtle', dynamic: 'Dynamic', cinematic: 'Cinematic' }) },
        { label: 'How often', submenu: choice('auraRate', { rare: 'Rare', normal: 'Normal', frequent: 'Frequent' }) },
        { label: 'Wardrobe aura', submenu: choice('cosmetic', { off: 'Off', dynamic: 'Only for a moment (petting, landing)', loop: 'Always (original)' }) },
        { label: 'Effects', submenu: choice('effects', { off: 'Off (pose only)', low: 'Low', balanced: 'Balanced', ultra: 'Ultra' }) },
        { label: 'Flashes', submenu: choice('flash', { off: 'Off', reduced: 'Reduced', full: 'Full' }) }] },
      check('Sound effects', prefs().sound, (v) => setPref('sound', v)),
      check('Daily outfit', prefs().dailyOutfit, (v) => { setPref('dailyOutfit', v); if (v) applyDailyOutfit(true); }),
      check('Celebrate finished downloads', prefs().downloads, setDownloads),
      check('Hide during fullscreen apps', prefs().hideFullscreen, (v) => { setPref('hideFullscreen', v); if (!v) setFullscreenHidden(false); }),
      check('Dance when music plays', prefs().dance, (v) => setPref('dance', v)),
      check('Seasonal effects (snow, New Year, hatch day)', prefs().seasonal, setSeasonal),
      check(`Hotkeys: Ctrl+Alt+V call, Ctrl+Alt+H hide${hotkeyTrouble.length ? ' (in use by another app)' : ''}`, prefs().hotkeys, setHotkeys),
      check(`Break reminders (every ${C.BREAK_MINUTES} min)`, prefs().breakReminders, setBreaks),
      { label: focusUntil ? 'Stop focus timer' : `Focus timer (${C.FOCUS_MINUTES} min)`, click: () => (focusUntil ? endFocus(false) : startFocus()) },
    ] },
    check('Start with Windows', autostart(), setAutostart),
  ];
}

const choice = (key, names) => Object.entries(names).map(([v, label]) => ({ label, type: 'radio', checked: prefs()[key] === v, click: () => setPref(key, v) }));
function friendMenu() {
  return [
    check('Bring a friend', !!buddyC, setBuddy),
    { label: "Friend's form", submenu: A.wardrobe.forms.map((f, i) => ({
      label: progress.unlocked(i) ? f.name : `${f.name} (level ${f.level})`, type: 'radio', checked: i === progress.data.buddy.form,
      enabled: progress.unlocked(i), click: () => setForm(i, 'buddy') })) },
  ];
}

// Living Legend is opt-in. No mutation of the existing save format or original combat rules.
const LegendBook=require('./legend/lore')
const Stunts=require('./stunts')
let havenWin=null,stunt=null,stuntNext=null
function openHaven(){
 if(havenWin){havenWin.show();havenWin.focus();return}
 const a=screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea
 havenWin=new BrowserWindow({width:Math.min(1430,a.width),height:Math.min(940,a.height),minWidth:360,minHeight:510,
 title:'Volt • The Living Legend',backgroundColor:'#0a0d1a',autoHideMenuBar:true,
 webPreferences:{...secure('legend/preload.js'),backgroundThrottling:true,partition:'persist:volt-living-legend'}})
 lockDown(havenWin)
 havenWin.on('closed',()=>{havenWin=null})
 havenWin.loadFile(path.join(__dirname,'legend','index.html'))
}
function availableStunt(){
 return !!mainC?.win&&!mainC.hidden&&!mainC.dragging&&!paused&&!fullscreenHidden&&!away&&!quitting&&!focusUntil&&!lw?.battle&&!lw?.theatre&&!arcade?.playing&&!fx?.celebrating
}
function stuntStart(i) {
  if (!availableStunt() || mainC.script) return;
  const br = mainC.brain;
  if (prefs().reducedMotion) { br.perform(['look_up', 'happy']); return; }
  mainC.stopPower();
  if (br.surfaceId !== null) br.loseFooting();                          // stunts begin on the floor: hop down first
  if (br.mode !== 'ground') { stuntNext = { i, until: Date.now() + 6000 }; if (br.mode === 'air') br.perform([]); return; }
  stuntNext = null;
  const d = mainC.displayFor(br.x, br.y), sb = mainC.screenBounds(d);
  const plan = Stunts.plan(i, d.workArea, { x: br.x, facing: br.facing, px: mainC.px, openLeft: sb.openLeft, openRight: sb.openRight }, world.surfaces, world.cursor);
  if (!mainC.startStage({ x: br.x, y: br.y, facing: plan.map.dir, restore: { x: br.x, y: br.y, drop: true }, onEnd: () => { stunt = null; fx.setStorm('stunt', null); } })) return;
  stunt = { ...plan, px: mainC.px, age: 0, held: 0, d: d.id, script: mainC.script, cursor: { ...world.cursor } };
  if (i === 1) {                                                         // a second screen at the same scale: walk out over there
    const other = screen.getAllDisplays().find((v) => v.id !== d.id && v.scaleFactor === d.scaleFactor);
    if (other) { stunt.other = { id: other.id, map: Stunts.plan(1, other.workArea, { x: other.workArea.x + other.workArea.width / 2, facing: plan.map.dir, px: mainC.px }).map }; stunt.p.part = 1; }
  }
  stuntTick(0);
}
function stuntTick(dt) {
  if (stuntNext && Date.now() > stuntNext.until) stuntNext = null;
  if (stuntNext && mainC.brain.mode === 'ground' && !stunt) return stuntStart(stuntNext.i);
  if (!stunt) return;
  const st = stunt, i = st.i;
  if (mainC.script !== st.script) return;
  if (st.age === 0 && prefs().effects !== 'off' && !fx.ready(st.d) && st.held < 1.5) st.held += dt; else st.age += Math.min(0.1, dt);
  if (st.other && st.age >= 2.02 && st.p.part === 1) { st.map = st.other.map; st.p.part = 2; st.d = st.script.displayId = st.other.id; }
  const d = screen.getAllDisplays().find((v) => v.id === st.d);
  if (!d || mainC.px !== st.px || !availableStunt() || prefs().reducedMotion || !Stunts.track(st, world.surfaces)) return mainC.endScript('cancel');
  const wa = d.workArea, m = st.map, t = Math.min(st.age, Stunts.DUR[i] - 0.001);
  if (i === 2) { st.p.cx = (world.cursor.x - m.ox) / (m.dir * m.k); st.p.cy = 423 + (world.cursor.y - m.oy) / m.k; st.p.still = Math.hypot(world.cursor.x - st.cursor.x, world.cursor.y - st.cursor.y) < 4 ? 1 : 0; }
  const o = Stunts.body(i, t, st.p), x = Stunts.screenX(m, o.x), y = Stunts.screenY(m, o.y), cut = o.cut && o.cut.map((v) => Stunts.screenX(m, v)).sort((a, b) => a - b);
  st.script.restore = { x, y, drop: true };
  if (st.age >= Stunts.DUR[i]) {
    const id = i === 0 ? st.ids[1] : i === 5 ? st.ids[0] : null;
    if (id !== null) st.script.restore.surfaceId = id;
    return mainC.endScript('done');
  }
  mainC.setStage(x, y, Engine.animations[o.id].name, o.dir * m.dir, { rot: o.rot * m.dir, frame: o.f, cut, stunt: { i, t } });
  if (prefs().effects === 'off') return fx.setStorm('stunt', null);
  const l = mainC.look(), old = fx.storms.get('stunt');
  fx.setStorm('stunt', { displayId: st.d, raised: old?.displayId === st.d && old.raised,
    light: { kind: 'stunt', i, t, p: st.p, map: { ...m, ox: m.ox - wa.x, oy: m.oy - wa.y }, look: { form: l.form, gear: l.gear, dye: l.dye }, quality: QUALITY[prefs().effects] } });
}
function legendMenus(){
 return [{label:'The Living Legend…',click:openHaven},{label:'Desktop stunts',submenu:[
 ...LegendBook.modes.map((label,i)=>({label,click:()=>stuntStart(i)})),
 {type:'separator'},{label:'End stunt',click:()=>{stuntNext=null;if(stunt)mainC.endScript('cancel')}}]}]
}

function petMenu(c = mainC) {
  const L = progress.level;
  return Menu.buildFromTemplate([
    { label: `${nameOf(c.role)}${progress.data.names[c.role] ? ` the ${c.formName}` : ''} · level ${L} · ${progress.data.xp}/${xpForLevel(L + 1)} XP · mood ${Math.round(c.brain.mood)}`, enabled: false },
    ...(wish && c === mainC ? [{ label: `Wishes for ${WISHES[wish.kind][0]}`, enabled: false }] : []),
    ...stopGameItems(),
    { type: 'separator' },
    // grouped so the whole menu fits a 1024×576 screen without scroll arrows (Windows draws it; its text size follows Windows)
    { label: 'Care', submenu: [['Feed', 'feed'], ['Drink', 'drink'], ['Play', 'play'], ['Read', 'read'], ['Music', 'music'],
      ['Charge', 'charge'], ['Lightning breath', 'lightning_breath']].map(([label, w]) => ({ label, click: () => command(c, w) })) },
    { label: 'Games', submenu: gameItems() },
    { type: 'separator' },
    { label: 'Wardrobe…', click: () => openWardrobe(c.role) },
    { label: 'Journal…', click: openJournal },
    ...(c.role === 'main' ? [{ label: 'Form', submenu: A.wardrobe.forms.map((f, i) => ({
      label: progress.unlocked(i) ? f.name : `${f.name} (level ${f.level})`, type: 'radio',
      checked: i === progress.data.form, enabled: progress.unlocked(i), click: () => setForm(i) })) }] : []),
    { label: 'Friend', submenu: friendMenu() },
    ...legendMenus(),
    { label: 'Lanternwatch', submenu: lw.menu() },
    { type: 'separator' },
    { label: 'Settings', submenu: [...settingsItems(), check('Sandbox (unlock every look)', prefs().sandbox, setSandbox)] },
    { label: 'Developer', submenu: [
    { label: 'Developer: actions', submenu: groupedActions(c) },
    { label: 'Developer: effects', submenu: [
      check('Snow', previewSnow, (v) => { previewSnow = v; tickSeasons(); }),
      { label: 'Fireworks', click: () => celebrateBig(15) },
      { label: 'New Year countdown', click: previewCountdown },
      { label: 'Evolution glow', click: () => evolve(c, true) },
      { label: 'Aura preview', click: () => startAura(c) },
      { label: 'Power preview (charge + breath, no XP)', click: () => c.brain.previewPower() },
      { label: 'Make a wish', click: () => { wish = null; nextWishAt = 0; tickWish(); } },
    ] },
    ] },
    { type: 'separator' },
    { label: 'Hide to tray', click: () => companions().forEach((x) => x.setHidden(true)) },
    { label: 'Reset position', click: resetPosition },
    { label: 'Quit', click: quit },
  ]);
}

function gameItems() {
  return [
    { label: 'Thunderball…', click: () => arcade.open('thunderball') },
    { label: 'Storm Harvest…', click: () => arcade.open('harvest') },
    { label: 'Rift Runner…', click: () => arcade.open('runner') },
    { label: 'Skybreaker…', click: () => arcade.open('skybreaker') },
    { label: 'Pebblewick Guardian…', click: () => arcade.open('guardian') },
  ];
}
/** A running game is stopped from the top of the menu, not from inside Games. */
function stopGameItems() {
  return arcade.playing ? [{ label: `Stop ${arcade.title}`, click: () => arcade.stop() }] : [];
}
function groupedActions(c) {
  const groups = {};
  for (const [name, clip] of Object.entries(A.clips)) (groups[clip.group] ||= []).push({
    label: `${name} (${clip.fps} fps, ${clip.loop ? 'loop' : 'once'})`, click: () => c.brain.preview(name) });
  return Object.entries(groups).map(([label, submenu]) => ({ label, submenu }));
}

function trayMenu() {
  return Menu.buildFromTemplate([
    { label: 'Show Volt', click: showPet },
    { label: 'Wardrobe…', click: () => openWardrobe('main') },
    { label: 'Journal…', click: openJournal },
    ...stopGameItems(),
    { label: 'Games', submenu: gameItems() },
    { label: 'Friend', submenu: friendMenu() },
    ...legendMenus(),
    { label: 'Lanternwatch', submenu: lw.menu() },
    { type: 'separator' },
    ...settingsItems(),
    { label: 'Reset position', click: resetPosition },
    { type: 'separator' },
    { label: 'Quit', click: quit },
  ]);
}

function refreshMenus() { tray?.setContextMenu(trayMenu()); }

/** Windows 11 hides new tray icons under "Show hidden icons"; promote ours (HKCU only). */
function pinTray() {
  if (process.platform !== 'win32' || SMOKE) return;
  const key = 'HKCU\\Control Panel\\NotifyIconSettings';
  execFile('reg', ['query', key, '/s'], { windowsHide: true }, (err, out) => {
    if (err) return;
    let cur = null;
    for (const line of out.split(/\r?\n/)) {
      if (line.startsWith('HKEY_')) cur = line.trim();
      const m = line.match(/^\s+ExecutablePath\s+REG_SZ\s+(.*)$/);
      if (cur && m && path.resolve(m[1].trim()).toLowerCase() === process.execPath.toLowerCase()) {
        execFile('reg', ['add', cur, '/v', 'IsPromoted', '/t', 'REG_DWORD', '/d', '1', '/f'], { windowsHide: true }, () => {});
      }
    }
  });
}

// -------------------------------------------------------------------- wardrobe
function openWardrobe(target = 'main') {
  wardTarget = target === 'buddy' && buddyC ? 'buddy' : 'main';
  if (wardrobe) { wardrobe.show(); wardrobe.focus(); wardrobe.webContents.send('state', publicState()); return; }
  wardrobe = new BrowserWindow({ ...fitWindow(1040, 760, 640, 440), title: 'Volt wardrobe',
    autoHideMenuBar: true, backgroundColor: '#14112b', webPreferences: secure('wardrobe-preload.js') });
  lockDown(wardrobe);
  wardrobe.loadFile(path.join(__dirname, 'wardrobe.html'));
  wardrobe.on('closed', () => { wardrobe = null; });
}

function openJournal() {
  if (journal) { journal.show(); journal.focus(); pushState(); return; }
  journal = new BrowserWindow({ ...fitWindow(860, 720, 560, 400), title: 'Volt journal',
    autoHideMenuBar: true, backgroundColor: '#14112b', webPreferences: secure('wardrobe-preload.js') });
  lockDown(journal);
  journal.loadFile(path.join(__dirname, 'journal.html'));
  journal.on('closed', () => { journal = null; });
}

function journalState() {
  const d = progress.data;
  return {
    names: d.names, mainForm: formName(), buddyForm: A.wardrobe.forms[d.buddy.form].name, hasBuddy: !!buddyC, hatched: d.hatched,
    stickers: progress.stickerStatus(),
    diary: Object.keys(d.diary).sort().reverse().slice(0, 30).map((day) => ({ day, text: diaryText(d.diary[day], nameOf()) })),
    treasures: TREASURES.map((t) => ({ name: t, count: d.treasures[t] || 0 })),
    tricks: TRICKS.map((t) => ({ id: t, name: TRICK_NAMES[t], uses: d.tricks[t] || 0, need: C.TRICK_PRACTICE, master: C.TRICK_MASTER })),
    stats: d.stats, careDays: d.careDays, wish: wish ? WISHES[wish.kind][0] : null,
  };
}

/** The living colour Lanternwatch is painting on the dragon being dressed right now (display only), or null. */
function liveTint() {
  const c = wardTarget === 'buddy' ? buddyC : mainC, t = c?.tint;
  if (!t) return null;
  const { HUES } = require('./lanternwatch/palette');
  return { to: t.to, from: t.from, mix: t.mix, name: HUES[t.to] || '', locked: progress.data.lanternwatch?.colour >= 0 };
}
/** Window size that fits the screen under the cursor (small screens such as 1024×576 included); it scrolls inside. */
function fitWindow(width, height, minWidth, minHeight) {
  const wa = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  const w = Math.min(width, wa.width - 16), h = Math.min(height, wa.height - 16);
  return { width: w, height: h, minWidth: Math.min(minWidth, w), minHeight: Math.min(minHeight, h), center: true };
}
function publicState() {
  const form = wardTarget === 'buddy' ? progress.data.buddy.form : progress.data.form;
  return {
    level: progress.level, xp: progress.data.xp, nextXp: xpForLevel(progress.level + 1), levelXp: xpForLevel(progress.level),
    form, target: wardTarget, hasBuddy: !!buddyC, route: progress.data.route,
    sandbox: prefs().sandbox, looks: progress.data.looks, unlocked: progress.unlockedForms(),
    wearable: A.wardrobe.catalog.map((list, s) => list.map((_, i) => progress.wearable(form, s, i))),
    itemsUnlocked: progress.unlockedItemCount(), itemsTotal: progress.order.length, careDays: progress.data.careDays,
    keepsakes: progress.keepsakeStatus(), daily: { on: prefs().dailyOutfit, date: progress.data.daily.date, canUndo: !!progress.data.daily.prev },
    mood: Math.round(mainC.brain.mood), wardrobe: A.wardrobe, actions: Object.keys(A.clips), journal: journalState(),
  };
}

async function exportImage(req) {
  const look = parseLookText(JSON.stringify(req.look), A.wardrobe);
  const ai = Engine.animations.findIndex((a) => a.name === req.action);
  if (ai < 0) throw new Error('Unknown action.');
  const scale = Math.min(8, Math.max(1, Math.floor(Number(req.scale) || 2)));
  const name = `${A.wardrobe.forms[look.form].name}-${req.action}`;
  if (req.kind === 'png') {
    const f = Math.min(7, Math.max(0, Math.floor(Number(req.frame) || 0)));
    const r = await dialog.showSaveDialog(wardrobe, { title: 'Save photo', defaultPath: `${name}-${f}.png`, filters: [{ name: 'PNG', extensions: ['png'] }] });
    if (r.canceled || !r.filePath) return { cancelled: true };
    fs.writeFileSync(r.filePath, bgra(Engine.render(look.form, look.gear, look.dye, ai, f), 160, 160, scale, !!req.flip).toPNG());
    return { saved: r.filePath };
  }
  const frames = [0, 1, 2, 3, 4, 5, 6, 7].map((f) => Engine.render(look.form, look.gear, look.dye, ai, f));
  const r = await dialog.showSaveDialog(wardrobe, { title: 'Save animation', defaultPath: `${name}.gif`, filters: [{ name: 'GIF', extensions: ['gif'] }] });
  if (r.canceled || !r.filePath) return { cancelled: true };
  fs.writeFileSync(r.filePath, encodeGif(frames, { width: 160, height: 160, scale, flip: !!req.flip, delayMs: 1000 / Engine.animations[ai].fps }));
  return { saved: r.filePath };
}

// -------------------------------------------------------------------- IPC
const companionFor = (e) => companions().find((c) => c.win && e.sender === c.win.webContents);
const fromWardrobe = (e) => (wardrobe && e.sender === wardrobe.webContents) || (journal && e.sender === journal.webContents);
const wcall = (fn) => async (e, ...args) => {
  if (!fromWardrobe(e)) return null;
  try { return await fn(...args); } catch (err) { return { error: err.message }; }
};

function wireIpc() {
  ipcMain.handle('legend:profile',e=>{
    if(!havenWin||e.sender!==havenWin.webContents||e.senderFrame!==e.sender.mainFrame)return null
    const active=mainC.look()
    return {tag:nameOf(),form:progress.data.form,look:active.gear.slice(),dye:active.dye,skin:-1,vest:-1,quiet:prefs().reducedMotion}
  })
  ipcMain.on('pet:hit', (e, over) => { const c = companionFor(e); if (c && !clickThrough) c.win.setIgnoreMouseEvents(!over && !c.press, { forward: true }); });
  ipcMain.on('pet:press', (e) => { const c = companionFor(e); if (c && !paused && !clickThrough) c.onPress(); });
  ipcMain.on('pet:release', (e) => companionFor(e)?.onRelease(world));
  ipcMain.on('pet:menu', (e) => { const c = companionFor(e); if (c) { c.press = null; c.dragging = false; showMenuFrom(c.win, petMenu(c)); } });
  ipcMain.on('pet:fed', (e) => {         // a file was dropped on him: munch (the file is never opened)
    const c = companionFor(e);
    if (!c || !c.brain.perform(['eat', 'happy'])) return;
    ctx.sfx(c, 'munch'); c.think('heart', 2.5);
    note('files'); care('snack', c);
  });
  lw.wireIpc(ipcMain);
  arcade.wire();

  ipcMain.handle('ward:state', wcall(() => publicState()));
  ipcMain.handle('ward:tint', wcall(() => liveTint()));
  ipcMain.handle('ward:target', wcall((t) => { wardTarget = t === 'buddy' && buddyC ? 'buddy' : 'main'; return publicState(); }));
  ipcMain.handle('ward:setForm', wcall((i) => { setForm(i, wardTarget); return publicState(); }));
  ipcMain.handle('ward:setLook', wcall((l) => { setLook(l); return publicState(); }));
  ipcMain.handle('ward:sandbox', wcall((on) => { setSandbox(!!on); return publicState(); }));
  ipcMain.handle('ward:signature', wcall((form) => { setLook(signatureLook(A.wardrobe, form)); return publicState(); }));
  ipcMain.handle('ward:undoDaily', wcall(() => {
    const prev = progress.data.daily.prev;
    if (prev) { setLook(prev); progress.data.daily.prev = null; }
    return publicState();
  }));
  ipcMain.handle('ward:play', wcall((name) => (wardTarget === 'buddy' && buddyC ? buddyC : mainC).brain.preview(String(name))));
  ipcMain.handle('ward:export', wcall((req) => exportImage(req)));
  ipcMain.handle('ward:name', wcall((who, name) => { progress.setName(who, name); scheduleSave(); refreshLook(mainC); refreshMenus(); return publicState(); }));
  ipcMain.handle('ward:load', wcall(async () => {
    const r = await dialog.showOpenDialog(wardrobe, { title: 'Load look', defaultPath: path.join(ASSETS, 'looks'),
      filters: [{ name: 'Look', extensions: ['json'] }], properties: ['openFile'] });
    if (r.canceled || !r.filePaths[0]) return { cancelled: true };
    if (fs.statSync(r.filePaths[0]).size > 64 * 1024) throw new Error('Look file is too large.');
    const l = parseLookText(fs.readFileSync(r.filePaths[0], 'utf8'), A.wardrobe);
    if (!progress.unlocked(l.form)) throw new Error(`${A.wardrobe.forms[l.form].name} unlocks at level ${A.wardrobe.forms[l.form].level}. Turn on Sandbox to try it now.`);
    setLook(l);
    setForm(l.form, wardTarget);
    return { state: publicState() };
  }));
  ipcMain.handle('ward:save', wcall(async (l) => {
    const clean = parseLookText(JSON.stringify(l), A.wardrobe);
    const r = await dialog.showSaveDialog(wardrobe, { title: 'Save look', defaultPath: `${A.wardrobe.forms[clean.form].name}-look.json`,
      filters: [{ name: 'Look', extensions: ['json'] }] });
    if (r.canceled || !r.filePath) return { cancelled: true };
    fs.writeFileSync(r.filePath, JSON.stringify(clean, null, 2));
    return { saved: r.filePath };
  }));
}

// -------------------------------------------------------------------- lifecycle
function quit() {
  if (quitting) return;
  quitting = true;
  save();
  clearInterval(breakTimer); dlWatcher?.close(); dock.link?.close();
  lw?.destroy(); arcade?.destroy(); fx?.destroy(); globalShortcut.unregisterAll();
  tray?.destroy(); tray = null;
  wardrobe?.destroy();
  companions().forEach((c) => c.destroy());
  app.quit();
}

function fail(msg) {
  console.error('Volt cannot start:', msg);
  if (!SMOKE) dialog.showErrorBox('Volt cannot start', msg);
  app.exit(2);
}

if (!SMOKE && !app.requestSingleInstanceLock()) app.exit(0);
app.on('second-instance', () => mainC && showPet());
app.on('window-all-closed', (e) => e.preventDefault?.());
app.on('before-quit', () => { if (!quitting) { quitting = true; save(); } });

app.whenReady().then(() => {
  try { A = loadAssets(process.env.VOLT_ASSETS || ASSETS); } catch (e) { return fail(e instanceof AssetError ? e.message : String(e)); }
  Engine = require(A.engine);                      // our shipped renderer (pure drawing code)
  progress = new Progress(path.join(app.getPath('userData'), 'volt-save.json'), A.wardrobe);
  progress.load();
  zoom = prefs().zoom;

  mainC = new Companion(ctx, 'main');
  const b = mainC.brain;
  b.speed = prefs().speed; b.reducedMotion = prefs().reducedMotion; b.mood = progress.data.mood;
  const p = progress.data.pos;
  const d = p ? mainC.displayFor(p.x, p.y) : screen.getPrimaryDisplay();
  mainC.applyScale(d, true);
  const rgba = mainC.measure();
  b.form = mainC.formName;
  const sb = mainC.screenBounds(d);
  b.bounds = sb;
  const onAny = p && screen.getAllDisplays().some((x) => p.x >= x.bounds.x && p.x < x.bounds.x + x.bounds.width && p.y > x.bounds.y && p.y <= x.bounds.y + x.bounds.height);
  b.place(onAny ? Math.min(Math.max(p.x, sb.left), sb.right) : sb.left + (sb.right - sb.left) * 0.75, sb.floor);

  arcade = new Arcade(ctx);
  fx = new Fx(ctx);
  lw = createLanternwatch({
    progress, A, fx, companions, main: () => mainC, buddy: () => buddyC, world: () => world, prefs, zoom: () => zoom, today, SMOKE,
    secure, lockDown, scheduleSave, refreshMenus,
    basicOk: () => !!mainC && !paused && !fullscreenHidden && !away && !quitting && !mainC.hidden,
    // the existing features outrank ambient events (skipped, never queued)
    busy: () => !!(arcade.playing || wish || wardrobe || journal || focusUntil || fx.celebrating || mainC.brain.anim === 'eat' || mainC.dragging),
  });
  wireIpc();
  mainC.create();
  if (progress.data.buddy.on) setBuddy(true);
  tray = new Tray(trayIcon(rgba));
  tray.setToolTip(`${nameOf()} · level ${progress.level}`);
  tray.on('click', showPet);
  refreshMenus();
  pinTray(); setTimeout(pinTray, 5000);
  if (prefs().breakReminders) setBreaks(true);
  if (prefs().downloads) setDownloads(true);
  if (process.argv.includes('--autostart-on')) setAutostart(true);   // used once by setup, same as the menu toggle
  if (prefs().dailyOutfit) applyDailyOutfit();
  setHotkeys(prefs().hotkeys);
  tickSeasons();
  const h = new Date().getHours();
  if (!SMOKE && h >= 5 && h < 11) b.perform(['wake_up', 'stretch', 'yawn']);     // good morning

  screen.on('display-metrics-changed', () => { stopPowers(); lw.onDisplayChange(); companions().forEach((c) => c.applyScale(c.displayFor(c.brain.x, c.brain.y), true)); });
  screen.on('display-added', () => lw.onDisplayChange());
  screen.on('display-removed', () => { stopPowers(); lw.onDisplayChange(); showPet(); });
  powerMonitor.on('suspend', () => { lw.cancelAll('suspend'); stopPowers(); });
  powerMonitor.on('lock-screen', () => { lw.cancelAll('lock'); stopPowers(); away = true; companions().forEach((c) => c.brain.awayNap()); });
  powerMonitor.on('unlock-screen', () => { away = false; companions().forEach((c) => c.brain.welcomeBack()); });
  powerMonitor.on('on-ac', () => mainC.brain.perform(['charge', 'sparkle']));
  powerMonitor.on('on-battery', () => mainC.brain.perform(['look_up', 'confused']));
  powerMonitor.on('resume', () => { lastTick = process.hrtime.bigint(); mainC.brain.perform(['wake_up', 'shake']); });

  if (!SMOKE) dock.link = breakwater.connect({ source: 'volt', hello: () => dockTell(true), message: dockHeard, closed: dockGone });
  setInterval(tick, C.TICK_MS);
  setInterval(keepOnTop, 400);
  setInterval(save, 60_000);
  if (SMOKE) require('./smoke').run({
    app, get pet() { return mainC.win; }, get wardrobe() { return wardrobe; }, get tray() { return tray; },
    get brain() { return mainC.brain; }, get fx() { return fx; }, get journal() { return journal; }, openJournal, whistle, doTrick, tickWish, grantWish, tickSeasons, celebrateBig,
    get wish() { return wish; }, get lw() { return lw; }, setWishSoon: () => { wish = null; nextWishAt = 0; }, setSeasonal, openHaven, stuntStart, get haven() { return havenWin; }, get stunt() { return stunt; }, setPreviewSnow: (v) => { previewSnow = v; }, get buddy() { return buddyC; }, get main() { return mainC; }, get arcade() { return arcade; }, setWish: (kind) => { wish = { kind, until: Date.now() + 6e5 }; },
    world: () => world, senseWorld, progress, A, Engine,
    boundsFor: (d) => mainC.screenBounds(d), displayFor: (x, y) => mainC.displayFor(x, y),
    setClickThrough, setPaused, setZoom, resetPosition, setLook, setForm, setSandbox, setBuddy, openWardrobe,
    onPress: () => mainC.onPress(), onRelease: () => mainC.onRelease(world), command: (w) => command(mainC, w), startAura, auraEvent,
    petMenu: () => petMenu(mainC), trayMenu, quit, exportImage, applyDailyOutfit,
    state: () => ({ paused, clickThrough, zoom, px: mainC.px, fullscreenHidden }),
  });
});
