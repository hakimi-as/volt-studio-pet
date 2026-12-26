'use strict';
/* Volt's behaviour: a queue of animation steps plus a little physics. No Electron in here,
   so it runs and tests under plain Node.

   (x, y) is the floor anchor (Atlas anchor 80,133) in DIP screen coordinates; px is DIP per art px.

   Interruption rules
     drag      overrides everything, including sleep and flight
     fall      only a new drag interrupts it
     user      clicks and menu commands interrupt autonomous steps
     notice    cursor reactions only start during a quiet rest on the ground
     autonomy  a one-shot always holds until frame 7 has displayed
     script    Lanternwatch peeks / battle poses: main places him, the brain only animates;
               a drag still wins, and endScript() hands him back to a normal rest */

const C = require('./config');
const Storm = require('./storm');

function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const step = (anim, o = {}) => ({ anim, dur: null, cycles: null, motion: null, fn: null, until: false,
  tag: '', data: {}, ...o });
const act = (fn) => step(null, { fn });

class Brain {
  constructor(clips, rand = Math.random) {
    this.clips = clips;                 // name -> {fps, loop}
    this.rand = rand;
    this.x = 0; this.y = 0; this.facing = 1; this.px = 2;
    this.lift = 0;                      // DIP his feet are off the ground during a power (y stays on the surface)
    this.speed = 1; this.reducedMotion = false; this.focus = false; this.paused = false;
    this.form = 'Volt'; this.hour = () => new Date().getHours();
    this.mode = 'ground'; this.sleeping = false;
    this.bounds = { left: 0, top: 0, right: 800, floor: 600 };
    this.clock = 0; this.queue = []; this.cooldowns = {}; this.needRest = false;
    this.nextNotice = 12; this.lastSleep = 0; this.pets = [];
    this.vx = 0; this.vy = 0; this.bouncesLeft = 0; this.fallTop = 0; this.accel = 1;
    this.played = new Set(); this.log = [];
    this.mood = C.MOOD.start; this.cursor = null; this.friend = null;
    this.surfaces = []; this.surfaceId = null;     // window tops he can perch on (set by main)
    this.step = step('idle', { dur: 1 });
    this._start(step('idle', { dur: 1.5, tag: 'rest' }));
  }

  // ------------------------------------------------------------------ public API
  place(x, y) { this.x = x; this.y = y; }
  get flipped() { return this.facing < 0; }

  /** Advance by dt real seconds. Returns true if the visible frame or facing changed. */
  update(dt, b) {
    if (this.paused) return false;
    this.bounds = b;
    dt = Math.min(Math.max(dt, 0), C.MAX_DT) * this.speed;
    const before = this.anim + '|' + this.frame + '|' + this.facing;
    this.clock += dt;
    this._animate(dt);
    if (this.mode === 'script') { if (this._stepDone()) this._next(); return before !== this.anim + '|' + this.frame + '|' + this.facing; }
    if (this.mode === 'fall') this._physicsFall(dt, b);
    else if (this.step.motion) this['_m_' + this.step.motion](dt, b);
    if (this._stepDone()) this._next();
    this._clamp(b);
    return before !== this.anim + '|' + this.frame + '|' + this.facing;
  }

  click() {
    if (this.mode !== 'ground') return false;
    if (this.sleeping) {
      this._interrupt([this._wakeStep(), step(this._choice(['yawn', 'annoyed', 'confused']), { dur: 1.6 })]);
      return false;                     // waking isn't petting: no XP
    }
    const now = this.clock;
    this.pets.push(now);
    this.pets = this.pets.filter((t) => now - t <= 12);
    if (this.pets.length >= 8) {
      this.pets = [];
      this._interrupt([step('angry', { dur: 2.5 }), step('annoyed', { dur: 1.5 })]);
      return false;
    }
    if (this.pets.length >= 5) { this._interrupt([step('annoyed', { dur: 2.2 })]); return false; }
    this.cheer(C.MOOD.pet);
    const after = this._pick({ happy: 3, purr: 3, love: 2, shy: 1.5, laugh: 1 });
    this._interrupt([step('pet'), step(after, { dur: 2.5 })]);
    return true;
  }

  doubleClick() {
    if (this.mode !== 'ground') return;
    if (this.sleeping) return this.click();
    // The jump strip already contains its arc: the world only moves sideways.
    this._interrupt([step('jump', { motion: 'travel' })]);
  }

  beginDrag() {
    this.mode = 'drag'; this.sleeping = false; this.vx = this.vy = 0;
    this._interrupt([step('picked_up', { until: true, tag: 'drag' })]);
  }

