'use strict';
// Tunables. Distances are art pixels of the 160x160 sheet (scaled at runtime); times are seconds.

module.exports = {
  FRAME: 160,
  FRAMES_PER_CLIP: 8,
  SHEET: 3840,
  ANCHOR: [80, 133],
  ACTIONS: 72,

  DEFAULT_ZOOM: 1.75,          // device pixels per art pixel (whole numbers are the crispest)
  ZOOMS: [1, 1.5, 1.75, 2, 3, 4],
  SPEEDS: [0.5, 0.75, 1, 1.5, 2],
  TICK_MS: 33,                 // movement uses real elapsed time; this is just the cadence
  MAX_DT: 0.1,

  // Preferences picked from a list; the first is the default.
  CHOICES: { aura: ['dynamic', 'off', 'subtle', 'cinematic'], auraRate: ['normal', 'rare', 'frequent'], cosmetic: ['loop', 'dynamic', 'off'],
    effects: ['balanced', 'off', 'low', 'ultra'], flash: ['reduced', 'off', 'full'] },

  // Natural aura triggers: an action starting -> the event AuraDirector listens for (turns and pauses are seen in companion.js).
  AURA_EDGES: { sneeze: 'hiccup', run: 'sprint', fly: 'downstroke', land: 'land', happy: 'finFlick', shake: 'finFlick', wing_display: 'unfold', stretch: 'unfold' },

  // Horizontal travel per action, art px/s, matched to each strip's stride.
  TRAVEL: { walk: 24, sneak: 12, prance: 34, run: 72, chase_spark: 50, hop: 30, jump: 26, skid: 0,
            fly: 70, glide: 48, swoop: 95, dive: 30 },
  ACCEL: 2.5,                  // seconds-ish to reach full stride: gentle start
  CLIMB_RATE: 30,
  FLY_RISE: 55,
  DIVE_FALL: 170,
  FLY_ALTITUDE: [70, 170],
  DESCEND_FROM: 26,
  EDGE_SLOW_ZONE: 40,
  EDGE_MIN_FACTOR: 0.3,
  SIDE_MARGIN: 44,             // fallback half-width until the renderer reports the real one

  GRAVITY: 900,
  BOUNCE_DAMP: 0.28,
  BOUNCE_MAX_V: 150,
  DIZZY_FALL: 160,
  THROW_MAX: 700,

  REST: [3.5, 9],
  REST_REDUCED: [8, 18],
  SLEEP_TIME: [25, 70],
  NOTICE_RADIUS: 90,
  NOTICE_COOLDOWN: [25, 60],
  HOLD_TO_DRAG_MS: 220,
  DRAG_START_PX: 6,

  // behaviour: [weight, cooldown]
  BEHAVIOURS: {
    blink: [10, 2], sniff: [4, 10], look_around: [5, 8], stretch: [2, 40], shake: [1, 60],
    sit_rest: [2, 45], wander: [7, 5], run: [1.5, 30], sneak: [1.2, 40], prance: [1.2, 40],
    hop: [2, 15], fly: [1.6, 60], sleep: [0.7, 300], mood: [2.5, 20], storm: [1.2, 45],
    play: [1, 60], edge: [0.8, 90],
    perch: [1.4, 80], hopdown: [2.5, 25], follow: [3, 25], social: [3, 35],
    peek: [1.2, 240],            // Lanternwatch edge peeks (only when turned on and an edge is free; smaller with reduced motion)
  },
  MOTION_BEHAVIOURS: ['wander', 'run', 'sneak', 'prance', 'hop', 'fly', 'edge', 'shake', 'storm', 'play', 'perch', 'hopdown', 'follow', 'social'],
  STILL_BEHAVIOURS: ['blink', 'sniff', 'look_around', 'stretch', 'sit_rest', 'mood'], // focus timer

  // Form personality: weight multipliers by form name (from Wardrobe.json).
  PERSONALITY: {
    Dash: { run: 2, play: 1.5 },
    Striker: { fly: 2.2, run: 1.5 },
    Bastion: { wander: 0.5, sit_rest: 2, mood: 1.5 },
    Ronin: { run: 3, play: 2, prance: 1.5 },
    Nox: { sleep: 1.5, sneak: 2 },          // plus much sleepier at night, see brain
    Tide: { play: 1.8, mood: 1.3 },
    Zenith: { storm: 2.5, fly: 1.5 },
  },

  // Voluntary care only. [xp, cooldown seconds]. Absence never costs anything.
  XP: { pet: [2, 10], feed: [15, 300], drink: [10, 300], play: [12, 180], read: [8, 180],
        music: [8, 180], charge: [6, 180], lightning_breath: [6, 180], game: [12, 120], fetch: [5, 45],
        wish: [20, 0], trick: [4, 30], snack: [3, 60], dance: [4, 120], treasure: [5, 60] },
  // Mood 0..100: affects which idles he picks, never XP. Drifts back toward neutral.
  MOOD: { start: 60, neutral: 50, driftPerMin: 0.2, pet: 4, care: 6, game: 8, followAt: 70, glumBelow: 35 },
  PERCH_EDGE: 12,              // art px he may stand from a window's corner
  SURFACE_MIN_WIDTH: 120,      // DIP: narrower window tops aren't worth landing on
  SURFACE_HEADROOM: 110,       // DIP below the work-area top needed to stand on a window
  AWAY_SECONDS: 300,           // system idle this long: he naps until you're back
  WISH_EVERY: [6 * 60, 15 * 60],   // seconds between wishes while he's awake and you're here
  WISH_LASTS: 4 * 60,              // unanswered wishes simply fade: no penalty
  MUSIC_PEAK: 0.03,                // output level that counts as "something is playing"
  DANCE_COOLDOWN: 75,
  TRICK_PRACTICE: 3,               // attempts before a trick is learned
  TRICK_MASTER: 15,                // uses before he adds a flourish
  CLICK_GAP_MS: 350,               // clicks closer than this count as one gesture
  FOCUS_MINUTES: 25,
  BREAK_MINUTES: 50,
};
