// One seeded tropical island: a warm sand ring around a coral-stone and basalt spine, caves bored
// through it, a reef shelf in the shallows, and pearls and driftwood caches hidden where the sea will
// soon reach. Every value here is generated from the seed, so ?seed=N gives the same island every visit.

import {
  AIR,
  BASALT,
  CACHE,
  CORAL_STONE,
  DRIFTWOOD,
  KELP_CLAY,
  PEARL,
  SAND,
  SEA_START,
  THATCH,
  WORLD,
} from './config.js';
import { createRandom, fbm2, noise2, noise3 } from './random.js';

/** The island's silhouette before caves: sea floor, beach ring, then a noisy spine. */
function islandHeight(x, z, seed) {
  const cx = WORLD.sizeX / 2;
  const cz = WORLD.sizeZ / 2;
  const nx = (x - cx) / (WORLD.sizeX * 0.46);
  const nz = (z - cz) / (WORLD.sizeZ * 0.46);
  const angle = Math.atan2(nz, nx);
  // A lobed coastline: the radius breathes with the angle so the island is not a dot.
  const lobes = 1 + 0.13 * noise2(Math.cos(angle) * 1.4 + 4, Math.sin(angle) * 1.4 + 4, seed + 31);
  const d = Math.hypot(nx, nz) / lobes;
  const island = Math.max(0, 1 - Math.pow(d, 2.4));
  const broad = fbm2(x * 0.025, z * 0.025, seed, 4);
  const detail = fbm2(x * 0.09, z * 0.09, seed + 7, 2);
  let h = 12.5 + island * (21 + broad * 6.5) + detail * 2.2 * island;
  const ridge = Math.max(0, fbm2(x * 0.055 - 11, z * 0.055 + 6, seed + 17, 3));
  h += island * ridge * 5.5;
  if (island <= 0.001) h = 12 + broad * 1.6;
  // A cliff shelf on the north-east shoulder, where the basalt shows through.
  const cliff = Math.max(0, fbm2(x * 0.06 + 9, z * 0.06 - 3, seed + 55, 2));
  if (island > 0.15 && cliff > 0.35) h += (cliff - 0.35) * 9 * island;
  return Math.max(5, Math.min(WORLD.height - 12, Math.floor(h)));
}

/** Which block caps a column: warm sand low, coral stone high and on cliffs, basalt in patches. */
function surfaceBlock(x, z, height, seed) {
  const slope =
    Math.abs(islandHeight(x + 1, z, seed) - islandHeight(x - 1, z, seed)) +
    Math.abs(islandHeight(x, z + 1, seed) - islandHeight(x, z - 1, seed));
  const patch = fbm2(x * 0.14, z * 0.14, seed + 93, 2);
  if (height < SEA_START - 2) {
    // The reef shelf: coral and kelp-clay pockets under the water.
    if (patch > 0.22) return CORAL_STONE;
    if (patch < -0.3) return KELP_CLAY;
    return SAND;
  }
  if (slope >= 4 || height >= SEA_START + 7) {
    // The high spine is coral stone and dark basalt; the beaches stay warm sand.
    return patch > 0.05 ? BASALT : CORAL_STONE;
  }
  if (patch > 0.48 && height > SEA_START + 3) return CORAL_STONE;
  return SAND;
}

/** Whether a cave should be hollowed out at this cell. Caves stay under the crust and off the rim. */
function isCave(x, y, z, surface, seed) {
  if (y < 5 || y > surface - 3) return false;
  const tunnel = noise3(x * 0.075, y * 0.11, z * 0.075, seed + 401);
  const chamber = noise3(x * 0.045, y * 0.07, z * 0.045, seed + 907);
  return tunnel > 0.62 || chamber > 0.72;
}

