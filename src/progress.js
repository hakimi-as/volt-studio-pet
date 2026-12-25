'use strict';
// XP, levels, unlocks, looks and the local save file. Pure Node (fs + path), no Electron.

const fs = require('fs');
const path = require('path');
const C = require('./config');

const SAVE_VERSION = 2;
// Each adult earns one keepsake: an item any form (Zenith included) may then wear. [slot, item]
const KEEPSAKES = { Bastion: [4, 8], Ronin: [2, 1], Nox: [2, 3], Tide: [2, 2] };
const KEEPSAKE_XP = 1500;     // XP earned while wearing that adult form
const MAX_LOOK_BYTES = 64 * 1024;
const MAX_LEVEL = 50;
const TRICKS = ['spin', 'bow', 'play_dead', 'roar', 'sparkle_show'];
const TRICK_NAMES = { spin: 'Spin', bow: 'Bow', play_dead: 'Play dead', roar: 'Big roar', sparkle_show: 'Sparkle show' };
const TREASURES = ['Sea glass', 'Old coin', 'Spiral shell', 'Tiny pearl', 'Starfish', 'Bottle cap', 'Lost button', 'Shiny pebble',
  'Brass key', 'Fossil', 'Marble', 'Crab claw', 'Message in a bottle', 'Coral twig', 'Silver ring', 'Golden scale'];
const STAT_KEYS = ['pets', 'feeds', 'fetches', 'sparks', 'games', 'perches', 'climbs', 'wishes', 'dances', 'files', 'tricks',
  'treasures', 'noxNights', 'friendPlays', 'evolutions', 'snow', 'newYears', 'hatchDays'];
// Sticker book: [id, title, stat, count]. 'careDays' and 'collection' are derived values.
const STICKERS = [
  ['pat', 'First pat', 'pets', 1], ['pats', 'Belly-rub expert', 'pets', 100],
  ['fetch', 'Good fetch', 'fetches', 1], ['fetches', 'Ball dragon', 'fetches', 25],
  ['spark', 'Spark catcher', 'sparks', 1], ['sparks', 'Lightning reflexes', 'sparks', 100],
  ['perch', 'Window walker', 'perches', 1], ['perches', 'Rooftop regular', 'perches', 10],
  ['climb', 'Wall crawler', 'climbs', 5], ['wish', 'Wish granted', 'wishes', 1], ['wishes', 'Genie', 'wishes', 20],
  ['dance', 'First dance', 'dances', 1], ['dances', 'Disco dragon', 'dances', 25],
  ['file', 'Paper snack', 'files', 1], ['files', 'Shredder', 'files', 50],
  ['trick', 'Clever dragon', 'learned', 1], ['tricks', 'Show-off', 'tricks', 25],
  ['treasure', 'Finders keepers', 'treasures', 1], ['collection', 'Collector', 'collection', 10],
  ['nox', 'A night with Nox', 'noxNights', 1], ['friend', 'Best friends', 'friendPlays', 1],
  ['evolve', 'Growing up', 'evolutions', 1], ['week', 'One week together', 'careDays', 7], ['month', 'One month together', 'careDays', 30],
  ['snow', 'First snow', 'snow', 1], ['newyear', 'Happy New Year', 'newYears', 1], ['hatch', 'Hatch day', 'hatchDays', 1],
];
const DIARY_DAYS = 60;

/** Total XP needed to reach level L (level 1 = 0 XP). L5=320, L12=2420, L20=7220, L35=23120. */
const xpForLevel = (L) => 20 * (L - 1) ** 2;
function levelFor(xp) {
  let L = 1;
  while (L < MAX_LEVEL && xp >= xpForLevel(L + 1)) L++;
  return L;
}

const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

/** Validates an atelier look object. Returns a clean copy or throws with a readable message. */
function validateLook(obj, wardrobe) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('A look must be a JSON object.');
  if (obj.version !== 2) throw new Error(`Unsupported look version ${JSON.stringify(obj.version)}; expected 2.`);
  if (!isInt(obj.form, 0, wardrobe.forms.length - 1)) throw new Error(`"form" must be 0..${wardrobe.forms.length - 1}.`);
  if (!Array.isArray(obj.gear) || obj.gear.length !== wardrobe.slots.length) throw new Error(`"gear" must list ${wardrobe.slots.length} items.`);
  obj.gear.forEach((g, i) => {
    if (!isInt(g, 0, wardrobe.catalog[i].length - 1)) throw new Error(`${wardrobe.slots[i]} item must be 0..${wardrobe.catalog[i].length - 1}.`);
  });
  if (!isInt(obj.dye, 0, wardrobe.pigments.length - 1)) throw new Error(`"dye" must be 0..${wardrobe.pigments.length - 1}.`);
  return { version: 2, form: obj.form, gear: obj.gear.slice(), dye: obj.dye };
}

