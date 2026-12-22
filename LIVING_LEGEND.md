# Volt • The Living Legend

A playable expansion for hakimi-as/volt-studio-pet at 65da16dd86c9e4eb11c56911cb9ed91a1a8cccda. The existing Windows companion and Lanternwatch remain available. The new adventure runs in a dedicated window. The original companion also gains a Desktop stunts menu.

## First minute

1. Download Volt_Legend.html and open it in Chrome or Edge. Turn on sound for the adaptive synth score. Choose Less motion to reduce camera jolts and battle effects. P pauses. Esc returns home.
2. In Home, scroll down the right panel and select Summon an invasion. The boss and troops materialise on the bridge. The dragon defends automatically. Turn on Surprise raids to let this happen while Home is open and full motion is enabled. The first is due after about 70 seconds, then each return home schedules another in 70–145 seconds. Colour cycle blends the natural forms through eight dyes.
3. For a specific match, choose Calamities → Mordrake → Tide. Select Momo, then Start raid. Try Manual for timed combat. Change to Zenith and try The First Dragon with all four guardians in the fusion.
4. Open Ascension and preview Astral Divinity. Select a pose or Finisher, then change camera, palette, shot size and speed in the scrollable panel. Export a loop. A preview is free. Wearing a locked look requires its stated unlock.
5. Follow The Shadow through seven vignettes. Each generation gets one confirmed ending. Reach bond 16 for For My Human, or use Preview cinematic at any time. The preview reveals the finale and gives no progression reward.

## Combat controls

| Input | Timing and effect |
| --- | --- |
| 1 Arc | Land the blow about 0.25 s after the press. Contact in the final 0.17 s before a strike without an active ward causes a clash. |
| 2 Ward or press the battle scene | Guard up to 0.83 s before impact. The last 0.245 s gives a perfect parry. |
| 3 Fusion | Costs 32 charge. Momo heals. The Nameless can take a guardian until a successful guard. |
| 4 Limit | Requires 100 charge. The animation holds enemy attack progress. Low health can trigger a last stand once. |

Use different attacks for a chain. A relic, wearing a piece from a completed set and five friendship points with the active ally each add one point of attack. Equipment comes from the forge and boss rewards. The gold meter is charge. Use Auto for a showcase. Manual mode can lose. The most recent completed battle is recorded at 60 simulation steps per second with its original appearance and inputs. Replay is reward-free.

| Reaction on Fusion | Pairing | Bonus |
| --- | --- | --- |
| Conduct | Volt or Striker against Abyssia or Mordrake | 28 charge |
| Steam veil | Tide against Malakar, Mordrake or Sol Invictus | 17 health |
| Wildfire | Ronin against Orovar, The Hollow King or The Weaver | 18 extra damage |
| Eclipse | Nox or Zenith against Seraph Zero, Nytherion, The Nameless or The First Dragon | Clear threat |
| Time fracture | Dash or Bastion against Kronyx, Nytherion or Sol Invictus | Push the attack back 1.3 s |

## Life at the lantern

- Home builds a personality from eight traits. Its favourite pastime influences idle behaviour. Choose a hobby or leave Volt to pick one. Tap him to build bond.
- Sanctuary has 12 stops and a shared building collection. Mine at Crystal Caverns, spend three shards at the forge, plant for 15 seconds in the gardens, cook four regional recipes by changing place or send a scout through the gate for 30 seconds. Training and academy actions contribute to personality and the shadow scene.
- Ascension uses eight base forms, six gear slots, eight pigments and 14 effects-based variants. The 14 collectibles include Baju Melayu, silat, nasi lemak and Raya lanterns. Some relics override selected items. Presets store the look. The album stores appearance snapshots. The exported PNG stores a rendered frame. Loop GIF is 16 frames at 320 × 180. Export pose strip writes eight transparent 160 × 160 tiles for the selected base gear and dye. It omits camera effects, costumes added at runtime and scenery.
- Guardians tracks four friendships. Each helper has a relay effect. Bastion with Pip and Zenith with any ally have special team variants. World events has 12 selectable encounters and a first-visit reward. Playground demonstrates 12 stunts. Jump in Sky sprint with Space or by tapping the scene.
- Journal manages titles, a name, a bounded diary, trophies, portraits and ancestors. After the real finale, an heir keeps the collection and a trait while restarting the bond and shadow chapters. Back up the adventure first if you want to explore a different ending.

