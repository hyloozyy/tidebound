// Boot and the one loop: build the island, wire the run to its screens and sound, then advance fixed
// 1/60 s steps. ?seed=N fixes the island. ?shot=<scene> stages a deterministic screenshot instead of a
// normal title start and sets window.__shotReady once two frames are painted.

import { SEA_START, STEP } from './config.js';
import { generateWorld } from './world-gen.js';
import { VoxelWorld } from './voxel-world.js';
import { TideFlood } from './tide-flood.js';
import { createWater } from './water.js';
import { createRenderer } from './renderer.js';
import { PlayerControls } from './player-controls.js';
import { createAudio } from './audio.js';
import { createHud } from './hud.js';
import { createTitleScreen } from './title-screen.js';
import { createGame } from './game.js';
import { stageShot } from './shot-scenes.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const loading = document.getElementById('loading');

const generated = generateWorld(seed);
const world = new VoxelWorld(generated);
const flood = new TideFlood(world);
flood.recompute();
const renderer = createRenderer(canvas);
renderer.setWorld(world);
const water = createWater(world, flood);
renderer.scene.add(water.group);
water.rebuildAll();

const controls = new PlayerControls(renderer.camera, canvas, world);
const audio = createAudio();
const hud = createHud(renderer.atlasCanvas);
const title = createTitleScreen({
  onPlay: () => api.start(),
  onResume: () => api.resume(),
  onRestart: () => restart(),
});

const api = createGame({ world, flood, water, renderer, controls, audio, hud, title });
const { game } = api;

// A small handle for the automated play-through in tools/playtest.js (?test only).
if (params.has('test')) {
  window.__tidebound = { api, game, controls, world, flood, water, renderer, seed };
}

window.addEventListener('keydown', (event) => {
  if (event.code === 'Escape' && api.mode() === 'play') {
    api.pause();
    if (document.pointerLockElement) document.exitPointerLock();
  }
});

function restart() {
  window.location.reload();
}

function resize() {
  renderer.resize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);
resize();

controls.onLockChange = (locked) => {
  if (!locked && api.mode() === 'play') api.pause();
};

// The first gesture anywhere wakes the synthesized surf.
window.addEventListener('pointerdown', () => audio.ensure(), { once: true });
window.addEventListener('keydown', () => audio.ensure(), { once: true });

let last = performance.now();
let accumulator = 0;
let shotStaged = false;

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
  last = now;
  accumulator += elapsed;
  while (accumulator >= STEP) {
    api.update(STEP);
    accumulator -= STEP;
  }
  water.update(elapsed);
  renderer.updateDirtyChunks();
  if (api.mode() === 'play') {
    const hit = controls.aimAt();
    renderer.setHighlight(hit?.block ?? null, hit?.normal ?? null);
  } else {
    renderer.setHighlight(null, null);
  }
  hud.update(api.hudState());
  renderer.render();
  if (shot && !shotStaged) {
    shotStaged = true;
    stageShot(shot, { seed, world, flood, water, renderer, controls, api, game, hud, title });
  }
}

// Normal start: the title card over the castaway's spawn.
if (shot) {
  hud.hide();
  title.hideAll();
  controls.enabled = false;
  // A pleasant default vista before the shot scene overrides it.
  renderer.camera.position.set(world.spawn.x, world.spawn.y + 8, world.spawn.z);
  renderer.camera.lookAt(world.spawn.x + 30, SEA_START + 4, world.spawn.z + 10);
} else {
  title.showTitle();
  hud.hide();
  controls.enabled = false;
  controls.syncCamera();
}

loading.remove();
requestAnimationFrame(frame);