/** Parses look file text (never evaluated as code). */
function parseLookText(text, wardrobe) {
  if (typeof text !== 'string' || Buffer.byteLength(text) > MAX_LOOK_BYTES) throw new Error('Look file is too large.');
  let obj;
  try { obj = JSON.parse(text); } catch (e) { throw new Error('Not valid JSON: ' + e.message); }
  return validateLook(obj, wardrobe);
}

/** Fixed, shuffled unlock order for the 44 non-keepsake items. */
function itemOrder(wardrobe) {
  const keep = new Set(Object.values(KEEPSAKES).map(([s, i]) => s + ':' + i));
  const items = [];
  wardrobe.catalog.forEach((list, s) => list.forEach((_, i) => { if (i && !keep.has(s + ':' + i)) items.push([s, i]); }));
  let seed = 2026;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let k = items.length - 1; k > 0; k--) { const j = Math.floor(rand() * (k + 1)); [items[k], items[j]] = [items[j], items[k]]; }
  return items;
}

const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const cleanName = (raw) => String(raw ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 20);

/** One friendly diary entry from a day's counts (written from what actually happened). */
function diaryText(entry, name = 'Volt') {
  const e = entry || {}, out = [];
  const n = (k) => e[k] || 0, times = (k) => (n(k) === 1 ? 'once' : n(k) + ' times');
  if (n('pets')) out.push(`Got petted ${times('pets')}.`);
  if (n('feeds')) out.push(n('feeds') > 1 ? `Had ${n('feeds')} snacks.` : 'Had a snack.');
  if (n('files')) out.push(`Munched ${n('files')} file${n('files') > 1 ? 's' : ''} (they tasted like paper).`);
  if (n('sparks')) out.push(`Caught ${n('sparks')} spark${n('sparks') > 1 ? 's' : ''}.`);
  if (n('fetches')) out.push(`Fetched the ball ${times('fetches')}.`);
  if (n('perches')) out.push(n('perches') > 1 ? `Napped and lounged on ${n('perches')} windows.` : 'Climbed onto a window and enjoyed the view.');
  if (n('climbs')) out.push('Scaled the side of the screen.');
  if (n('dances')) out.push(`Danced to your music ${times('dances')}.`);
  if (n('wishes')) out.push(n('wishes') > 1 ? `${n('wishes')} wishes came true!` : 'A wish came true!');
  if (n('tricks')) out.push(`Showed off tricks ${times('tricks')}.`);
  if (n('treasures')) out.push(`Dug up ${n('treasures')} treasure${n('treasures') > 1 ? 's' : ''}.`);
  if (n('friendPlays')) out.push('Played with a friend.');
  if (n('noxNights')) out.push('Spent the night as Nox, under the moon.');
  if (n('evolutions')) out.push('Changed form. Still getting used to it.');
  if (n('snow')) out.push('It snowed!');
  if (n('newYears')) out.push('Watched the New Year fireworks.');
  if (n('hatchDays')) out.push('Celebrated hatch day!');
  return out.length ? out.join(' ') : `A quiet day. ${name} mostly napped.`;
}

const signatureLook = (wardrobe, form) => ({ version: 2, form, gear: wardrobe.forms[form].signature.slice(), dye: 0 });

