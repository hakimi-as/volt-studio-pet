'use strict';
/* Lanternwatch encounter, main-process side. The simulation itself is Volt Cataclysm's (encounter.js, the
   kit's world.js with seeded randomness); this wrapper is the app's trust boundary around it:
   - only known options, validated powers / realms / edges, dt capped (a long gap is never replayed);
   - surprise raids are the adapter's job, so the encounter's own raid timer stays off;
   - snapshot() hands renderers plain, bounded data, and heroAction() tells the desktop pet what to play.
   Nothing here touches XP, the pet's health, outfits or the save: a lost fight only dims a lantern. */

const W = require('./encounter');

const PLAY = ['fly', 'chase_spark', 'treasure', 'charge'];               // the realm's play action at home
const REALMS = W.realms.map((r, i) => ({ ...r, play: PLAY[i] }));
const EDGES = W.edges, FINISHERS = W.finishers;
const POWERS = ['Prism ward', 'Chain arc', 'Beacon', 'Finisher'];
const MODES = ['home', 'raid', 'won', 'retreat'];
const MAX_DT = 0.1;
const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

function start(o = {}) {
  const s = W.start({ auto: true, raids: false, assist: true });
  if (isInt(o.zone, 0, 3)) s.zone = o.zone;
  if (isInt(o.form, 0, 7)) s.form = o.form;
  for (const k of ['friend', 'assist', 'reduce', 'auto', 'pinned']) if (typeof o[k] === 'boolean') s[k] = o[k];
  if (Number.isInteger(o.seed)) { s.rng = o.seed | 0; s.seed = Math.abs(o.seed) % 1e6; }
  s.pinned = !!s.pinned;
  W.reset(s);                                                     // every timing field defined from the start
  return s;
}

function update(s, dt) {
  if (!(dt > 0)) return;
  s.raids = false;
  if (s.pinned && s.nextWorld < s.time + 60) s.nextWorld = s.time + 60;
  W.update(s, Math.min(dt, MAX_DT));
  if (s.audio && s.audio.length > 30) s.audio.splice(0, s.audio.length - 30);
}

const peek = (s, e) => { if (s.mode !== 'home' || !isInt(e, 0, 7)) return false; W.peek(s, e); return true; };
const swap = (s, i) => { if (s.mode !== 'home' || !isInt(i, 0, 3)) return false; W.swap(s, i); return true; };
const raid = (s) => { if (s.mode === 'raid') return false; W.raid(s); return true; };
const cast = (s, i) => isInt(i, 0, 3) && W.cast(s, i);
/** A move preview (no trophies, pre-positioned boss): the focused theatre only. */
const preview = (s, i) => { if (s.mode !== 'home' || !isInt(i, 0, 3)) return false; W.preview(s, i); return true; };
const reset = (s) => W.reset(s);
const note = (s, msg, d) => W.note(s, String(msg).slice(0, 60), d);

/** The dragon's action, from the same rules the battle renderer uses (simpler desktop path). */
function heroAction(s) {
  const t = s.time, b = s.rt || 0;
  if (s.mode === 'home') return s.action;
  if (s.mode !== 'raid') return s.mode === 'won' ? (s.after > 1.05 ? 'celebrate' : 'idle') : 'purr';
  const wind = s.assault - b, ua = t - s.cut, ult = ua >= 0 && ua < 2.78, ga = t - s.ward, ca = t - s.reflect, aa = t - s.arc;
  const arcOn = aa < 1.12, reflect = ca < 1.1;
  if (ult) return ua < 0.72 ? 'charge' : ua < 1.35 ? 'takeoff' : ua < 1.62 ? 'wing_display' : ua < 2.24 ? 'roar' : 'descend';
  if (arcOn) return aa < 0.34 ? 'charge' : 'lightning_breath';
  if (ga < 1.74 || reflect) return ca < 0.68 ? 'roar' : 'wing_display';
  const a = s.fx.findLast((x) => x.type === 'basic' && t - x.t < 0.92);
  if (a) { const q = t - a.t; return q < 0.19 ? 'charge' : q < 0.5 ? ['run', 'swoop', 'lightning_breath'][a.j] : q < 0.74 ? 'air_brake' : 'land'; }
  if (wind < 1.67) return 'angry';
  return b < 0.8 ? 'startled' : b < 2 ? 'run' : 'idle';
}

/** Lift above the floor during a finisher (scene px, the renderer's low-motion path). */
function heroLift(s) {
  const ua = s.time - s.cut;
  if (s.mode !== 'raid' || ua < 0 || ua >= 2.78) return 0;
  const clamp = (x) => Math.max(0, Math.min(1, x)), ease = (x) => 1 - (1 - clamp(x)) ** 3;
  return 15 * ease((ua - 0.51) / 0.86) * (1 - clamp((ua - 2.11) / 0.64));
}

const FX_KEYS = ['t', 'x', 'y', 'n', 'weight', 'chain', 'j', 'd'];
/** The snapshot a renderer may draw: plain numbers, strings from fixed lists, no functions. */
function snapshot(s) {
  const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));
  return {
    time: s.time, rt: s.rt, age: s.age, zone: s.zone, form: s.form, friend: s.friend, mode: s.mode, pause: s.pause, reduce: s.reduce,
    peek: s.peek && { e: s.peek.e, t: s.peek.t }, hero: s.hero, face: s.face, alt: s.alt || 0, action: heroAction(s), pulse: s.pulse,
    fx: s.fx.filter((f) => typeof f.type === 'string').map((f) => ({ ...pick(f, FX_KEYS), type: f.type, source: f.source, blocked: f.blocked })),
    codex: s.codex.slice(), cool: s.cool.slice(), news: s.until > s.time ? s.news : '',
    hp: s.hp || 0, max: s.max || 150, core: s.core ?? 100, charges: s.charges || 0, counter: s.counter || 0,
    enemies: (s.enemies || []).map((e) => ({ x: e.x, y: e.y, hp: e.hp, age: e.age, seed: e.seed })),
    guard: s.guard, ultUntil: s.ultUntil, impact: s.impact, wasGuarded: !!s.wasGuarded, assault: s.assault || 0, after: s.after || 0,
    ward: s.ward, reflect: s.reflect, beacon: s.beacon, stagger: s.stagger, cut: s.cut, arc: s.arc, force: s.force || 0,
    lastDmg: s.lastDmg, chain: s.chain || 0, stop: s.stop || 0, demo: s.demo || 0, wseed: s.seed,
  };
}

/** Sound cues raised since the last call (names from the kit's fixed bank). */
const drainAudio = (s) => (s.audio ? s.audio.splice(0) : []);

module.exports = { REALMS, EDGES, FINISHERS, POWERS, MODES, PLAY, start, update, peek, swap, raid, reset, cast, preview, note, heroAction, heroLift, snapshot, drainAudio };
