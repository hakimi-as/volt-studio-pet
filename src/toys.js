'use strict';
// Mini-games: "Catch the sparks" and a ball Volt fetches. Each toy is a tiny transparent window.
const { BrowserWindow, screen } = require('electron');
const path = require('path');
const { step } = require('./brain');

const SIZE = 36;                 // toy window, DIP
const G = 1800, BOUNCE = 0.62;   // DIP/s^2 and restitution for the ball
const SPARK_LIFE = 2.6, GAME_SECONDS = 20;
const act = (fn) => step(null, { fn });

class Toys {
  constructor(ctx) { this.ctx = ctx; this.sparks = []; this.ball = null; this.game = null; }

  make(kind, x, y) {
    const win = new BrowserWindow({ width: SIZE, height: SIZE, useContentSize: true, x: Math.round(x - SIZE / 2), y: Math.round(y - SIZE / 2),
      transparent: true, frame: false, resizable: false, skipTaskbar: true, focusable: false, hasShadow: false, show: false,
      alwaysOnTop: true, backgroundColor: '#00000000', webPreferences: this.ctx.secure('toy-preload.js') });
    win.setAlwaysOnTop(true, 'screen-saver');
    this.ctx.lockDown(win);
    win.loadFile(path.join(__dirname, 'toy.html'), { query: { kind } });
    win.once('ready-to-show', () => !win.isDestroyed() && win.showInactive());
    return win;
  }
  static move(t) {
    if (t.win && !t.win.isDestroyed()) t.win.setBounds({ x: Math.round(t.x - SIZE / 2), y: Math.round(t.y - SIZE / 2), width: SIZE, height: SIZE });
  }
  static kill(t) { if (t.win && !t.win.isDestroyed()) t.win.destroy(); t.win = null; t.dead = true; }

  owner(sender) {
    if (this.ball?.win && !this.ball.win.isDestroyed() && this.ball.win.webContents === sender) return this.ball;
    return this.sparks.find((s) => s.win && !s.win.isDestroyed() && s.win.webContents === sender) || null;
  }

  // ------------------------------------------------------------------ sparks
  startSparks() {
    if (this.game) return false;
    this.game = { t: 0, next: 0.3, caught: 0, spawned: 0 };
    this.ctx.main().brain.perform(['look_up']);
    return true;
  }

  spawnSpark() {
    const c = this.ctx.main(), wa = screen.getDisplayNearestPoint({ x: Math.round(c.brain.x), y: Math.round(c.brain.y) }).workArea;
    const x = Math.max(wa.x + 30, Math.min(wa.x + wa.width - 30, c.brain.x + (Math.random() - 0.5) * 900));
    const y = wa.y + wa.height * (0.25 + Math.random() * 0.45);
    const s = { kind: 'spark', x, y, y0: y, vy: 0, age: 0, state: 'float', floor: wa.y + wa.height - SIZE / 2 };
    s.win = this.make('spark', x, y);
    this.sparks.push(s);
    this.game.spawned++;
  }

  catchSpark(s) {
    if (s.dead || s.state === 'eaten') return;
    this.game && this.game.caught++;
    this.ctx.sfxMain('zap');
    Toys.kill(s);
    const b = this.ctx.main().brain;
    if (this.game && this.game.caught % 3 === 0 && b.step.tag === 'rest') b.perform(['happy']);
  }

  /** A missed spark lands; Volt runs over and eats it. */
  chaseSpark(s) {
    const c = this.ctx.main(), b = c.brain;
    if (s.chased || b.mode !== 'ground' || b.surfaceId !== null || b.sleeping || b.step.motion === 'seek') return;
    s.chased = true;
    b.seek(() => (s.dead ? null : s.x), { anim: 'run', stop: 14, dur: 10, then: [
      step('paw_tap'), act(() => { if (!s.dead) { s.state = 'eaten'; Toys.kill(s); } }), step('eat', { dur: 1.2 }), step('happy', { dur: 1 })] });
  }

  // ------------------------------------------------------------------ ball
  toggleBall() {
    if (this.ball) { Toys.kill(this.ball); this.ball = null; return false; }
    const c = this.ctx.main(), wa = screen.getDisplayNearestPoint({ x: Math.round(c.brain.x), y: Math.round(c.brain.y) }).workArea;
    const x = Math.max(wa.x + 40, Math.min(wa.x + wa.width - 40, c.brain.x + c.brain.facing * 160));
    this.ball = { kind: 'ball', x, y: wa.y + wa.height * 0.4, vx: -c.brain.facing * 120, vy: 0, idle: 0, press: null, samples: [], cooldown: 1 };
    this.ball.win = this.make('ball', this.ball.x, this.ball.y);
    return true;
  }

