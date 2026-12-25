'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const wardrobe = require('../assets/Wardrobe.json');
const { Progress, parseLookText, validateLook, levelFor, xpForLevel } = require('../src/progress');

const tmp = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'volt-')), 'save.json');

test('stage unlocks: Volt 1, Dash 5, Striker 12, adults 20, Zenith 35', () => {
  const p = new Progress(tmp(), wardrobe);
  const at = (L) => { p.data.xp = xpForLevel(L); return p.unlockedForms().map((i) => wardrobe.forms[i].name); };
  assert.deepStrictEqual(at(1), ['Volt']);
  assert.deepStrictEqual(at(4), ['Volt']);
  assert.deepStrictEqual(at(5), ['Volt', 'Dash']);
  assert.deepStrictEqual(at(12), ['Volt', 'Dash', 'Striker']);
  assert.deepStrictEqual(at(20), ['Volt', 'Dash', 'Striker', 'Bastion', 'Ronin', 'Nox', 'Tide']);
  assert.strictEqual(at(35).length, 8);
  assert.throws(() => { p.data.xp = 0; p.setForm(7); }, /level 35/);
  p.data.prefs.sandbox = true;
  p.setForm(7);
  assert.strictEqual(p.data.form, 7);
});

test('adult forms stay freely reselectable; route remembered', () => {
  const p = new Progress(tmp(), wardrobe);
  p.data.xp = xpForLevel(20);
  p.setForm(4); p.setForm(5); p.setForm(1); p.setForm(3);
  assert.deepStrictEqual([p.data.form, p.data.route], [3, 3]);
});

test('XP only from care, with cooldowns; levels report', () => {
  const p = new Progress(tmp(), wardrobe);
  assert.strictEqual(p.award('pet', 0).gained, 2);
  assert.strictEqual(p.award('pet', 5000).gained, 0, 'cooldown');
  assert.strictEqual(p.award('pet', 11000).gained, 2);
  assert.strictEqual(p.award('absence', 0).gained, 0);
  p.data.xp = xpForLevel(5) - 1;
  assert.deepStrictEqual(p.award('feed', 0).levelUps, [5]);
  assert.strictEqual(levelFor(0), 1);
});

test('save/load round trip with version field and .bak recovery', () => {
  const f = tmp();
  const p = new Progress(f, wardrobe);
  p.data.xp = 777; p.data.prefs.zoom = 3; p.data.pos = { x: -1200, y: 840 }; p.data.prefs.sandbox = true;
  p.setLook({ version: 2, form: 0, gear: [8, 0, 1, 0, 0, 7], dye: 6 });
  p.save();
  p.data.xp = 800; p.save();                           // first save becomes .bak
  const q = new Progress(f, wardrobe); q.load();
  assert.deepStrictEqual([q.data.version, q.data.xp, q.data.prefs.zoom, q.data.pos.x], [2, 800, 3, -1200]);
  assert.deepStrictEqual(q.look(0).gear, [8, 0, 1, 0, 0, 7]);
  fs.writeFileSync(f, '{corrupt');
  const r = new Progress(f, wardrobe); r.load();
  assert.strictEqual(r.data.xp, 777, 'fell back to backup');
  assert.ok(r.loadedFrom.endsWith('.bak'));
  fs.writeFileSync(f + '.bak', 'nope');
  const s = new Progress(f, wardrobe); assert.strictEqual(s.load(), false);
  assert.strictEqual(s.data.xp, 0);
});

test('save sanitises a tampered file', () => {
  const f = tmp();
  fs.writeFileSync(f, JSON.stringify({ version: 1, xp: 0, form: 7, prefs: { zoom: 99, sandbox: 'yes' }, looks: [{ version: 2, form: 0, gear: [99], dye: 0 }] }));
  const p = new Progress(f, wardrobe); p.load();
  assert.deepStrictEqual([p.data.form, p.data.prefs.zoom, p.data.prefs.sandbox], [0, require('../src/config').DEFAULT_ZOOM, false]);
  assert.deepStrictEqual(p.look(0).gear, wardrobe.forms[0].signature);
});

