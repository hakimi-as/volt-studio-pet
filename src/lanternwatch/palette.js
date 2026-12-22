'use strict';
/* Living colour: a temporary recolour of the dragon's scales, drawn on top of the engine's output.
   Runs in the pet / theatre renderers (as a classic script) and under Node for tests.
   The saved form, dye and gear never change: this only maps body pixels to another tone.

   Body mask: a pixel is "scale" when the bare render (no gear) and the dressed render agree there
   (no outfit piece covers it) and the dye-0 bare colour is one of the form's 11 native scale colours.
   Eyes, horns, outline and every outfit colour are left alone. */
(function (root) {
  const HUES = ['Native', 'Electric', 'Sakura', 'Jade', 'Magma', 'Moonstone', 'Aurora'];
  const parse = (s) => s.split(' ').map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)));
  // the 11 scale colours of each form at dye 0 (from the kit's tints.js)
  const NATIVE = ['17143b 29205a 372e80 5145ad 7165dc a99aff 07516a 078898 0ac7c0 27f4dd 99fff2',
    '101945 172d78 2151b2 3875ea 52a6ff b3dfff 084c83 0971b5 0ecbef 23fafd d8ffff',
    '160e36 30205c 573096 7652cc 9876ff d5bbff 095372 1977b4 00bccb 3bf9f1 d2ffff',
    '171727 292536 393548 535063 77768b b2adc3 913923 cb5619 ff9222 ffc744 fff4aa',
    '1b1126 291932 42314b 604762 826589 dabaee 8b0e32 c11d35 f3383c ff6747 ffd5ab',
    '170f2e 281544 412468 66368d 9b63d4 ddacff 461471 6426a1 9944df ce83fc fde7ff',
    '0a343e 10505b 197776 35b79c 82e2b8 e5ffca 155984 1485ac 34c2ca 8cf5d9 ffffdf',
    '4a4778 756eaa a39fd2 c7c5ea ebe9ff ffffff 155497 3377cb 37bafd 72e8ff efffff'].map(parse);
  // target tones per hue (index 0 = Native = no change)
  const TONES = [null, '19215a 242e79 214bac 366dea 699aff a2baff 06527b 008fc4 0ce3fc 68ffff dcffff',
    '481441 732354 a12f61 cd4080 ff6fa0 fdbed8 8b3029 c15338 ff985d ffe2a5 fffff0',
    '0a3448 0a4a51 137067 179d80 41d5a6 92f9c1 295b3a 469c40 a5df3e d8fc7e f9ffd8',
    '300f26 49142c 692436 94322f e25321 ff9054 992a16 d6460f ff8422 ffd94b fffeca',
    '312055 4d357e 7152ab 916ad5 c6a4fb efe0ff 295781 458dcc 75ddff affcff ffffff',
    '0e2343 26315f 3b397e 5c55bd 9584f6 ef9eff 147c87 24bf8d 6efcb9 d2ff9e ffffbf'].map((s) => s && parse(s));
  const S = 160, AX = 80, AY = 133;
  const key = (r, g, b) => (r << 16) | (g << 8) | b;
  const index = NATIVE.map((pal) => new Map(pal.map((c, i) => [key(c[0], c[1], c[2]), i])));

  /**
   * full:  dressed render (form, gear, dye)          bare: same with gear all 0 and the same dye
   * bare0: gear 0 and dye 0 (finds the palette slot)  to/from: hue index 0..6
   * mix 0..1 travels from the tail (left/bottom of the right-facing sheet) to the horns (top/right).
   * Returns a new RGBA array; inputs are untouched.
   */
  function tintFrame(full, bare, bare0, form, to, mix = 1, from = 0) {
    const out = new Uint8ClampedArray(full);
    if (!(form >= 0 && form < NATIVE.length) || (!TONES[to] && !TONES[from])) return out;
    const idx = index[form], wave = mix < 1;
    for (let p = 0, i = 0; p < S * S; p++, i += 4) {
      if (!full[i + 3] || !bare[i + 3]) continue;
      if (full[i] !== bare[i] || full[i + 1] !== bare[i + 1] || full[i + 2] !== bare[i + 2]) continue;   // outfit on top
      const k = idx.get(key(bare0[i], bare0[i + 1], bare0[i + 2]));
      if (k === undefined) continue;
      let m = mix;
      if (wave) {                                    // a band sweeping tail -> wing ribs -> horns
        const x = p % S, y = (p - x) / S;
        const w = Math.min(1, Math.max(0, (x - 30) / 100 * 0.7 + (AY - y) / 110 * 0.3));
        m = Math.min(1, Math.max(0, (mix * 1.35 - w) / 0.35));
      }
      const a = from ? TONES[from][k] : [full[i], full[i + 1], full[i + 2]], b = to ? TONES[to][k] : [full[i], full[i + 1], full[i + 2]];
      out[i] = Math.round(a[0] + (b[0] - a[0]) * m); out[i + 1] = Math.round(a[1] + (b[1] - a[1]) * m); out[i + 2] = Math.round(a[2] + (b[2] - a[2]) * m);
    }
    return out;
  }

  /** Validates a tint message from main: { to, from, mix } with small integers and 0..1. */
  function cleanTint(t) {
    if (!t || typeof t !== 'object') return null;
    const ok = (v) => Number.isInteger(v) && v >= 0 && v < HUES.length;
    if (!ok(t.to) || !ok(t.from)) return null;
    const mix = Number.isFinite(t.mix) ? Math.min(1, Math.max(0, t.mix)) : 1;
    if (!t.to && !t.from) return null;
    return { to: t.to, from: t.from, mix: Math.round(mix * 20) / 20 };      // 5% steps keep the cache small
  }

  const api = { HUES, NATIVE, TONES, tintFrame, cleanTint, S, AX, AY };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LanternPalette = api;
})(typeof self !== 'undefined' ? self : this);