  dragTo(x, y, moving) {
    if (this.mode !== 'drag') return;
    if (moving && Math.abs(x - this.x) > 0.5) this.facing = x > this.x ? 1 : -1;
    this.x = x; this.y = y;
    const want = moving ? 'drag' : 'picked_up';
    if (this.anim !== want && this.clips[want]) this._setAnim(want);
  }

  endDrag(vx = 0, vy = 0) {
    if (this.mode !== 'drag') return;
    const lim = C.THROW_MAX * this.px;
    this.vx = Math.max(-lim, Math.min(lim, vx));
    this.vy = Math.max(-lim, Math.min(lim, vy));
    if (this.bounds.floor - this.y < 2 * this.px && Math.abs(this.vy) < 50 * this.px) {
      this.mode = 'ground'; this.vx = this.vy = 0;
      this._interrupt([step('land')]);
      return;
    }
    this.mode = 'fall'; this.bouncesLeft = 1; this.fallTop = this.y;
    this._interrupt([step('fall', { until: true })]);
  }

  /** Context-menu care. Returns false when Volt can't do it right now. */
  command(what) {
    if (['drag', 'fall', 'climb', 'script'].includes(this.mode)) return false;
    const plans = {
      feed: () => [step('eat', { dur: 4 }), step('happy', { dur: 2 })],
      drink: () => [step('drink', { dur: 3.5 })],
      play: () => this._choice([[step('play_ball', { dur: 4.5 })],
        [step('chase_spark', { dur: 3, motion: 'travel' }), step('skid')]]),
      read: () => [step('read', { dur: 8 })],
      music: () => [step('music', { dur: 6 })],
      charge: () => (this.reducedMotion ? [step('charge', { dur: 3 }), step('sparkle')] : [this._storm('charge')]),
      lightning_breath: () => [this.reducedMotion ? step('lightning_breath') : this._storm('breath')],
    };
    if (!plans[what]) return false;
    this.cheer(C.MOOD.care);
    this._interrupt([...this._prefixToGround(), ...plans[what]()]);
    this.needRest = true;
    return true;
  }

  /** A Stormbound power as one ordinary step, so everything that interrupts a step cancels it. */
  _storm(kind) {
    const i = Math.max(0, Storm.FORMS.indexOf(this.form));
    return step(kind === 'charge' ? 'charge' : 'lightning_breath', { dur: Storm.duration(i, kind), motion: 'storm', data: { storm: { i, kind }, held: 0 } });
  }
  /** Developer preview: charge and breath chained, no care or XP. */
  previewPower(kind = 'full') {
    if (this.reducedMotion || ['drag', 'fall', 'climb', 'script'].includes(this.mode)) return false;
    this._interrupt([...this._prefixToGround(), this._storm(kind)]);
    this.needRest = true;
    return true;
  }
  /** End a running power now (pause, hide, lock...). */
  stopPower() {
    if (!this.step.data.storm) return false;
    this._interrupt([step('idle', { dur: 1, tag: 'rest' })]);
    return true;
  }

  /** Celebrations and other scripted moments from the app (level up, focus done...). */
  perform(names) {
    if (['drag', 'fall', 'climb', 'script'].includes(this.mode)) return false;
    this._interrupt([...this._prefixToGround(), ...names.map((n) => step(n))]);
    this.needRest = true;
    return true;
  }

  /** Somebody needs the spot he stands on: fly to `other`, or climb down when there is none. */
  giveWay(other) {
    if (this.mode !== 'ground' || this.surfaceId === null || this.sleeping) return false;
    this._interrupt([step('look_back'), ...(other ? this._b_perch(other) : this._b_hopdown())]);
    return true;
  }

  /** Developer picker: loops play 3 cycles, one-shots once, in place. */
  preview(name) {
    if (!this.clips[name] || ['drag', 'fall', 'script'].includes(this.mode)) return false;
    this.sleeping = false;
    this._interrupt([step(name, { cycles: this.clips[name].loop ? 3 : 1, tag: 'preview' })]);
    this.needRest = true;
    return true;
  }

  noticeCursor(cx, cy) {
    if (this.mode !== 'ground' || this.sleeping || this.focus || this.step.tag !== 'rest'
        || this.clock < this.nextNotice) return false;
    const dist = Math.hypot(cx - this.x, cy - (this.y - 40 * this.px));
    if (dist > C.NOTICE_RADIUS * this.px) return false;
    this.nextNotice = this.clock + this._uniform(C.NOTICE_COOLDOWN);
    const steps = [];
    if ((cx - this.x) * this.facing < -4 * this.px) steps.push(step('look_back'), act(flip));
    if (cy < this.y - 75 * this.px) steps.push(step(this._pick({ look_up: 3, reach: 2 })));
    else if (dist < 30 * this.px) steps.push(step(this._pick({ startled: 2, paw_tap: 3, shy: 1 })));
    else steps.push(this._choice([step('curious', { dur: 2.2 }), step('sniff'), step('paw_tap'), step('beg', { dur: 2 })]));
    this._interrupt(steps);
    this.needRest = true;
    return true;
  }

