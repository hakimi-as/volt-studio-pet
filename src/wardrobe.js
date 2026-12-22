'use strict';
/* global VoltEngine */
const $ = (id) => document.getElementById(id);
const S = 160, Z = 2;
const cv = $('preview'), ctx = cv.getContext('2d');
const tile = document.createElement('canvas'); tile.width = tile.height = S;
const tctx = tile.getContext('2d');
const actions = VoltEngine.animations;
let state = null, look = null, action = 'idle', cache = new Map(), previewSlot = null, previewItem = 0;

function status(msg, err = false) { $('status').textContent = msg || ''; $('status').className = err ? 'err' : ''; }

function shown() {          // look currently drawn in the preview (item preview overrides one slot)
  if (previewSlot === null) return look;
  const gear = look.gear.slice(); gear[previewSlot] = previewItem;
  return { ...look, gear };
}

// Lanternwatch living colour: the preview shows what the desktop shows (scales only), unless the user unticks it
let tint = null;
const effTint = () => (tint && $('showTint').checked ? tint : null);
async function pollTint() {
  const t = await window.ward.tint().catch(() => null), was = tint && tint.to + '/' + tint.from + '/' + tint.mix;
  tint = t && LanternPalette.cleanTint(t) ? { ...LanternPalette.cleanTint(t), name: t.name, locked: t.locked } : null;
  $('tintNote').hidden = !tint;
  if (tint) $('tintText').textContent = `Living colour is on: his scales show ${tint.name} on the desktop${tint.locked ? '' : ' (it changes now and then)'}, over the dye you pick. Your dye always shows on the outfit. To see it on the scales, choose Lanternwatch ▸ Scale colour ▸ Native (locked).`;
  if ((tint && tint.to + '/' + tint.from + '/' + tint.mix) !== was) cache.clear();
}
setInterval(pollTint, 1000); pollTint();
$('showTint').addEventListener('change', () => cache.clear());

function frame(i) {
  const l = shown(), t = effTint(), key = `${l.form}|${l.gear}|${l.dye}|${action}|${i}|${t ? t.from + '>' + t.to + '@' + t.mix : ''}`;
  let im = cache.get(key);
  if (!im) {
    const ai = actions.findIndex((a) => a.name === action);
    let px = VoltEngine.render(l.form, l.gear, l.dye, ai, i);
    if (t) { const zero = [0, 0, 0, 0, 0, 0]; px = LanternPalette.tintFrame(px, VoltEngine.render(l.form, zero, l.dye, ai, i), VoltEngine.render(l.form, zero, 0, ai, i), l.form, t.to, t.mix, t.from); }
    im = new ImageData(new Uint8ClampedArray(px), S, S);
    cache.set(key, im);
    if (cache.size > 64) cache.delete(cache.keys().next().value);
  }
  return im;
}

