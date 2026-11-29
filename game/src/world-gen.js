// TIDEBOUND DEEP — world gen — see README
// The seeded sea floor. One 160×160×64 tank of water with a generated floor under it: sand flats,
// the reef the shell house stands on, a kelp forest, a seagrass meadow, a basalt ridge with arches, a
// dark trench of glow-ore and vents, and a wreck shelf. Corals, kelp stalks, clams, sea fans and air
// vents are placed per region, then the two hand-built structures go in.

import {
  AIR,
  BASALT,
  BRAIN_CORAL,
  CLAM,
  CORAL_BRANCH,
  CORAL_STONE,
  GRAVEL,
  GLOW_ORE,
  KELP,
  MOSSY_BASALT,
  RIPPLED_SAND,
  SAND,
  SPONGE,
} from './block-registry.js';
import { HOUSE, SEA_LEVEL, WORLD } from './config.js';
import { BIOME, biomeAt, floorHeight, surfaceBlock } from './biomes.js';
import { buildShellHouse } from './structures-shell-house.js';
import { buildWreck } from './structures-wreck.js';
import { createRandom, fbm2, noise2, pick } from './random.js';

export function generateWorld(seed) {
  const { sizeX, sizeZ, height: maxY } = WORLD;
  const blocks = new Uint8Array(sizeX * maxY * sizeZ);
  const heights = new Int16Array(sizeX * sizeZ);
  const biomeMap = new Uint8Array(sizeX * sizeZ);
  const random = createRandom(seed ^ 0x5ea51de);
  const index = (x, y, z) => x + z * sizeX + y * sizeX * sizeZ;
  const set = (x, y, z, id) => {
    if (x < 0 || y < 0 || z < 0 || x >= sizeX || y >= maxY || z >= sizeZ) return;
    blocks[index(x, y, z)] = id;
  };
  const get = (x, y, z) => {
    if (x < 0 || y < 0 || z < 0 || x >= sizeX || y >= maxY || z >= sizeZ) return AIR;
    return blocks[index(x, y, z)];
  };

  // ---- the floor ----
  for (let z = 0; z < sizeZ; z += 1) {
    for (let x = 0; x < sizeX; x += 1) {
      const biome = biomeAt(x, z, seed);
      const h = floorHeight(x, z, biome, seed);
      heights[x + z * sizeX] = h;
      biomeMap[x + z * sizeX] = biome;
      for (let y = 0; y <= h; y += 1) {
        let id;
        if (y === h) id = surfaceBlock(x, z, biome, h, seed);
        else if (y > h - 4) id = biome === BIOME.TRENCH || biome === BIOME.RIDGE ? GRAVEL : SAND;
        else if (y < 4) id = BASALT;
        else if ((y + x + z) % 17 === 0) id = BASALT;
        else id = y > h - 12 ? CORAL_STONE : BASALT;
        set(x, y, z, id);
      }
      // A few shallow shelves and ledges where the reef climbs (never inside the house's pad).
      const nearHouse = Math.hypot(x - HOUSE.x, (z - HOUSE.z) * 1.1) < 27;
      if (biome === BIOME.REEF && h < SEA_LEVEL - 8 && !nearHouse) {
        const spire = fbm2(x * 0.19 + 3, z * 0.19 - 7, seed + 601, 2);
        if (spire > 0.46) {
          const tall = 1 + Math.floor((spire - 0.46) * 18);
          for (let y = h + 1; y <= Math.min(SEA_LEVEL - 4, h + tall); y += 1) set(x, y, z, y === h + tall ? BRAIN_CORAL : CORAL_STONE);
        }
      }
      // Ridge arches and fins.
      if (biome === BIOME.RIDGE && h > SEA_LEVEL - 16) {
        const fin = fbm2(x * 0.28 - 2, z * 0.28 + 5, seed + 733, 2);
        if (fin > 0.55) {
          const tall = 2 + Math.floor((fin - 0.55) * 22);
          for (let y = h + 1; y <= Math.min(SEA_LEVEL - 2, h + tall); y += 1) set(x, y, z, (y + x) % 5 === 0 ? MOSSY_BASALT : BASALT);
        }
      }
    }
  }

  const plants = [];
  const vents = [];
  const clams = [];
  const coralSites = [];
  const plant = (type, x, y, z, color, scale = 1) => {
    plants.push({ type, x: x + 0.5, y, z: z + 0.5, color, scale, phase: random() * Math.PI * 2 });
  };

  // ---- region life ----
  for (let z = 3; z < sizeZ - 3; z += 1) {
    for (let x = 3; x < sizeX - 3; x += 1) {
      const biome = biomeMap[x + z * sizeX];
      const h = heights[x + z * sizeX];
      const above = h + 1;
      const dHouse = Math.hypot(x - HOUSE.x, (z - HOUSE.z) * 1.1);
      const r = random();
      if (dHouse < 27) continue;
      if (biome === BIOME.KELP_FOREST) {
        if (r < 0.055 && get(x, above, z) === AIR) {
          const tall = 7 + Math.floor(random() * 17);
          for (let y = above; y < Math.min(SEA_LEVEL - 1, above + tall); y += 1) set(x, y, z, KELP);
          coralSites.push({ x, y: above, z, biome });
          if (r < 0.02) plant('kelpfrond', x + 1, above, z, '#6a9a4d', 0.6 + random() * 1.6);
        }
        if (r > 0.9) plant('kelpfrond', x, above, z, pick(random, ['#5f8f45', '#7aa451', '#4b7a3c']), 1 + random() * 1.6);
      } else if (biome === BIOME.SEAGRASS) {
        if (r < 0.34) plant('seagrass', x, above, z, pick(random, ['#5f8f5a', '#6e9b62', '#4e7c4c']), 0.7 + random() * 1.5);
        if (r > 0.975) plant('starfish', x, above, z, pick(random, ['#e08a6d', '#c96b8a', '#d9a04f']), 1);
      } else if (biome === BIOME.SAND_FLATS) {
        if (r < 0.12) plant('seagrass', x, above, z, '#6d9258', 0.5 + random() * 0.8);
        if (r > 0.975) plant('starfish', x, above, z, pick(random, ['#e08a6d', '#c96b8a', '#d9a04f']), 1);
        if (r > 0.992) {
          set(x, above, z, CLAM);
          clams.push({ x, y: above, z });
        }
        if (r > 0.93 && r <= 0.94) set(x, h, z, RIPPLED_SAND);
      } else if (biome === BIOME.REEF) {
        const coral = r;
        if (coral < 0.055) {
          const tall = 1 + Math.floor(random() * 3);
          for (let y = above; y < above + tall; y += 1) set(x, y, z, random() < 0.4 ? BRAIN_CORAL : CORAL_BRANCH);
          coralSites.push({ x, y: above, z, biome });
        } else if (coral > 0.935) {
          plant('fan', x, above, z, pick(random, ['#e07a9e', '#e89a52', '#a87fd0', '#4fc0b4', '#e8c95a']), 0.8 + random() * 1.3);
        } else if (coral > 0.905) {
          plant('anemone', x, above, z, pick(random, ['#e07a9e', '#e89a52', '#a87fd0', '#4fc0b4', '#e8c95a']), 0.7 + random() * 0.9);
        }
        if (r > 0.991) {
          set(x, above, z, SPONGE);
        }
        if (r > 0.993) {
          set(x, above, z, CLAM);
          clams.push({ x, y: above, z });
        }
      } else if (biome === BIOME.TRENCH) {
        // Glow-ore is precious: a few small clusters, not a lit-up trench floor.
        if (r < 0.0012) set(x, above, z, GLOW_ORE);
        if (r > 0.96) plant('fan', x, above, z, pick(random, ['#4fc0b4', '#a87fd0', '#e07a9e']), 0.6 + random() * 0.8);
      } else if (biome === BIOME.RIDGE) {
        if (r > 0.7) plant('anemone', x, above, z, pick(random, ['#e89a52', '#e8c95a', '#e07a9e']), 0.5 + random() * 0.7);
      }
    }
  }

  // ---- the shell house and the wreck ----
  const colTop = (x, z) => {
    for (let y = maxY - 1; y >= 0; y -= 1) if (get(x, y, z) !== AIR) return y;
    return 0;
  };
  const worldApi = { inBounds, set, get, surfaceY: colTop, isSolid: (x, y, z) => get(x, y, z) !== AIR, sizeX, sizeZ, maxY };
  const house = buildShellHouse(worldApi);
  const wreck = buildWreck(worldApi, seed, random);

  // ---- the reef apron around the shell house ----
  // The region pass leaves a clear margin around the house, which read as one flat pink carpet. Break
  // it into pale sand, rippled sand bands and gravel, with coral clumps standing proud of it, seagrass
  // tufts, fans, starfish, shells and a few dark rocks.
  const bareFloor = new Set([BRAIN_CORAL, CORAL_STONE, SAND, RIPPLED_SAND, GRAVEL]);
  const fanColors = ['#e07a9e', '#e89a52', '#a87fd0', '#4fc0b4', '#e8c95a'];
  for (let z = HOUSE.z - 30; z <= HOUSE.z + 30; z += 1) {
    for (let x = HOUSE.x - 30; x <= HOUSE.x + 30; x += 1) {
      if (x < 3 || z < 3 || x >= sizeX - 3 || z >= sizeZ - 3) continue;
      const d = Math.hypot(x - HOUSE.x, (z - HOUSE.z) * 1.1);
      if (d < 11.5 || d > 30) continue;
      const h = heights[x + z * sizeX];
      if (!bareFloor.has(get(x, h, z)) || get(x, h + 1, z) !== AIR) continue;
      const patch = fbm2(x * 0.16 + 4, z * 0.16 - 9, seed + 907, 2);
      const grain = noise2(x * 0.5, z * 0.5, seed + 1217);
      const r = random();
      if (patch > 0.4) {
        // A coral clump: one to three blocks tall, topped with brain coral or a branching finger.
        const tall = 1 + Math.min(2, Math.floor((patch - 0.4) * 10));
        for (let y = h + 1; y <= h + tall; y += 1) {
          set(x, y, z, y === h + tall && r < 0.55 ? BRAIN_CORAL : CORAL_STONE);
        }
        coralSites.push({ x, y: h + 1, z, biome: BIOME.REEF });
        if (r > 0.55) plant('fan', x, h + tall + 1, z, pick(random, fanColors), 0.7 + random() * 1.1);
        else if (r < 0.12) plant('anemone', x, h + tall + 1, z, pick(random, fanColors), 0.6 + random() * 0.7);
      } else {
        set(x, h, z, grain > 0.42 ? RIPPLED_SAND : grain < -0.5 ? GRAVEL : SAND);
        if (r < 0.09) plant('seagrass', x, h + 1, z, pick(random, ['#5f8f5a', '#6e9b62', '#4e7c4c']), 0.7 + random() * 1.3);
        else if (r > 0.975) plant('starfish', x, h + 1, z, pick(random, ['#e08a6d', '#c96b8a', '#d9a04f']), 1);
        else if (r > 0.989) {
          set(x, h + 1, z, CLAM);
          clams.push({ x, y: h + 1, z });
        } else if (r > 0.9955) {
          set(x, h + 1, z, r > 0.998 ? BASALT : GRAVEL);
        }
      }
    }
  }

  // ---- air vents: bubbling columns that refill a diver's breath ----
  const ventSites = [
    [HOUSE.x + 14, HOUSE.z + 15], [HOUSE.x - 16, HOUSE.z + 6], [30, 52], [24, 88],
    [56, 130], [88, 132], [116, 128], [136, 114], [140, 40], [58, 20],
  ];
  for (const [vx, vz] of ventSites) {
    if (vx < 4 || vz < 4 || vx >= sizeX - 4 || vz >= sizeZ - 4) continue;
    const vy = heights[vx + vz * sizeX];
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        if (Math.abs(dx) + Math.abs(dz) > 1) continue;
        if (get(vx + dx, vy + 1, vz + dz) === AIR) set(vx + dx, vy + 1, vz + dz, GLOW_ORE);
      }
    }
    set(vx, vy + 1, vz, AIR);
    vents.push({ x: vx + 0.5, y: vy + 1, z: vz + 0.5, height: 14 + Math.floor(random() * 12), radius: 3.4 });
  }

  // ---- arches on the ridge ----
  for (let a = 0; a < 3; a += 1) {
    const ax = 124 + Math.floor(random() * 24);
    const az = 22 + Math.floor(random() * 48);
    const by = heights[ax + az * sizeX] + 1;
    const span = 5 + Math.floor(random() * 3);
    for (let i = 0; i <= span; i += 1) {
      const lift = Math.round(Math.sin((i / span) * Math.PI) * 4);
      for (let y = by; y <= by + lift + 1; y += 1) set(ax + i, y, az, (i + y) % 4 === 0 ? MOSSY_BASALT : BASALT);
      if (i === 0 || i === span) {
        for (let d = -1; d <= 1; d += 1) for (let y = by; y <= by + 2; y += 1) set(ax + i, y, az + d, BASALT);
      }
    }
  }

  const spawn = house.spawn;
  return {
    blocks,
    heights,
    biomeMap,
    spawn,
    house,
    wreck,
    plants,
    vents,
    clams,
    seed,
  };
}

function inBounds(x, y, z) {
  return x >= 0 && y >= 0 && z >= 0 && x < WORLD.sizeX && y < WORLD.height && z < WORLD.sizeZ;
}
