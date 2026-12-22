'use strict';
/* Edge peeks on the real desktop: which edges a display offers, the timeline of one peek, and where
   the pet window and sprite go at each moment. Pure (no Electron) so the geometry is testable with
   any monitor layout: negative origins, fractional DPI, seams, vertical taskbars.

   Rules
   - The pet window never leaves its display's work area: it is clamped inside, and the sprite is
     offset within the window instead. Whatever lies past the edge is simply not drawn (a crop), so
     he never ends up in a monitor gap, over the taskbar or off-screen.
   - A seam shared with another display is a passage (he already walks across it), never a peek edge.
   - brain.x/y keep the pre-peek anchor the whole time, so cancelling at any moment restores him. */

const EDGES = ['Left', 'Top left', 'Top', 'Top right', 'Right', 'Bottom right', 'Bottom', 'Bottom left'];
const LEDGE = 8;                       // a window top: rises over it like the bottom edge
// [enter, watch, watch] from the kit's peek vocabulary, plus each edge's signature beat
const BEATS = {
  0: ['sneak', 'curious', 'blink'],          // left: checks the coast, then the snout
  1: ['wall_climb', 'curious', 'sneeze'],    // top left: claws down the corner, peeks, sneezes
  2: ['ledge_peek', 'curious', 'blink'],     // top: upside-down inspection
  3: ['wall_climb', 'paw_tap', 'proud'],     // top right: holds up the corner of the display
  4: ['sneak', 'curious', 'look_back'],      // right: looks back for his friend
  5: ['sneak', 'blink', 'look_back'],        // bottom right
  6: ['ledge_peek', 'blink', 'curious'],     // bottom: paws, one eye, then both
  7: ['sneak', 'paw_tap', 'paw_tap'],        // bottom left: taps twice and goes
  8: ['ledge_peek', 'curious', 'blink'],     // window ledge
};
const ACTIONS = ['sneak', 'wall_climb', 'ledge_peek', 'curious', 'blink', 'look_back', 'paw_tap', 'hop'];
const ZIP = 260;                       // art px/s when he scurries off along the floor

const near = (a, b) => Math.abs(a - b) <= 2;
const overlapX = (a, b) => a.x < b.x + b.width && a.x + a.width > b.x;
const overlapY = (a, b) => a.y < b.y + b.height && a.y + a.height > b.y;

/** Sides of this display's work area that touch another display (seams = passages). */
function seams(display, displays) {
  const b = display.bounds, out = { left: false, right: false, top: false, bottom: false };
  for (const o of displays) {
    if (o === display || o.id === display.id) continue;
    const ob = o.bounds;
    if (overlapY(ob, b) && near(ob.x + ob.width, b.x)) out.left = true;
    if (overlapY(ob, b) && near(ob.x, b.x + b.width)) out.right = true;
    if (overlapX(ob, b) && near(ob.y + ob.height, b.y)) out.top = true;
    if (overlapX(ob, b) && near(ob.y, b.y + b.height)) out.bottom = true;
  }
  return out;
}

/**
 * Edges he may peek from on this display.
 * winSide: pet window side in DIP. surfaces: window tops in DIP (world.surfaces).
 * Returns [{ edge, kind: 'screen' | 'workarea' | 'ledge', clip: {x,y,width,height}, line }].
 */
function edgesFor(display, displays, winSide, surfaces = []) {
  const wa = display.workArea, b = display.bounds, s = seams(display, displays);
  if (wa.width < winSide * 1.5 || wa.height < winSide * 1.2) return [];
  const kind = (side) => ({ left: wa.x > b.x, right: wa.x + wa.width < b.x + b.width, top: wa.y > b.y, bottom: wa.y + wa.height < b.y + b.height }[side] ? 'workarea' : 'screen');
  const sideOf = [['left'], ['top', 'left'], ['top'], ['top', 'right'], ['right'], ['bottom', 'right'], ['bottom'], ['bottom', 'left']];
  const out = [];
  sideOf.forEach((sides, edge) => {
    if (sides.some((x) => s[x])) return;                      // a seam: walk across instead
    out.push({ edge, kind: kind(sides[0]), clip: { ...wa }, line: null });
  });
  for (const f of surfaces) {
    const width = Math.min(f.right, wa.x + wa.width) - Math.max(f.left, wa.x);
    if (f.top - wa.y < winSide || width < winSide || f.top > wa.y + wa.height || f.right < wa.x || f.left > wa.x + wa.width) continue;
    out.push({ edge: LEDGE, kind: 'ledge', clip: { x: Math.max(f.left, wa.x), y: wa.y, width, height: f.top - wa.y }, line: f.top });
  }
  return out;
}

/**
 * Timeline of one peek. dist: DIP from his spot to the side he scurries out of (0 = vanish in place).
 * Returns { edge, total, steps: [{ phase, anim, t0, t1, p0, p1 }] }; p is how far he leans in (0..1).
 */
