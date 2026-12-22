'use strict';
// Draws a spark or a ball as tiny pixel art (18x18 art px) using VoltEngine's palette colours.
const kind = new URLSearchParams(location.search).get('kind');
const N = 18, cv = document.getElementById('c'), ctx = cv.getContext('2d');
const scale = Math.max(1, Math.round((36 * devicePixelRatio) / N));
cv.width = cv.height = N * scale;
cv.style.width = cv.style.height = '36px';

const BOLT = ['......aa..', '.....abb..', '....abb...', '...abb....', '..abbbbaa.', '..aaabbb..', '....abb...', '...abb....', '..ab......', '..a.......'];
const COL = { a: '#ffe431', b: '#ffff94', o: '#0b0a22', c: '#27f4dd', d: '#078898', w: '#f2ffff', y: '#ffe431' };

function px(x, y, c) { ctx.fillStyle = c; ctx.fillRect(x * scale, y * scale, scale, scale); }

function drawSpark(t) {
  ctx.clearRect(0, 0, cv.width, cv.height);
  const glow = 0.35 + 0.25 * Math.sin(t / 120);
  ctx.globalAlpha = glow;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if ((x - 8.5) ** 2 + (y - 8.5) ** 2 < 60) px(x, y, '#27f4dd');
  ctx.globalAlpha = 1;
  BOLT.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') px(x + 4, y + 4, COL[ch]); }));
}

function drawBall() {
  ctx.clearRect(0, 0, cv.width, cv.height);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const d = (x - 8.5) ** 2 + (y - 8.5) ** 2;
    if (d > 72) continue;
    let c = d > 56 ? COL.o : (x + y < 13 ? COL.c : COL.d);
    if (Math.abs(x - y - 1) < 1.2 && d <= 56) c = COL.y;      // lightning stripe
    if ((x - 6) ** 2 + (y - 5) ** 2 < 3) c = COL.w;            // shine
    px(x, y, c);
  }
}

if (kind === 'ball') drawBall();
else { const loop = (t) => { drawSpark(t); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }

cv.addEventListener('pointerdown', (e) => { if (e.button === 0) { cv.setPointerCapture(e.pointerId); window.toy.press(); } });
cv.addEventListener('pointerup', (e) => { if (e.button === 0) window.toy.release(); });
