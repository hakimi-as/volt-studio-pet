'use strict';
// The arcade window (Thunderball, Storm Harvest, Rift Runner, Skybreaker, Pebblewick Guardian). It is an ordinary focusable window: it owns every click inside it and nothing outside it.
// The window plays; main only learns that a round started, and gets one result to check when it is completed.
const { BrowserWindow, screen, ipcMain } = require('electron');
const path = require('path');
const Rules = require('./rules');

class Arcade {
  constructor(ctx) { this.ctx = ctx; this.win = null; this.round = null; this.hid = false; }
  get playing() { return !!this.round; }
  get title() { return this.round ? Rules.TITLES[this.round] : ''; }

  open(game) {
    if (this.win) { if (!this.round) this.win.webContents.send('arcade:open', game); this.win.show(); this.win.focus(); return; }
    this.first = game;
    const wa = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea, u = Math.min(1, (wa.width * 0.92) / 1280, (wa.height * 0.88) / 720);
    const win = this.win = new BrowserWindow({ width: Math.round(1280 * u), height: Math.round(720 * u), minWidth: 660, minHeight: 400, useContentSize: true,
      title: 'Volt games', backgroundColor: '#050a1a', autoHideMenuBar: true, webPreferences: this.ctx.secure('arcade/preload.js') });
    this.ctx.lockDown(win);
    win.on('blur', () => this.pause());
    win.on('closed', () => { this.win = null; this.finish(null); });
    win.webContents.on('render-process-gone', () => win.destroy());
    win.loadFile(path.join(__dirname, 'arena.html'));
  }
  pause() { if (this.win && !this.win.isDestroyed()) this.win.webContents.send('arcade:pause'); }
  /** Stop from a menu: the round is dropped here at once, the window follows. */
  stop() { if (this.win) this.win.webContents.send('arcade:stop'); this.finish(null); }

  state() {
    const l = this.ctx.main().look(), p = this.ctx.prefs();
    return { first: this.first, look: { form: l.form, gear: l.gear.slice(), dye: l.dye }, calm: p.reducedMotion, best: { ...this.ctx.progress.data.best } };
  }
  begin(game) {
    if (!Object.hasOwn(Rules.TITLES, game)) return null;
    const c = this.ctx.main();
    if (!this.round) { this.hid = !c.hidden; if (this.hid) c.setHidden(true); }             // he is in the arena now, not on the desktop
    this.round = game;
    this.ctx.refreshMenus();
    return this.state();
  }
  /** Ends the round once. raw null: stopped, closed or crashed, so nothing is awarded. */
  finish(raw) {
    const game = this.round;
    if (!game) return null;
    this.round = null;
    if (this.hid) this.ctx.main().setHidden(this.ctx.fullscreen());
    this.hid = false;
    const r = Rules.clean(game, raw), out = r && this.ctx.gameOver(game, r);
    this.ctx.refreshMenus();
    return out;
  }
  wire() {
    const mine = (e) => !!this.win && e.sender === this.win.webContents && e.senderFrame === e.sender.mainFrame;
    ipcMain.handle('arcade:state', (e) => (mine(e) ? this.state() : null));
    ipcMain.handle('arcade:begin', (e, game) => (mine(e) ? this.begin(game) : null));
    ipcMain.handle('arcade:end', (e, raw) => (mine(e) ? this.finish(raw) : null));
    ipcMain.on('arcade:sfx', (e, name) => { if (mine(e) && ['zap', 'thump', 'boing', 'chirp', 'fanfare', 'squeak'].includes(name)) this.ctx.sfxMain(name); });
  }
  destroy() { if (this.win && !this.win.isDestroyed()) this.win.destroy(); }
}
module.exports = { Arcade };