let t0 = performance.now(), lastItemSwap = 0;
function loop(t) {
  if (look) {
    const a = actions.find((x) => x.name === action);
    let f;
    if ($('freeze').checked) f = +$('frame').value;
    else {
      const n = Math.floor(((t - t0) / 1000) * a.fps);
      f = a.loop ? n % 8 : Math.min(n % 12, 7);                 // one-shots hold frame 7 briefly, then repeat
      $('frame').value = f; $('frameNo').textContent = f;
    }
    tctx.putImageData(frame(f), 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.imageSmoothingEnabled = false;
    if ($('flip').checked) { ctx.translate(cv.width, 0); ctx.scale(-1, 1); }
    ctx.drawImage(tile, 0, 0, S * Z, S * Z);
    if (previewSlot !== null && t - lastItemSwap > 900) {      // cycle through every item in the slot
      lastItemSwap = t;
      previewItem = (previewItem + 1) % state.wardrobe.catalog[previewSlot].length;
      const locked = !state.wearable[previewSlot][previewItem];
      $('desc').textContent = `Previewing ${state.wardrobe.slots[previewSlot]}: ${state.wardrobe.catalog[previewSlot][previewItem]}${locked ? ' (locked)' : ''}. Click Stop to end.`;
    }
  }
  requestAnimationFrame(loop);
}

function option(sel, value, label, disabled = false) {
  const o = document.createElement('option'); o.value = value; o.textContent = label; o.disabled = disabled; sel.append(o);
}

function buildStatic() {
  const groups = {};
  actions.forEach((a) => (groups[a.group] ||= []).push(a));
  for (const [g, list] of Object.entries(groups)) {
    const og = document.createElement('optgroup'); og.label = g;
    list.forEach((a) => { const o = document.createElement('option'); o.value = a.name; o.textContent = `${a.name} (${a.loop ? 'loop' : 'once'})`; og.append(o); });
    $('action').append(og);
  }
  state.wardrobe.pigments.forEach((p, i) => option($('dye'), i, p));
}

function render() {
  const w = state.wardrobe, f = w.forms[state.form];
  look = state.looks[state.form];
  $('title').textContent = state.target === 'buddy' ? `Friend: ${f.name}` : f.name;
  $('tMain').className = state.target === 'main' ? 'on' : '';
  $('tBuddy').className = state.target === 'buddy' ? 'on' : '';
  $('tBuddy').disabled = !state.hasBuddy;
  $('tBuddy').title = state.hasBuddy ? '' : 'Right-click Volt → Friend → Bring a friend';
  $('lvl').textContent = `Level ${state.level} · ${state.xp} XP · ${state.careDays} care days · mood ${state.mood}`;
  $('bar').style.width = Math.min(100, ((state.xp - state.levelXp) / (state.nextXp - state.levelXp)) * 100) + '%';
  $('sandbox').checked = state.sandbox;
  $('itemNote').textContent = state.sandbox ? '(sandbox: everything unlocked)' : `(${Math.min(state.itemsUnlocked, state.itemsTotal)} of ${state.itemsTotal} pieces earned, plus signatures and keepsakes)`;
  $('undoDaily').hidden = !state.daily.canUndo;
  if (previewSlot === null) $('desc').textContent = `${f.stage} · ${f.ability}. ${f.description}`;

  const forms = $('forms'); forms.textContent = '';
  w.forms.forEach((ff, i) => {
    const b = document.createElement('button');
    const open = state.unlocked.includes(i);
    b.disabled = !open;
    b.className = i === state.form ? 'on' : '';
    b.append(ff.name);
    const s = document.createElement('small');
    s.textContent = open ? `${ff.stage}${state.route === i ? ' · your path' : ''}` : `Unlocks at level ${ff.level}`;
    b.append(s);
    b.onclick = () => act(window.ward.setForm(i));
    forms.append(b);
  });

  const slots = $('slots'); slots.textContent = '';
  w.slots.forEach((name, si) => {
    const lab = document.createElement('label'); lab.textContent = name; lab.htmlFor = 'slot' + si;
    const sel = document.createElement('select'); sel.id = 'slot' + si;
    w.catalog[si].forEach((item, ii) => option(sel, ii, state.wearable[si][ii] ? item : `${item} (locked)`, !state.wearable[si][ii]));
    sel.value = look.gear[si];
    sel.onchange = () => edit((l) => { l.gear[si] = +sel.value; });
    const rm = document.createElement('button'); rm.textContent = 'Remove'; rm.disabled = !look.gear[si];
    rm.onclick = () => edit((l) => { l.gear[si] = 0; });
    const pv = document.createElement('button'); pv.textContent = previewSlot === si ? 'Stop' : 'Preview all';
    pv.onclick = () => { previewSlot = previewSlot === si ? null : si; previewItem = look.gear[si]; lastItemSwap = 0; render(); };
    slots.append(lab, sel, rm, pv);
  });
  $('dye').value = look.dye;

  const keeps = $('keeps'); keeps.textContent = '';
  for (const k of state.keepsakes) {
    const d = document.createElement('div');
    const b = document.createElement('b'); b.textContent = k.earned ? '★ ' : '☆ ';
    d.append(b, `${k.form}: ${k.item} (${k.slot}) · ${k.earned ? 'earned' : `${Math.min(k.xp, k.need)}/${k.need} XP`}`);
    keeps.append(d);
  }
}

async function act(promise) {
  const s = await promise;
  if (s?.error) return status(s.error, true);
  if (s) { state = s; render(); status(''); }
}
function edit(fn) {
  const l = { version: 2, form: look.form, gear: look.gear.slice(), dye: look.dye };
  fn(l);
  act(window.ward.setLook(l));
}
async function exportAs(kind) {
  const r = await window.ward.exportImage({ kind, look: shown(), action, frame: +$('frame').value, flip: $('flip').checked, scale: +$('scale').value });
  if (r?.error) status(r.error, true); else if (r?.saved) status('Saved to ' + r.saved);
}

$('action').onchange = () => { action = $('action').value; t0 = performance.now(); };
$('frame').oninput = () => { $('freeze').checked = true; $('frameNo').textContent = $('frame').value; };
$('playOnPet').onclick = () => window.ward.play(action);
$('png').onclick = () => exportAs('png');
$('gif').onclick = () => exportAs('gif');
$('dye').onchange = () => edit((l) => { l.dye = +$('dye').value; });
$('signature').onclick = () => act(window.ward.signature(look.form));
$('clear').onclick = () => edit((l) => { l.gear = [0, 0, 0, 0, 0, 0]; l.dye = 0; });
$('shuffle').onclick = () => edit((l) => {
  l.gear = state.wardrobe.catalog.map((c, s) => { const ok = c.map((_, i) => i).filter((i) => state.wearable[s][i]); return ok[Math.floor(Math.random() * ok.length)]; });
  l.dye = Math.floor(Math.random() * state.wardrobe.pigments.length);
});
$('undoDaily').onclick = () => act(window.ward.undoDaily());
$('sandbox').onchange = () => act(window.ward.sandbox($('sandbox').checked));
$('tMain').onclick = () => act(window.ward.target('main'));
$('tBuddy').onclick = () => act(window.ward.target('buddy'));
$('load').onclick = async () => {
  const r = await window.ward.load();
  if (r?.error) status(r.error, true); else if (r?.state) { state = r.state; render(); status('Look loaded.'); }
};
$('save').onclick = async () => {
  const r = await window.ward.save(look);
  if (r?.error) status(r.error, true); else if (r?.saved) status('Saved to ' + r.saved);
};
window.ward.onState((s) => { state = s; render(); });

window.ward.state().then((s) => { state = s; buildStatic(); render(); requestAnimationFrame(loop); });