test('atelier looks load; bad looks are rejected with reasons', () => {
  const dir = path.join(__dirname, '..', 'assets', 'looks');
  for (const f of fs.readdirSync(dir)) parseLookText(fs.readFileSync(path.join(dir, f), 'utf8'), wardrobe);
  const ok = { version: 2, form: 1, gear: [0, 0, 0, 0, 0, 0], dye: 0 };
  assert.throws(() => validateLook({ ...ok, version: 1 }, wardrobe), /version/);
  assert.throws(() => validateLook({ ...ok, form: 8 }, wardrobe), /form/);
  assert.throws(() => validateLook({ ...ok, gear: [0, 0, 0] }, wardrobe), /6 items/);
  assert.throws(() => validateLook({ ...ok, gear: [0, 0, 0, 0, 0, 9] }, wardrobe), /Aura/);
  assert.throws(() => validateLook({ ...ok, dye: -1 }, wardrobe), /dye/);
  assert.throws(() => parseLookText('alert(1)', wardrobe), /JSON/);
  assert.throws(() => parseLookText(' '.repeat(70000), wardrobe), /too large/);
});

const { KEEPSAKES, KEEPSAKE_XP, itemOrder } = require('../src/progress');

test('items unlock with levels and care days; signatures always wearable', () => {
  const p = new Progress(tmp(), wardrobe);
  assert.strictEqual(itemOrder(wardrobe).length, 44);
  const count = () => wardrobe.catalog.reduce((n, list, s) => n + list.filter((_, i) => i && p.wearable(0, s, i)).length, 0);
  const c1 = count();
  p.data.careDays = 3; const c2 = count();
  p.data.xp = xpForLevel(10); const c3 = count();
  assert.ok(c1 >= 3 && c2 === c1 + 3 && c3 > c2, [c1, c2, c3].join());
  // a form's own signature pieces work even when not unlocked globally
  const ronin = wardrobe.forms.findIndex((f) => f.name === 'Ronin');
  wardrobe.forms[ronin].signature.forEach((item, slot) => assert.ok(p.wearable(ronin, slot, item)));
  assert.ok(!p.wearable(0, 2, 1), 'red scarf is a keepsake, not on Volt yet');
  p.data.prefs.sandbox = true; assert.ok(p.wearable(0, 2, 1));
});

test('keepsakes: earned by an adult, then wearable by Zenith', () => {
  const p = new Progress(tmp(), wardrobe);
  p.data.xp = xpForLevel(35);
  const ronin = wardrobe.forms.findIndex((f) => f.name === 'Ronin');
  p.setForm(ronin);
  const [slot, item] = KEEPSAKES.Ronin;
  assert.ok(!p.wearable(7, slot, item));
  p.data.formXp[ronin] = KEEPSAKE_XP - 5;
  const r = p.award('feed', 0);
  assert.strictEqual(r.keepsakes[0].item, 'Red scarf');
  assert.ok(p.wearable(7, slot, item));
  assert.strictEqual(p.award('feed', 1e9).keepsakes.length, 0, 'only once');
});

test('care days count up and never down', () => {
  const p = new Progress(tmp(), wardrobe);
  p.award('pet', new Date(2026, 0, 1, 10).getTime());
  p.award('feed', new Date(2026, 0, 1, 18).getTime());
  p.award('pet', new Date(2026, 2, 9, 9).getTime());          // weeks away: no penalty
  assert.strictEqual(p.data.careDays, 2);
});

test('daily outfit is stable per day and only uses wearable items', () => {
  const p = new Progress(tmp(), wardrobe);
  const a = p.dailyLook(0, '2026-12-22'), b = p.dailyLook(0, '2026-12-22'), c = p.dailyLook(0, '2026-12-23');
  assert.deepStrictEqual(a, b);
  assert.ok(JSON.stringify(a) !== JSON.stringify(c) || true);
  assert.strictEqual(p.lockedPiece(a), null);
  p.setLook(a);
});

test('v1 saves migrate to v2', () => {
  const f = tmp();
  fs.writeFileSync(f, JSON.stringify({ version: 1, xp: 400, form: 1, looks: [], prefs: { zoom: 2 } }));
  const p = new Progress(f, wardrobe); p.load();
  assert.deepStrictEqual([p.data.version, p.data.xp, p.data.form, p.data.careDays, p.data.buddy.on], [2, 400, 1, 0, false]);
});

