# Volt Studio: complete overview (for sharing with another AI)

## 1. What it is
Volt Studio is a **Windows 10/11 desktop pet**: a small pixel-art baby dragon called **Volt** that lives on top of the desktop. He walks along the taskbar, climbs and stands on open windows, sleeps, plays and reacts to the user. He levels up and **evolves through 8 forms**, and can be dressed with **48 outfit pieces in 6 slots plus 8 colour dyes**. It runs fully offline: no accounts, no cloud and no network requests.

- **Location:** this repository (run from source with `npm start`, or install with the NSIS installer)
- **Tech:** Electron 45 (Node.js + Chromium) and plain JavaScript. There is no framework or bundler.
- **Install:**
  - Developers run `run_volt.bat` / `npm start`.
  - Users run the NSIS installer `dist\installer\Volt-Setup-1.0.0.exe` (about 119 MB). It's per-user, not code-signed, and adds Start-menu and desktop shortcuts.
- **Save file:** `%APPDATA%\volt-studio-pet\volt-save.json`.
  - JSON with a version field (currently 2) and atomic writes.
  - Keeps a `.bak` backup and falls back to it if the save is corrupt.
- **Tray icon:** always present. Use it to recover Volt if he's hidden, click-through or off-screen.

## 2. Design rules it was built under (any new feature must follow these)
- **Security:**
  - Sandboxed renderer and context isolation, with a strict Content Security Policy.
  - No remote assets. Navigation, popups and permission requests are denied.
- **User files:**
  - User files are never run as code.
  - Look JSON files and file paths are validated.
  - Files dropped on him are never opened or read.
- **XP:**
  - XP comes only from voluntary care and play, with cooldowns per action.
  - **Being away never punishes the user**: no hunger death, no decay, no lost streaks.
- **Opt-in only:**
  - Reminders are opt-in, and so is Start with Windows.
  - No admin rights are needed.
- **Privacy:**
  - Nothing the user types is logged. The only exception is two global hotkeys (registered, not a keylogger).
  - Only window *positions* are read; windows are never moved or hooked.
  - Only the overall speaker *volume level* is read, never the audio itself.
- **No fake art:** missing evolution sprites or wardrobe overlays must never be invented. All art comes from the original kit's engine.

## 3. How the art works (important for anyone making assets)
- **Engine:**
  - Every frame is drawn live, in code, by `assets/engine/VoltEngine.js`.
  - It is called as `render(form, gear[6], dye, actionIndex, frame)` and returns a **160×160 RGBA** pixel frame.
  - There are no pre-made outfit sprite sheets. Outfits are composited in code.
- **Atlas (`assets/Atlas.json`, version 2):**
  - 160×160 cells, **8 frames per action**, 72 actions, laid out on a 3840×3840 grid.
  - **Anchor (feet) at pixel (80,133)**. Sprites face **right** and are mirrored for left.