/** Allocate a flat world array and fill it: sea floor, island, caves, reef, and treasure. */
export function generateWorld(seed) {
  const { sizeX, sizeZ, height: maxY } = WORLD;
  const blocks = new Uint8Array(sizeX * maxY * sizeZ);
  const heights = new Int16Array(sizeX * sizeZ);
  const random = createRandom(seed ^ 0x9e3779b9);
  const index = (x, y, z) => x + z * sizeX + y * sizeX * sizeZ;
  const set = (x, y, z, id) => {
    if (x < 0 || y < 0 || z < 0 || x >= sizeX || y >= maxY || z >= sizeZ) return;
    blocks[index(x, y, z)] = id;
  };

  for (let z = 0; z < sizeZ; z += 1) {
    for (let x = 0; x < sizeX; x += 1) {
      const h = islandHeight(x, z, seed);
      heights[x + z * sizeX] = h;
      for (let y = 0; y <= h; y += 1) {
        let id;
        if (y === 0) id = BASALT;
        else if (y === h) id = surfaceBlock(x, z, h, seed);
        else if (y > h - 3) id = h < SEA_START - 2 ? (y > h - 5 ? CORAL_STONE : SAND) : SAND;
        else if (y < h * 0.45) id = BASALT;
        else id = CORAL_STONE;
        if (y > 4 && isCave(x, y, z, h, seed)) id = AIR;
        set(x, y, z, id);
      }
      // Coral spires and kelp on the reef shelf.
      if (h < SEA_START - 3 && h > 7) {
        const spire = fbm2(x * 0.17, z * 0.17, seed + 221, 2);
        if (spire > 0.5) {
          const tall = 2 + Math.floor(random() * 4);
          for (let y = h + 1; y <= Math.min(SEA_START - 1, h + tall); y += 1) {
            set(x, y, z, y === h + tall ? CORAL_STONE : KELP_CLAY);
          }
        }
      }
    }
  }

  plantPalms(blocks, heights, index, random, set);
  const treasures = scatterTreasures(blocks, heights, index, random, set, seed);
  const spawn = findSpawn(blocks, heights, index);
  return { blocks, heights, spawn, treasures };
}

/**
 * Palms for the beach: a leaning driftwood trunk and a crown of palm thatch. They give the island its
 * silhouette (and the player a source of planks and thatch), and they are placed only above the tide line.
 */
function plantPalms(blocks, heights, index, random, set) {
  const { sizeX, sizeZ, height: maxY } = WORLD;
  const solidAt = (x, y, z) => blocks[index(x, y, z)] !== AIR;
  let planted = 0;
  for (let tries = 0; tries < 2500 && planted < 42; tries += 1) {
    const x = 4 + Math.floor(random() * (sizeX - 8));
    const z = 4 + Math.floor(random() * (sizeZ - 8));
    const h = heights[x + z * sizeX];
    if (h < SEA_START + 1 || h > SEA_START + 6) continue;
    if (blocks[index(x, h, z)] !== SAND) continue;
    if (solidAt(x, h + 1, z) || solidAt(x, h + 2, z)) continue;
    if (Math.abs(x - sizeX / 2) < 6 && Math.abs(z - sizeZ / 2) < 6) continue;
    const tall = 4 + Math.floor(random() * 4);
    if (h + tall + 3 >= maxY) continue;
    const leanX = random() < 0.5 ? 1 : -1;
    const leanZ = random() < 0.5 ? 1 : -1;
    for (let step = 1; step <= tall; step += 1) {
      const bend = step > tall - 3 ? (step - (tall - 3)) : 0;
      const tx = x + (random() < 0.4 ? 0 : leanX * Math.min(1, bend));
      const tz = z + (random() < 0.4 ? 0 : leanZ * Math.min(1, bend));
      set(tx, h + step, tz, DRIFTWOOD);
    }
    const crownY = h + tall + 1;
    const cx = x + (random() < 0.5 ? leanX : 0);
    const cz = z + (random() < 0.5 ? leanZ : 0);
    set(cx, crownY, cz, THATCH);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      set(cx + dx, crownY, cz + dz, THATCH);
      set(cx + dx * 2, crownY - 1, cz + dz * 2, THATCH);
    }
    for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      if (random() < 0.55) set(cx + dx, crownY, cz + dz, THATCH);
    }
    planted += 1;
  }
}