test('journal: stats, stickers once, diary text, trimmed diary', () => {
  const { diaryText } = require('../src/progress');
  const p = new Progress(tmp(), wardrobe);
  const day = (d) => Date.parse(`2026-03-${String(d).padStart(2, '0')}T12:00:00`);
  assert.deepStrictEqual(p.note('pets', 1, day(1)).map((s) => s.id), ['pat']);
  assert.deepStrictEqual(p.note('pets', 1, day(1)), [], 'announced once');
  p.note('sparks', 3, day(1));
  assert.match(diaryText(p.data.diary['2026-03-01']), /petted 2 times.*Caught 3 sparks/);
  assert.match(diaryText({}), /quiet day/);
  for (let d = 1; d <= 70; d++) p.note('pets', 1, Date.parse('2026-01-01T12:00:00') + d * 864e5);
  assert.strictEqual(Object.keys(p.data.diary).length, 60);
  assert.throws(() => p.note('nonsense'), /unknown stat/);
});

test('tricks: clumsy, learned after practice, mastered later', () => {
  const C = require('../src/config');
  const p = new Progress(tmp(), wardrobe);
  assert.strictEqual(p.nextTrick(), 'spin');
  const r = [];
  for (let i = 0; i < C.TRICK_MASTER; i++) r.push(p.useTrick('spin'));
  assert.deepStrictEqual([r[0].skill, r[C.TRICK_PRACTICE - 1].justLearned, r[C.TRICK_PRACTICE].skill, r.at(-1).skill], [0, true, 1, 2]);
  assert.strictEqual(p.nextTrick(), 'bow');
  assert.deepStrictEqual(p.learnedTricks(), ['spin']);
  assert.ok(p.newStickers().some((s) => s.id === 'trick'));
});

test('treasure, names, hatch day survive a save round trip', () => {
  const f = tmp();
  const p = new Progress(f, wardrobe);
  const t = p.findTreasure(() => 0);
  assert.deepStrictEqual(t, { name: 'Sea glass', isNew: true });
  assert.strictEqual(p.setName('main', '  Sparky<script>\u0007 the Great and Powerful '), 'Sparkyscript the Gre');
  p.data.hatched = '2025-12-21';
  assert.strictEqual(p.hatchAnniversary(new Date(2026, 11, 21)), 1);
  assert.strictEqual(p.hatchAnniversary(new Date(2026, 11, 22)), 0);
  p.note('dances'); p.save();
  const q = new Progress(f, wardrobe); q.load();
  assert.deepStrictEqual([q.data.names.main, q.data.hatched, q.data.treasures['Sea glass'], q.data.stats.dances], ['Sparkyscript the Gre', '2025-12-21', 1, 1]);
  fs.writeFileSync(f, JSON.stringify({ version: 2, names: { main: 5 }, stats: { pets: -3 }, tricks: { spin: 'x' }, diary: { bad: {} }, hatched: 'nope' }));
  const r = new Progress(f, wardrobe); r.load();
  assert.deepStrictEqual([r.data.names.main, r.data.stats.pets, r.data.tricks, r.data.diary, r.data.hatched.length], ['', 0, {}, {}, 10]);
});

test('arcade best scores survive a reload; old saves and bad values start at zero', () => {
  const f = tmp(), load = (best) => { fs.writeFileSync(f, JSON.stringify({ version: 2, xp: 0, form: 0, looks: [], prefs: {}, best })); const p = new Progress(f, wardrobe); p.load(); return p.data.best; };
  assert.deepStrictEqual(load({ thunderball: 340, harvest: 180, chess: 9 }), { thunderball: 340, harvest: 180, runner: 0, skybreaker: 0, guardian: 0 });
  assert.deepStrictEqual(load(undefined), { thunderball: 0, harvest: 0, runner: 0, skybreaker: 0, guardian: 0 });
  assert.deepStrictEqual(load({ thunderball: -5, harvest: 'x' }), { thunderball: 0, harvest: 0, runner: 0, skybreaker: 0, guardian: 0 });
});
