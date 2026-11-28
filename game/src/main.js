// Boot and the one loop: build the island, give the castaway their hands, and run fixed 1/60 s steps
// where input becomes a break or a place and the renderer paints the result.

import { AIR, BLOCKS, CACHE, HOTBAR, PEARL, STARTING_BLOCKS, STEP } from './config.js';
import { generateWorld } from './world-gen.js';
import { VoxelWorld } from './voxel-world.js';
import { TideFlood } from './tide-flood.js';
import { createWater } from './water.js';
import { createRenderer } from './renderer.js';
import { PlayerControls } from './player-controls.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const loading = document.getElementById('loading');
const hint = document.getElementById('hint');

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
controls.enabled = true;
const overview = params.get('view') === 'overview';
if (overview) {
  controls.enabled = false;
  renderer.camera.position.set(64, 96, 116);
  renderer.camera.lookAt(64, 18, 64);
} else if (params.get('view') === 'shore') {
  let shoreX = 64;
  for (let x = 120; x >= 6; x -= 1) {
    const h = generated.heights[x + 64 * 128];
    if (h >= 21 && h <= 25) { shoreX = x; break; }
  }
  const h = generated.heights[shoreX + 64 * 128];
  controls.enabled = false;
  renderer.camera.position.set(shoreX, h + 2.4, 64.5);
  renderer.camera.lookAt(shoreX + 60, 20, 64.5);
}

const inventory = new Map(STARTING_BLOCKS);
const state = { pearls: 0, caches: 0 };

function resize() {
  renderer.resize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);
resize();

function addBlock(id, count = 1) {
  inventory.set(id, (inventory.get(id) ?? 0) + count);
  drawHotbarSoon();
}

function takeBlock(id) {
  const have = inventory.get(id) ?? 0;
  if (have <= 0) return false;
  inventory.set(id, have - 1);
  drawHotbarSoon();
  return true;
}

/** Apply one click: break the aimed block (and collect what it holds) or place the held block. */
function applyEdit(edit) {
  if (edit.type === 'break') {
    const { x, y, z } = edit.block;
    const id = world.get(x, y, z);
    if (id === AIR) return;
    world.set(x, y, z, AIR);
    if (id === PEARL) {
      state.pearls += 1;
    } else if (id === CACHE) {
      state.pearls += 1;
      state.caches += 1;
      addBlock(HOTBAR[3], 4);
    } else {
      addBlock(id, 1);
    }
  } else {
    const { x, y, z } = edit.block;
    const nx = x + edit.normal.x;
    const ny = y + edit.normal.y;
    const nz = z + edit.normal.z;
    const id = controls.blockId;
    if (!controls.canPlaceAt(nx, ny, nz)) return;
    if (!takeBlock(id)) return;
    world.set(nx, ny, nz, id);
  }
  // A new gap can let the sea in, and a new block can seal it out.
  flood.recompute();
  water.rebuildAll();
}

// A small hotbar so the core is playable before the full HUD arrives.
let hotbarEl = null;
let hotbarTimer = 0;
function drawHotbar() {
  if (!hotbarEl) {
    hotbarEl = document.createElement('div');
    hotbarEl.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);display:flex;gap:6px;font:600 11px ui-sans-serif,system-ui,sans-serif;color:#f4ead3;pointer-events:none;';
    document.body.appendChild(hotbarEl);
  }
  hotbarEl.innerHTML = '';
  HOTBAR.forEach((id, slot) => {
    const cell = document.createElement('div');
    const active = slot === controls.selected;
    cell.style.cssText = `min-width:58px;padding:6px 8px;border-radius:7px;text-align:center;background:${active ? 'rgba(244,234,211,0.92)' : 'rgba(10,26,32,0.62)'};color:${active ? '#14323c' : '#f4ead3'};border:1px solid rgba(244,234,211,${active ? '0.9' : '0.25'});`;
    cell.textContent = `${slot + 1} ${BLOCKS[id].name} ${inventory.get(id) ?? 0}`;
    hotbarEl.appendChild(cell);
  });
}
function drawHotbarSoon() {
  clearTimeout(hotbarTimer);
  hotbarTimer = setTimeout(drawHotbar, 30);
}

let last = performance.now();
let accumulator = 0;
let running = false;
let lastSelected = -1;

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
  accumulator += elapsed;
  last = now;
  while (accumulator >= STEP) {
    if (!overview) controls.update(STEP, (x, y, z) => flood.isWaterAt(x, y, z));
    for (const edit of controls.consumeEdits()) applyEdit(edit);
    accumulator -= STEP;
  }
  water.update(elapsed);
  if (controls.selected !== lastSelected) {
    lastSelected = controls.selected;
    drawHotbar();
  }
  renderer.updateDirtyChunks();
  const hit = controls.aimAt();
  renderer.setHighlight(hit?.block ?? null, hit?.normal ?? null);
  renderer.render();
}

controls.onLockChange = (locked) => {
  if (locked) hint.classList.add('hidden');
  else if (running) hint.classList.remove('hidden');
};

drawHotbar();
loading.remove();
running = true;
requestAnimationFrame(frame);