  emit(name) { this.onEvent?.(name); }

  cheer(n) { this.mood = Math.max(0, Math.min(100, this.mood + n)); }

  /** Chase something that moves (ball, spark, friend, cursor). target() returns an x or null when gone. */
  seek(target, { anim = 'run', stop = 10, then = [], dur = 12 } = {}) {
    if (!['ground'].includes(this.mode) || this.sleeping) return false;
    this._interrupt([step(anim, { dur, motion: 'seek', data: { target, stop } }), ...then]);
    this.needRest = true;
    return true;
  }

  /** The window he stands on vanished or minimised: gravity wins. */
  loseFooting() {
    this.surfaceId = null;
    if (this.mode === 'drag' || this.mode === 'fall') return;
    this.mode = 'fall'; this.vx = 0; this.vy = 0; this.bouncesLeft = 1; this.fallTop = this.y; this.sleeping = false;
    this._interrupt([step('startled'), step('fall', { until: true })]);
  }

  /** You stepped away (system idle / locked): curl up until you return. */
  awayNap() {
    if (this.mode !== 'ground' || this.sleeping || this.step.tag === 'away') return false;
    this._interrupt([step('sit_down'), step('lie_down', { fn: (b) => { b.sleeping = true; }, tag: 'away' }),
      step('sleep', { until: true, tag: 'away' })]);
    return true;
  }
  welcomeBack() {
    if (this.step.tag !== 'away') return false;
    this._interrupt([this._wakeStep(), step(this._pick({ happy: 3, beg: 1, love: 1 }), { dur: 2 })]);
    this.needRest = true;
    return true;
  }

  /** Another dragon asks to play / be chased / nap. Only accepted when resting on the same floor. */
  invite(kind, from) {
    if (this.mode !== 'ground' || this.sleeping || !['rest', ''].includes(this.step.tag) || this.surfaceId !== from.surfaceId) return false;
    const face = from.x > this.x ? 1 : -1;
    const turn = face !== this.facing ? [act(flip)] : [];
    this.emit('friend');
    if (kind === 'play') this._interrupt([...turn, step('happy', { dur: 0.8 }), step('play_ball', { dur: 3 }), step('laugh')]);
    else if (kind === 'flee') this._interrupt([...turn, step('startled'), act(flip), step('run', { dur: 1.6, motion: 'travel' }), step('skid'), step('laugh')]);
    else if (kind === 'nap') this._interrupt(this._b_sleep());
    else return false;
    this.needRest = true;
    return true;
  }

  /** Tricks are built from existing strips. skill 0 = clumsy practice, 1 = learned, 2 = mastered (adds a flourish). */
  trick(name, skill = 1) {
    if (this.mode !== 'ground' && this.mode !== 'air') return false;   // not while scripted
    const routines = {
      spin: () => [step('hop', { fn: flip }), step('hop', { fn: flip })],
      bow: () => [step('stretch'), step('sit_down'), step('stand_up')],
      play_dead: () => [step('startled'), step('lie_down'), step('sleep', { dur: 1.6 }), step('wake_up'), step('laugh')],
      roar: () => [step('wing_display'), step('roar')],
      sparkle_show: () => [step('charge', { dur: 1.2 }), step('sparkle'), step('fire_puff')],
    };
    if (!routines[name]) return false;
    const end = skill === 0 ? [step(this._pick({ dizzy: 2, confused: 2, sneeze: 1 }))]
      : skill === 2 ? [step(this._pick({ celebrate: 1, proud: 1 }), { dur: 1.5 })] : [step('happy', { dur: 1.2 })];
    this._interrupt([...this._prefixToGround(), ...routines[name](), ...end]);
    this.needRest = true;
    return true;
  }

  /** Whistle: come to the cursor. Wakes him, lands him first if he's flying. */
  comeHere(target) {
    if (['drag', 'fall', 'climb', 'script'].includes(this.mode)) return false;
    this._interrupt([...this._prefixToGround(), step('look_up'),
      step('run', { dur: 8, motion: 'seek', data: { target, stop: 18 } }), step('happy', { dur: 1.5 })]);
    this.needRest = true;
    return true;
  }

  /** Bop along to music (only from a quiet rest). */
  dance() {
    if (this.mode !== 'ground' || this.sleeping || this.focus || this.step.tag !== 'rest') return false;
    this._interrupt([step('music', { dur: this._uniform([4, 7]), tag: 'dance' }), step(this._pick({ happy: 2, laugh: 1 }), { dur: 1.5, tag: 'dance' })]);
    this.needRest = true;
    return true;
  }

