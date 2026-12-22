'use strict';
const $ = (id) => document.getElementById(id);
let state = null, tab = 'stickers';

function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
function card(icon, title, sub, on, have, need) {
  const c = el('div', 'card' + (on ? '' : ' off'));
  c.append(el('div', 'ico', icon), el('b', '', title), el('small', '', sub));
  if (need) { const b = el('div', 'bar'), i = el('i'); i.style.width = Math.min(100, (have / need) * 100) + '%'; b.append(i); c.append(b); }
  return c;
}
const fmtDay = (d) => new Date(d + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

const PAGES = {
  stickers(j) {
    const g = el('div', 'grid');
    for (const s of j.stickers) g.append(card(s.earned ? '★' : '☆', s.title, s.earned ? 'Earned' : `${s.have} / ${s.need}`, s.earned, s.have, s.earned ? 0 : s.need));
    return [el('p', 'sub', `${j.stickers.filter((s) => s.earned).length} of ${j.stickers.length} stickers`), g];
  },
  diary(j) {
    if (!j.diary.length) return [el('p', 'empty', 'Nothing written yet. Spend some time together and check back tomorrow.')];
    return j.diary.map((d) => { const e = el('div', 'entry'); e.append(el('time', '', fmtDay(d.day)), el('div', '', d.text)); return e; });
  },
  treasures(j) {
    const g = el('div', 'grid');
    for (const t of j.treasures) g.append(card(t.count ? '◆' : '?', t.count ? t.name : 'Not found yet', t.count ? `Found ${t.count === 1 ? 'once' : t.count + ' times'}` : '', t.count > 0));
    return [el('p', 'sub', `${j.treasures.filter((t) => t.count).length} of ${j.treasures.length} found. Tide always comes back with something; other forms sometimes do.`), g];
  },
  tricks(j) {
    const g = el('div', 'grid');
    j.tricks.forEach((t, i) => {
      const learned = t.uses >= t.need, master = t.uses >= t.master;
      const next = !learned && (i === 0 || j.tricks[i - 1].uses >= j.tricks[i - 1].need);
      g.append(card(master ? '★' : learned ? '✓' : '…', t.name,
        master ? 'Mastered' : learned ? `Learned · ${t.master - t.uses} more for a flourish` : next ? `Practising: ${t.uses} / ${t.need}` : 'Locked',
        learned || next, learned ? t.uses : t.uses, learned ? t.master : t.need));
    });
    return [el('p', 'sub', 'Click him three times quickly to practise the next trick. Double-click to ask for one he knows.'), g];
  },
};

function render() {
  const j = state.journal;
  $('title').textContent = `${j.names.main || j.mainForm}'s journal`;
  const since = new Date(j.hatched + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
  $('sub').textContent = `Hatched ${since} · ${j.careDays} care day${j.careDays === 1 ? '' : 's'}`;
  if (j.wish) { const w = el('span', 'wish', ` · Wishes for ${j.wish}`); $('sub').append(w); }
  if (document.activeElement !== $('mainName')) $('mainName').value = j.names.main;
  if (document.activeElement !== $('buddyName')) $('buddyName').value = j.names.buddy;
  $('mainName').placeholder = j.mainForm; $('buddyName').placeholder = j.buddyForm;
  document.querySelectorAll('nav button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
  $('page').replaceChildren(...PAGES[tab](j));
}

document.querySelectorAll('nav button').forEach((b) => { b.onclick = () => { tab = b.dataset.tab; render(); }; });
for (const [id, who] of [['mainName', 'main'], ['buddyName', 'buddy']]) {
  $(id).addEventListener('change', async () => { const s = await window.ward.name(who, $(id).value); if (s && !s.error) { state = s; render(); } });
}
window.ward.onState((s) => { state = s; render(); });
window.ward.state().then((s) => { state = s; render(); });