function plan(edge, rand, { reduced = false, px = 1, dist = 0 } = {}) {
  const beats = BEATS[edge] || BEATS[0];
  const steps = [];
  let t = 0;
  const add = (phase, anim, dur, p0, p1) => { steps.push({ phase, anim, t0: t, t1: t + dur, p0, p1 }); t += dur; };
  add('prep', 'look_back', 0.7, 0, 0);
  const zip = reduced ? 0 : Math.min(3, dist / (ZIP * px));
  if (zip > 0.05) add('out', 'run', zip, 0, 0);
  add('gone', 'idle', 0.5, 0, 0);
  const top = reduced ? 0.7 : 1;                                 // smaller displacement with less motion
  add('enter', beats[0], 0.6, 0, top);
  const watch = 1 + rand() * 2;
  add('watch', beats[1], watch * 0.55, top, top);
  add('watch', beats[2], watch * 0.45, top, top);
  add('exit', 'hop', 0.4, top, 0);
  add('gone', 'idle', 0.4, 0, 0);
  if (zip > 0.05) { add('in', 'run', zip, 0, 0); add('land', 'skid', 0.5, 0, 0); }
  else add('land', 'land', 0.5, 0, 0);
  return { edge, total: t, zip, steps };
}

/** The step and lean at time t (seconds since the peek began); null once it's over. */
function at(pl, t) {
  if (!(t >= 0) || t >= pl.total) return null;
  const s = pl.steps.find((x) => t < x.t1) || pl.steps[pl.steps.length - 1];
  const k = s.t1 > s.t0 ? (t - s.t0) / (s.t1 - s.t0) : 1;
  const e = k * k * (3 - 2 * k);
  return { phase: s.phase, anim: s.anim, k, p: s.p0 + (s.p1 - s.p0) * e };
}

/**
 * Screen pose of the dragon for a peek edge at lean p. Anchor = the sheet's (80,133) foot point in DIP.
 * m: body margins in art px {side, top}; along: 0..1 position along the edge.
 * Returns { ax, ay, rot, fx, fy }: rotate by rot, then mirror (fx, fy), about the anchor.
 */
function edgePose(e, p, clip, m, px, along = 0.5) {
  const side = Math.max(8, m.side), h = Math.max(12, 133 - m.top);
  const L = clip.x, R = clip.x + clip.width, T = clip.y, B = clip.y + clip.height;
  const ys = (lo, hi) => lo + (hi - lo) * Math.min(1, Math.max(0, along));
  const outX = (-side - 2 + (1.1 * side + 2) * p) * px;           // front half of the body shows at p = 1
  const midY = ys(T + (h + 12) * px, B - 6 * px);
  const midX = ys(L + (side + 6) * px, R - (side + 6) * px);
  switch (e) {
    case 0: return { ax: L + outX, ay: midY, rot: 0, fx: 1, fy: 1 };
    case 4: return { ax: R - outX, ay: midY, rot: 0, fx: -1, fy: 1 };
    case 1: return { ax: L + outX, ay: T + (h * 0.75 + 8) * px, rot: 0.38, fx: 1, fy: 1 };
    case 3: return { ax: R - outX, ay: T + (h * 0.75 + 8) * px, rot: -0.38, fx: -1, fy: 1 };
    case 7: return { ax: L + outX, ay: B - 4 * px, rot: -0.38, fx: 1, fy: 1 };
    case 5: return { ax: R - outX, ay: B - 4 * px, rot: 0.38, fx: -1, fy: 1 };
    case 2: return { ax: midX, ay: T + (-h - 2 + (0.6 * h + 2) * p) * px, rot: 0, fx: 1, fy: -1 };
    default: return { ax: midX, ay: B + (h + 2 - (0.62 * h + 2) * p) * px, rot: e === 6 ? -0.07 : 0, fx: 1, fy: 1 };   // bottom, ledge
  }
}

/**
 * Window for a pose: the ideal rect around the anchor, clamped inside clip. Returns
 * { win: {x, y, width, height} (DIP, whole numbers), pose: { ax, ay, rot, fx, fy } in art px inside the window }.
 */
function placeWindow(pose, side, px, clip) {
  let x = Math.round(pose.ax - 80 * px), y = Math.round(pose.ay - 133 * px);
  x = Math.min(Math.max(x, Math.ceil(clip.x)), Math.floor(clip.x + clip.width - side));
  y = Math.min(Math.max(y, Math.ceil(clip.y)), Math.floor(clip.y + clip.height - side));
  return { win: { x, y, width: side, height: side }, pose: { ax: (pose.ax - x) / px, ay: (pose.ay - y) / px, rot: pose.rot, fx: pose.fx, fy: pose.fy } };
}

module.exports = { EDGES, LEDGE, BEATS, ACTIONS, ZIP, seams, edgesFor, plan, at, edgePose, placeWindow };
