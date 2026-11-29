[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/hyloozyy/tidebound/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard)
[![reward](https://make.fun/badge/make-minecraft-01/hyloozyy/tidebound/reward.svg)](https://make.fun/bounty/make-minecraft-01)
Built for the make.fun bounty: https://make.fun/bounty/make-minecraft-01

# TIDEBOUND

A first-person voxel sandbox on a seeded tropical island where **the sea rises one block every 90
seconds**. A pretty house will not save you: walls with a gap, a doorway, a fresh dig — the ocean finds
all of them. What survives is a sealed, tall shelter with a roof and a way up.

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

- Every tide (90 s) the sea level climbs one block. Water floods every open cell below sea level that
  is connected to the ocean, including through a hole you dig. A cell fully enclosed by solid blocks
  stays dry — so the correct build is a sealed room, not a pretty one.
- Pearls and driftwood caches are hidden in caves, under beaches and on the reef. Each tide drowns the
  low ground, so go and get them before they do.
- Under water the **air meter** drains; at zero you drown.
- **Score = tides survived × 100 + pearls × 25.**
- Ten tides and **the tide turns** — you win.
- **Restart** reloads a fresh island; a new random seed is used unless `?seed=N` is in the URL.

## Blocks (all original)

| Block | Where it comes from |
| --- | --- |
| Sand | beaches and the sea floor |
| Coral Stone | cliffs and reefs |
| Basalt | the island's dark spine and deep rock |
| Driftwood Planks | palms, and the caches buried in the sand |
| Palm Thatch | palm crowns |
| Shell Brick | the strongest wall: a crafted-feel shell course |
| Kelp Clay | shallow reef pockets |
| Lantern Shell | warm light for a sealed room |
| Pearl | a find worth 25 points |
| Driftwood Cache | a find worth a pearl and four planks |

Textures are painted procedurally into one 128 px canvas atlas (`block-textures.js`), with their own
warm-sand, teal-sea, coral-pink and dark-basalt palette. Sound is synthesized with WebAudio
(`audio.js`).

## Layout

- `game/index.html` — the page, HUD and screen markup; no external assets.
- `game/src/main.js` — boot, the fixed-step loop and the `?shot=` hook.
- `game/src/config.js` — every tuning number and the block table.
- `game/src/random.js` — seeded random and value noise.
- `game/src/world-gen.js` — island heights, beaches, cliffs, caves, reef, palms and treasure.
- `game/src/voxel-world.js` — block storage and the face-culled chunk mesh builder.
- `game/src/block-textures.js` — the procedural block atlas.
- `game/src/tide-flood.js` — the breadth-first flood from the ocean (the twist's rule).
- `game/src/water.js` — flooded-cell surface meshes, open-sea strips and animated water.
- `game/src/player-controls.js` — pointer-lock look, AABB movement, swimming, voxel ray, break/place.
- `game/src/renderer.js` — three.js scene, sky, sun, fog, chunk meshes, underwater fog.
- `game/src/game.js` — tide clock, air, score, inventory, edits, endings.
- `game/src/hud.js` — tide/sea/score/pearls panels, air meter and hotbar.
- `game/src/title-screen.js` — title, pause and end cards.
- `game/src/audio.js` — generated surf, break/place, pearl chime, tide horn and drowning warnings.
- `game/src/shot-scenes.js` — deterministic screenshot scenes.
- `game/fonts/` — Baloo 2 and Inter variable woff2 files with their OFL licenses.
- `game/vendor/three.module.min.js` — three.js r169 (MIT).

## Deterministic screenshot scenes

`?shot=cover|air|explore|lost&seed=N` stages a scene and sets `window.__shotReady`. `shots.json` lists
the four screenshots (1280×720 JPEG, each under 256 KiB) and the query each was taken from. `?test`
exposes a small handle used by `tools/playtest.js` (outside this repository).

## Hand-in

`main.ts` copies `game/` and `screenshots/` to `MAKEFUN_OUTPUT_DIR` (default `/output`) and writes
`dossier.json` with the vendored make.fun library:

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`vendor/makefun-game.ts` is the kit's copy and is left unchanged.
