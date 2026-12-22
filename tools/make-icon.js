'use strict';
// Builds build/icon.ico (256/64/48/32/16) and build/icon.png from Volt's own idle frame. `node tools/make-icon.js`
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const Engine = require('../assets/engine/VoltEngine.js');
const wardrobe = require('../assets/Wardrobe.json');

const S = 160;
const rgba = Engine.render(0, wardrobe.forms[0].signature, 0, Engine.animations.findIndex((a) => a.name === 'idle'), 0);
let x0 = S, y0 = S, x1 = 0, y1 = 0;
for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (rgba[(y * S + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
const bw = x1 - x0 + 1, bh = y1 - y0 + 1;

/** Fit the body into size x size: integer nearest-neighbour up, box-average down. */
function image(size) {
  const out = Buffer.alloc(size * size * 4), side = Math.max(bw, bh);
  const k = side <= size ? Math.floor((size * 0.94) / side) : 1 / Math.ceil(side / (size * 0.94));
  const w = Math.round(bw * k), h = Math.round(bh * k), ox = Math.floor((size - w) / 2), oy = Math.floor((size - h) / 2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0, a = 0, n = 0;
    const sx0 = x0 + Math.floor(x / k), sy0 = y0 + Math.floor(y / k), step = k >= 1 ? 1 : Math.round(1 / k);
    for (let dy = 0; dy < step; dy++) for (let dx = 0; dx < step; dx++) {
      const sx = k >= 1 ? x0 + Math.floor(x / k) : sx0 + dx, sy = k >= 1 ? y0 + Math.floor(y / k) : sy0 + dy;
      if (sx > x1 || sy > y1) continue;
      const i = (sy * S + sx) * 4, al = rgba[i + 3];
      r += rgba[i] * al; g += rgba[i + 1] * al; b += rgba[i + 2] * al; a += al; n++;
    }
    const d = ((oy + y) * size + ox + x) * 4;
    if (a) { out[d] = r / a; out[d + 1] = g / a; out[d + 2] = b / a; out[d + 3] = a / n; }
  }
  return out;
}

function png(size, pix) {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) pix.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const sizes = [256, 64, 48, 32, 16], pngs = sizes.map((n) => png(n, image(n)));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
let off = head.length;
sizes.forEach((n, i) => {
  const e = 6 + 16 * i;
  head[e] = n % 256; head[e + 1] = n % 256; head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
  head.writeUInt32LE(pngs[i].length, e + 8); head.writeUInt32LE(off, e + 12); off += pngs[i].length;
});
const dir = path.join(__dirname, '..', 'build');
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'icon.ico'), Buffer.concat([head, ...pngs]));
fs.writeFileSync(path.join(dir, 'icon.png'), pngs[0]);
console.log(`icon: body ${bw}x${bh}, sizes ${sizes.join('/')}`);
