'use strict';
// One dragon on the desktop: its window, brain, dragging and perch. main.js owns the shared world.
const { BrowserWindow, screen } = require('electron');
const path = require('path');
const C = require('./config');
const { Brain } = require('./brain');
const { segmentFor, surfaceBelow, neighbours } = require('./world');
const Peek = require('./lanternwatch/peek');
const Storm = require('./storm');

const SFX = { pet: 'chirp', jump: 'boing', hop: 'boing', bounce: 'thump', land: 'thump', eat: 'munch', drink: 'munch',
  lightning_breath: 'zap', fire_puff: 'zap', sneeze: 'sneeze', celebrate: 'fanfare', roar: 'roar', startled: 'squeak', laugh: 'chirp' };

class Companion {
  /** ctx: shared app services from main.js; role: 'main' | 'buddy' */
  constructor(ctx, role) {
    this.ctx = ctx; this.role = role;
    this.brain = new Brain(ctx.A.clips);
    this.win = null;
    this.px = 1; this.scale = 1;
    this.margins = { side: C.SIDE_MARGIN, top: 20 };
    this.lastPlaced = ''; this.lastSent = ''; this.lastLogLen = 0;
    this.press = null; this.dragging = false; this.clickTimer = null; this.samples = [];
    this.noticeAcc = 0; this.perchRect = null; this.hidden = false;
    this.clicks = 0; this.lastClick = 0; this.thought = null; this.displayId = null;
    this.script = null;            // Lanternwatch peek / battle pose (main places him while it runs)
    this.tint = null;              // Lanternwatch living colour {to, from, mix}: display only, never saved
    this.brain.onEvent = (name) => ctx.event?.(this, name);
    this.brain.canPeek = () => !!ctx.peek?.can(this);
    this.brain.onPeek = () => !!ctx.peek?.start(this);
    this.brain.stormReady = () => ctx.stormReady(this);
    this.stormStep = null;
    this.aura = null; this.seen = {};     // running natural aura; last step and facing, to spot event edges
    this.cosmeticUntil = 0;
  }

  get formIndex() { const d = this.ctx.progress.data; return this.role === 'main' ? d.form : d.buddy.form; }
  get formName() { return this.ctx.A.wardrobe.forms[this.formIndex].name; }

  /** The look to draw. Nox's wisps come out after dark if his aura slot is empty. */
  look() {
    const l = this.ctx.progress.look(this.formIndex);
    if (!this.showCosmetic()) return { ...l, gear: [...l.gear.slice(0, 5), 0] };
    const h = new Date().getHours();
    if (this.formName === 'Nox' && (h >= 21 || h < 6) && !l.gear[5]) return { ...l, gear: [...l.gear.slice(0, 5), 4] };
    return l;
  }

  showCosmetic() { const m = this.ctx.prefs().cosmetic; return m === 'loop' || (m === 'dynamic' && Date.now() < this.cosmeticUntil); }
  /** Cosmetic auras set to Dynamic: a few seconds after a moment worth it. */
  flashCosmetic() { if (this.ctx.prefs().cosmetic === 'dynamic') { this.cosmeticUntil = Date.now() + 4000; this.checkCosmetic(); } }
  checkCosmetic() { const on = this.showCosmetic(); if (on !== this.cosmeticOn) { this.cosmeticOn = on; this.pushLook(); } }

  displayFor(x, y) { return screen.getDisplayNearestPoint({ x: Math.round(x), y: Math.round(y) - 1 }); }

  applyScale(d, force = false) {
    const s = d.scaleFactor || 1, zoom = this.ctx.zoom();
    if (!force && s === this.scale && this.px === zoom / s) return;
    const dpi = s !== this.scale;
    this.scale = s; this.px = zoom / s; this.brain.px = this.px;
    this.lastPlaced = ''; this.lastSent = '';
    // a size change keeps a staged scene (battle, stunt): its owner re-lays it out; a DPI/display change still cancels
    if (this.script && (dpi || this.script.kind !== 'stage')) this.endScript('display');
    if (this.win) { this.place(); this.win.webContents.send('zoom', { zoom }); }
  }

