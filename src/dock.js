'use strict';
// What Volt makes of the Breakwater dock: two small places to stand, and a few moments to react to. Pure rules; main.js does the acting.
const ID = 'breakwater:', NEAR_X = 110, NEAR_Y = 90, AGAIN = 4000, FLOURISH = 20000;
const REACT = { 'file.staged': ['look_up'], 'playback.started': ['happy'], 'focus.finished': ['celebrate'], 'output.changed': ['look_up'] };

/** geometry: a dock.geometry message. toDip(x, y): physical to display units. Returns narrow surfaces in the shape world.js uses, or []. */
function shoulders(geometry, toDip) {
  if (!geometry || geometry.visible !== true || !Array.isArray(geometry.perches) || !Array.isArray(geometry.bounds)) return [];
  const bottom = toDip(geometry.bounds[0], geometry.bounds[3]).y;
  return geometry.perches.slice(0, 2).filter((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)).map(([x, y], i) => {
    const at = toDip(x, y); return { id: ID + i, left: at.x - 2, right: at.x + 2, top: at.y, bottom };
  });
}
const onDock = (id) => typeof id === 'string' && id.startsWith(ID);
/** The pointer has come close to him on the dock: the other shoulder if it is clear, or null to go down. undefined: nothing to do. */
function yieldTo(id, spots, cursor) {
  if (!onDock(id)) return undefined;
  const near = (s) => Math.abs(cursor.x - s.left) < NEAR_X && cursor.y > s.top - NEAR_Y && cursor.y < s.bottom;
  const here = spots.find((s) => s.id === id); if (!here || !near(here)) return undefined;
  return spots.find((s) => s.id !== id && !near(s)) || null;
}
/** Repeats of one event within 4 s are dropped, and he reacts at most once in 20 s. */
function moments() {
  const seen = {}; let last = -Infinity;
  return (event, now) => {
    const again = now - (seen[event] ?? -Infinity) < AGAIN; seen[event] = now;
    if (again || !Object.hasOwn(REACT, event) || now - last < FLOURISH) return null;
    last = now; return REACT[event];
  };
}
module.exports = { shoulders, onDock, yieldTo, moments };