function defaults(wardrobe) {
  return {
    version: SAVE_VERSION,
    xp: 0,
    route: null,                       // adult chosen at level 20 (forms stay reselectable)
    form: 0,
    looks: wardrobe.forms.map((_, i) => signatureLook(wardrobe, i)),
    prefs: { zoom: C.DEFAULT_ZOOM, speed: 1, reducedMotion: false, alwaysOnTop: true, sandbox: false,
             breakReminders: false, sound: false, dailyOutfit: false, downloads: false, hideFullscreen: true,
             windowWalking: true, seasonal: true, dance: true, hotkeys: true, ...Object.fromEntries(Object.entries(C.CHOICES).map(([k, v]) => [k, v[0]])) },
    pos: null,
    formXp: wardrobe.forms.map(() => 0),
    keepsakes: [],              // form names whose keepsake has been earned
    careDays: 0, lastCareDay: null,
    mood: C.MOOD.start,
    daily: { date: null, prev: null },
    buddy: { on: false, form: 0 },
    names: { main: '', buddy: '' },
    hatched: today(),
    stats: Object.fromEntries(STAT_KEYS.map((k) => [k, 0])),
    stickers: [],               // ids already announced
    diary: {},                  // 'YYYY-MM-DD' -> { stat: count }
    tricks: {},                 // trick -> practice/uses
    treasures: {},              // name -> count
    best: { thunderball: 0, harvest: 0, runner: 0, skybreaker: 0, guardian: 0 },      // arcade scores
    events: { newYear: null, hatch: null, snow: null },
    lanternwatch: lanternDefaults(),       // optional expansion; everything starts off
  };
}

/** Lanternwatch (opt-in expansion) settings and keepsakes. Nothing here affects XP or unlocks. */
function lanternDefaults() {
  return { enabled: false, peeks: true, colour: -1, ribbon: false, realm: -1, raids: false, assist: true,
    codex: [], log: [], raidDay: null, raidsToday: 0 };
}
function cleanLantern(raw) {
  const d = lanternDefaults();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return d;
  for (const k of ['enabled', 'peeks', 'ribbon', 'raids', 'assist']) if (typeof raw[k] === 'boolean') d[k] = raw[k];
  if (isInt(raw.colour, -1, 6)) d.colour = raw.colour;              // -1 living colour, 0 native, 1..6 a locked hue
  if (isInt(raw.realm, -1, 3)) d.realm = raw.realm;                 // -1 roams, 0..3 pinned
  if (Array.isArray(raw.codex)) d.codex = [0, 1, 2, 3].filter((z) => raw.codex.includes(z));
  if (Array.isArray(raw.log)) d.log = raw.log.filter((e) => e && isInt(e.zone, 0, 3) && isInt(e.counters, 0, 9999)).slice(0, 6).map((e) => ({ zone: e.zone, counters: e.counters }));
  if (typeof raw.raidDay === 'string' && /^\d{4}-\d\d-\d\d$/.test(raw.raidDay) && isInt(raw.raidsToday, 0, 2)) { d.raidDay = raw.raidDay; d.raidsToday = raw.raidsToday; }
  return d;
}

class Progress {
  constructor(file, wardrobe) {
    this.file = file; this.wardrobe = wardrobe;
    this.data = defaults(wardrobe);
    this.cooldowns = {};
    this.loadedFrom = null;
  }

  get level() { return levelFor(this.data.xp); }
  get adults() { return this.wardrobe.forms.map((f, i) => [f, i]).filter(([f]) => f.stage === 'Adult').map(([, i]) => i); }

  unlocked(formIndex) {
    if (this.data.prefs.sandbox) return true;
    return this.level >= this.wardrobe.forms[formIndex].level;
  }
  unlockedForms() { return this.wardrobe.forms.map((_, i) => i).filter((i) => this.unlocked(i)); }

  // ---------------------------------------------------------------- items
  get order() { return (this._order ||= itemOrder(this.wardrobe)); }
  unlockedItemCount() { return Math.min(this.order.length, 2 + 2 * this.level + this.data.careDays); }
  /** May this form wear this item? Bare, its own signature pieces, earned items and keepsakes are fine. */
  wearable(form, slot, item) {
    if (!item || this.data.prefs.sandbox) return true;
    if (this.wardrobe.forms[form].signature[slot] === item) return true;
    for (const name of this.data.keepsakes) { const k = KEEPSAKES[name]; if (k && k[0] === slot && k[1] === item) return true; }
    const n = this.unlockedItemCount();
    return this.order.slice(0, n).some(([s, i]) => s === slot && i === item);
  }
  lockedPiece(look) {
    const s = look.gear.findIndex((item, slot) => !this.wearable(look.form, slot, item));
    return s < 0 ? null : `${this.wardrobe.catalog[s][look.gear[s]]} (${this.wardrobe.slots[s]})`;
  }
  keepsakeStatus() {
    return Object.entries(KEEPSAKES).map(([name, [slot, item]]) => {
      const fi = this.wardrobe.forms.findIndex((f) => f.name === name);
      return { form: name, item: this.wardrobe.catalog[slot][item], slot: this.wardrobe.slots[slot],
        earned: this.data.keepsakes.includes(name), xp: this.data.formXp[fi] || 0, need: KEEPSAKE_XP };
    });
  }