/** Walk the island for pearls and caches: pearls in cave walls and on the reef, caches in soft sand. */
function scatterTreasures(blocks, heights, index, random, set, seed) {
  const pearls = [];
  const caches = [];
  const { sizeX, sizeZ, height: maxY } = WORLD;
  const solidAt = (x, y, z) =>
    x >= 0 && y >= 0 && z >= 0 && x < sizeX && y < maxY && z < sizeZ && blocks[index(x, y, z)] !== AIR;

  // Pearls: embed one in a cave wall next to an open pocket, or on the reef floor.
  for (let tries = 0; tries < 4000 && pearls.length < 14; tries += 1) {
    const x = 4 + Math.floor(random() * (sizeX - 8));
    const z = 4 + Math.floor(random() * (sizeZ - 8));
    const surface = heights[x + z * sizeX];
    const deep = surface < SEA_START - 3;
    const y = deep ? surface : 6 + Math.floor(random() * Math.max(1, surface - 9));
    if (deep) {
      if (!solidAt(x, y, z)) continue;
      if (solidAt(x + 1, y, z) && solidAt(x - 1, y, z)) continue;
      set(x, y, z, PEARL);
      pearls.push({ x, y, z });
      continue;
    }
    if (solidAt(x, y, z)) continue;
    const dirs = [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 0, 1],
      [0, 0, -1],
      [0, 1, 0],
    ];
    const dir = dirs[Math.floor(random() * dirs.length)];
    const wx = x + dir[0];
    const wy = y + dir[1];
    const wz = z + dir[2];
    if (!solidAt(wx, wy, wz)) continue;
    set(wx, wy, wz, PEARL);
    pearls.push({ x: wx, y: wy, z: wz });
  }

  // Driftwood caches: buried one or two blocks under the beach, and in a few cave floors.
  for (let tries = 0; tries < 3000 && caches.length < 8; tries += 1) {
    const x = 6 + Math.floor(random() * (sizeX - 12));
    const z = 6 + Math.floor(random() * (sizeZ - 12));
    const surface = heights[x + z * sizeX];
    let y;
    if (surface >= SEA_START && surface <= SEA_START + 4 && random() < 0.6) {
      y = surface - 1 - Math.floor(random() * 2);
    } else if (surface > SEA_START + 4) {
      y = 6 + Math.floor(random() * Math.max(1, surface - 9));
    } else continue;
    if (!solidAt(x, y, z) || !solidAt(x, y + 1, z)) continue;
    set(x, y, z, CACHE);
    caches.push({ x, y, z });
  }
  return { pearls, caches };
}

/** The highest dry land near the middle, where the castaway wakes up. */
function findSpawn(blocks, heights, index) {
  const { sizeX, sizeZ, height: maxY } = WORLD;
  const cx = Math.floor(sizeX / 2);
  const cz = Math.floor(sizeZ / 2);
  for (let ring = 0; ring < 24; ring += 1) {
    for (let dz = -ring; dz <= ring; dz += 1) {
      for (let dx = -ring; dx <= ring; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
        const x = cx + dx;
        const z = cz + dz;
        if (x < 2 || z < 2 || x >= sizeX - 2 || z >= sizeZ - 2) continue;
        const h = heights[x + z * sizeX];
        if (h < SEA_START + 1) continue;
        for (let y = maxY - 2; y > h - 2; y -= 1) {
          if (blocks[index(x, y, z)] !== AIR) {
            if (blocks[index(x, y + 1, z)] === AIR && blocks[index(x, y + 2, z)] === AIR) {
              return { x: x + 0.5, y: y + 1.02, z: z + 0.5 };
            }
            break;
          }
        }
      }
    }
  }
  return { x: cx + 0.5, y: SEA_START + 4, z: cz + 0.5 };
}