  screenBounds(d) {
    const wa = d.workArea, px = this.px;
    let left = wa.x + this.margins.side * px, right = wa.x + wa.width - this.margins.side * px;
    if (right < left) left = right = (left + right) / 2;
    const floor = wa.y + wa.height;
    // a screen right beside this one: he may walk across (his feet cross the seam)
    const nb = neighbours(wa, screen.getAllDisplays().map((x) => x.workArea).map((a) => (a.x === wa.x && a.y === wa.y ? wa : a)));
    const openLeft = !!nb.left && !this.brain.surfaceId, openRight = !!nb.right && !this.brain.surfaceId;
    if (openLeft) left = wa.x - 2;
    if (openRight) right = wa.x + wa.width + 2;
    return { left, right, top: Math.min(floor, wa.y + (C.ANCHOR[1] - this.margins.top) * px), floor, openLeft, openRight };
  }

  /** Bounds for this tick: the window top he's perched on, or the display's work area. */
  bounds(d, world) {
    const sb = this.screenBounds(d);
    const id = this.brain.surfaceId;
    if (id === null) return sb;
    const seg = segmentFor(world.surfaces, id, this.brain.x);
    if (!seg) { this.perchRect = null; this.brain.loseFooting(); return sb; }
    // ride along when the window moves under him
    const rect = world.windows.find((w) => w.id === id);
    if (rect && this.perchRect && ['ground', 'climb'].includes(this.brain.mode)) {
      const dx = rect.left - this.perchRect.left, dy = rect.top - this.perchRect.top;
      if (dx || dy) { this.brain.x += dx; this.brain.y += dy; }
    }
    this.perchRect = rect ? { left: rect.left, top: rect.top } : null;
    const edge = C.PERCH_EDGE * this.px;
    let left = seg.left + edge, right = seg.right - edge;
    if (right < left) left = right = (seg.left + seg.right) / 2;
    return { left, right, top: sb.top, floor: seg.top };
  }