  press(sender) {
    const t = this.owner(sender);
    if (!t) return;
    if (t.kind === 'spark') return this.catchSpark(t);
    const c = screen.getCursorScreenPoint();
    t.press = { gx: t.x - c.x, gy: t.y - c.y }; t.samples = [[Date.now(), c.x, c.y]]; t.idle = 0;
  }
  release(sender) {
    const t = this.owner(sender);
    if (!t || t.kind !== 'ball' || !t.press) return;
    t.press = null;
    const s = t.samples;
    if (s.length >= 2) {
      const [t0, x0, y0] = s[0], [t1, x1, y1] = s[s.length - 1], dt = Math.max((t1 - t0) / 1000, 0.016);
      t.vx = Math.max(-2200, Math.min(2200, (x1 - x0) / dt)); t.vy = Math.max(-2200, Math.min(2200, (y1 - y0) / dt));
    }
  }

  tickBall(dt) {
    const t = this.ball;
    if (!t || t.dead) return;
    const wa = screen.getDisplayNearestPoint({ x: Math.round(t.x), y: Math.round(t.y) }).workArea;
    const r = SIZE / 2, floor = wa.y + wa.height - r;
    if (t.press) {
      const c = screen.getCursorScreenPoint(), now = Date.now();
      t.samples.push([now, c.x, c.y]);
      while (t.samples.length > 2 && now - t.samples[0][0] > 100) t.samples.shift();
      t.x = c.x + t.press.gx; t.y = c.y + t.press.gy; t.vx = t.vy = 0;
    } else {
      t.vy += G * dt; t.x += t.vx * dt; t.y += t.vy * dt;
      if (t.x < wa.x + r) { t.x = wa.x + r; t.vx = Math.abs(t.vx) * BOUNCE; }
      if (t.x > wa.x + wa.width - r) { t.x = wa.x + wa.width - r; t.vx = -Math.abs(t.vx) * BOUNCE; }
      if (t.y < wa.y + r) { t.y = wa.y + r; t.vy = Math.abs(t.vy) * BOUNCE; }
      if (t.y >= floor) {
        t.y = floor;
        t.vy = Math.abs(t.vy) > 120 ? -Math.abs(t.vy) * BOUNCE : 0;
        t.vx *= Math.pow(0.35, dt);                                    // rolling friction
        if (Math.abs(t.vx) < 8) t.vx = 0;
      }
    }
    t.x = Math.max(wa.x + r, Math.min(wa.x + wa.width - r, t.x));
    Toys.move(t);
    // Volt fetches a ball that's on the floor
    t.cooldown -= dt;
    const c = this.ctx.main(), b = c.brain, onFloor = t.y >= floor - 1 && !t.press;
    if (onFloor && t.cooldown <= 0 && !t.chasing && b.mode === 'ground' && b.surfaceId === null && !b.sleeping && ['rest', ''].includes(b.step.tag)) {
      t.chasing = true;
      b.seek(() => (t.dead || t.press ? null : t.x), { anim: 'run', stop: 20, dur: 12, then: [
        act((br) => {
          t.chasing = false; t.cooldown = 2.5 + Math.random() * 3;
          if (t.dead || Math.abs(t.x - br.x) > 60 * br.px) return;
          t.vx = br.facing * (380 + Math.random() * 420); t.vy = -(300 + Math.random() * 500);    // kick!
          this.ctx.care('fetch');
        }), step('play_ball', { dur: 1.2 }), step('laugh')] });
    }
    if (t.chasing && b.step.motion !== 'seek' && b.mode !== 'ground') t.chasing = false;
    t.idle += dt;
  }

  // ------------------------------------------------------------------ loop
  tick(dt) {
    const g = this.game;
    if (g) {
      g.t += dt;
      if (g.t < GAME_SECONDS && g.t >= g.next) { this.spawnSpark(); g.next = g.t + 0.8 + Math.random() * 0.9; }
    }
    for (const s of this.sparks) {
      if (s.dead) continue;
      s.age += dt;
      if (s.state === 'float') {
        s.y = s.y0 + Math.sin(s.age * 5) * 6;
        if (s.age > SPARK_LIFE) s.state = 'fall';
      } else if (s.state === 'fall') {
        s.vy += G * dt; s.y += s.vy * dt;
        if (s.y >= s.floor) { s.y = s.floor; s.state = 'ground'; this.chaseSpark(s); }
      } else if (s.state === 'ground' && s.age > SPARK_LIFE + 12) Toys.kill(s);   // fizzles out eventually
      Toys.move(s);
    }
    this.sparks = this.sparks.filter((s) => !s.dead);
    if (g && g.t >= GAME_SECONDS && !this.sparks.some((s) => s.state !== 'ground')) {
      this.game = null;
      this.ctx.gameOver(g.caught, g.spawned);
    }
    this.tickBall(dt);
  }

  stopAll() {
    this.sparks.forEach(Toys.kill); this.sparks = [];
    if (this.ball) Toys.kill(this.ball);
    this.ball = null; this.game = null;
  }
  setHidden(on) {
    for (const t of [...this.sparks, this.ball]) if (t?.win && !t.win.isDestroyed()) (on ? t.win.hide() : t.win.showInactive());
  }
}

module.exports = { Toys };
