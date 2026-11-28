// Deterministic screenshot stages for ?shot=<scene>&seed=N: the title card over the island, a sandbar
// shelter being taken by the tide, a reef dive for pearls, and the drowning end card. Each stages the
// real game state and sets window.__shotReady once the rebuilt world has painted twice.

import * as THREE from '../vendor/three.module.min.js';
import {
  AIR,
  CORAL_STONE,
  CACHE,
  DRIFTWOOD,
  KELP_CLAY,
  LANTERN_SHELL,
  PEARL,
  SAND,
  SEA_START,
  SHELL_BRICK,
  THATCH,
} from './config.js';

function setSeaLevel(level, flood, water, game) {
  game.seaLevel = level;
  flood.setSeaLevel(level);
  water.setSeaLevel(level);
}

function aim(camera, x, y, z, tx, ty, tz) {
  camera.position.set(x, y, z);
  camera.lookAt(tx, ty, tz);
}

function clearBox(world, x0, y0, z0, x1, y1, z1) {
  for (let y = y0; y <= y1; y += 1) {
    for (let z = z0; z <= z1; z += 1) {
      for (let x = x0; x <= x1; x += 1) world.set(x, y, z, AIR);
    }
  }
}

function fillBox(world, x0, y0, z0, x1, y1, z1, id) {
  for (let y = y0; y <= y1; y += 1) {
    for (let z = z0; z <= z1; z += 1) {
      for (let x = x0; x <= x1; x += 1) world.set(x, y, z, id);
    }
  }
}

/** Find open shallow water off the island, far enough out to build a sandbar without a hill behind. */
function findShallowSite(world) {
  const cx = world.sizeX / 2;
  const cz = world.sizeZ / 2;
  for (let radius = 38; radius <= 56; radius += 2) {
    for (let a = 0; a < 24; a += 1) {
      const angle = (a / 24) * Math.PI * 2;
      const x = Math.round(cx + Math.cos(angle) * radius);
      const z = Math.round(cz + Math.sin(angle) * radius);
      if (x < 12 || z < 12 || x >= world.sizeX - 12 || z >= world.sizeZ - 12) continue;
      let clear = true;
      for (let dz = -7; dz <= 7 && clear; dz += 2) {
        for (let dx = -7; dx <= 7; dx += 2) {
          const h = world.heights[x + dx + (z + dz) * world.sizeX];
          if (h > SEA_START - 2) {
            clear = false;
            break;
          }
        }
      }
      if (clear) return { x, z };
    }
  }
  return { x: cx + 44, z: cz };
}

/** Raise a sandbar and stand a sealed shelter, a lantern and a lookout tower on it. */
function buildSandbar(world, site) {
  const top = SEA_START + 2;
  const { x, z } = site;
  fillBox(world, x - 7, top - 3, z - 7, x + 7, top - 1, z + 7, CORAL_STONE);
  fillBox(world, x - 7, top, z - 7, x + 7, top, z + 7, SAND);
  clearBox(world, x - 7, top + 1, z - 7, x + 7, top + 13, z + 7);

  const x0 = x - 4;
  const x1 = x + 4;
  const z0 = z - 4;
  const z1 = z + 4;
  fillBox(world, x0, top + 1, z0, x1, top + 1, z1, SHELL_BRICK);
  for (let y = top + 2; y <= top + 6; y += 1) {
    for (let wx = x0; wx <= x1; wx += 1) {
      world.set(wx, y, z0, SHELL_BRICK);
      world.set(wx, y, z1, SHELL_BRICK);
    }
    for (let wz = z0; wz <= z1; wz += 1) {
      world.set(x0, y, wz, SHELL_BRICK);
      world.set(x1, y, wz, SHELL_BRICK);
    }
  }
  // A thatch roof with a one-block overhang and a dark ridge.
  fillBox(world, x0 - 1, top + 7, z0 - 1, x1 + 1, top + 7, z1 + 1, THATCH);
  fillBox(world, x0, top + 8, z0, x1, top + 8, z1, THATCH);
  for (const [lx, lz] of [[x0 + 1, z0 + 1], [x1 - 1, z0 + 1], [x0 + 1, z1 - 1], [x1 - 1, z1 - 1]]) {
    world.set(lx, top + 6, lz, LANTERN_SHELL);
  }
  // The breach: doors left open toward the sea, so the flood has a way in.
  for (let dy = 2; dy <= 4; dy += 1) {
    world.set(x1, top + dy, z, AIR);
    world.set(x1, top + dy, z - 1, AIR);
    world.set(x, top + dy, z1, AIR);
    world.set(x + 1, top + dy, z1, AIR);
  }
  // A lookout tower behind the house, with a thatch cap and a lantern, the way up out of the water.
  for (let y = top + 1; y <= top + 12; y += 1) {
    world.set(x0 - 3, y, z0 + 1, DRIFTWOOD);
    world.set(x0 - 3, y, z0 + 2, DRIFTWOOD);
  }
  fillBox(world, x0 - 4, top + 13, z0, x0 - 2, top + 13, z0 + 3, THATCH);
  world.set(x0 - 3, top + 12, z0 + 3, LANTERN_SHELL);
  // A flooded garden wall and a few planks the sea has already claimed.
  for (let dx = -7; dx <= -3; dx += 1) world.set(x + dx, top + 1, z + 6, SAND);
  world.set(x + 7, top + 4, z + 2, DRIFTWOOD);
  world.set(x - 6, top + 4, z - 5, DRIFTWOOD);
  return { x, z, top, x0, x1, z0, z1 };
}

