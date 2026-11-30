// TIDEBOUND · DEEP — the seeded reef (see README).
// One 160 by 160 by 64 tank of sea, generated in a single pass: sand flats, the reef the shell house
// stands on, a kelp forest, a seagrass meadow, a basalt ridge with arches over it, a trench with
// glow-ore and vents, and a flat shelf for the wreck. Life is scattered per region, then the two
// hand-built structures are dropped in and the ground around the house is dressed.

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

/** Is this cell inside the tank at all? */
function inBounds(x, y, z) {
  const inside = x >= 0 && y >= 0 && z >= 0;
  return inside && x < WORLD.sizeX && y < WORLD.height && z < WORLD.sizeZ;
}

export function generateWorld(seed) {
  const { sizeX, sizeZ, height: maxY } = WORLD;
  const blocks = new Uint8Array(sizeX * maxY * sizeZ);
  const heights = new Int16Array(sizeX * sizeZ);
  const biomeMap = new Uint8Array(sizeX * sizeZ);
  const rand = createRandom(seed ^ 0x5ea51de);

  const index = (x, y, z) => x + z * sizeX + y * sizeX * sizeZ;
  const set = (x, y, z, id) => {
    if (!inBounds(x, y, z)) return;
    blocks[index(x, y, z)] = id;
  };
  const get = (x, y, z) => {
    if (!inBounds(x, y, z)) return AIR;
    return blocks[index(x, y, z)];
  };

  // ---- the floor, column by column ----
  for (let z = 0; z < sizeZ; z += 1) {
    for (let x = 0; x < sizeX; x += 1) {
      const biome = biomeAt(x, z, seed);
      const top = floorHeight(x, z, biome, seed);

      heights[x + z * sizeX] = top;
      biomeMap[x + z * sizeX] = biome;

      for (let y = 0; y <= top; y += 1) {
        let id;
        if (y === top) {
          id = surfaceBlock(x, z, biome, top, seed);
        } else if (y > top - 4) {
          id = biome === BIOME.TRENCH || biome === BIOME.RIDGE ? GRAVEL : SAND;
        } else if (y < 4) {
          id = BASALT;
        } else if ((y + x + z) % 17 === 0) {
          id = BASALT;
        } else {
          id = y > top - 12 ? CORAL_STONE : BASALT;
        }
        set(x, y, z, id);
      }

      // The reef occasionally climbs into a spire, except on the house's own pad.
      const nearHouse = Math.hypot(x - HOUSE.x, (z - HOUSE.z) * 1.1) < 27;
      if (biome === BIOME.REEF && top < SEA_LEVEL - 8 && !nearHouse) {
        const spire = fbm2(x * 0.19 + 3, z * 0.19 - 7, seed + 601, 2);
        if (spire > 0.46) {
          const tall = 1 + Math.floor((spire - 0.46) * 18);
          const peak = Math.min(SEA_LEVEL - 4, top + tall);
          for (let y = top + 1; y <= peak; y += 1) {
            set(x, y, z, y === top + tall ? BRAIN_CORAL : CORAL_STONE);
          }
        }
      }

      // The ridge grows fins and arches of its own.
      if (biome === BIOME.RIDGE && top > SEA_LEVEL - 16) {
        const fin = fbm2(x * 0.28 - 2, z * 0.28 + 5, seed + 733, 2);
        if (fin > 0.55) {
          const tall = 2 + Math.floor((fin - 0.55) * 22);
          const peak = Math.min(SEA_LEVEL - 2, top + tall);
          for (let y = top + 1; y <= peak; y += 1) {
            set(x, y, z, (y + x) % 5 === 0 ? MOSSY_BASALT : BASALT);
          }
        }
      }
    }
  }

  const plants = [];
  const vents = [];
  const clams = [];
  const coralSites = [];

  // Plants are recorded, not built: plants.js turns this list into instanced meshes.
  const addPlant = (type, x, y, z, color, scale = 1) => {
    plants.push({
      type,
      x: x + 0.5,
      y,
      z: z + 0.5,
      color,
      scale,
      phase: rand() * Math.PI * 2,
    });
  };

  const WARM_ROCK = ['#e08a6d', '#c96b8a', '#d9a04f', '#f0b27a', '#8f6fd0'];
  const FAN_COLORS = ['#e07a9e', '#e89a52', '#a87fd0', '#4fc0b4', '#e8c95a', '#ff9f6b', '#7fd2ff'];
  const BLADE_COLORS = ['#5f8f5a', '#6e9b62', '#4e7c4c', '#8fbb6d', '#a8c98a'];
  const KELP_COLORS = ['#5f8f45', '#7aa451', '#4b7a3c', '#8ab55c'];

  // ---- life, region by region ----
  for (let z = 3; z < sizeZ - 3; z += 1) {
    for (let x = 3; x < sizeX - 3; x += 1) {
      const biome = biomeMap[x + z * sizeX];
      const top = heights[x + z * sizeX];
      const above = top + 1;
      const fromHouse = Math.hypot(x - HOUSE.x, (z - HOUSE.z) * 1.1);
      const r = rand();

      if (fromHouse < 27) continue;

      if (biome === BIOME.KELP_FOREST) {
        if (r < 0.055 && get(x, above, z) === AIR) {
          const tall = 7 + Math.floor(rand() * 17);
          const peak = Math.min(SEA_LEVEL - 1, above + tall);
          for (let y = above; y < peak; y += 1) set(x, y, z, KELP);
          coralSites.push({ x, y: above, z, biome });
          if (r < 0.02) addPlant('kelpfrond', x + 1, above, z, '#6a9a4d', 0.6 + rand() * 1.6);
        }
        if (r > 0.9) {
          addPlant('kelpfrond', x, above, z, pick(rand, KELP_COLORS), 1 + rand() * 1.6);
        }
      } else if (biome === BIOME.SEAGRASS) {
        if (r < 0.34) {
          addPlant('seagrass', x, above, z, pick(rand, BLADE_COLORS), 0.7 + rand() * 1.5);
        }
        if (r > 0.975) addPlant('starfish', x, above, z, pick(rand, WARM_ROCK), 1);
      } else if (biome === BIOME.SAND_FLATS) {
        if (r < 0.12) addPlant('seagrass', x, above, z, '#6d9258', 0.5 + rand() * 0.8);
        if (r > 0.975) addPlant('starfish', x, above, z, pick(rand, WARM_ROCK), 1);
        if (r > 0.992) {
          set(x, above, z, CLAM);
          clams.push({ x, y: above, z });
        }
        if (r > 0.93 && r <= 0.94) set(x, top, z, RIPPLED_SAND);
      } else if (biome === BIOME.REEF) {
        if (r < 0.055) {
          const tall = 1 + Math.floor(rand() * 3);
          for (let y = above; y < above + tall; y += 1) {
            set(x, y, z, rand() < 0.4 ? BRAIN_CORAL : CORAL_BRANCH);
          }
          coralSites.push({ x, y: above, z, biome });
        } else if (r > 0.935) {
          addPlant('fan', x, above, z, pick(rand, FAN_COLORS), 0.8 + rand() * 1.3);
        } else if (r > 0.905) {
          addPlant('anemone', x, above, z, pick(rand, FAN_COLORS), 0.7 + rand() * 0.9);
        } else if (r > 0.875) {
          addPlant('tube', x, above, z, pick(rand, FAN_COLORS), 0.8 + rand() * 1.1);
        }
        if (r > 0.991) set(x, above, z, SPONGE);
        if (r > 0.993) {
          set(x, above, z, CLAM);
          clams.push({ x, y: above, z });
        }
      } else if (biome === BIOME.TRENCH) {
        // Glow-ore stays precious down here: small clusters, not a lit floor.
        if (r < 0.0012) set(x, above, z, GLOW_ORE);
        if (r > 0.96) {
          addPlant('fan', x, above, z, pick(rand, ['#4fc0b4', '#a87fd0', '#e07a9e']), 0.6 + rand() * 0.8);
        }
      } else if (biome === BIOME.RIDGE) {
        if (r > 0.7) {
          addPlant('anemone', x, above, z, pick(rand, ['#e89a52', '#e8c95a', '#e07a9e']), 0.5 + rand() * 0.7);
        }
      }
    }
  }

  // ---- the two built landmarks ----
  const columnTop = (x, z) => {
    for (let y = maxY - 1; y >= 0; y -= 1) {
      if (get(x, y, z) !== AIR) return y;
    }
    return 0;
  };

  const worldApi = {
    inBounds,
    set,
    get,
    surfaceY: columnTop,
    isSolid: (x, y, z) => get(x, y, z) !== AIR,
    sizeX,
    sizeZ,
    maxY,
  };

  const house = buildShellHouse(worldApi);
  const wreck = buildWreck(worldApi, seed, rand);

  // ---- the apron around the house ----
  // The region pass keeps its distance, which left one flat pink carpet. This breaks the ring into
  // pale sand, rippled bands and gravel, with coral clumps standing proud and tufts, fans, starfish,
  // shells and the odd dark rock between them.
  const bare = new Set([BRAIN_CORAL, CORAL_STONE, SAND, RIPPLED_SAND, GRAVEL]);

  for (let z = HOUSE.z - 30; z <= HOUSE.z + 30; z += 1) {
    for (let x = HOUSE.x - 30; x <= HOUSE.x + 30; x += 1) {
      if (x < 3 || z < 3 || x >= sizeX - 3 || z >= sizeZ - 3) continue;

      const away = Math.hypot(x - HOUSE.x, (z - HOUSE.z) * 1.1);
      if (away < 11.5 || away > 30) continue;

      const top = heights[x + z * sizeX];
      if (!bare.has(get(x, top, z)) || get(x, top + 1, z) !== AIR) continue;

      const patch = fbm2(x * 0.16 + 4, z * 0.16 - 9, seed + 907, 2);
      const grain = noise2(x * 0.5, z * 0.5, seed + 1217);
      const r = rand();

      if (patch > 0.4) {
        // A coral clump, one to three blocks tall and crowned.
        const tall = 1 + Math.min(2, Math.floor((patch - 0.4) * 10));
        for (let y = top + 1; y <= top + tall; y += 1) {
          set(x, y, z, y === top + tall && r < 0.55 ? BRAIN_CORAL : CORAL_STONE);
        }
        coralSites.push({ x, y: top + 1, z, biome: BIOME.REEF });

        if (r > 0.55) {
          addPlant('fan', x, top + tall + 1, z, pick(rand, FAN_COLORS), 0.7 + rand() * 1.1);
        } else if (r < 0.12) {
          addPlant('anemone', x, top + tall + 1, z, pick(rand, FAN_COLORS), 0.6 + rand() * 0.7);
        } else if (r > 0.4) {
          addPlant('tube', x, top + tall + 1, z, pick(rand, FAN_COLORS), 0.7 + rand() * 0.9);
        }
      } else {
        const cap = grain > 0.42 ? RIPPLED_SAND : grain < -0.5 ? GRAVEL : SAND;
        set(x, top, z, cap);

        if (r < 0.09) {
          addPlant('seagrass', x, top + 1, z, pick(rand, BLADE_COLORS), 0.7 + rand() * 1.3);
        } else if (r > 0.975) {
          addPlant('starfish', x, top + 1, z, pick(rand, WARM_ROCK), 1);
        } else if (r > 0.989) {
          set(x, top + 1, z, CLAM);
          clams.push({ x, y: top + 1, z });
        } else if (r > 0.9955) {
          set(x, top + 1, z, r > 0.998 ? BASALT : GRAVEL);
        }
      }
    }
  }

  // ---- air vents: bubbling columns that refill a diver's breath ----
  const ventSites = [
    [HOUSE.x + 14, HOUSE.z + 15],
    [HOUSE.x - 16, HOUSE.z + 6],
    [30, 52],
    [24, 88],
    [56, 130],
    [88, 132],
    [116, 128],
    [136, 114],
    [140, 40],
    [58, 20],
  ];

  for (const [vx, vz] of ventSites) {
    if (vx < 4 || vz < 4 || vx >= sizeX - 4 || vz >= sizeZ - 4) continue;

    const vy = heights[vx + vz * sizeX];

    // A plus of glow-ore around the mouth, so the vent is findable from a distance.
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        if (Math.abs(dx) + Math.abs(dz) > 1) continue;
        if (get(vx + dx, vy + 1, vz + dz) === AIR) set(vx + dx, vy + 1, vz + dz, GLOW_ORE);
      }
    }

    set(vx, vy + 1, vz, AIR);
    vents.push({
      x: vx + 0.5,
      y: vy + 1,
      z: vz + 0.5,
      height: 14 + Math.floor(rand() * 12),
      radius: 3.4,
    });
  }

  // ---- three arches over the ridge ----
  for (let a = 0; a < 3; a += 1) {
    const ax = 124 + Math.floor(rand() * 24);
    const az = 22 + Math.floor(rand() * 48);
    const base = heights[ax + az * sizeX] + 1;
    const span = 5 + Math.floor(rand() * 3);

    for (let i = 0; i <= span; i += 1) {
      const lift = Math.round(Math.sin((i / span) * Math.PI) * 4);
      for (let y = base; y <= base + lift + 1; y += 1) {
        set(ax + i, y, az, (i + y) % 4 === 0 ? MOSSY_BASALT : BASALT);
      }
      // Feet at both ends, three blocks deep.
      if (i === 0 || i === span) {
        for (let d = -1; d <= 1; d += 1) {
          for (let y = base; y <= base + 2; y += 1) set(ax + i, y, az + d, BASALT);
        }
      }
    }
  }

  return {
    blocks,
    heights,
    biomeMap,
    spawn: house.spawn,
    house,
    wreck,
    plants,
    vents,
    clams,
    seed,
  };
}