  /** Today's outfit for a form: seeded by date, only from items it may wear. */
  dailyLook(form, date = today()) {
    let h = 7; for (const ch of date + form) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const rand = () => ((h = (h * 1664525 + 1013904223) >>> 0) / 4294967296);
    const gear = this.wardrobe.catalog.map((list, slot) => {
      const ok = list.map((_, i) => i).filter((i) => this.wearable(form, slot, i));
      return rand() < 0.35 ? 0 : ok[Math.floor(rand() * ok.length)];
    });
    return { version: 2, form, gear, dye: Math.floor(rand() * this.wardrobe.pigments.length) };
  }

  /** Award XP for a care action; respects per-action cooldowns. Returns {gained, levelUps:[...]} */
  award(action, nowMs = Date.now()) {
    const rule = C.XP[action];
    if (!rule) return { gained: 0, levelUps: [], keepsakes: [] };
    const [xp, cd] = rule;
    if ((this.cooldowns[action] || 0) > nowMs) return { gained: 0, levelUps: [], keepsakes: [] };
    this.cooldowns[action] = nowMs + cd * 1000;
    const before = this.level;
    this.data.xp += xp;
    this.data.formXp[this.data.form] = (this.data.formXp[this.data.form] || 0) + xp;
    const day = today(new Date(nowMs));
    if (this.data.lastCareDay !== day) { this.data.lastCareDay = day; this.data.careDays += 1; }  // days add up; gaps cost nothing
    const after = this.level;
    const levelUps = [];
    for (let L = before + 1; L <= after; L++) levelUps.push(L);
    const keepsakes = [];
    const name = this.wardrobe.forms[this.data.form].name;
    if (KEEPSAKES[name] && !this.data.keepsakes.includes(name) && this.data.formXp[this.data.form] >= KEEPSAKE_XP) {
      this.data.keepsakes.push(name);
      keepsakes.push(this.keepsakeStatus().find((k) => k.form === name));
    }
    return { gained: xp, levelUps, keepsakes };
  }

  /** Forms that became available exactly at level L (empty in sandbox). */
  newlyUnlockedAt(L) {
    return this.wardrobe.forms.map((f, i) => [f, i]).filter(([f]) => f.level === L).map(([, i]) => i);
  }

  setForm(i) {
    if (!this.unlocked(i)) throw new Error(`${this.wardrobe.forms[i].name} unlocks at level ${this.wardrobe.forms[i].level}.`);
    this.data.form = i;
    if (this.wardrobe.forms[i].stage === 'Adult') this.data.route = i;
  }
  look(i = this.data.form) { return this.data.looks[i]; }
  setLook(look) {
    const clean = validateLook(look, this.wardrobe);
    const locked = this.lockedPiece(clean);
    if (locked) throw new Error(`${locked} isn't unlocked yet. Keep caring for Volt, or turn on Sandbox.`);
    this.data.looks[clean.form] = clean;
    return clean;
  }

  // ---------------------------------------------------------------- journal
  /** Count something that happened (for stickers and the diary). Returns newly earned stickers. */
  note(stat, n = 1, nowMs = Date.now()) {
    if (!STAT_KEYS.includes(stat)) throw new Error('unknown stat ' + stat);
    this.data.stats[stat] += n;
    const day = today(new Date(nowMs)), d = (this.data.diary[day] ||= {});
    d[stat] = (d[stat] || 0) + n;
    const days = Object.keys(this.data.diary).sort();
    while (days.length > DIARY_DAYS) delete this.data.diary[days.shift()];
    return this.newStickers();
  }
  statValue(stat) {
    if (stat === 'careDays') return this.data.careDays;
    if (stat === 'collection') return Object.keys(this.data.treasures).length;
    if (stat === 'learned') return this.learnedTricks().length;
    return this.data.stats[stat] || 0;
  }
  stickerStatus() {
    return STICKERS.map(([id, title, stat, need]) => ({ id, title, have: Math.min(this.statValue(stat), need), need,
      earned: this.statValue(stat) >= need }));
  }
  /** Stickers earned but not yet announced; marks them announced. */
  newStickers() {
    const fresh = this.stickerStatus().filter((s) => s.earned && !this.data.stickers.includes(s.id));
    this.data.stickers.push(...fresh.map((s) => s.id));
    return fresh;
  }

