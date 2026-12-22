'use strict';
/* Lanternwatch integration for the Electron app: the one owner of the encounter.
   main.js calls tick(dt) from its single monotonic loop (dt already measured with hrtime; capped
   again here), forwards lock/suspend/display/recovery events, and puts menu() in its menus.

   Priorities: the user's own actions and the existing features (games, ball, focus, wishes,
   wardrobe, journal, photos, file drops, fireworks) always win. Ambient events are skipped, never
   queued. Turning the feature off, hiding, recall, dragging or touching him ends anything running.
   Nothing here awards XP, costs anything, or changes his saved form, dye or outfit. */
const { BrowserWindow, screen } = require('electron');
const path = require('path');
const C = require('../config');
const Sim = require('./simulation');
const Peek = require('./peek');
const { HUES } = require('./palette');
const { mulberry32 } = require('../brain');

const T = {
  colourEvery: [8 * 60, 15 * 60], colourWave: 4,       // living colour: a new hue every 8-15 min, a 4 s wave
  realmEvery: [20 * 60, 40 * 60],                      // the pocket realm roams unless pinned
  playEvery: [3 * 60, 6 * 60],                         // realm-specific play near the island
  raidEvery: [35 * 60, 70 * 60], raidsPerDay: 2,       // surprise invasions (opt-in), counted in eligible time
  battleMax: 150,                                      // watchdog: a desktop battle never outlives this
};
const PLAY = [['look_up', 'wing_display', 'happy'], ['chase_spark', 'skid', 'happy'], ['sniff', 'treasure', 'proud'], ['look_up', 'charge', 'sparkle']];
const ISLAND_W = 360, ISLAND_H = 150, ISLAND_FLOOR = 142, STRIP_TOP = 252, STRIP_H = 260;

/**
 * h: hooks from main.js
 *   progress, A, fx, companions(), main(), buddy(), world(), prefs(), zoom(), basicOk(), busy(),
 *   secure(preload), lockDown(win), scheduleSave(), refreshMenus(), today(), SMOKE
 */
