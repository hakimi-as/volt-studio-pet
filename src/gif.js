'use strict';
// Small animated-GIF encoder (GIF89a, transparent, looping). Enough for exporting Volt clips.

function lzw(indices, minCode) {
  const clear = 1 << minCode, eoi = clear + 1, out = [];
  let size = minCode + 1, maxcode = (1 << size) - 1, next = eoi + 1, cur = 0, bits = 0, clearFlag = false;
  let dict = new Map();
  const emit = (code) => {
    cur |= code << bits; bits += size;
    while (bits >= 8) { out.push(cur & 255); cur >>>= 8; bits -= 8; }
    if (clearFlag) { size = minCode + 1; maxcode = (1 << size) - 1; clearFlag = false; }
    else if (next > maxcode && size < 12) { size++; maxcode = size === 12 ? 4096 : (1 << size) - 1; }
  };
  emit(clear);
  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i], key = prefix * 4096 + k, hit = dict.get(key);
    if (hit !== undefined) { prefix = hit; continue; }
    emit(prefix);
    prefix = k;
    if (next < 4096) dict.set(key, next++);
    else { dict = new Map(); next = eoi + 1; clearFlag = true; emit(clear); }
  }
  emit(prefix);
  emit(eoi);
  if (bits > 0) out.push(cur & 255);
  return out;
}

/**
 * frames: array of RGBA Uint8(Clamped)Array, all w*h. Returns a Buffer.
 * opts: { width, height, scale=1, delayMs=100, flip=false }
 */
function encodeGif(frames, { width, height, scale = 1, delayMs = 100, flip = false }) {
  const colors = new Map([[-1, 0]]);                 // index 0 = transparent
  const palette = [[0, 0, 0]];
  const W = width * scale, H = height * scale;
  const indexed = frames.map((rgba) => {
    const idx = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const sx = flip ? width - 1 - Math.floor(x / scale) : Math.floor(x / scale), sy = Math.floor(y / scale), p = (sy * width + sx) * 4;
      if (!rgba[p + 3]) continue;
      const key = (rgba[p] << 16) | (rgba[p + 1] << 8) | rgba[p + 2];
      let c = colors.get(key);
      if (c === undefined) {
        if (palette.length >= 256) throw new Error('more than 255 colours');
        c = palette.length; colors.set(key, c); palette.push([rgba[p], rgba[p + 1], rgba[p + 2]]);
      }
      idx[y * W + x] = c;
    }
    return idx;
  });
  let n = 1; while ((1 << (n + 1)) < palette.length) n++;   // table size 2^(n+1)
  const tableSize = 1 << (n + 1), minCode = Math.max(2, n + 1);
  const b = [];
  const u16 = (v) => b.push(v & 255, (v >> 8) & 255);
  b.push(...Buffer.from('GIF89a')); u16(W); u16(H); b.push(0x80 | 0x70 | n, 0, 0);
  for (let i = 0; i < tableSize; i++) b.push(...(palette[i] || [0, 0, 0]));
  b.push(0x21, 0xff, 0x0b, ...Buffer.from('NETSCAPE2.0'), 0x03, 0x01, 0, 0, 0);     // loop forever
  const delay = Math.max(2, Math.round(delayMs / 10));
  for (const idx of indexed) {
    b.push(0x21, 0xf9, 0x04, (2 << 2) | 1); u16(delay); b.push(0, 0);            // dispose to background, transparent 0
    b.push(0x2c); u16(0); u16(0); u16(W); u16(H); b.push(0);
    b.push(minCode);
    const data = lzw(idx, minCode);
    for (let i = 0; i < data.length; i += 255) { const chunk = data.slice(i, i + 255); b.push(chunk.length, ...chunk); }
    b.push(0);
  }
  b.push(0x3b);
  return Buffer.from(b);
}

module.exports = { encodeGif, lzw };