  /** The trick to practise next, or null when all are learned. */
  nextTrick() { return TRICKS.find((t) => (this.data.tricks[t] || 0) < C.TRICK_PRACTICE) || null; }
  learnedTricks() { return TRICKS.filter((t) => (this.data.tricks[t] || 0) >= C.TRICK_PRACTICE); }
  /** Practise or perform a trick. Returns {name, skill: 0 clumsy | 1 learned | 2 mastered, justLearned}. */
  useTrick(name) {
    const before = this.data.tricks[name] || 0, after = before + 1;
    this.data.tricks[name] = after;
    if (before >= C.TRICK_PRACTICE) this.data.stats.tricks += 1;
    const skill = after < C.TRICK_PRACTICE ? 0 : after >= C.TRICK_MASTER ? 2 : 1;
    return { name, skill, justLearned: after === C.TRICK_PRACTICE };
  }

  /** A random trinket, weighted toward ones not yet found. */
  findTreasure(rand = Math.random) {
    const fresh = TREASURES.filter((t) => !this.data.treasures[t]);
    const pool = fresh.length && rand() < 0.7 ? fresh : TREASURES;
    const t = pool[Math.floor(rand() * pool.length)];
    this.data.treasures[t] = (this.data.treasures[t] || 0) + 1;
    return { name: t, isNew: this.data.treasures[t] === 1 };
  }

  setName(who, raw) {
    if (!['main', 'buddy'].includes(who)) throw new Error('Unknown dragon.');
    return (this.data.names[who] = cleanName(raw));
  }

  /** Years since hatching if today is the anniversary (and not already celebrated), else 0. */
  hatchAnniversary(d = new Date()) {
    const t = today(d), h = this.data.hatched;
    if (!h || t.slice(5) !== h.slice(5) || t.slice(0, 4) <= h.slice(0, 4) || this.data.events.hatch === t) return 0;
    return Number(t.slice(0, 4)) - Number(h.slice(0, 4));
  }

  // ---------------------------------------------------------------- persistence
  load() {
    for (const f of [this.file, this.file + '.bak']) {
      try {
        const raw = JSON.parse(fs.readFileSync(f, 'utf8'));
        this.data = this._migrate(raw);
        this.loadedFrom = f;
        return true;
      } catch { /* missing or corrupt: try the backup, then defaults */ }
    }
    this.data = defaults(this.wardrobe);
    this.loadedFrom = null;
    return false;
  }

