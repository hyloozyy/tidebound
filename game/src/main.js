// Boot and the one loop. Generate the reef, seal the shell house's air pocket, build the meshes and
// every living thing, then advance fixed 1/60 s simulation steps while the sea, the fish and the light
// move on the frame clock. ?seed=N fixes the world; ?shot=<scene> stages a screenshot and sets
// window.__shotReady after two paints.

import { HOUSE, PLAYER, SEA_LEVEL, STEP } from './config.js';
import { generateWorld } from './world-gen.js';
import { VoxelWorld } from './voxel-world.js';
import { AirPockets } from './air-pockets.js';
import { createRenderer } from './renderer.js';
import { PlayerDiver } from './player-diver.js';
import { createAudio } from './audio.js';
import { createHud } from './hud.js';
import { createTitleScreen } from './title-screen.js';
import { createGame } from './game.js';
import { stageShot } from './shot-scenes.js';
import { createPlants } from './plants.js';
import { createFishSchools } from './fauna-fish-school.js';
import { createJellyfish, createEel } from './fauna-jellyfish.js';
import { createCrabs } from './fauna-crabs.js';
import { createParticles } from './particles.js';
import { createWindowGlow } from './scene-dressing.js';

const MAX_FRAME = 0.2;
const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const loading = document.getElementById('loading');

const generated = generateWorld(seed);
const world = new VoxelWorld(generated);
const air = new AirPockets(world);
air.recompute();

const renderer = createRenderer(canvas, world, air, { lamps: generated.house.lamps });
const controls = new PlayerDiver(renderer.camera, canvas, world);
const audio = createAudio();
const hud = createHud(renderer.atlasCanvas);
const title = createTitleScreen({
  onPlay: () => api.start(),
  onResume: () => api.resume(),
  onRestart: () => window.location.reload(),
});

const particles = createParticles(renderer.scene, generated.vents, generated.house.chimney, world);
const windowGlow = createWindowGlow(renderer.scene, generated.house.portholes);
const plants = createPlants(renderer.scene, generated.plants);
const fish = createFishSchools(renderer.scene, world, seed);
const jellies = createJellyfish(renderer.scene, seed);
const crabs = createCrabs(renderer.scene, world);
const eel = createEel(renderer.scene);

const api = createGame({
  world,
  air,
  renderer,
  controls,
  audio,
  hud,
  title,
  particles,
  vents: generated.vents,
  clams: generated.clams,
  house: generated.house,
  wreck: generated.wreck,
  eel,
  seed,
});
const { game } = api;

renderer.rebuildAll();
renderer.resize(window.innerWidth, window.innerHeight);
controls.teleport(world.spawn.x, world.spawn.y, world.spawn.z);

// A small handle for automated checks (?test only).
if (params.has('test')) {
  window.__tidebound = { api, game, controls, world, air, renderer, seed, fish, jellies, particles };
}

function resize() {
  renderer.resize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);
resize();

window.addEventListener('keydown', (event) => {
  if (event.code === 'Escape' && api.mode() === 'play') {
    api.pause();
    if (document.pointerLockElement) document.exitPointerLock();
  }
});

controls.onLockChange = (locked) => {
  if (!locked && api.mode() === 'play') api.pause();
};

let audioReady = false;
function wakeAudio() {
  if (audioReady) return;
  audioReady = true;
  audio.ensure();
  if (api.mode() === 'title') audio.startMusic();
}
window.addEventListener('pointerdown', wakeAudio, { once: true });
window.addEventListener('keydown', wakeAudio, { once: true });

// The title card floats over a slow orbit of the shell house.
let orbit = 0;
function placeTitleCamera(elapsed) {
  const cx = HOUSE.x;
  const cz = HOUSE.z;
  const radius = 20;
  const height = HOUSE.floor + 7.2;
  orbit = elapsed * 0.045;
  const camera = renderer.camera;
  camera.position.set(cx + Math.cos(orbit) * radius, height + Math.sin(elapsed * 0.14) * 1.4, cz + Math.sin(orbit) * radius);
  camera.lookAt(cx, HOUSE.floor + 5.6, cz + 1);
}

let last = performance.now();
let accumulator = 0;
let elapsed = 0;
let staged = false;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, MAX_FRAME);
  last = now;
  elapsed += dt;
  accumulator += dt;
  while (accumulator >= STEP) {
    api.update(STEP);
    accumulator -= STEP;
  }

  if (api.mode() === 'title' && !shot) placeTitleCamera(elapsed);

  plants.update(dt);
  fish.update(dt, elapsed, controls.position);
  jellies.update(dt, elapsed);
  crabs.update(dt, elapsed);
  eel.update(dt, elapsed);
  windowGlow.update(elapsed);
  particles.update(dt, elapsed, renderer.camera, {
    x: controls.position.x,
    y: controls.position.y + PLAYER.eye,
    z: controls.position.z,
    headInWater: controls.headInWater,
  });

  renderer.updateDirtyChunks();
  if (api.mode() === 'play') {
    const hit = controls.aimAt();
    renderer.setHighlight(hit?.block ?? null, hit?.normal ?? null);
  } else if (api.mode() !== 'paused') {
    renderer.setHighlight(null, null);
  }
  // The shell pick only belongs on screen while the diver is in the water or a staged shot needs it.
  controls.hand.visible = api.mode() === 'play' || (api.mode() === 'paused' && Boolean(shot));
  renderer.updateAtmosphere(elapsed, dt, api.atmosphereState());
  hud.update(api.hudState());
  renderer.render(elapsed);

  if (shot && !staged) {
    staged = true;
    stageShot(shot, {
      seed, world, air, renderer, controls, api, game, hud, title,
      house: generated.house, particles, scene: renderer.scene,
    });
  }
  if (loading.parentNode) loading.remove();
}

if (shot) {
  hud.hide();
  title.hideAll();
  controls.enabled = false;
  const camera = renderer.camera;
  camera.position.set(HOUSE.x + 22, SEA_LEVEL - 10, HOUSE.z + 24);
  camera.lookAt(HOUSE.x, HOUSE.floor + 6, HOUSE.z);
} else {
  title.showTitle();
  hud.hide();
  controls.enabled = false;
  placeTitleCamera(0);
}

requestAnimationFrame(frame);
