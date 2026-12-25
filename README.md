# Volt Studio: a dragon desktop companion for Windows

![Volt and his friend on a real Windows 11 desktop, with the Lanternwatch pocket realm on the taskbar](docs/images/desktop-real.png)

*A real screen capture of the app running on Windows 11. A plain backdrop stands in for the wallpaper, and the taskbar icons are blurred. Volt walks along the taskbar while his friend flies overhead. The little city on the right is the Lanternwatch pocket realm, and the snow is December's seasonal effect.*

Volt is a small pixel-art dragon who lives on your Windows desktop. He walks along the taskbar, climbs onto your windows, naps when you're away and celebrates when you come back. You can feed him, play with him, dress him, teach him tricks and watch him evolve through eight forms.

**Lanternwatch** is an optional expansion, off by default. With it on, Volt peeks in from screen edges, his scales shift colour, and a tiny realm sits on your taskbar. Now and then, monsters attack the lantern he guards. The **Cataclysm** update brings the full battle renderer: four bosses, four guardian allies, a Prism Ward counter, Chain Arc, the Beacon squad and eight different limit breaks, one per form.

**The Living Legend** is a new playable adventure that opens in its own window. It brings 12 three-phase bosses, a sanctuary to explore, a story with three endings, an outfit studio and desktop stunts for the real pet.

Everything runs locally. There are no accounts, no cloud and no network requests, and the app never logs what you type.

---

## Contents