  // ------------------------------------------------------------------ rendering
  measure() {
    const { Engine } = this.ctx;
    const idx = Engine.animations.findIndex((a) => a.name === 'idle');
    const l = this.look();
    const rgba = Engine.render(l.form, l.gear, l.dye, idx, 0);
    const body = Engine.render(l.form, [...l.gear.slice(0, 5), 0], l.dye, idx, 0);   // auras drift; measure the dragon
    let minX = 160, maxX = -1, minY = 160;
    for (let y = 0; y < 160; y++) for (let x = 0; x < 160; x++) {
      if (body[(y * 160 + x) * 4 + 3]) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); }
    }
    this.margins = maxX < 0 ? { side: C.SIDE_MARGIN, top: 20 } : { side: Math.max(C.ANCHOR[0] - minX, maxX + 1 - C.ANCHOR[0]), top: minY };
    return rgba;
  }

  pushLook() {
    const rgba = this.measure();
    this.brain.form = this.formName;
    this.win?.webContents.send('look', this.look());
    this.sendFrame(true);
    return rgba;
  }

  corner() { return { x: Math.round(this.brain.x - C.ANCHOR[0] * this.px), y: Math.round(this.brain.y - this.brain.lift - C.ANCHOR[1] * this.px) }; }

  /** The running power as { i, kind, age }, or null. */
  power() {
    const b = this.brain, s = b.step.data.storm;
    return s && b.mode === 'ground' && !b.paused && !this.script && !this.hidden ? { ...s, age: b.stepT } : null;
  }

  place() {
    if (!this.win || this.hidden) return;            // moving an unseen window slows down everything on screen
    const side = Math.ceil(C.FRAME * this.px);
    const r = this.script?.win || { ...this.corner(), width: side, height: side };
    const key = `${r.x},${r.y},${side}`;
    if (key === this.lastPlaced) return;
    this.lastPlaced = key;
    this.win.setBounds(r);           // not setPosition: that grows windows on 125%+ displays
  }

  sendFrame(force = false) {
    if (!this.win || (this.hidden && !force)) return;
    const b = this.brain, more = this.script?.more, frame = more?.frame ?? b.frame, th = this.thought && Date.now() < this.thought.until ? this.thought.icon : null;
    const pose = this.script?.pose || null, tint = this.tint, storm = this.power();
    const key = `${b.anim}|${frame}|${more ? more.stunt.t + '/' + this.script.pose?.cut : ''}|${b.facing}|${th}|${pose ? [pose.ax, pose.ay, pose.rot, pose.fx, pose.fy, pose.hidden].map((v) => (typeof v === 'number' ? v.toFixed(2) : v)).join(',') : ''}|${tint ? tint.to + '>' + tint.from + '@' + tint.mix : ''}|${storm ? storm.kind + storm.age : ''}`;
    if (!force && key === this.lastSent) return;
    this.lastSent = key;
    this.win.webContents.send('frame', { action: b.anim, frame, stunt: more?.stunt || null, flip: b.flipped, thought: b.sleeping ? null : th, headY: this.margins.top, pose, tint, storm });
  }

  /** Show a thought bubble for a few seconds. */
  think(icon, secs = 3) { this.thought = icon ? { icon, until: Date.now() + secs * 1000 } : null; }
  evolve(phase) { this.win?.webContents.send('evolve', phase); }

  // ------------------------------------------------------------------ window
  create() {
    const prefs = this.ctx.prefs();
    const side = Math.ceil(C.FRAME * this.px);
    this.win = new BrowserWindow({
      width: side, height: side, useContentSize: true, transparent: true, frame: false, resizable: false,
      skipTaskbar: true, focusable: false, hasShadow: false, show: false, alwaysOnTop: prefs.alwaysOnTop,
      backgroundColor: '#00000000', title: this.role === 'main' ? 'Volt' : 'Volt friend', webPreferences: this.ctx.secure('preload.js'),
    });
    if (prefs.alwaysOnTop) this.win.setAlwaysOnTop(true, 'screen-saver');
    this.ctx.lockDown(this.win);
    this.win.setIgnoreMouseEvents(true, { forward: true });
    this.win.loadFile(path.join(__dirname, 'pet.html'));
    this.win.webContents.once('did-finish-load', () => {
      if (!this.win) return;
      this.win.webContents.send('init', { zoom: this.ctx.zoom(), look: this.look() });
      this.sendFrame(true);
      this.place();
      if (!this.hidden) this.win.showInactive();
    });
    this.win.on('closed', () => { this.win = null; });
  }

  destroy() { clearTimeout(this.clickTimer); if (this.win) this.win.destroy(); this.win = null; }

  setHidden(on) {
    this.hidden = on;
    if (on && this.script) this.endScript('hide');
    if (on) this.stopPower();
    if (!this.win) return;
    if (on) this.win.hide(); else { this.lastPlaced = ''; this.place(); this.sendFrame(true); this.win.showInactive(); }
  }

  stopPower() { this.aura = null; if (this.brain.stopPower()) { this.place(); this.sendFrame(true); } this.ctx.storm(this); }

  // ------------------------------------------------------------------ input
  onPress() {
    if (this.script) { this.endScript('touch'); return; }   // touching him mid-peek/battle calls him home; the next click is a normal one
    const c = screen.getCursorScreenPoint();
    this.press = { x: c.x, y: c.y, t: Date.now(), gx: 0, gy: 0 };
  }

  beginDrag(cur) {
    if (this.script) this.endScript('drag');
    this.dragging = true;
    clearTimeout(this.clickTimer); this.clickTimer = null;
    this.brain.y -= this.brain.lift;                       // caught mid-leap: no jump under the cursor
    this.press.gx = this.brain.x - this.press.x; this.press.gy = this.brain.y - this.press.y;
    this.samples = [[Date.now(), cur.x, cur.y]];
    this.brain.surfaceId = null; this.perchRect = null;
    this.brain.beginDrag();
  }

  onRelease(world) {
    if (!this.press) return;
    this.press = null;
    if (this.dragging) {
      this.dragging = false;
      // let go above a window: he lands on it
      if (world && this.ctx.prefs().windowWalking) {
        const s = surfaceBelow(world.surfaces, this.brain.x, this.brain.y);
        if (s && s.right - s.left >= 2 * C.PERCH_EDGE * this.px) {
          this.brain.surfaceId = s.id;
          const rect = world.windows.find((w) => w.id === s.id);
          this.perchRect = rect ? { left: rect.left, top: rect.top } : null;
          this.brain.bounds = this.bounds(this.displayFor(this.brain.x, this.brain.y), world);
        }
      }
      this.brain.endDrag(...this.velocity());
      this.ctx.scheduleSave();
      return;
    }
    // count quick clicks as one gesture: 1 = pet, 2 = trick (or jump), 3+ = teach a trick
    const now = Date.now();
    this.clicks = now - this.lastClick < C.CLICK_GAP_MS ? this.clicks + 1 : 1;
    this.lastClick = now;
    clearTimeout(this.clickTimer);
    this.clickTimer = setTimeout(() => {
      const n = this.clicks;
      this.clicks = 0; this.clickTimer = null;
      if (n === 1) { if (this.brain.click()) this.ctx.care('pet', this); }
      else if (n === 2) this.ctx.doubleClick(this);
      else this.ctx.tripleClick(this);
    }, C.CLICK_GAP_MS);
  }

  velocity() {
    const s = this.samples;
    if (s.length < 2) return [0, 0];
    const [t0, x0, y0] = s[0], [t1, x1, y1] = s[s.length - 1];
    if (t1 - t0 < 1 || Date.now() - t1 > 80) return [0, 0];
    return [(x1 - x0) / ((t1 - t0) / 1000), (y1 - y0) / ((t1 - t0) / 1000)];
  }

  // ------------------------------------------------------------------ loop
  tick(dt, world) {
    if (!this.win) return;
    if (this.script && !this.dragging) { this.runScript(dt); this.place(); this.sendFrame(); this.ctx.storm(this); return; }
    const br = this.brain, cur = world.cursor;
    br.cursor = cur;
    br.surfaces = this.ctx.prefs().windowWalking && !br.reducedMotion ? world.surfaces : [];
    if (this.press && !this.dragging
        && (Math.abs(cur.x - this.press.x) + Math.abs(cur.y - this.press.y) >= C.DRAG_START_PX || Date.now() - this.press.t >= C.HOLD_TO_DRAG_MS)) {
      this.beginDrag(cur);
    }
    if (this.dragging) {
      const t = Date.now();
      this.samples.push([t, cur.x, cur.y]);
      while (this.samples.length > 2 && t - this.samples[0][0] > 100) this.samples.shift();
      const d = this.displayFor(cur.x, cur.y);
      this.applyScale(d);
      const b = this.screenBounds(d);
      br.bounds = b;
      const [vx, vy] = this.velocity();
      br.dragTo(Math.min(Math.max(cur.x + this.press.gx, b.left), b.right), Math.min(Math.max(cur.y + this.press.gy, b.top), b.floor), Math.hypot(vx, vy) > 120);
      br.update(dt, b);
    } else {
      const d = this.displayFor(br.x, br.y);
      this.applyScale(d);
      const bnds = this.bounds(d, world);
      if (this.displayId !== null && d.id !== this.displayId && br.mode === 'ground' && br.surfaceId === null && bnds.floor - br.y > 4 * this.px) {
        br.y = Math.min(br.y, bnds.floor); br.loseFooting();           // stepped onto a lower screen: hop down
      }
      this.displayId = d.id;
      br.update(dt, bnds);
      this.noticeAcc += dt;
      if (this.noticeAcc >= 0.5 && !this.ctx.clickThrough()) { this.noticeAcc = 0; br.noticeCursor(cur.x, cur.y); }
    }
    // sound cues for newly started actions
    if (br.started !== this.lastLogLen) {
      const name = br.anim;
      this.lastLogLen = br.started;
      if (C.AURA_EDGES[name]) this.ctx.aura(this, C.AURA_EDGES[name]);
      if (name === 'pet' || name === 'land') this.flashCosmetic();
      if (SFX[name] && !br.step.data.storm) this.ctx.sfx(this, SFX[name]);
    }
    if (br.step !== this.seen.step && br.step.tag === 'rest') this.ctx.aura(this, 'pause');
    if (this.seen.facing && br.facing !== this.seen.facing && !this.dragging) this.ctx.aura(this, 'turn');
    this.seen = { step: br.step, facing: br.facing };
    this.checkCosmetic();
    this.tickPower();
    this.place();
    this.sendFrame();
    this.ctx.storm(this);
  }

  tickPower() {
    const br = this.brain, p = this.power();
    if (!p) { this.stormStep = null; return; }
    if (this.stormStep !== br.step) {                              // a power begins: face the open side of the screen
      this.stormStep = br.step; this.zapped = false;
      const wa = this.displayFor(br.x, br.y).workArea, ahead = br.facing > 0 ? wa.x + wa.width - br.x : br.x - wa.x;
      if (ahead < wa.width / 2 && ahead < 230 * this.px) br.facing = -br.facing;
    }
    if (!this.zapped && p.kind !== 'charge' && Storm.state(p.i, p.kind, p.age).d >= 0) { this.zapped = true; this.ctx.sfx(this, 'zap'); }
  }
}

