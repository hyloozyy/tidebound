[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/hyloozyy/tidebound/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard)
[![reward](https://make.fun/badge/make-minecraft-01/hyloozyy/tidebound/reward.svg)](https://make.fun/bounty/make-minecraft-01)
Built for the make.fun bounty: https://make.fun/bounty/make-minecraft-01

# TIDEBOUND · DEEP

A first-person voxel dive on a seeded sunken reef. The whole island is under water: the only breathable
air is inside a room the sea cannot reach. Seal the shell house, salvage pearls from clams and the
wreck, and hold it together while a **deep current returns every two minutes** and cracks the weakest
blocks of your home. Eight currents survived and the deep accepts you.

Built with three.js (vendored, minified) and no build step: every texture, sound and mesh is generated
in the browser from code, and the only bundled assets are two OFL fonts (Baloo 2 for display, Inter
for text) under `game/fonts/`. The game makes no network requests at run time.

## Play

```bash
node serve.ts          # Node 22, serves game/ on http://localhost:8080
```

Open <http://localhost:8080>. Or serve the `game/` folder with any static HTTP server.

- **WASD** walk · **Shift** run · **Space** jump / swim up
- **Mouse** look (click to capture the pointer) · **Esc** pause
- **Left click** break a block · **Right click** place the held block
- **1–8** or the **mouse wheel** pick a hotbar block

## The rules

- Every open cell below the water line that is connected to the ocean is flooded. A cell fully
  enclosed by solid blocks stays dry, and the room fills with **breathable air** — so the correct build
  is a sealed room, not a pretty one.
- Every two minutes a **deep current** cracks the exposed, weakest blocks of the shell house and of
  anything you built. Patch the cracks with shell plates before the next one, or the room floods.
- Pearls are hidden in giant clams and in the wreck's chests; air vents refill your breath.
- Under water the **air meter** drains (30 s of breath); at zero you drown. A sealed room refills it.
- **Score = sealed air cells × 10 + pearls × 50 + currents × 100.**
- Eight currents survived and **the deep accepts you**.
- **Restart** reloads a fresh reef; a new random seed is used unless `?seed=N` is in the URL.

## Blocks (all original)

Nineteen materials fill the reef: sand, rippled sand and gravel on the floor; basalt and mossy basalt
on the dark spine and the arches; coral stone, brain coral and coral branch on the reef; sea-glass for
portholes and hatches; **shell plate** and pearl brick for the strongest walls; driftwood planks,
kelp bundles and sponge blocks; glow-ore on the vents; lantern jelly for warm light; giant clams and
ridged shells; and the sunken wreck's treasure chests.

Textures are painted procedurally into one 128 px canvas atlas (`block-textures.js`), with their own
warm-sand, teal-sea, coral-pink and dark-basalt palette. Sound is synthesized with WebAudio
(`audio.js`).

## The look

One six-colour palette (deep navy, ocean teal, sea-glass, pearl, coral, warm gold) is defined once in
`game/theme.css` and `game/src/theme.js`, and used by the 3D grade, the in-game HUD and every screen.
Titles are Baloo 2 and UI text is Inter. The wordmark in `game/src/logo.js` is an inline SVG: a spiral
conch beside a pearl-to-coral gradient with a navy outline and a sea-glass glow. The play screen is a
dense dashboard of live systems — objectives with bonuses, the deep-current countdown, house wall
integrity, a round reef map, Captain Barnacle's reef radio, the current's decision prompt, combo
popups, the breath bubbles, the hotbar and the feature strip — around a cinematic teal-and-gold reef.

## Layout

- `game/index.html` — the page, HUD and screen markup; no external assets.
- `game/theme.css`, `game/src/theme.js` — the one palette, for CSS and for canvases/materials.
- `game/src/logo.js` — the inline-SVG TIDEBOUND DEEP wordmark and its spiral conch.
- `game/src/main.js` — boot, the fixed-step loop and the `?shot=` hook.
- `game/src/config.js` — every tuning number of the dive.
- `game/src/random.js` — seeded random and value noise.
- `game/src/world-gen.js` — reef heights, beaches, cliffs, caves, trench, vents and treasure.
- `game/src/voxel-world.js` — block storage and the face-culled chunk mesh builder.
- `game/src/block-textures.js` — the procedural block atlas.
- `game/src/tide-flood.js` — the breadth-first flood from the ocean (the twist's rule).
- `game/src/water.js` — flooded-cell surface meshes, open-sea strips and animated water.
- `game/src/player-controls.js` — pointer-lock look, AABB movement, swimming, voxel ray, break/place.
- `game/src/renderer.js` — three.js scene, sun, depth fog, chunk meshes, glowing cracks, post grade.
- `game/src/post-glow.js` — bloom, teal-and-gold colour grade and vignette.
- `game/src/game.js` — current clock, air, score, inventory, edits, objectives and endings.
- `game/src/hud.js` — the live gameplay dashboard, minimap, radio, combos, air meter and hotbar.
- `game/src/title-screen.js` — title, pause and end cards.
- `game/src/scene-dressing.js` — warm lamp-light glowing out of the shell's portholes.
- `game/src/audio.js` — generated surf, break/place, pearl chime, tide horn and drowning warnings.
- `game/src/shot-scenes.js` — deterministic screenshot scenes.
- `game/fonts/` — Baloo 2 and Inter variable woff2 files with their OFL licenses.
- `game/vendor/three.module.min.js` — three.js r169 (MIT).

## Deterministic screenshot scenes

`?shot=cover|air|danger|title&seed=N` stages a scene and sets `window.__shotReady` (`explore`, `won`
and `lost` remain as aliases for older links). `shots.json` lists the four screenshots (1280×720 JPEG,
each under 256 KiB) and the query each was taken from. `?test` exposes a small handle used by
`tools/playtest.js` (outside this repository).

## Hand-in

`main.ts` copies `game/` and `screenshots/` to `MAKEFUN_OUTPUT_DIR` (default `/output`) and writes
`dossier.json` with the vendored make.fun library:

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`vendor/makefun-game.ts` is the kit's copy and is left unchanged.
