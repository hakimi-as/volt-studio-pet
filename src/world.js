'use strict';
// Turns the list of open windows into "surfaces": visible stretches of window tops Volt can stand on.
const C = require('./config');

/**
 * windows: DIP rects in z-order, topmost first: {id, left, top, right, bottom}
 * areas:   work areas of all displays: {x, y, width, height}
 * returns  [{id, left, right, top}] uncovered top-edge segments, wide enough and with headroom.
 */
function computeSurfaces(windows, areas) {
  const out = [];
  windows.forEach((w, i) => {
    const t = w.top;
    const area = areas.find((a) => w.left + 1 >= a.x - 8 && t >= a.y && t < a.y + a.height && w.left < a.x + a.width);
    if (!area || t < area.y + C.SURFACE_HEADROOM || t > area.y + area.height - 60) return;
    let segs = [[Math.max(w.left, area.x), Math.min(w.right, area.x + area.width)]];
    for (let j = 0; j < i && segs.length; j++) {                       // windows above hide parts of this edge
      const o = windows[j];
      if (o.top > t || o.bottom < t) continue;
      segs = segs.flatMap(([a, b]) => {
        if (o.right <= a || o.left >= b) return [[a, b]];
        return [[a, Math.min(b, o.left)], [Math.max(a, o.right), b]].filter(([x, y]) => y - x > 0);
      });
    }
    for (const [a, b] of segs) if (b - a >= C.SURFACE_MIN_WIDTH) out.push({ id: w.id, left: a, right: b, top: t });
  });
  return out;
}

/** The segment of window `id` under x (or nearest to it). */
function segmentFor(surfaces, id, x) {
  let best = null, bestD = Infinity;
  for (const s of surfaces) {
    if (s.id !== id) continue;
    const d = x < s.left ? s.left - x : x > s.right ? x - s.right : 0;
    if (d < bestD) { best = s; bestD = d; }
  }
  return best;
}

/** Highest surface below the point (x, y) that spans x: where a dropped dragon lands. */
function surfaceBelow(surfaces, x, y) {
  let best = null;
  for (const s of surfaces) if (x >= s.left && x <= s.right && s.top >= y - 2 && (!best || s.top < best.top)) best = s;
  return best;
}

module.exports = { computeSurfaces, segmentFor, surfaceBelow };

/** Work areas directly beside this one (sharing an edge, overlapping vertically), so he can walk across. */
function neighbours(wa, areas) {
  const overlap = (o) => o.y < wa.y + wa.height && o.y + o.height > wa.y;
  const near = (a, b) => Math.abs(a - b) <= 2;
  return {
    left: areas.find((o) => o !== wa && overlap(o) && near(o.x + o.width, wa.x)) || null,
    right: areas.find((o) => o !== wa && overlap(o) && near(o.x, wa.x + wa.width)) || null,
  };
}
module.exports.neighbours = neighbours;