- **Display size:** whole art pixels scaled with nearest-neighbour (no smoothing).
  - Sizes: 1, 1.5, **1.75 (default; the user's choice)**, 2, 3 and 4×.
  - Whole numbers look crispest.
- **Signature sheets:** `assets/signature/*.png`, one per form. They're reference renders used by the tests.
- **Style:** chunky retro pixel art with a limited palette.

### The 72 actions (animation strips)
idle, blink, look_up, look_back, sniff, stretch, shake, yawn, walk, run, sneak, prance, hop, jump, land, skid, takeoff, fly, hover, glide, dive, swoop, air_brake, descend, sit_down, sit, stand_up, lie_down, sleep, dream, nightmare, wake_up, pet, happy, purr, love, shy, sad, angry, startled, curious, confused, dizzy, bored, laugh, cry, annoyed, proud, picked_up, drag, fall, bounce, wall_climb, ledge_peek, reach, paw_tap, eat, drink, beg, play_ball, chase_spark, treasure, read, music, charge, lightning_breath, fire_puff, sneeze, roar, wing_display, sparkle, celebrate.

There is **no dedicated "dance" or "spin" strip**. Dancing uses `music`, and tricks are combinations of existing strips.

## 4. The 8 forms (evolution line)
| Form | Stage | Unlocks at level | Ability | Description |
|---|---|---|---|---|
| Volt | Infant | 1 | The first spark | Curious little dragon who falls asleep on the taskbar |
| Dash | Juvenile | 5 | Static sprint | Cobalt runner with a split crest, loves running |
| Striker | Teen | 12 | Overdrive | Aerial acrobat with swept horns, flies more, races the cursor |
| Bastion | Adult | 20 | Thunder guard | Basalt guardian with ram horns, stays planted during focus time |
| Ronin | Adult | 20 | Scarlet flash | Wandering duelist, scarlet horns, silver mane, loves running |
| Nox | Adult | 20 | Moonwalk | Midnight dragon with torn nebula wings, wisps after dark, sleepy at night |
| Tide | Adult | 20 | Tidal pulse | Reef dragon with coral antlers, collects pearls, nudges breaks (opt-in) |
| Zenith | Legend | 35 | Solar eclipse | Six-winged dragon, reachable from every path, shows off wings on level-up |

- At level 20 the user picks among the four adults. Every unlocked form stays selectable.
- "Sandbox" mode unlocks everything.
- Changing form plays an **evolution moment**: a white glow, then a particle burst into the new form.

## 5. Wardrobe
- **Six slots:** Head, Face, Neck, Armor, Back and Aura. Each slot has "Bare" plus 8 items.
  - **Head:** Solar halo, Moon arc, Royal crown, Songkok, Witch hat, Street cap, Sprout, Party hat
  - **Face:** Pulse visor, Shades, Monocle, Blush, Eye patch, Bandage, Star lens, Headset
  - **Neck:** Red scarf, Pearls, Moon chain, War cord, Sun pendant, Bell, Bow tie, Fur collar
  - **Armor:** Citadel, Night racer, Jade scale, Shogun, Seraph, Street jacket, Ranger, Frostguard
  - **Back:** Katana, Satchel, Twin pennants, Rose cape, Rocket pack, Frost lance, Banner, Sun shield
  - **Aura:** Speed, Storm, Embers, Wisps, Bubbles, Sunlight, Hearts, Snow
- **Dyes:** Original, Ruby, Gold, Jade, Glacier, Violet, Rose, Silver.
- **Looks:**
  - Saved as JSON: `{"version":2,"form":3,"gear":[4,0,0,3,0,0],"dye":0}`.
  - Presets: Arctic, Courier, Festival, Raya, Regent, Scholar, Supernova, Warlord.
- **Unlocks:**
  - Pieces unlock through levels and through days of care. Days add up, and missed days cost nothing.
  - Each form can always wear its signature pieces.
  - **Keepsakes:** each adult earns one after 1500 XP of care in that form. Bastion earns the Sun shield, Ronin the Red scarf, Nox the Moon chain and Tide the Pearls. After that, any form can wear it.
- **Wardrobe window features:**
  - Form picker and slot pickers, with "Preview all", Shuffle, Signature, Clear, Load look and Save look.
  - Action previewer.
  - Volt/Friend switch, to dress either dragon.
  - **Photo mode:** freeze any frame and export a transparent PNG or a looping GIF at 1–8×.
  - "Undo today's outfit".
- **Daily outfit** (optional): a new random outfit each day, picked only from pieces he can wear.

## 6. Interacting with him
| Input | Result |
|---|---|
| Single click | Pet him (+XP, mood up). Pet him too much and he gets annoyed, then angry |
| Double-click | Asks for a trick he knows (or he jumps if he knows none) |
| Triple-click | Practises the next trick |
| Hold / drag | Picks him up. Release him and he falls with gravity and bounces |
| Right-click | Main menu |
| Drag a file onto him | He munches it (the file is untouched) |
| Ctrl+Alt+V | Calls him (and the friend) to the mouse cursor, even from another monitor |
| Ctrl+Alt+H | Hides or shows him |

- Transparent pixels are click-through, so the desktop and taskbar stay usable.
- A double-click waits about 0.35 s before acting, to tell it apart from a triple-click.

**Right-click menu:**
- His name and current wish appear in the header.
- **Care:** Feed, Drink, Play, Read, Music, Charge and Lightning breath (earn XP).
- **Games:** Catch the sparks, Throw the ball.
- **Friend:** add a second dragon.
- **Journal…**, Wardrobe, Form.
- **Fun toggles:** Walk on windows, Sound effects, Daily outfit, Dance when music plays, Seasonal effects, Hotkeys, Download celebrations.
- **Settings:** Size, Speed, Pause, Reduced motion, Always on top, Click-through.
- **Timers:** Focus timer, Break reminders (opt-in), Start with Windows (opt-in).
- **Other:** Sandbox, Developer: actions (play any of the 72), Developer: effects (preview snow, fireworks, countdown, evolution glow, wish), Hide, Reset position, Quit.

## 7. Behaviour and life features
- **Autonomous brain:** he idles, walks, runs, sneaks, flies, sits, naps and explores, driven by a weighted step queue plus physics.
  - Personality multipliers per form change how often he does each thing.
- **Walks on windows:**
  - He flies up and lands on top of open windows, and rides along when a window is moved.
  - He falls when it's minimized or closed, and peeks over edges and hops down.
- **Wall climbing:** at the screen edge he sometimes climbs up, then either lets go or clings and climbs back down.
- **Multiple monitors:** he walks across to a neighbouring screen, and hops down if its taskbar is lower.
- **Mood:**
  - Petting and care cheer him up. In a great mood he trots after the cursor; when glum he mopes and begs.
  - Mood drifts back to neutral and never affects XP.
- **Day and night:** he greets the user in the morning and gets sleepier at night. Nox's wisps come out after dark.
- **Reacts to the PC:**
  - He naps after 5 minutes idle or when the screen is locked, and greets the user on return.
  - He charges up when the charger is plugged in.
  - He hides behind fullscreen apps.
  - Optionally, he celebrates finished downloads.
- **Thought bubbles:** small pixel icons above his head: heart, snack, drink, ball, spark, music note, book, ?, star and gift.
- **Wishes:**
  - Every 6–15 minutes he wishes for something: a snack, a drink, the ball, a game, pets, music or a story.
  - Granting it within 4 minutes gives bonus XP. Ignoring it does nothing bad.
- **Tricks:** Spin, Bow, Play dead, Big roar and Sparkle show.
  - He's clumsy for the first 2 practices (ending dizzy, confused or with a sneeze) and learns the trick on the 3rd.
  - After 15 uses he adds a flourish.
- **Dancing:** when speakers have been playing for about 3 seconds, he bops along. Only the system output peak level is read.
- **Games:**
  - *Catch the sparks*: a 20-second round. Click falling sparks; he eats the ones the user misses.
  - *Throw the ball*: drag and throw it; he fetches it and kicks it back.
- **Friend dragon:** a second dragon in any unlocked form. The two play, chase each other and nap together.
- **Treasure:** Tide always digs up trinkets, and other forms sometimes do. There are 16 trinkets, from Sea glass to Golden scale.
- **Sound effects** (optional): tiny chirps and boings synthesized in code, with no audio files.
- **Seasonal effects:**
  - Snow from 10 December to 10 January, falling across the desktop and piling up on window tops and the taskbar.
  - A New Year countdown with fireworks.
  - A yearly **hatch day** (the anniversary of first adoption) with fireworks.
  - Effects are drawn in a separate transparent, click-through overlay window.
- **Focus timer and break reminders:** opt-in.

## 7b. Lanternwatch + Cataclysm (optional expansion, off by default)

Edge peeks from screen, taskbar and window edges. Living scale colour, which never touches outfits or the saved dye. A click-through pocket realm on the taskbar. Optional lantern-defence battles: a calm, click-through strip on the desktop, or the full Cataclysm presentation in a focused "theatre" window. There are four realms, bosses and guardians, plus Prism Ward, Chain Arc, Beacon and eight per-form limit breaks. Purely cosmetic: no XP, no loss, no daily obligation. Code is in `src/lanternwatch/`; the full guide is in README.md.

## 8. Journal window (right-click ▸ Journal…)
- **Names:** name Volt and the friend (up to 20 characters).
- **Stickers (27):** First pat, Belly-rub expert, Good fetch, Ball dragon, Spark catcher, Lightning reflexes, Window walker, Rooftop regular, Wall crawler, Wish granted, Genie, First dance, Disco dragon, Paper snack, Shredder, Clever dragon, Show-off, Finders keepers, Collector, A night with Nox, Best friends, Growing up, One week together, One month together, First snow, Happy New Year, Hatch day.
- **Diary:** one auto-written entry per day, based on what actually happened. The last 60 days are kept.
- **Treasure shelf:** the 16 trinkets.
- **Tricks:** progress on each trick.

## 9. Code layout (`src/`)
- **App and windows:**
  - `main.js`: main process. Windows, menus, tray, IPC, XP and care, wishes, seasons, hotkeys and the journal.
  - `companion.js`: one pet window (position, clicks, screen bounds, monitors).
  - `pet.html` / `pet.js` / `preload.js`: the pet renderer (canvas drawing, bubbles, evolution effect, file drop).
- **Behaviour:**
  - `brain.js`: behaviour AI (steps, physics, tricks, dancing, climbing).
  - `world.js`: geometry for desktop, windows and monitors.
  - `winapi.js`: read-only Win32 calls through koffi (window rectangles, foreground window, speaker peak level).
- **Data:**
  - `progress.js`: save format, levels, XP, stickers, diary, tricks, treasures and names.
  - `config.js`: all tunables (speeds, cooldowns, XP values, timings).
  - `assets.js`: loads and validates the engine, atlas and wardrobe files.
- **Other windows:**
  - `wardrobe.*`: wardrobe window. `journal.*`: journal window.
  - `toy*` and `toys.js`: ball and spark game windows.
  - `fx.*`: seasonal effects overlay.
- **Other:**
  - `gif.js`: GIF encoder for photo mode.
  - `smoke.js`: automated end-to-end test of the real app.
- **Tests:**
  - `npm test`: 50 unit tests (engine, behaviour, progress and save, world).
  - `npm run smoke`: 59 live checks.
- **Build:** `npm run dist` builds the installer with electron-builder.

## 10. Already considered and dropped
- A **phone companion** (it would need a cloud service, against the local-only rule).
- A **battery saver** mode (the user declined it).