/** Pearls and a cache placed where the camera can read them at a glance. */
function seedReef(world, x, z, floor) {
  for (const [px, py, pz] of [[x + 3, floor + 1, z - 1], [x - 2, floor + 2, z + 2], [x + 1, floor + 1, z + 4]]) {
    world.set(px, py, pz, PEARL);
  }
  world.set(x + 5, floor + 1, z + 1, CORAL_STONE);
  world.set(x + 5, floor + 2, z + 1, CORAL_STONE);
  world.set(x + 6, floor + 3, z + 1, KELP_CLAY);
  world.set(x - 4, floor + 1, z - 3, CORAL_STONE);
  world.set(x - 4, floor + 2, z - 3, CORAL_STONE);
  world.set(x - 5, floor + 1, z + 3, CACHE);
}

export function stageShot(name, ctx) {
  const { world, flood, water, renderer, controls, game, hud, title } = ctx;
  const camera = renderer.camera;
  game.mode = 'paused';
  game.pearls = 5;
  game.caches = 1;
  game.tides = 4;
  renderer.setUnderwater(false);

  if (name === 'title') {
    game.mode = 'title';
    title.showTitle();
    hud.hide();
    aim(camera, 118, SEA_START + 24, 126, 64, SEA_START + 8, 62);
  } else if (name === 'tide' || name === 'build') {
    const site = findShallowSite(world);
    const bar = buildSandbar(world, site);
    seedReef(world, site.x - 17, site.z + 12, SEA_START - 3);
    setSeaLevel(bar.top + 3, flood, water, game);
    game.tideRemaining = 47;
    game.air = 1;
    hud.show();
    const lamp = new THREE.PointLight(0xffd27a, 55, 22, 2);
    lamp.position.set(site.x + 2, bar.top + 5, site.z + 2);
    renderer.scene.add(lamp);
    aim(camera, site.x + 15, bar.top + 6.5, site.z + 15, site.x, bar.top + 4.2, site.z);
  } else if (name === 'reef') {
    const site = findShallowSite(world);
    const x = site.x - 12;
    const z = site.z + 8;
    const floor = world.surfaceY(x, z);
    seedReef(world, x, z, floor);
    setSeaLevel(SEA_START, flood, water, game);
    controls.headInWater = true;
    renderer.setUnderwater(true);
    game.air = 0.48;
    game.tideRemaining = 64;
    game.tides = 2;
    game.pearls = 3;
    hud.show();
    aim(camera, x - 2, floor + 3.7, z + 7, x + 2, floor + 1.7, z);
  } else if (name === 'lost') {
    const site = findShallowSite(world);
    const bar = buildSandbar(world, site);
    setSeaLevel(bar.top + 6, flood, water, game);
    game.tides = 8;
    game.pearls = 6;
    hud.hide();
    title.showEnd('lost', { score: 950, tides: 8, pearls: 6 });
    aim(camera, site.x + 26, bar.top + 13, site.z + 26, site.x + 4, bar.top + 9, site.z + 4);
  }

  requestAnimationFrame(() => {
    renderer.render();
    requestAnimationFrame(() => {
      renderer.render();
      window.__shotReady = true;
    });
  });
}