  _migrate(raw) {
    if (!raw || typeof raw !== 'object' || !isInt(raw.version, 1, SAVE_VERSION)) throw new Error('bad save');
    const d = defaults(this.wardrobe);
    if (Number.isFinite(raw.xp) && raw.xp >= 0) d.xp = Math.floor(raw.xp);
    if (raw.route === null || isInt(raw.route, 0, this.wardrobe.forms.length - 1)) d.route = raw.route ?? null;
    if (isInt(raw.form, 0, this.wardrobe.forms.length - 1)) d.form = raw.form;
    if (Array.isArray(raw.looks)) raw.looks.forEach((l, i) => {
      try { const c = validateLook(l, this.wardrobe); if (c.form === i) d.looks[i] = c; } catch { /* keep signature */ }
    });
    const p = raw.prefs || {};
    if (C.ZOOMS.includes(p.zoom)) d.prefs.zoom = p.zoom;
    if (C.SPEEDS.includes(p.speed)) d.prefs.speed = p.speed;
    for (const [k, all] of Object.entries(C.CHOICES)) if (all.includes(p[k])) d.prefs[k] = p[k];
    for (const k of Object.keys(d.prefs)) if (typeof d.prefs[k] === 'boolean' && typeof p[k] === 'boolean') d.prefs[k] = p[k];
    if (Array.isArray(raw.formXp)) raw.formXp.forEach((v, i) => { if (i < d.formXp.length && Number.isFinite(v) && v >= 0) d.formXp[i] = Math.floor(v); });
    if (Array.isArray(raw.keepsakes)) d.keepsakes = raw.keepsakes.filter((k, i, a) => KEEPSAKES[k] && a.indexOf(k) === i);
    if (isInt(raw.careDays, 0, 1e6)) d.careDays = raw.careDays;
    if (typeof raw.lastCareDay === 'string' && /^\d{4}-\d\d-\d\d$/.test(raw.lastCareDay)) d.lastCareDay = raw.lastCareDay;
    if (Number.isFinite(raw.mood)) d.mood = Math.max(0, Math.min(100, raw.mood));
    if (raw.daily && typeof raw.daily.date === 'string') {
      d.daily.date = raw.daily.date;
      try { d.daily.prev = raw.daily.prev ? validateLook(raw.daily.prev, this.wardrobe) : null; } catch { d.daily.prev = null; }
    }
    if (raw.buddy && typeof raw.buddy.on === 'boolean' && isInt(raw.buddy.form, 0, this.wardrobe.forms.length - 1)) d.buddy = { on: raw.buddy.on, form: raw.buddy.form };
    if (raw.names && typeof raw.names === 'object') for (const w of ['main', 'buddy']) if (typeof raw.names[w] === 'string') d.names[w] = cleanName(raw.names[w]);
    const isDay = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v);
    d.hatched = isDay(raw.hatched) ? raw.hatched : (isDay(raw.lastCareDay) ? raw.lastCareDay : today());
    if (raw.stats && typeof raw.stats === 'object') for (const k of STAT_KEYS) if (isInt(raw.stats[k], 0, 1e9)) d.stats[k] = raw.stats[k];
    if (Array.isArray(raw.stickers)) d.stickers = raw.stickers.filter((id, i, a) => STICKERS.some((s) => s[0] === id) && a.indexOf(id) === i);
    if (raw.diary && typeof raw.diary === 'object') for (const [day, e] of Object.entries(raw.diary)) {
      if (!isDay(day) || !e || typeof e !== 'object') continue;
      const clean = {};
      for (const k of STAT_KEYS) if (isInt(e[k], 1, 1e9)) clean[k] = e[k];
      d.diary[day] = clean;
    }
    const days = Object.keys(d.diary).sort();
    while (days.length > DIARY_DAYS) delete d.diary[days.shift()];
    if (raw.tricks && typeof raw.tricks === 'object') for (const t of TRICKS) if (isInt(raw.tricks[t], 0, 1e9)) d.tricks[t] = raw.tricks[t];
    if (raw.treasures && typeof raw.treasures === 'object') for (const t of TREASURES) if (isInt(raw.treasures[t], 1, 1e9)) d.treasures[t] = raw.treasures[t];
    if (raw.events && typeof raw.events === 'object') for (const k of ['newYear', 'hatch', 'snow']) if (isDay(raw.events[k])) d.events[k] = raw.events[k];
    if (raw.best && typeof raw.best === 'object') for (const k of Object.keys(d.best)) if (isInt(raw.best[k], 0, 1e6)) d.best[k] = raw.best[k];
    if (raw.pos && Number.isFinite(raw.pos.x) && Number.isFinite(raw.pos.y)) d.pos = { x: raw.pos.x, y: raw.pos.y };
    d.lanternwatch = cleanLantern(raw.lanternwatch);
    const ok = (f) => d.prefs.sandbox || levelFor(d.xp) >= this.wardrobe.forms[f].level;
    if (!ok(d.form)) d.form = 0;
    if (!ok(d.buddy.form)) d.buddy.form = 0;
    return d;
  }

  /** Atomic write; the previous good save is kept as .bak (a corrupt one never replaces the backup). */
  save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 1));
    if (fs.existsSync(this.file) && this._readable(this.file)) fs.copyFileSync(this.file, this.file + '.bak');
    fs.renameSync(tmp, this.file);
  }
  _readable(f) { try { this._migrate(JSON.parse(fs.readFileSync(f, 'utf8'))); return true; } catch { return false; } }
}

module.exports = { lanternDefaults, cleanLantern, TRICKS, TRICK_NAMES, TREASURES, STICKERS, STAT_KEYS, diaryText, Progress, validateLook, parseLookText, signatureLook, xpForLevel, levelFor, SAVE_VERSION, KEEPSAKES, KEEPSAKE_XP, itemOrder, today };