## Save and transfer

The portable file uses browser local storage. Moving the file, switching browsers or clearing site data can separate you from that save. On Journal choose Back up adventure and keep the JSON private. Use Restore adventure to transfer to the Electron edition or another copy. A confirmed restore replaces that Legend slot. Ascension visitor JSON is a separate, small cosmetic file intended for sharing. It excludes the diary. Files never connect to a server.

The Electron window uses its own persistent session partition and the key volt.livinglegend.v1. Its preload only reads the active companion appearance and motion preference. It does not grant desktop XP, change the main pet's gear or write to the original save. Restore and visitors accept bounded JSON, never executable mods.

## Source and testing

Use the complete source archive on its own or merge the smaller overlay into a matching repository. The overlay includes whole changed files. Review those changes against your checkout before copying. Its manifest records the source commit and SHA-256 digests. The original product version is unchanged. The existing README describes the base app and existing releases.

Using Node 24 on Windows, from the project root in PowerShell, close any running Volt instance before launching the disposable profile.

```powershell
npm ci
npm test
npm run legend:build
npm run smoke
$folder = Join-Path $env:TEMP ("Volt-Legend-" + [guid]::NewGuid())
npm start -- "--user-data=$folder"
```

The standalone builder can also run directly with Node without installing Electron. Run `node tools/build-legend.cjs path/to/Volt_Legend.html`. The portable bundle inlines the artwork and hashes the scripts and styles. Open that output for browser exports. A direct file link to the unbundled index can hit browser restrictions on reading separate PNGs.

Right-click the Windows pet or use the tray. Choose The Living Legend… for the new scene, or Desktop stunts to perform one on the real pet. Window-based routines depend on window walking and suitable surfaces. Monitor portals can use a second display with matching scaling. Other layouts use one screen. Tap Volt or use End stunt to cancel. Stunts last about six seconds. Focus mode, fullscreen hiding, active scripts and reduced motion may suppress the routine.

| Source | Purpose |
| --- | --- |
| assets/signature and assets/Atlas.json | Original transparent 3840 × 3840 sheets per form. 72 animation clips, eight frames per clip. Anchor (80,133). |
| assets/engine/VoltEngine.js and assets/Wardrobe.json | Original procedural art and clothing |
| assets/legend | New home scene, four scenery panels and 12 boss illustrations |
| src/legend/lore.js | Data, save validators, unlocks, combat simulation and replay |
| src/legend/draw.js, light.js and src/lanternwatch/combat.js | Character layers, projected effects, optional WebGL bloom and distortion, existing Cataclysm effect functions |
| src/legend/app.js, index.html, legend.css and gif.js | Controls, audio, progression, exports and browser loop |
| src/main.js, src/legend/preload.js, dance.js, props.js and src/fx* | Desktop bridge, menu, movement and click-through props |
| test/legend.test.js | Deterministic battles, replay, guest validation, unlocks, saves and route coverage |

## Scope and release checks

This is a playable development build. Five illustrated sets serve the 12 locations. The 12 three-phase bosses use layered artwork with movement, lighting, attack choreography and effects. Transformations reuse the original dragon anatomy. The perspective effects are 2.5D, with optional WebGL postprocessing. The story uses short animated scenes. The visitor system is local file exchange. There is no online multiplayer, executable mod loader or full 3D skeletal animation. The score uses synthesised motifs. The separate movie is a staged showcase and includes story spoilers.

The original desktop Lanternwatch encounters remain separate. The 12 new raids and their rewards play in the Legend window. The browser Playground stays inside its canvas. The HUD, balance and extra controls in the playable build evolved after the film was captured.

Run the Windows smoke test and manual checks before packaging. Verify both menus, transparent overlays, pet restoration, scaled and disconnected displays, fullscreen transitions, focus, drag, audio, save transfer and native downloads. Original smoke coverage does not check every new menu path. Avoid using the original installer name for a release until you choose a new version.