function createLanternwatch(h) {
  const L = () => h.progress.data.lanternwatch;
  const rand = mulberry32((Date.now() ^ (process.pid << 10)) >>> 0);
  const uniform = ([a, b]) => a + (b - a) * rand();
  const sim = Sim.start({ seed: Math.floor(rand() * 2 ** 31), auto: false });
  let theatre = null, theatreHid = [], battle = null, islandAt = null, islandSent = 0, lastPeek = null, prevMode = 'home';
  const colour = { auto: 1, cur: 0, prev: 0, mix: 1 };
  const clocks = { colour: uniform(T.colourEvery), realm: uniform(T.realmEvery), play: uniform(T.playEvery), raid: uniform(T.raidEvery) };
  const reduced = () => !!h.prefs().reducedMotion;

  // ---------------------------------------------------------------- eligibility
  const on = () => L().enabled;
  /** No ambient event may start now (skipped, never queued). */
  const ambientOk = () => on() && h.basicOk() && !h.busy() && !battle && !theatre && sim.mode === 'home';
  function canPeek(c) {
    if (!ambientOk() || !L().peeks || c.role !== 'main' || c.script) return false;
    return c.peekEdges(h.world().surfaces).length > 0;
  }

  // ---------------------------------------------------------------- peeks
  function startPeek(c, edge = null) {
    const edges = c.peekEdges(h.world().surfaces);
    let info;
    if (edge === null) {
      const pool = edges.filter((e) => e.edge !== Peek.LEDGE || rand() < 0.3);
      info = pool[Math.floor(rand() * pool.length)] || edges[0];
    } else info = edges.find((e) => e.edge === edge);
    if (!info) return false;
    return c.startPeek(info, rand, { reduced: reduced(), onEnd: (reason) => { lastPeek = { edge: info.edge, kind: info.kind, reason }; } });
  }
  /** Preview from the menu: also works while he's flying or perched (he's set down first). */
  function previewPeek(edge) {
    const c = h.main();
    if (!on() || !c?.win || c.hidden || battle || theatre) return false;
    if (c.script) c.endScript('preview');
    const br = c.brain;
    if (br.mode === 'drag' || br.mode === 'fall') return false;
    if (br.mode !== 'ground' || br.surfaceId !== null || br.sleeping) {
      const sb = c.screenBounds(c.displayFor(br.x, br.y));
      br.reset(Math.min(Math.max(br.x, sb.left), sb.right), sb.floor);
    }
    return startPeek(c, edge === -1 ? null : edge);
  }

  // ---------------------------------------------------------------- living colour
  function tickColour(dt, eligible) {
    const l = L(), main = h.main();
    if (!main) return;
    if (!on()) { if (main.tint) main.tint = null; colour.cur = colour.prev = 0; colour.mix = 1; return; }
    if (l.colour < 0 && eligible && (clocks.colour -= dt) <= 0) { clocks.colour = uniform(T.colourEvery); colour.auto = colour.auto % 6 + 1; }
    const target = l.colour >= 0 ? l.colour : colour.auto;
    if (target !== colour.cur) { colour.prev = colour.cur; colour.cur = target; colour.mix = reduced() ? 1 : 0; }
    colour.mix = Math.min(1, colour.mix + dt / T.colourWave);
    let tint = colour.cur === 0 && colour.mix >= 1 ? null : { to: colour.cur, from: colour.mix >= 1 ? 0 : colour.prev, mix: colour.mix };
    // the finisher turns him moonstone for a moment, unless you locked a colour (then the overlay's aura shows it)
    if (battle && sim.ultUntil > sim.time && l.colour < 0) tint = { to: 5, from: 0, mix: 1 };
    if (tint) tint.mix = Math.round(tint.mix * 20) / 20;
    main.tint = tint;
  }
  function setColour(v) {
    if (!Number.isInteger(v) || v < -1 || v >= HUES.length) return;
    L().colour = v; h.scheduleSave(); h.refreshMenus();
  }

  // ---------------------------------------------------------------- pocket realm (island)
  const kFor = () => Math.max(1, Math.round(h.zoom() / 1.5));             // device px per scene px: whole numbers only
  function islandRect() {
    const main = h.main(), d = main.displayFor(main.brain.x, main.brain.y), wa = d.workArea, k = kFor(), f = k / (d.scaleFactor || 1);
    if (!islandAt || islandAt.displayId !== d.id) islandAt = { displayId: d.id, x: main.brain.x };
    const w = ISLAND_W * f, hgt = ISLAND_H * f;
    if (w > wa.width - 16 || hgt > wa.height / 2) return null;
    const x = Math.round(Math.min(Math.max(islandAt.x - w / 2, wa.x + 8), wa.x + wa.width - w - 8));
    return { displayId: d.id, view: 'island', k, f, rect: { x, y: Math.round(wa.y + wa.height - ISLAND_FLOOR * f), width: Math.ceil(w), height: Math.ceil(hgt) } };
  }
  function tickIsland(dt, eligible) {
    const want = on() && L().ribbon && h.basicOk() && !battle && !theatre;
    if (!want) { if (h.fx.lantern?.view === 'island') h.fx.setLantern(null); return; }
    const isl = islandRect();
    if (!isl) { h.fx.setLantern(null); return; }
    h.fx.setLantern({ displayId: isl.displayId, view: 'island', rect: isl.rect, k: isl.k });
    sim.auto = false; sim.pinned = L().realm >= 0;
    if (L().realm >= 0 && sim.zone !== L().realm) Sim.swap(sim, L().realm);
    if (L().realm < 0 && eligible && (clocks.realm -= dt) <= 0) { clocks.realm = uniform(T.realmEvery); Sim.swap(sim, (sim.zone + 1 + Math.floor(rand() * 3)) % 4); }
    Sim.update(sim, dt);
    const main = h.main(), cx = isl.rect.x + isl.rect.width / 2;
    if ((islandSent += dt) >= 0.25) { islandSent = 0; h.fx.sendLantern(Sim.snapshot(sim), ((main.brain.x - cx) / isl.f) * 0.1); }
    // world-specific play: near the island, from a quiet rest
    if (eligible && ambientOk() && (clocks.play -= dt) <= 0) {
      clocks.play = uniform(T.playEvery);
      const b = main.brain;
      if (Math.abs(b.x - cx) < isl.rect.width && b.mode === 'ground' && b.step.tag === 'rest') b.perform(PLAY[sim.zone]);
    }
  }

  // ---------------------------------------------------------------- desktop battle (strip along the taskbar)
  const HERO_X = 160, FRIEND = [85, 174];                         // combat.js marks, scene px
  function startBattle(why = 'manual') {
    if (!on() || battle) return false;
    if (theatre) { Sim.raid(sim); return true; }
    const main = h.main();
    if (!main?.win || main.hidden || main.dragging || !h.basicOk()) return false;
    if (main.script) main.endScript('battle');
    const d = main.displayFor(main.brain.x, main.brain.y), geo = stripLayout(d, main.brain.x);
    if (!geo) return false;
    const { f, x0, floorY } = geo, zf = Sim.REALMS[sim.zone].floor;
    battle = { why, t: 0, displayId: d.id, sendAcc: 0, ...geo };
    Sim.raid(sim);
    sim.assist = L().assist; sim.friend = !!h.buddy()?.win; sim.form = h.progress.data.form; sim.reduce = reduced();
    const toScreen = (sx, sy) => ({ x: x0 + sx * f, y: floorY - (zf - sy) * f });
    const hp = toScreen(HERO_X, zf);
    if (!main.startStage({ x: hp.x, y: hp.y, anim: 'startled', facing: 1, restore: { x: main.brain.x, y: main.brain.y }, onEnd: (r) => stageEnded(r) })) {
      battle = null; Sim.reset(sim); return false;
    }
    const buddy = h.buddy();
    if (buddy?.win && !buddy.hidden && !buddy.dragging) {
      if (buddy.script) buddy.endScript('battle');
      const fp = toScreen(FRIEND[0], FRIEND[1]);
      buddy.startStage({ x: fp.x, y: fp.y, anim: 'hover', facing: 1, restore: { x: buddy.brain.x, y: buddy.brain.y }, onEnd: (r) => stageEnded(r) });
    }
    h.fx.setLantern({ displayId: d.id, view: 'strip', rect: battle.rect, k: battle.k });
    h.fx.sendLantern(Sim.snapshot(sim));
    h.refreshMenus();
    return true;
  }
  /** Strip geometry for the current size, centred on the hero's x; null when it doesn't fit. */
  function stripLayout(d, heroX) {
    const wa = d.workArea, k = kFor(), f = k / (d.scaleFactor || 1), w = 640 * f;
    if (w > wa.width || STRIP_H * f > wa.height * 0.8) return null;
    const x0 = Math.round(Math.min(Math.max(heroX - HERO_X * f, wa.x), wa.x + wa.width - w)), floorY = wa.y + wa.height;
    return { k, f, x0, floorY, rect: { x: x0, y: Math.round(floorY - STRIP_TOP * f), width: Math.ceil(w), height: Math.ceil(STRIP_H * f) } };
  }
  /** Size changed: keep the fight and its state, re-lay the strip and both dragons at the new scale. */
  function onZoom() {
    if (!battle) return;
    const d = screen.getAllDisplays().find((x) => x.id === battle.displayId);
    const geo = d && stripLayout(d, battle.x0 + HERO_X * battle.f);
    if (!geo) return endBattle('size');
    Object.assign(battle, geo);
    h.fx.setLantern({ displayId: d.id, view: 'strip', rect: battle.rect, k: battle.k });
    h.fx.sendLantern(Sim.snapshot(sim));
  }
  function tickBattle(dt) {
    const b = battle;
    b.t += dt;
    sim.assist = L().assist; sim.reduce = reduced(); sim.friend = !!h.buddy()?.script;
    Sim.update(sim, dt);
    if (sim.mode === 'home' || b.t > T.battleMax) return endBattle(sim.mode === 'home' ? 'done' : 'timeout');
    const zf = Sim.REALMS[sim.zone].floor, f = b.f;
    h.main()?.setStage(b.x0 + HERO_X * f, b.floorY - Sim.heroLift(sim) * f, Sim.heroAction(sim), 1);
    const buddy = h.buddy();
    if (buddy?.script?.kind === 'stage') {
      const fighting = sim.mode === 'raid';
      buddy.setStage(b.x0 + FRIEND[0] * f, b.floorY - (fighting ? zf - FRIEND[1] : 0) * f, fighting ? 'hover' : sim.mode === 'won' ? 'happy' : 'sit', 1);
    }
    if ((b.sendAcc += dt) >= 0.05) { b.sendAcc = 0; h.fx.sendLantern(Sim.snapshot(sim)); }
  }
  /** One cancellation routine: removes the strip and restores both dragons, even mid-finisher. */
  function endBattle(reason = 'cancel') {
    if (!battle) return;
    battle = null;
    if (h.fx.lantern?.view === 'strip') h.fx.setLantern(null);
    for (const c of h.companions()) if (c.script?.kind === 'stage') c.endScript('battle-end');
    if (sim.mode !== 'home') Sim.reset(sim);
    h.refreshMenus();
  }
  function stageEnded(reason) { if (reason !== 'battle-end' && battle) endBattle(reason); }     // touched, dragged, hidden, display lost
  function recordWin() {
    const l = L();
    if (!l.codex.includes(sim.zone)) { l.codex.push(sim.zone); l.codex.sort(); }
    l.log.unshift({ zone: sim.zone, counters: Math.min(9999, sim.counter) });
    l.log = l.log.slice(0, 6);
    h.scheduleSave();
  }

  // ---------------------------------------------------------------- theatre (focused window)
  function openTheatre() {
    if (!on()) return null;
    if (theatre) { theatre.show(); theatre.focus(); return theatre; }
    if (battle) {                       // the fight moves into the theatre: one encounter, one copy of each dragon
      const b = battle; battle = null;
      if (h.fx.lantern?.view === 'strip') h.fx.setLantern(null);
      for (const c of h.companions()) if (c.script?.kind === 'stage') c.endScript('battle-end');
      void b;
    }
    for (const c of h.companions()) if (c.script) c.endScript('theatre');
    theatreHid = h.companions().filter((c) => !c.hidden);
    theatreHid.forEach((c) => c.setHidden(true));
    h.fx.setLantern(null);
    sim.auto = true; sim.pinned = L().realm >= 0; sim.pause = false;
    if (sim.pinned && sim.zone !== L().realm && sim.mode === 'home') Sim.swap(sim, L().realm);
    // big enough for a 2x scene (1280x720 device px) where the screen allows: whole pixels, crisp art
    const wa = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
    theatre = new BrowserWindow({ width: Math.min(wa.width - 40, 1400), height: Math.min(wa.height - 24, 830), minWidth: 760, minHeight: 520, center: true,
      title: 'Lanternwatch', autoHideMenuBar: true,
      backgroundColor: '#0e0d1a', webPreferences: h.secure('lanternwatch/theatre-preload.js') });
    h.lockDown(theatre);
    theatre.loadFile(path.join(__dirname, 'theatre.html'));
    theatre.on('minimize', () => { sim.pause = true; theatreHid.forEach((c) => c.setHidden(false)); });
    theatre.on('restore', () => { sim.pause = false; theatreHid.forEach((c) => c.setHidden(true)); });
    theatre.on('closed', () => {
      theatre = null;
      if (sim.mode !== 'home') Sim.reset(sim);
      sim.pause = false; sim.auto = false; sim.peek = null;
      theatreHid.forEach((c) => c.setHidden(false));
      theatreHid = [];
      h.refreshMenus();
    });
    h.refreshMenus();
    return theatre;
  }
  function looks() {
    const d = h.progress.data, main = h.main(), buddy = h.buddy();
    return { hero: main ? main.look() : h.progress.look(d.form), friend: buddy?.win ? buddy.look() : null, tint: main?.tint || null, locked: L().colour >= 0 };
  }
  function ui() {
    const l = L();
    return { assist: l.assist, pinned: l.realm >= 0, colour: l.colour, reduce: reduced(), looks: looks(), codex: l.codex.slice(), sound: h.prefs().sound === true };
  }
  const theatreMeta = () => ({ realms: Sim.REALMS.map(({ name, weather, boss, attack, enemy, ally, role, perk, tip, token }) => ({ name, weather, boss, attack, enemy, ally, role, perk, tip, token })),
    finishers: Sim.FINISHERS, hues: HUES, edges: Sim.EDGES, forms: h.A.wardrobe.forms.map((f) => f.name) });
  function tickTheatre(dt) {
    sim.form = h.progress.data.form; sim.friend = !!h.buddy(); sim.assist = L().assist; sim.reduce = reduced(); sim.pinned = L().realm >= 0;
    Sim.update(sim, dt);
    const audio = Sim.drainAudio(sim);                                 // played only if the theatre's sound is on
    if (!theatre.webContents.isLoading()) theatre.webContents.send('lw:state', { snap: Sim.snapshot(sim), ui: ui(), audio });
  }
  /** Commands from the focused theatre window: every value checked here (trust boundary). */
  function command(type, arg) {
    const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
    switch (type) {
      case 'meta': return theatreMeta();
      case 'cast': return int(arg, 0, 3) && !sim.demo ? Sim.cast(sim, arg) : false;
      case 'preview': if (!int(arg, 0, 3)) return false; sim.pause = false; return Sim.preview(sim, arg);
      case 'raid': if (sim.mode === 'home') { sim.pause = false; return Sim.raid(sim); } Sim.reset(sim); return true;
      case 'home': if (sim.mode !== 'home') Sim.reset(sim); return true;
      case 'swap': if (!int(arg, 0, 3) || sim.mode !== 'home') return false; Sim.swap(sim, arg); if (L().realm >= 0) { L().realm = arg; h.scheduleSave(); } return true;
      case 'peek': return int(arg, -1, 7) ? Sim.peek(sim, arg < 0 ? Math.floor(rand() * 8) : arg) : false;
      case 'pause': sim.pause = typeof arg === 'boolean' ? arg : !sim.pause; return sim.pause;
      case 'assist': if (typeof arg !== 'boolean') return false; L().assist = arg; h.scheduleSave(); h.refreshMenus(); return true;
      case 'pin': if (typeof arg !== 'boolean') return false; L().realm = arg ? sim.zone : -1; h.scheduleSave(); h.refreshMenus(); return true;
      case 'colour': setColour(arg); return true;
      case 'tap':
        if (sim.mode === 'raid') return Sim.cast(sim, 0);
        if (sim.mode === 'home') { sim.peek = null; sim.special = ['happy', 'pet', 'celebrate', 'love', 'roar', 'sparkle'][Math.floor(rand() * 6)]; sim.ambient = sim.time + 1.6; }
        return true;
      case 'close': theatre?.close(); return true;
      default: return false;
    }
  }
  function wireIpc(ipcMain) {
    ipcMain.handle('lw:cmd', (e, type, arg) => {
      if (!theatre || e.sender !== theatre.webContents || typeof type !== 'string') return null;
      try { return command(type, arg); } catch (err) { console.error('lanternwatch command', err); return null; }
    });
  }

  // ---------------------------------------------------------------- the loop
  function tick(dtRaw) {
    const dt = Math.min(Math.max(Number(dtRaw) || 0, 0), C.MAX_DT);       // one monotonic clock, capped: no replay after a gap
    if (!on()) { if (h.main()?.tint) h.main().tint = null; return; }
    const eligible = ambientOk();
    tickColour(dt, eligible || battle !== null);
    if (theatre && !theatre.isDestroyed()) tickTheatre(dt);
    else if (battle) tickBattle(dt);
    else tickIsland(dt, eligible);
    if (!theatre) Sim.drainAudio(sim);                                 // the desktop is silent; no stale cues later
    if (prevMode !== 'won' && sim.mode === 'won' && !sim.demo) recordWin();      // previews award nothing
    prevMode = sim.mode;
    // surprise invasions: opt-in, at most two a day, counted only in eligible time; a missed one is skipped
    const l = L();
    if (l.raids && eligible && (clocks.raid -= dt) <= 0) {
      clocks.raid = uniform(T.raidEvery);
      const day = h.today();
      if (l.raidDay !== day) { l.raidDay = day; l.raidsToday = 0; }
      if (l.raidsToday < T.raidsPerDay && startBattle('surprise')) { l.raidsToday++; h.scheduleSave(); }
    }
  }

  // ---------------------------------------------------------------- outside events
  function cancelAll(reason = 'cancel') {
    endBattle(reason);
    for (const c of h.companions()) if (c.script) c.endScript(reason);
  }
  function onDisplayChange() { islandAt = null; cancelAll('display'); if (h.fx.lantern) h.fx.setLantern(null); }
  function onRecover() { cancelAll('recover'); if (theatre) theatre.close(); }
  function setEnabled(v) {
    L().enabled = !!v;
    if (!v) { cancelAll('off'); if (theatre) theatre.close(); h.fx.setLantern(null); if (h.main()) h.main().tint = null; }
    h.scheduleSave(); h.refreshMenus();
  }
  function set(key, v) {
    L()[key] = v;
    if (key === 'ribbon' && !v && h.fx.lantern?.view === 'island') h.fx.setLantern(null);
    if (key === 'peeks' && !v) for (const c of h.companions()) if (c.script?.kind === 'peek') c.endScript('off');
    if (key === 'raids' && v) clocks.raid = uniform(T.raidEvery);
    h.scheduleSave(); h.refreshMenus();
  }
  function destroy() { cancelAll('quit'); theatre?.destroy(); theatre = null; }

  // ---------------------------------------------------------------- menus
  const check = (label, checked, fn, extra = {}) => ({ label, type: 'checkbox', checked, click: (m) => fn(m.checked), ...extra });
  const radio = (label, checked, fn, extra = {}) => ({ label, type: 'radio', checked, click: fn, ...extra });
  function menu() {
    const l = L();
    if (!l.enabled) return [check('Turn on Lanternwatch', false, setEnabled), { label: 'Edge peeks, living colours, a pocket realm and small opt-in battles', enabled: false }];
    const fighting = !!battle || (theatre && sim.mode === 'raid');
    const items = [check('Lanternwatch on', true, setEnabled), { type: 'separator' }];
    if (battle) {
      const cd = (i) => (sim.cool[i] > 0 ? ` (${sim.cool[i].toFixed(1)} s)` : i === 3 && sim.charges < 100 ? ` (${Math.floor(sim.charges)}%)` : '');
      items.push({ label: `Defending the lantern: ${Math.ceil(sim.core)}% · ${Sim.REALMS[sim.zone].boss} ${Math.ceil((sim.hp / (sim.max || 150)) * 100)}%`, enabled: false },
        ...Sim.POWERS.map((p, i) => ({ label: `${i === 3 ? Sim.FINISHERS[sim.form] : p}${cd(i)}`, enabled: sim.mode === 'raid', click: () => Sim.cast(sim, i) })),
        { label: 'Stop this battle', click: () => endBattle('stopped') }, { type: 'separator' });
    }
    items.push(
      check('Edge peeks', l.peeks, (v) => set('peeks', v)),
      { label: 'Peek now', enabled: !fighting, submenu: [...Peek.EDGES.map((name, e) => ({ label: name, click: () => previewPeek(e) })),
        { label: 'Window ledge', click: () => previewPeek(Peek.LEDGE) }, { type: 'separator' }, { label: 'Any edge', click: () => previewPeek(-1) }] },
      { label: 'Scale colour', submenu: [radio('Living colour (changes now and then)', l.colour < 0, () => setColour(-1)), { type: 'separator' },
        ...HUES.map((n, i) => radio(i ? `${n} (locked)` : 'Native (locked)', l.colour === i, () => setColour(i)))] },
      check('Pocket realm on the taskbar', l.ribbon, (v) => set('ribbon', v)),
      { label: 'Realm', submenu: [radio('Roam between realms', l.realm < 0, () => set('realm', -1)),
        // picking a realm shows it: the pocket realm is where a pinned realm lives on the desktop
        ...Sim.REALMS.map((r, i) => radio(`Pin ${r.name}`, l.realm === i, () => { set('realm', i); if (!l.ribbon) set('ribbon', true); if (sim.mode === 'home') Sim.swap(sim, i); }))] },
      { type: 'separator' },
      { label: 'Defend the lantern here', enabled: !fighting, click: () => startBattle('manual') },
      check('Surprise invasions (at most 2 a day)', l.raids, (v) => set('raids', v)),
      check('Auto counters and finishers', l.assist, (v) => set('assist', v)),
      { label: theatre ? 'Theatre is open' : 'Theatre…', enabled: !theatre, click: openTheatre },
      { label: `Keepsakes recovered: ${l.codex.length} / 4`, enabled: false },
      { type: 'separator' },
      { label: 'Turn Lanternwatch off now', click: () => setEnabled(false) });
    return items;
  }

  return {
    tick, menu, wireIpc, canPeek, startPeek, previewPeek, startBattle, endBattle, onZoom, openTheatre, cancelAll, onDisplayChange, onRecover, setEnabled, set, setColour, destroy, command,
    get sim() { return sim; }, get battle() { return battle; }, get theatre() { return theatre; }, get lastPeek() { return lastPeek; }, get colour() { return { ...colour }; },
    clocks, T,
  };
}

module.exports = { createLanternwatch };