  /** Lanternwatch: hold `anim` (looping) while main positions him. Wakes him; never during a drag or fall. */
  script(anim, facing = this.facing) {
    if (this.mode === 'drag' || this.mode === 'fall' || !this.clips[anim]) return false;
    if (this.mode !== 'script') { this.mode = 'script'; this.sleeping = false; this.surfaceId = null; this.vx = this.vy = 0; }
    this.facing = facing < 0 ? -1 : 1;
    if (this.anim !== anim || this.step.tag !== 'script') this._interrupt([step(anim, { until: true, tag: 'script' })]);
    return true;
  }
  /** Back to normal life at (x, y) on the floor, as if he had just landed there. */
  endScript(x = this.x, y = this.y) {
    if (this.mode !== 'script') return false;
    this.mode = 'ground'; this.x = x; this.y = y;
    this.needRest = true;
    this._interrupt([step('idle', { dur: 0.6, tag: 'rest' })]);
    return true;
  }

  reset(x, y) {
    this.surfaceId = null;
    this.mode = 'ground'; this.sleeping = false; this.vx = this.vy = 0;
    this.x = x; this.y = y;
    this._interrupt([step('idle', { dur: 1, tag: 'rest' })]);
  }

  // ------------------------------------------------------------------ animation
  _setAnim(name) {
    this.anim = name; this.frame = 0; this.frameT = 0; this.ticks = 0; this.cycleDone = false;
    this.started = (this.started || 0) + 1;
    this.played.add(name);
    this.log.push(name);
    if (this.log.length > 400) this.log.splice(0, 200);
  }

  _start(s) {
    this.step = s; this.stepT = 0; this.forced = false; this.accel = 0; this.lift = 0;
    if (s.fn) s.fn(this);
    if (s.anim !== null) this._setAnim(s.anim);
  }

  _cyclesTarget() {
    const s = this.step;
    if (s.until || (this.clips[this.anim].loop && s.cycles === null && s.dur !== null)) return null;
    return s.cycles || 1;
  }

  _animate(dt) {
    const fd = 1 / this.clips[this.anim].fps;
    const cycles = this._cyclesTarget();
    this.stepT += dt; this.frameT += dt;
    while (this.frameT >= fd && !this.cycleDone) {
      this.frameT -= fd;
      this.ticks += 1;                                // frames that have fully displayed
      if (cycles !== null && this.ticks >= 8 * cycles) this.cycleDone = true;   // hold frame 7
      else this.frame = this.ticks % 8;
    }
  }

  _stepDone() {
    const s = this.step;
    if (this.forced) return true;
    if (s.until) return false;
    if (this._cyclesTarget() === null) return this.stepT >= s.dur;
    return this.cycleDone && (s.dur === null || this.stepT >= s.dur);
  }

  _interrupt(steps) { this.queue = steps.slice(); this._next(); }

  _next() {
    for (let i = 0; i < 16; i++) {                   // instant steps chain; guard against loops
      if (!this.queue.length) this._plan();
      const s = this.queue.shift();
      if (s.anim !== null && !this.clips[s.anim]) continue;
      this._start(s);
      if (s.anim !== null) return;
    }
    this._start(step('idle', { dur: 1, tag: 'rest' }));
  }

  // ------------------------------------------------------------------ planning
  _uniform([a, b]) { return a + (b - a) * this.rand(); }
  _choice(arr) { return arr[Math.floor(this.rand() * arr.length)]; }
  _pick(weighted) {
    const names = Object.keys(weighted);
    let r = this.rand() * names.reduce((s, n) => s + weighted[n], 0);
    for (const n of names) { r -= weighted[n]; if (r < 0) return n; }
    return names[names.length - 1];
  }

  _plan() {
    if (this.mode === 'script') this.queue.push(step(this.anim || 'idle', { until: true, tag: 'script' }));
    else if (this.mode === 'air') this.queue.push(...this._landing());
    else if (this.mode === 'climb') this.queue.push(act(letGo));
    else if (this.mode === 'fall') this.queue.push(step('fall', { until: true }));
    else if (this.mode === 'drag') this.queue.push(step('picked_up', { until: true, tag: 'drag' }));
    else if (this.needRest) {
      this.needRest = false;
      this.queue.push(step('idle', { dur: this._uniform(this.reducedMotion || this.focus ? C.REST_REDUCED : C.REST), tag: 'rest' }));
    } else {
      this.needRest = true;
      this.queue.push(...this._choose());
    }
  }