1. [Screenshots](#screenshots)
2. [Install](#install)
3. [Run from source](#run-from-source)
4. [Living with Volt](#living-with-volt)
5. [Lanternwatch and Cataclysm](#lanternwatch-and-cataclysm)
6. [The Living Legend](#the-living-legend)
7. [Settings, privacy and safety](#settings-privacy-and-safety)
8. [Your save and how to roll back](#your-save-and-how-to-roll-back)
9. [Build the installer](#build-the-installer)
10. [Tests](#tests)
11. [How it works](#how-it-works)
12. [Project layout](#project-layout)
13. [Art pipeline](#art-pipeline)
14. [Troubleshooting](#troubleshooting)

---

## Screenshots

Every image here is a capture of the real app. The smoke test produces them (see [Tests](#tests)).

### On your desktop

Volt lives directly on your desktop, above the taskbar. Everything below is transparent and click-through, so your desktop keeps working underneath him.

**A lantern battle on the taskbar.** Volt guards while his friend fires Chain Arc at Vector Talon. The strip is click-through and never takes focus.

![A desktop battle on the taskbar](docs/images/desktop-battle-real.png)

**Winter.** Snow falls from 10 December to 10 January and settles on the taskbar. Turn it off with Fun ▸ Seasonal effects.

![Snow on the desktop](docs/images/desktop-snow-real.png)

**Close-ups.** Thought bubbles, living colour, an edge peek, the pocket realm and the battle strip:

![Desktop features](docs/images/desktop.png)

### In the windows

![Volt's Thunderheart limit break in the Lanternwatch theatre](docs/images/banner-thunderheart.png)

**The Lanternwatch theatre at home.** This is the full scene at a whole-number scale. The dragon wears the outfit and colour he has on the desktop.

![Theatre at home](docs/images/theatre-home.png)

**Limit breaks.** Each form has its own finisher.

![Four limit breaks](docs/images/finishers.png)

**Powers.** From left to right and top to bottom: Prism Ward with Pip's drones, Chain Arc's triple strike, the Beacon squad, and Tide's Tsunami.

![Powers](docs/images/powers.png)

**A battle in the theatre**, with the Prism Ward catching Vector Talon's rail burst:

![Theatre battle](docs/images/theatre-battle.png)

**The Living Legend.** The adventure window wears whatever look the desktop dragon has on.

![The Living Legend home screen](docs/images/legend-home.png)

**Wardrobe and journal**

| Wardrobe | Journal |
|---|---|
| ![Wardrobe](docs/images/wardrobe.png) | ![Journal](docs/images/journal.png) |

---

## Install

### Option A: the installer (no Node.js needed)

1. Download `Volt-Setup-1.2.1.exe` from the repository's **Releases** page, or build it yourself (see [Build the installer](#build-the-installer)).
2. Run it. The installer isn't code-signed, so Windows SmartScreen shows **"Windows protected your PC"**. Choose **More info ▸ Run anyway**.
3. Pick an install folder. The installer adds Start menu and desktop shortcuts named **Volt**.
4. Volt appears above your taskbar. His icon is in the tray, next to the clock.

### Option B: run from source

See the next section.

**Requirements:** Windows 10 or 11 (x64). Running from source also needs Node.js 20 or newer.

---

## Run from source

```bat
git clone <this repository>
cd Volt_Studio_Pet
npm install
npm start
```

Or double-click **`run_volt.bat`**. The first time, it runs `npm install`, which takes about a minute. After that, Volt starts straight away.

`assets/` must contain `engine/VoltEngine.js`, `Atlas.json` (version 2) and `Wardrobe.json`. If one of them is missing or invalid, Volt shows an error that names the file.

---

## Living with Volt

### Touch and menus

| You do | Volt does |
|---|---|
| **Click** | You pet him (+2 XP). Pet him too often and he gets annoyed, then grumpy. |
| **Double-click** | He jumps, or performs a trick he has learned. |
| **Triple-click** | He practises the next trick: Spin, Bow, Play dead, Big roar or Sparkle show. He's clumsy on the first two tries and learns it on the third. |
| **Hold and drag** | You pick him up. Let go and he falls, bounces once and lands. |
| **Right-click** | Opens his menu: Care, Games, Wardrobe, Journal, Form, Friend, The Living Legend, Lanternwatch, Settings and Developer. It's grouped to fit even a 1024×576 screen. Windows draws this menu, so its text size follows Windows' own text-size setting. |
| **Tray icon** | Show Volt, the settings, Reset position and Quit. If he's hidden, click-through or off-screen, this always brings him back. |
| **Drop a file on him** | He munches it. The file is never opened, read, moved or changed. |
| **Ctrl+Alt+V** | Calls him, and his friend, to your mouse pointer. |
| **Ctrl+Alt+H** | Hides him or shows him again. |

Only these two hotkeys are registered. Nothing else you type is seen.

### Care, levels and evolution

- **Care actions** in the right-click menu earn XP: Feed, Drink, Play, Read, Music, Charge and Lightning breath. Each has a cooldown.
- **XP comes only from care and play.** Time away never costs anything, and nothing decays.
- **Forms unlock by level.** Volt is available from level 1, Dash at 5 and Striker at 12. At 20 you choose Bastion, Ronin, Nox or Tide. Zenith unlocks at 35. Every form you've unlocked stays selectable.
- **Personalities.** Dash and Ronin love running. Striker flies more. Bastion stays planted during the focus timer, and Nox gets sleepy at night. Tide nudges you about breaks, but only if you turn reminders on. Zenith shows off his wings.
- **The evolution moment.** When he changes form, he glows white and then bursts into the new form.

### The wardrobe

- **Six slots:** Head, Face, Neck, Armor, Back and Aura.
- **Dyes:** 8 options.
- **Remove** takes off one piece, and **Preview all** cycles through a slot.
- **Load look…** and **Save look…** use a JSON format. Volt validates every file and never runs it as code.
- **Signature**, **Clear**, **Shuffle** and **Undo today's outfit** are also there.
- **Unlocking pieces:**
  - Pieces unlock with level and with care days. Missed days cost nothing.
  - Each adult form earns a **keepsake** after 1,500 XP of care.
  - **Sandbox** unlocks everything for play.
- **Photo mode** freezes any frame. Save it as a transparent PNG or a looping GIF, at 1–8× size.

### Things he does on his own

- **Walks on windows.** He flies up and lands on top of your open windows, and rides along when you move them. He reads where windows are but never moves or hooks them.
- **Several monitors.** He walks across to the next screen.
- **Wall climbing.** He sometimes clings to the screen edge and climbs down.
- **Mood, day and night.** He greets you in the morning and gets sleepy at night.
- **Thought bubbles and wishes.** Grant a wish within 4 minutes for bonus XP. If you ignore one, it fades and costs nothing.
- **Reacts to your PC:**
  - He naps when you're away or the screen locks.
  - He charges up when you plug in.
  - He hides while a fullscreen app is in front.
  - He dances when music plays. Only the overall output level is read, never the audio itself.
- **Seasons.** In winter, snow piles up on window tops and the taskbar. There's also a New Year countdown with fireworks, and a yearly hatch day.

### Games, friend and journal

- **Games:**
  - **Thunderball**: five throws. Drag to aim and release, through the moving hoop to Volt. A clean hoop is 60, a catch 40 and a star 20.
  - **Storm Harvest**: 20 seconds of sparks. Quick catches build a chain, gold pulls in nearby sparks, and red mines break the chain.
  - **Rift Runner**: Volt runs across floating islands to a portal at 600 m. Jump, jump again in the air, or dive. You get three tries, a checkpoint every 100 m, and a rescue for every ten shards (one at a time).
  - **Skybreaker**: three 20-second waves of hoops, ramming drones and drones that shoot. Line up and hold fire: three hits break a drone for 100, and a clean hoop is 30. Red rings mark where danger will arrive. He can take two hits; the third ends the run. **Fire by itself** is an option on the start screen.
  - **Pebblewick Guardian**: a 45-second storm over the harbour. Shield the inn, pier and lighthouse as each warning turns blue (50 each), and rescue a stranded goose or boat in between (25). It is self-contained and never touches a Pebblewick town.
  - They open in their own window, where your current dragon plays. Mouse or keyboard works. **Pause**, Esc or switching to another app freezes the round, and **Stop** ends it at once. Your best scores are saved.
  - While a round is running, its **Stop** item also appears at the top of the right-click menu.
- **Friend:** a second dragon who plays, chases and naps with Volt. Dress either one in the wardrobe.
- **Journal:**
  - Name both dragons.
  - 27 stickers, with progress.
  - A diary written from what actually happened.
  - A treasure shelf.
  - Your trick progress.

---

## Lanternwatch and Cataclysm

Turn it on from right-click ▸ **Lanternwatch ▸ Turn Lanternwatch on**. **Turn Lanternwatch off now**, in the same menu and in the tray, stops everything instantly.

Lanternwatch never changes your XP, level, outfits, dye or unlocks. Winning keeps a souvenir. Losing only dims the lantern.

### At home

| Feature | What it is |
|---|---|
| **Edge peeks** | He sneaks off and peeks back in from a screen edge, the taskbar edge or a window ledge. There are eight signature moves. A seam between two monitors is a passage, not a peek. **Peek now** shows one immediately. Touching, dragging, Ctrl+Alt+V, Hide or Reset position bring him back at once. |
| **Living colour** | His scales drift through seven hues in a wave from tail to horns. Lock a hue, or return to Native. Outfits, eyes and outline are never recoloured. While it's on, the wardrobe preview shows the colour he really has, and says so. Untick **Preview with living colour** to see your dye alone. |
| **Pocket realm** | A small, click-through diorama on the taskbar, with weather and parallax. It shows one of four realms: KL Afterglow, Cloudbell Shrine, Mosslight Hollow or Cinderfall Keep. You can pin one. |

### Defending the lantern

- **Start a battle** from the menu: **Defend the lantern here**.
- **Surprise invasions** are a separate opt-in switch:
  - At most two a day.
  - Only while you're actively around.
  - Skipped rather than queued.
- **The desktop battle** is a calm, click-through strip along the taskbar.
  - Volt and his friend stand in it as themselves. There are no duplicate dragons.
  - It uses the simpler effects path: no camera shake, and no freeze frames on your desktop.
- **Auto counters** (on by default) guard, cast Chain Arc and Beacon once each, and fire the finisher when it's charged.
- **The four powers** are also in the right-click menu during a battle:

| Power | Timing (from the cast) | Effect |
|---|---|---|
| **1 · Prism Ward** | 1.65 s guard, 3.3 s cooldown | Blocks the boss's strike. The return blast lands 0.51 s later for 13 damage, or 22 in Cloudbell. |
| **2 · Chain Arc** | Strikes at 0.36, 0.50 and 0.64 s; 3.8 s cooldown | Hits for 3, 3 and 6, and clears scouts on first contact. |
| **3 · Beacon** | First contact at 0.65 s, then one every 0.47 s; 10 s cooldown | Pip, Kiko, Momo and Luma hit for 3, 5, 2 and 7. Momo repairs 15 lantern points. |
| **4 · Finisher** | Needs 100% charge. Holds the clock for 2.78 s and lands at 1.62 s | 44 damage. Each form has its own limit break. |

**Limit breaks by form:** Volt · Thunderheart, Dash · Flash Relay, Striker · Skybreaker, Bastion · Aegis Nova, Ronin · One Scarlet Cut, Nox · Nightfall, Tide · Tsunami and Zenith · Solar Verdict.

**Realms:**

| Realm | Guardian | Boss | Troops |
|---|---|---|---|
| KL Afterglow | Pip (gunner) | Vector Talon: three rail beams | Bitwings |
| Cloudbell Shrine | Kiko (duelist) | Lord Akagane: crimson draw | Oni masks |
| Mosslight Hollow | Momo (medic) | The Old Root: thorn crown | Briar mites |
| Cinderfall Keep | Luma (arcanist) | Vharos: black sun | Ash imps |

### The theatre

Open it from right-click ▸ **Lanternwatch ▸ Theatre…**. It's a normal window that shows the full Cataclysm presentation: camera moves, hit-stop freeze frames, 3D shield meshes and cut-ins.

- **At home**, keys **1–4** preview a move. Previews award nothing.
- **During an invasion**, keys **1–4** cast powers. **P** pauses. **Esc** returns home, and a second **Esc** closes the window.
- These keys work **only while the theatre is focused**. Your desktop pets wait, hidden, while it's open, and come back when you close or minimise it.
- **Battle sound** is opt-in. It plays only while Volt's own **Sound effects** setting is on.
- **Reduced motion** switches to the simpler effects: no camera kicks or freeze frames.

### What takes priority

Lanternwatch steps aside for anything else that's going on:
- pausing, fullscreen apps, locking the screen, sleep, and display changes;
- dragging, and the focus timer;
- games, fetch, wishes, the wardrobe, the journal and fireworks.

---

## The Living Legend

A full adventure in its own window. Open it from right-click (or the tray) ▸ **The Living Legend…**. It reads your desktop dragon's form, outfit and dye when it opens. It never changes the desktop pet's save, XP, outfits or unlocks.

| Section | What's there |
|---|---|
| **Home** | Lantern Haven. Pet, feed, play and dream. Volt builds a personality from eight traits and picks hobbies. Summon an invasion, or turn on surprise raids while Home is open. |
| **Sanctuary** | 12 stops. Mine shards in the Crystal Caverns, forge gear, grow a garden, cook regional recipes and send scouts through the gate. |
| **Ascension** | An outfit studio: 8 forms, 6 gear slots, 8 pigments and 14 effect variants, including Baju Melayu, silat, nasi lemak and Raya lanterns. Export a PNG, a 16-frame loop GIF, an 8-pose sprite strip, or a small "visitor" file to share your look. |
| **Calamities** | 12 three-phase bosses. Pick a form and a guardian, then fight in Auto or Manual. |
| **Guardians** | Friendships with Pip, Kiko, Momo and Luma, each with its own relay effect. |
| **The Shadow** | The story, in seven scenes. Each generation reaches one of three endings, and an heir keeps the collection. **Preview cinematic** shows the finale without rewards. |
| **World events, Playground, Sky sprint** | 12 encounters, 12 stunts and a jump game (Space or tap). |
| **Journal** | Titles, name, diary, trophies, portraits, ancestors, and **Back up / Restore adventure**. |

**Battle controls** (Manual mode):

| Key | Move |
|---|---|
| **1 · Arc** | Lands about 0.25 s after the press. Striking in the last 0.17 s before an enemy hit, with no ward up, causes a clash. |
| **2 · Ward** (or click the scene) | Guards up to 0.83 s before impact. The last 0.245 s is a perfect parry. |
| **3 · Fusion** | Costs 32 charge. Teams up with your guardian, with a bonus when the form and boss match (Conduct, Steam veil, Wildfire, Eclipse, Time fracture). |
| **4 · Limit** | Needs 100 charge. Low health can trigger one last stand. |

**P** pauses and **Esc** returns home. **Less motion** removes camera jolts and heavy effects. Sound is off until you turn it on. The last battle can be replayed, and replays never give rewards.

**Desktop stunts.** Right-click ▸ **Desktop stunts** makes the real pet perform one of twelve scenes on your desktop, from 3.6 to 12 seconds long, with their own props. Some routines use window tops or cross to a second monitor with the same scaling. Click him or choose **End stunt** to stop. Stunts don't run while he's paused, dragged, hidden or in focus mode, during fullscreen apps or Lanternwatch battles, or with Reduced motion on.

**Saves.** The adventure keeps its own save in a separate browser storage area (`volt.livinglegend.v1`), apart from `volt-save.json`. Use **Journal ▸ Back up adventure** to keep a copy.

**Play it in a browser.** `npm run legend:build` writes `Volt_Legend.html`, a single offline file with all the art inside. Open it in Chrome or Edge. The browser copy has its own save, so use Back up / Restore to move progress between it and the app.

More detail is in [LIVING_LEGEND.md](LIVING_LEGEND.md). The kit's original test notes are in [VERIFICATION.md](VERIFICATION.md).

> The Living Legend is included from version 1.2.0 onwards.

---

## Settings, privacy and safety

- **Everything is off until you turn it on:** reminders, Start with Windows, sound, Lanternwatch and surprise invasions.
- **No network.** Volt makes no network requests and has no accounts or telemetry.
- **No input logging.** He registers only the two hotkeys above. There are no global input hooks and no screen capture, and he never reads window titles or captures audio.
- **Sandboxed windows.** Every window runs sandboxed and context-isolated, with a strict Content Security Policy. Navigation, pop-ups and permission requests are all denied. Every message between windows is validated.
- **Files.** Dropped files are never opened. Look files are validated JSON and never run as code.
- **Click-through.** Overlays such as the pocket realm, the battle strip and the snow are click-through and never take focus.

---

## Your save and how to roll back

- **Save file:** `%APPDATA%\volt-studio-pet\volt-save.json`. The installed app and the source version share it.
- **Safe writes:** each write is atomic (write a temporary file, then rename it), and the file carries a version field.
- **Backup:** the previous save is kept as `volt-save.json.bak`. If the save is ever corrupt, Volt loads the backup. A corrupt file never overwrites a good backup.
- **Lanternwatch data** lives in its own `lanternwatch` section, with defaults. Older saves load fine.

**To roll back to a previous version of Volt:**
1. Quit Volt from the tray.
2. Reinstall the older installer, or check out the older source.
3. Your save keeps working, because older versions simply ignore the extra `lanternwatch` section.

**To restore the backup:** quit Volt, then copy `volt-save.json.bak` over `volt-save.json`.

---

## Build the installer

```bat
npm install
npm run dist:staging
```

This writes `dist-staging\Volt-Setup-1.2.1.exe`, an NSIS installer that doesn't need Node.js. `npm run dist` builds into `dist\installer\` instead.

`npm run package` builds a portable folder, `dist\Volt-win32-x64\Volt.exe`.

The installer contains only `src/`, `assets/` and `package.json`. Tests, art sources, documentation and dev tools stay out.

---

## Tests

```bat
npm test          :: unit tests (Node's built-in runner)
npm run smoke     :: starts the real app with a throwaway save folder and checks it end to end
test_volt.bat     :: both
```

**Unit tests** (`test/`):
- **Engine:** the sprite engine matches the atlas pixel for pixel. All 8 forms, 72 actions, 8 frames and every wardrobe item are checked.
- **Behaviour:** timing, drag, fall and bounce, edges, flights and personalities. A randomised 4-hour run stays in bounds.
- **Progress and saves:** levels, XP cooldowns, save, load, backup and tamper handling, and look validation.
- **The Living Legend** (`test/legend.test.js`): 12 bosses × 8 forms × 4 guardians in auto battles with exact replays, manual and auto attacks mixed, last stands and retreat, timed guard and clash, fusion reactions, progression, and save and visitor validation.
- **Lanternwatch and Cataclysm** (`test/lanternwatch.test.js`):
  - Every boss falls to auto-defence for all 8 forms, with and without a friend.
  - The kit's exact timings: ward, arc, beacon, finisher, pause and cooldowns.
  - Move previews land the right damage and award nothing.
  - Overlapping casts land each strike exactly once.
  - Hit-stop holds the clock, leaving mid-freeze leaves nothing behind, and reduced motion has no freeze frames.
  - Breaches are either blocked or cost exactly 5.
  - Retreat costs nothing.
  - **Parity:** step-for-step identity with the Cataclysm kit's own simulation, over more than 100,000 updates.
  - All 29 screening-room scenes play through the app's renderer, on both effect paths.
  - The desktop strip never draws a second dragon.
  - Peek geometry at fractional DPI, negative monitor origins, seams and vertical taskbars.
  - The colour mask never touches the outfit.
  - Old and invalid saves, a corrupt save versus the backup, and brain script mode.

**Smoke test** (`src/smoke.js`, 112 checks, all on a throwaway profile):
- Window flags, the click mask, drag, tray recovery, resizing, forms and the wardrobe.
- Lanternwatch peeks at all 8 edges stay inside the work area.
- The colour reaches the renderer while the save stays unchanged.
- The island is click-through.
- Desktop battles stage the real pets and restore them.
- A monitor change during a freeze frame ends the battle and restores Volt.
- The theatre keys work, and the theatre stays at a whole-number scale.
- Theatre frame pacing is printed.
- The instant off switch works, and nothing steals focus.
- Unticking Seasonal effects stops the snow at once, even while paused.
- Always on top is restored if Windows drops it.
- The menu fits a 576 px screen.
- All five games are played with real mouse and key events: throwing, catching, pausing, resizing, stopping, and one reward per completed round.
- A size change in the middle of a battle keeps the battle.
- The wardrobe shows the living colour and fits the screen.
- The Living Legend:
  - Both menus have its entries.
  - The window is sandboxed, in its own session, and imports the desktop look.
  - Opening it never writes to the pet's save.
  - A desktop stunt starts, and End stunt puts Volt back.

Set `VOLT_CAPTURE=<folder>` before the smoke test to save the window screenshots used in this README. `VOLT_SHOWCASE=<folder>` instead stages Volt on the real desktop over a plain backdrop, using a throwaway profile, and saves the full-screen desktop captures.

---

## How it works

- **Electron 45.** The main process owns time, input, saving and window placement. One timer advances everything, and long gaps (after sleep, say) are capped, never replayed.
- **Pet windows** are small, transparent and unfocusable, and use per-pixel hit testing. Clicks on transparent pixels pass through to whatever is underneath.
- **Sprites:**
  - The engine (`assets/engine/VoltEngine.js`) draws every frame from the atlas and the current outfit.
  - Cells are 160×160, with the foot anchor at (80, 133), and drawn with nearest-neighbour scaling.
  - The default size is 1.75×. Whole-number sizes are the crispest.
- **The brain** (`src/brain.js`) is a pure step queue of weighted behaviours. Lanternwatch adds a `script` mode: during a peek or a battle, the app poses him, and the brain only animates.
- **Lanternwatch:**
  - `src/lanternwatch/simulation.js` wraps `encounter.js`, Cataclysm's simulation with seeded randomness, and validates everything that crosses into it.
  - `render.js` draws home scenes.
  - `combat.js` (Cataclysm's battle renderer) draws battles: the full path in the theatre, the simpler path on the desktop strip.
  - Renderers only read snapshots. They never deal damage.

---

## Project layout

```
src/
  main.js            app wiring: windows, tray, menus, hotkeys, events, IPC
  brain.js           behaviour queue (pure)            companion.js   pet window + script poses
  pet.js / pet.html  sprite renderer (sandboxed)       progress.js    save, XP, unlocks
  fx.js / fx-render.js  click-through overlay: snow, fireworks, Lanternwatch layers
  wardrobe.*, journal.*                                smoke.js       end-to-end test
  arcade/              the games: rules.js (pure), host.js (window, rewards), arena.* (drawing, input)
  lanternwatch/
    adapter.js       the one owner of Lanternwatch timing, battles, theatre and menus
    simulation.js    validated wrapper            encounter.js   Cataclysm simulation (kit, seeded)
    combat.js        Cataclysm battle renderer    render.js      home scenes, island, routing
    peek.js          edge-peek geometry (pure)    palette.js     living-colour mask
    theatre.*        the focused theatre window   sound.js       synthesized battle sounds
  legend/
    lore.js          data, save validation, combat simulation, replay
    app.js, draw.js, light.js, gif.js, index.html   the adventure window
    ../stunts.js           desktop stunts: moves and props       preload.js   reads the desktop look only
assets/              engine, atlas, wardrobe, looks, lanternwatch and legend art
art-source/          original artwork (not shipped)
tools/               icon and art tools (not shipped)
test/                unit tests and fixtures (not shipped)
docs/images/         README screenshots
```

---

## Art pipeline

The Lanternwatch and Cataclysm artwork arrived as large, soft "pixel style" paintings. Scaled down at draw time, they shimmer. Two dev tools snap them to a true pixel grid once, ahead of time, so the app can draw every texel at a whole number of device pixels:

```bat
python -I tools/lanternwatch_art.py   :: realms -> 640x360 at 128 colours, rival rest poses
python -I tools/cataclysm_art.py      :: every boss pose and guardian at its exact drawn size,
                                      :: 64 colours, hard alpha, packed into combat.png
```

Both tools need Pillow and numpy. Their output is committed, so you only need them if you change the source art.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Volt is missing | Tray icon ▸ **Show Volt**, or **Reset position**. Ctrl+Alt+H toggles him. |
| Clicks don't reach him | Tray ▸ untick **Click-through**. |
| SmartScreen warning | The installer isn't signed. Choose **More info ▸ Run anyway**. |
| He looks slightly soft | Choose a whole-number size in **Size** (1×, 2×, 3× or 4×). |
| Lanternwatch is too busy | Turn off **Surprise invasions**, or use **Turn Lanternwatch off now**. |
| "Missing asset" error | Restore `assets/` from the repository. The message names the file. |
