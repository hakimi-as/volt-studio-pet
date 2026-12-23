'use strict';
// Screen-wide effects (snow, fireworks, New Year countdown) in one see-through, click-through window per display.
// Windows exist only while an effect is running. Lanternwatch adds its pocket realm / battle strip
// as one more layer here, on one display only; the window stays click-through and unfocusable.
const { BrowserWindow, screen } = require('electron');
const path = require('path');

class Fx {
  constructor(ctx) { this.ctx = ctx; this.wins = new Map(); this.snow = false; this.fireworksUntil = 0; this.countdownTo = 0; this.hidden = false; this.lantern = null; this.storms = new Map(); }

  get active() { return this.storms.size > 0 || this.snow || !!this.lantern || Date.now() < this.fireworksUntil || Date.now() < this.countdownTo + 1000; }
  /** Busy with something that outranks Lanternwatch's ambient events (fireworks, countdown). */
  get celebrating() { return Date.now() < this.fireworksUntil || Date.now() < this.countdownTo + 1000; }

  /** l: null, or { displayId, view: 'island' | 'strip', rect: {x, y, width, height} DIP, k: device px per scene px }. */
  setLantern(l) {
    const key = (v) => (v ? [v.displayId, v.view, v.rect.x, v.rect.y, v.rect.width, v.rect.height, v.k].join() : '');
    if (key(l) === key(this.lantern)) return;
    this.lantern = l; this.sync();
  }
  /** Fast path for animation: only the lantern display's window gets the new snapshot. */
  sendLantern(snap, parallax = 0) {
    const w = this.lantern && this.wins.get(this.lantern.displayId);
    if (w && !w.isDestroyed() && !w.webContents.isLoading()) w.webContents.send('lantern', { snap, parallax });
  }

  /** A power's light for one dragon: { displayId, light } or null. Its window sits above the pets while it plays (the light cuts the body out). */
  setStorm(role, s) {
    const old = this.storms.get(role);
    if (!s && !old) return false;
    if (s) this.storms.set(role, s); else this.storms.delete(role);
    if (!s || !this.wins.has(s.displayId)) this.sync();
    for (const id of new Set([old?.displayId, s?.displayId])) {
      const w = this.wins.get(id);
      if (w && !w.isDestroyed() && !w.webContents.isLoading()) w.webContents.send('storm', [...this.storms.values()].filter((v) => v.displayId === id).map((v) => v.light));
    }
    if (s && !s.under && !s.raised && this.ready(s.displayId)) { s.raised = true; this.wins.get(s.displayId).moveTop(); }
    if (!s && !old.under && ![...this.storms.values()].some((v) => !v.under)) this.ctx.raisePets?.();
    return true;
  }
  ready(id) { const w = this.wins.get(id); return !!w && !w.isDestroyed() && !w.webContents.isLoading() && w.isVisible(); }
  raiseStorms() { for (const s of this.storms.values()) if (!s.under && this.ready(s.displayId)) this.wins.get(s.displayId).moveTop(); }

  setSnow(on) { this.snow = on; this.sync(); }
  fireworks(seconds) { this.fireworksUntil = Math.max(this.fireworksUntil, Date.now() + seconds * 1000); this.sync(); }
  countdown(toMs) { this.countdownTo = toMs; this.sync(); }
  setHidden(on) { this.hidden = on; for (const w of this.wins.values()) on ? w.hide() : w.showInactive(); }

  /** Open/close windows to match the displays and effects; push the current scene. */
  sync(surfaces = this.lastSurfaces || []) {
    this.lastSurfaces = surfaces;
    const want = this.active ? screen.getAllDisplays() : [];
    for (const [id, w] of this.wins) if (!want.some((d) => d.id === id)) { w.destroy(); this.wins.delete(id); }
    for (const d of want) {
      let w = this.wins.get(d.id);
      const wa = d.workArea;
      if (!w || w.isDestroyed()) {
        w = new BrowserWindow({ x: wa.x, y: wa.y, width: wa.width, height: wa.height, transparent: true, frame: false, resizable: false,
          skipTaskbar: true, focusable: false, hasShadow: false, show: false, alwaysOnTop: true, backgroundColor: '#00000000',
          title: 'Volt effects', webPreferences: this.ctx.secure('fx-preload.js') });
        w.setAlwaysOnTop(true, 'screen-saver');
        w.setIgnoreMouseEvents(true);                     // never catches a click
        this.ctx.lockDown(w);
        w.loadFile(path.join(__dirname, 'fx.html'));
        w.once('ready-to-show', () => { if (!w.isDestroyed() && !this.hidden) { w.showInactive(); w.moveTop(); this.ctx.raisePets?.(); } });   // dragons stay in front
        this.wins.set(d.id, w);
      }
      w.setBounds(wa);
      const local = surfaces.filter((s) => s.right > wa.x && s.left < wa.x + wa.width && s.top > wa.y && s.top < wa.y + wa.height)
        .map((s) => ({ id: s.id, left: s.left - wa.x, right: s.right - wa.x, top: s.top - wa.y }));
      const L = this.lantern && this.lantern.displayId === d.id ? this.lantern : null;
      const lantern = L && { view: L.view, k: L.k, rect: { x: L.rect.x - wa.x, y: L.rect.y - wa.y, width: L.rect.width, height: L.rect.height } };
      w.webContents.send('scene', { snow: this.snow, fireworksUntil: this.fireworksUntil, countdownTo: this.countdownTo, surfaces: local, lantern });
    }
  }

  destroy() { for (const w of this.wins.values()) if (!w.isDestroyed()) w.destroy(); this.wins.clear(); }
}

module.exports = { Fx };