  _weights() {
    const w = {};
    const mood = C.PERSONALITY[this.form] || {};
    const h = this.hour();
    const night = h >= 21 || h < 6;
    for (const [name, [weight, ]] of Object.entries(C.BEHAVIOURS)) {
      if ((this.cooldowns[name] || 0) > this.clock) continue;
      if (this.focus && !C.STILL_BEHAVIOURS.includes(name)) continue;
      if (this.reducedMotion && C.MOTION_BEHAVIOURS.includes(name)) continue;
      let v = weight * (mood[name] || 1);
      if (name === 'sleep') {
        v *= Math.min(4, 0.3 + (this.clock - this.lastSleep) / 300);   // drowsier the longer he's up
        if (night) v *= 2;
        if (this.form === 'Nox' && night) v *= 2;                        // Nox naps under the moon
      }
      if (name === 'perch' && (this.surfaceId !== null || !this.surfaces.length)) continue;
      if (name === 'hopdown' && this.surfaceId === null) continue;
      if (name === 'edge' && this.surfaceId !== null) continue;          // no wall to climb up there
      if (name === 'follow') {
        const c = this.cursor;
        if (this.mood < C.MOOD.followAt || !c || c.y < this.y - 250 * Math.max(1, this.px / 2) || c.y > this.y + 40) continue;
        v *= (this.mood - C.MOOD.followAt + 10) / 20;
      }
      if (name === 'social' && (!this.friend || this.friend.sleeping || this.friend.mode !== 'ground')) continue;
      if (name === 'peek' && (!this.canPeek || this.surfaceId !== null || !this.canPeek())) continue;
      w[name] = v;
    }
    return w;
  }

  _choose() {
    const w = this._weights();
    if (!Object.keys(w).length) return [step('idle', { dur: 2, tag: 'rest' })];
    const name = this._pick(w);
    this.cooldowns[name] = this.clock + C.BEHAVIOURS[name][1] * (0.8 + 0.5 * this.rand());
    return this['_b_' + name]();
  }

  _b_blink() { return [step('blink')]; }
  /** Lanternwatch edge peek: main (via onPeek) takes over and hands him back when it's done. */
  _b_peek() { return [act((b) => { if (!b.onPeek?.()) b.queue = [step('look_back')]; })]; }
  _b_sniff() { return [step('sniff')]; }
  _b_look_around() {
    const r = this.rand();
    if (r < 0.35) return [step('look_up')];
    if (r < 0.7) return [step('look_back')];
    return [step('look_back'), act(flip)];
  }
  _b_stretch() { return this._choice([[step('stretch')], [step('yawn'), step('stretch')]]); }
  _b_shake() { return [step('shake')]; }
  _b_sit_rest() {
    const mid = this._choice([[], [step('bored', { dur: 3 })], [step('look_up')]]);
    return [step('sit_down'), step('sit', { dur: this._uniform([3, 8]) }), ...mid, step('stand_up')];
  }
  _maybeTurn() {
    const room = this.facing > 0 ? this.bounds.right - this.x : this.x - this.bounds.left;
    if (room < (C.EDGE_SLOW_ZONE + 20) * this.px || this.rand() < 0.3) return [step('look_back'), act(flip)];
    return [];
  }
  _b_wander() { return [...this._maybeTurn(), step('walk', { dur: this._uniform([2.5, 7]), motion: 'travel' })]; }
  _b_run() { return [...this._maybeTurn(), step('run', { dur: this._uniform([1.2, 2.5]), motion: 'travel' }), step('skid')]; }
  _b_sneak() { return [...this._maybeTurn(), step('sneak', { dur: this._uniform([2.5, 5]), motion: 'travel' }), step('hop', { motion: 'travel' })]; }
  _b_prance() { return [...this._maybeTurn(), step('prance', { dur: this._uniform([2, 4]), motion: 'travel' })]; }
  _b_hop() { return this.rand() < 0.3 ? [step('hop', { motion: 'travel' }), step('hop', { motion: 'travel' })] : [step('hop', { motion: 'travel' })]; }

  _b_fly() {
    const alt = this._uniform(C.FLY_ALTITUDE);
    const steps = [...this._maybeTurn(), step('takeoff', { fn: airborne }),
      step('fly', { dur: alt / C.FLY_RISE + this._uniform([1, 3]), motion: 'fly', data: { alt } })];
    const r = this.rand();
    if (r < 0.25) steps.push(step('swoop', { motion: 'travel' }));
    else if (r < 0.45) steps.push(step('air_brake'), step('hover', { dur: this._uniform([1.5, 3.5]) }));
    if (this.rand() < 0.2) steps.push(step('dive', { until: true, motion: 'dive' }), step('air_brake'));
    return [...steps, ...this._landing()];
  }

  /** glide or hover, then descend, land. */
  _landing() {
    const first = this.rand() < 0.35 ? step('hover', { dur: this._uniform([1, 2.5]) }) : act(() => {});
    return [first, step('glide', { until: true, motion: 'glide' }), step('descend', { motion: 'descend' }),
      step('land', { fn: grounded })];
  }