// ------------------------------------------------------------------ Lanternwatch scripts
Object.assign(Companion.prototype, {
  /** Peek edges this display offers right now (seams excluded). */
  peekEdges(surfaces = []) {
    const d = this.displayFor(this.brain.x, this.brain.y);
    const side = Math.ceil(C.FRAME * this.px);
    return Peek.edgesFor(d, screen.getAllDisplays(), side, surfaces.filter((f) => f.left < d.workArea.x + d.workArea.width && f.right > d.workArea.x));
  },

  /** Start a peek at one edge (from peekEdges). onEnd(reason) runs exactly once. */
  startPeek(info, rand, { reduced = false, onEnd } = {}) {
    const br = this.brain;
    if (!this.win || this.hidden || this.script || this.dragging || br.mode !== 'ground' || br.surfaceId !== null) return false;
    const d = this.displayFor(br.x, br.y), wa = d.workArea, sb = this.screenBounds(d), out = (this.margins.side + 2) * this.px;
    // scurry out of the nearer side that isn't a seam (a seam is a passage, not an exit)
    const toL = br.x - wa.x + out, toR = wa.x + wa.width - br.x + out;
    let dir = toL <= toR ? -1 : 1;
    if ((dir < 0 && sb.openLeft) || (dir > 0 && sb.openRight)) dir = -dir;
    const blocked = (dir < 0 && sb.openLeft) || (dir > 0 && sb.openRight);
    const dist = blocked ? 0 : dir < 0 ? toL : toR;
    const plan = Peek.plan(info.edge, rand, { reduced, px: this.px, dist });
    this.script = { kind: 'peek', plan, t: 0, info, along: 0.2 + 0.6 * rand(), dir, dist: plan.zip ? dist : 0,
      x0: br.x, y0: br.y, displayId: d.id, floorClip: { ...wa }, onEnd, win: null, pose: null };
    if (!br.script('look_back', dir)) { this.script = null; return false; }
    this.runScript(0);
    return true;
  },

  /** Battle pose: main moves the anchor each tick (setStage). restore: where he goes home afterwards. */
  startStage({ x, y, anim = 'idle', facing = 1, restore, onEnd }) {
    const br = this.brain;
    if (!this.win || this.script || this.dragging || ['drag', 'fall'].includes(br.mode)) return false;
    const d = this.displayFor(br.x, br.y);
    this.script = { kind: 'stage', x, y, anim, facing, restore: restore || { x: br.x, y: br.y }, displayId: d.id, onEnd, win: null, pose: null };
    if (!br.script(anim, facing)) { this.script = null; return false; }
    this.runScript(0);
    return true;
  },
  setStage(x, y, anim, facing = 1, more = null) {
    const s = this.script;
    if (!s || s.kind !== 'stage') return;
    if (Number.isFinite(x)) s.x = x;
    if (Number.isFinite(y)) s.y = y;
    if (anim && this.ctx.A.clips[anim]) s.anim = anim;
    s.facing = facing < 0 ? -1 : 1;
    s.more = more;                                                 // stunts: { rot, frame, cut: [left, right] DIP, stunt: { i, t } }
  },

  runScript(dt) {
    const s = this.script, br = this.brain;
    const d = screen.getAllDisplays().find((x) => x.id === s.displayId);
    if (!d) return this.endScript('display');                    // a lost display: cancel and restore
    const side = Math.ceil(C.FRAME * this.px), px = this.px;
    let pose, clip = d.workArea;
    if (s.kind === 'stage') {
      br.script(s.anim, s.facing);
      pose = { ax: s.x, ay: s.y, rot: s.more?.rot || 0, fx: s.facing, fy: 1 };
    } else {
      s.t += Math.min(Math.max(dt, 0), C.MAX_DT);
      const a = Peek.at(s.plan, s.t);
      if (!a) return this.endScript('done');
      const floor = { rot: 0, fy: 1 };
      if (a.phase === 'prep') { br.script(a.anim, s.dir); pose = { ...floor, ax: s.x0, ay: s.y0, fx: s.dir }; }
      else if (a.phase === 'out') { br.script(a.anim, s.dir); pose = { ...floor, ax: s.x0 + s.dir * s.dist * a.k, ay: s.y0, fx: s.dir }; }
      else if (a.phase === 'in') { br.script(a.anim, -s.dir); pose = { ...floor, ax: s.x0 + s.dir * s.dist * (1 - a.k), ay: s.y0, fx: -s.dir }; }
      else if (a.phase === 'land') { br.script(a.anim, -s.dir); pose = { ...floor, ax: s.x0, ay: s.y0, fx: -s.dir }; }
      else if (a.phase === 'gone') { br.script('idle'); pose = { ...floor, ax: s.x0, ay: s.y0, fx: 1, hidden: true }; }
      else {
        pose = Peek.edgePose(s.info.edge, a.p, s.info.clip, this.margins, px, s.along);
        br.script(a.anim, pose.fx);
        clip = s.info.clip;
      }
    }
    br.update(dt, this.screenBounds(d));                            // animation only (script mode)
    const placed = Peek.placeWindow(pose, side, px, clip);
    s.win = placed.win;
    s.pose = { ...placed.pose, hidden: !!pose.hidden };
    if (s.more?.cut) s.pose.cut = s.more.cut.map((v) => Math.max(-1e4, Math.min(1e4, (v - placed.win.x) / px)));
  },

  /** Stop any script and hand him back to normal life on a valid floor. */
  endScript(reason = 'cancel') {
    const s = this.script;
    if (!s) return;
    this.script = null;
    const at = s.kind === 'stage' ? s.restore : { x: s.x0, y: s.y0 };
    const d = this.displayFor(at.x, at.y), sb = this.screenBounds(d);
    this.brain.surfaceId = null; this.perchRect = null;
    this.brain.endScript(Math.min(Math.max(at.x, sb.left), sb.right), sb.floor);
    if (this.brain.mode === 'script') this.brain.reset(Math.min(Math.max(at.x, sb.left), sb.right), sb.floor);
    if (at.surfaceId != null) { this.brain.surfaceId = at.surfaceId; this.brain.y = at.y; }        // he stays on the window he reached
    else if (at.drop && sb.floor - at.y > 6 * this.px) { this.brain.y = Math.max(at.y, sb.top); this.brain.loseFooting(); }   // cut short in the air: gravity, not a snap
    this.lastPlaced = ''; this.lastSent = '';
    this.place(); this.sendFrame(true);
    try { s.onEnd?.(reason); } catch (e) { console.error('lanternwatch onEnd', e); }
  },
});

module.exports = { Companion };