  _b_sleep() {
    this.lastSleep = this.clock;
    const steps = [step('sit_down'), step('sit', { dur: this._uniform([2, 4]) }), step('yawn'), step('stand_up'),
      step('lie_down', { fn: (b) => { b.sleeping = true; }, tag: 'sleep' }),
      step('sleep', { dur: this._uniform(C.SLEEP_TIME) * 0.6, tag: 'sleep' })];
    const r = this.rand();
    if (r < 0.1) return [...steps, step('nightmare', { dur: 4, tag: 'sleep' }), this._wakeStep(), step('cry', { dur: 2.5 }), step('shake')];
    if (r < 0.55) steps.push(step('dream', { dur: this._uniform([6, 14]), tag: 'sleep' }));
    steps.push(step('sleep', { dur: this._uniform(C.SLEEP_TIME) * 0.4, tag: 'sleep' }));
    return [...steps, this._wakeStep(), step('stretch')];
  }
  _wakeStep() { return step('wake_up', { fn: (b) => { b.sleeping = false; } }); }

  _b_mood() {
    const glum = this.mood < C.MOOD.glumBelow, sunny = this.mood > C.MOOD.followAt;
    const w = { curious: 2, confused: 1, bored: glum ? 4 : 1, proud: sunny ? 2 : 1, laugh: sunny ? 2 : 1,
      happy: sunny ? 3 : 1, purr: sunny ? 2 : 1, sad: glum ? 3 : 0.4, beg: glum ? 2 : 0.3 };
    const name = this._pick(w);
    return [step(name, { dur: this.clips[name]?.loop ? this._uniform([2, 4]) : null })];
  }

  /** Fly up and land on top of a nearby window, or on `only` if given. */
  _b_perch(only) {
    const near = only ? [only] : this.surfaces.filter((s) => Math.abs((s.left + s.right) / 2 - this.x) < 900 && s.top < this.y - 60);
    if (!near.length) return [step('look_up')];
    const s = this._choice(near);
    const tx = s.right - s.left < 80 * this.px ? (s.left + s.right) / 2 : Math.min(Math.max(this.x, s.left + 40 * this.px), s.right - 40 * this.px);
    const face = tx >= this.x ? 1 : -1;
    return [...(face !== this.facing ? [step('look_back'), act(flip)] : []), step('look_up'),
      step('takeoff', { fn: (b) => { airborne(b); b.surfaceId = null; } }),        // he lets go of any window he stood on
      step('fly', { until: true, motion: 'flyTo', data: { id: s.id, tx, ty: s.top - C.DESCEND_FROM * this.px } }),
      step('hover', { dur: 0.6 }),
      step('descend', { motion: 'descend', fn: (b) => { if (b.surfaces.some((x) => x.id === s.id)) { b.surfaceId = s.id; b.emit('perch'); } } }),
      step('land', { fn: grounded }), step('proud', { dur: 2 })];
  }

  /** Get down from a window: walk to its edge, peek, drop. */
  _b_hopdown() {
    const b = this.bounds;
    const face = (b.right - this.x) < (this.x - b.left) ? 1 : -1;
    return [...(face !== this.facing ? [step('look_back'), act(flip)] : []),
      step('walk', { until: true, motion: 'travel', data: { toEdge: true } }),
      step('ledge_peek', { dur: this._uniform([1.5, 3]) }), act(dropOff)];
  }

  /** High spirits: trot after the cursor for a bit. */
  _b_follow() {
    return [step(this.mood > 85 ? 'prance' : 'walk', { dur: this._uniform([3, 6]), motion: 'seek',
      data: { target: () => (this.cursor ? this.cursor.x : null), stop: 26 } }), step('happy', { dur: 1.5 })];
  }

  /** Play with the other dragon. */
  _b_social() {
    const f = this.friend;
    const kind = this._pick({ play: 3, flee: 2, nap: (this.hour() >= 21 || this.hour() < 6) ? 3 : 0.4 });
    const ask = (k) => act((b) => { if (!f.invite(k, b)) b.queue = [step('bored', { dur: 1.5 })]; });
    if (kind === 'nap') return [step('yawn'), ask('nap'), ...this._b_sleep()];
    if (kind === 'flee') return [ask('flee'), step('run', { dur: 2, motion: 'seek', data: { target: () => f.x, stop: 24 } }), step('laugh')];
    return [step('walk', { dur: 6, motion: 'seek', data: { target: () => f.x - Math.sign(f.x - this.x || 1) * 0, stop: 55 } }),
      act((b) => { if ((f.x > b.x ? 1 : -1) !== b.facing) flip(b); }), ask('play'), step('play_ball', { dur: 3 }), step('laugh')];
  }
  _b_storm() {
    return this._choice([[step('sparkle')], [step('fire_puff')], [step('sniff'), step('sneeze')], [step('roar')],
      [step('wing_display')], [step('celebrate')], [step('charge', { dur: 2.5 }), step('lightning_breath')]]);
  }
  _b_play() {
    return this._choice([
      [step('chase_spark', { dur: this._uniform([2, 3.5]), motion: 'travel' }), step('skid')],
      [step('play_ball', { dur: this._uniform([3, 5]) })],
      [step('sniff'), step('treasure', { fn: (br) => br.emit('treasure') }), step('proud', { dur: 2.5 })],
      [step('beg', { dur: 2.5 })]]);
  }
  /** Mischief at the nearest edge: climb the wall and drop off, or peek over it. */
  _b_edge() {
    const b = this.bounds;
    const face = (b.right - this.x) < (this.x - b.left) ? 1 : -1;
    const steps = face !== this.facing ? [step('look_back'), act(flip)] : [];
    if (face > 0 ? b.openRight : b.openLeft) return [...steps, step('walk', { dur: this._uniform([4, 8]), motion: 'travel' })];   // another screen: stroll over
    steps.push(step('walk', { until: true, motion: 'travel', data: { toEdge: true } }));
    if (this.rand() < 0.55) {
      steps.push(step('wall_climb', { until: true, motion: 'climb', fn: (br) => { br.mode = 'climb'; br.emit('climb'); },
        data: { alt: this._uniform([50, 220]) } }));
      // let go and drop, or cling a moment and climb back down
      if (this.rand() < 0.5) steps.push(act(letGo));
      else steps.push(step('wall_climb', { dur: this._uniform([1, 3]), tag: 'cling' }), step('look_back', { tag: 'cling' }),
        step('wall_climb', { until: true, motion: 'climbDown' }), act(grounded), step('look_back'), act(flip));
    } else {
      steps.push(step('ledge_peek', { dur: this._uniform([3, 6]) }), step('look_back'), act(flip));
    }
    return steps;
  }

  _prefixToGround() {
    if (this.mode === 'air') return [step('descend', { motion: 'descend' }), step('land', { fn: grounded })];
    if (this.sleeping) return [this._wakeStep()];
    return [];
  }

  // ------------------------------------------------------------------ motion
  _room(b) { return this.facing > 0 ? b.right - this.x : this.x - b.left; }

  _m_travel(dt, b) {
    const base = (C.TRAVEL[this.anim] || 0) * this.px;
    this.accel = Math.min(1, this.accel + dt * C.ACCEL);             // ease in from a standstill
    const room = this._room(b), zone = C.EDGE_SLOW_ZONE * this.px;
    const f = room >= zone ? 1 : Math.max(C.EDGE_MIN_FACTOR, room / zone);
    this.x += this.facing * Math.min(base * f * this.accel * dt, Math.max(room, 0));
    if (this._room(b) <= 0.5) this._hitEdge();
  }

  _hitEdge() {
    const s = this.step;
    if (s.data.toEdge) { this.forced = true; return; }
    if (!this.clips[this.anim].loop) return;          // one-shots just stop; turning comes later
    this.forced = true;
    if (this.surfaceId !== null && this.mode === 'ground' && this.rand() < 0.3) {
      this.queue.unshift(step('ledge_peek', { dur: 1.5 }), act(dropOff));
      return;
    }
    const left = (s.dur || 0) - this.stepT;
    let turn;
    if (this.mode === 'air') turn = [step('air_brake'), act(flip)];
    else if (this.anim === 'run' || this.anim === 'chase_spark') turn = [step('skid'), act(flip)];
    else turn = [step('look_back'), act(flip)];
    if (left > 1 || s.until) {
      turn.push(step(this.anim, { dur: s.until ? null : left, until: s.until, motion: s.motion, data: { ...s.data } }));
    }
    this.queue.unshift(...turn);
  }

  _m_seek(dt, b) {
    const tx = this.step.data.target();
    if (tx === null || tx === undefined) { this.forced = true; return; }
    const want = tx >= this.x ? 1 : -1;
    if (Math.abs(tx - this.x) <= this.step.data.stop * this.px) { this.forced = true; return; }
    if (want !== this.facing) this.facing = want;
    const room = this._room(b);
    if (room <= 0.5) { this.forced = true; return; }
    this.accel = Math.min(1, this.accel + dt * C.ACCEL);
    const speed = (C.TRAVEL[this.anim] || C.TRAVEL.walk) * this.px * this.accel;
    this.x += this.facing * Math.min(speed * dt, Math.abs(tx - this.x), Math.max(room, 0));
  }

  _m_flyTo(dt, b) {
    const d = this.step.data;
    if (!this.surfaces.some((s) => s.id === d.id)) { this.forced = true; return; }   // window went away
    const dx = d.tx - this.x, dy = d.ty - this.y, dist = Math.hypot(dx, dy);
    if (Math.abs(dx) > 1) this.facing = dx > 0 ? 1 : -1;
    const v = C.TRAVEL.fly * this.px * dt;
    if (dist <= v + 0.5) { this.x = d.tx; this.y = d.ty; this.forced = true; return; }
    this.x += (dx / dist) * v; this.y += (dy / dist) * v;
  }

  _m_storm(dt) {
    const d = this.step.data;
    if (d.held < 1.5 && this.stormReady && !this.stormReady()) { d.held += dt; this.stepT = 0; }   // the overlay is still opening
    d.x0 ??= this.x;
    const o = Storm.offset(d.storm.i, d.storm.kind, this.stepT);
    this.x = d.x0 + this.facing * o.forward * this.px; this.lift = o.up * this.px;               // _clamp keeps him on his surface
  }
  _m_fly(dt, b) {
    const target = b.floor - this.step.data.alt * this.px;
    if (this.y > target) this.y = Math.max(target, this.y - C.FLY_RISE * this.px * dt);
    this._m_travel(dt, b);
  }
  _m_glide(dt, b) {
    const target = b.floor - C.DESCEND_FROM * this.px;
    this.y = Math.min(target, this.y + C.FLY_RISE * 0.6 * this.px * dt);
    this._m_travel(dt, b);
    if (this.y >= target - 0.5) this.forced = true;
  }
  _m_dive(dt, b) {
    const target = b.floor - C.DESCEND_FROM * this.px;
    this.y = Math.min(target, this.y + C.DIVE_FALL * this.px * dt);
    this._m_travel(dt, b);
    if (this.y >= target - 0.5) this.forced = true;
  }
  /** Reach the floor exactly as the descend strip finishes. */
  _m_descend(dt, b) {
    const left = Math.max((8 - this.ticks) / this.clips[this.anim].fps - this.frameT, 1e-3);
    this.y += (b.floor - this.y) * Math.min(1, dt / left);
    if (this.cycleDone) this.y = b.floor;
  }
  _m_climbDown(dt, b) {
    this.y += C.CLIMB_RATE * 1.4 * this.px * dt;
    if (this.y >= b.floor) { this.y = b.floor; this.forced = true; }
  }
  _m_climb(dt, b) {
    this.y -= C.CLIMB_RATE * this.px * dt;
    if (b.floor - this.y >= this.step.data.alt * this.px || this.y <= b.top) this.forced = true;
  }

  _physicsFall(dt, b) {
    this.vy += C.GRAVITY * this.px * dt;
    this.x += this.vx * dt; this.y += this.vy * dt;
    this.fallTop = Math.min(this.fallTop, this.y);
    if (this.x < b.left || this.x > b.right) { this.x = Math.min(Math.max(this.x, b.left), b.right); this.vx = -this.vx * 0.4; }
    if (this.y < b.top) { this.y = b.top; this.vy = 0; }
    if (this.y < b.floor) return;
    this.y = b.floor;
    if (this.bouncesLeft > 0 && this.vy > 60 * this.px) {       // bounce once: a small hop
      this.bouncesLeft -= 1;
      this.vy = -Math.min(this.vy * C.BOUNCE_DAMP, C.BOUNCE_MAX_V * this.px);
      this.vx *= 0.5;
      this._interrupt([step('bounce'), step('fall', { until: true })]);
      return;
    }
    const height = (b.floor - this.fallTop) / this.px;
    this.mode = 'ground'; this.vx = this.vy = 0;
    const after = [step(height > C.DIZZY_FALL ? 'dizzy' : 'land')];
    this.needRest = true;
    if (this.anim === 'bounce' && !this.cycleDone) this.queue = after;   // let bounce finish
    else this._interrupt(after);
  }

  _clamp(b) {
    this.x = Math.min(Math.max(this.x, b.left), b.right);
    this.y = this.mode === 'ground' ? b.floor : Math.min(Math.max(this.y, b.top), b.floor);
  }
}

function flip(b) { b.facing = -b.facing; }
function airborne(b) { b.mode = 'air'; }
function grounded(b) { b.mode = 'ground'; b.vx = b.vy = 0; b.y = b.bounds.floor; }
function dropOff(b) {
  b.surfaceId = null;
  b.mode = 'fall'; b.vx = b.facing * 30 * b.px; b.vy = -60 * b.px; b.bouncesLeft = 1; b.fallTop = b.y;
  b.queue.unshift(step('fall', { until: true }));
}
function letGo(b) {
  b.mode = 'fall'; b.vx = -b.facing * 40 * b.px; b.vy = 0; b.bouncesLeft = 1; b.fallTop = b.y;
  b.queue.unshift(step('fall', { until: true }));
}

module.exports = { Brain, step, mulberry32 };
