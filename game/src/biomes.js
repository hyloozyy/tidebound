// TIDEBOUND DEEP — biomes — see README
// The sea floor's regions and their shapes. Seven places, each with its own height and its own top
// block: warm sand flats, the coral reef around the shell house, the kelp forest, the seagrass meadow,
// the basalt ridge, the dark trench and a flat wreck shelf. Noise picks the edges so no region is a
// perfect rectangle.

import {
  BASALT,
  BRAIN_CORAL,
  CORAL_STONE,
  GRAVEL,
  MOSSY_BASALT,
  RIPPLED_SAND,
  SAND,
} from './block-registry.js';
import { HOUSE, WORLD } from './config.js';
import { fbm2, noise2 } from './random.js';

export const BIOME = {
  SAND_FLATS: 0,
  REEF: 1,
  KELP_FOREST: 2,
  SEAGRASS: 3,
  RIDGE: 4,
  TRENCH: 5,
  WRECK_SHELF: 6,
};

export const BIOME_NAMES = ['Sand Flats', 'Coral Reef', 'Kelp Forest', 'Seagrass Meadow', 'Basalt Ridge', 'The Trench', 'Wreck Shelf'];

/** Which region a column belongs to. Trench and ridge are placed first so their edges stay firm. */
export function biomeAt(x, z, seed) {
  const edge = noise2(x * 0.08, z * 0.08, seed + 311) * 5;
  const dx = x - HOUSE.x;
  const dz = z - HOUSE.z;
  if (Math.hypot(dx, dz * 1.25) < 21 + edge) return BIOME.REEF;
  if (z > 108 + edge && z < 150 && x > 16 && x < 144) return BIOME.TRENCH;
  if (x > 114 + edge && z < 86) return BIOME.RIDGE;
  if (x < 46 + edge && z < 124) return BIOME.KELP_FOREST;
  if (z < 36 + edge || (z < 70 && x > 118)) return BIOME.SEAGRASS;
  if (x > 96 && z > 88 && z < 110) return BIOME.WRECK_SHELF;
  const patch = fbm2(x * 0.026, z * 0.026, seed + 97, 3);
  return patch > 0.12 ? BIOME.REEF : BIOME.SAND_FLATS;
}

/** The top solid block's height in a column. */
export function floorHeight(x, z, biome, seed) {
  const broad = fbm2(x * 0.045, z * 0.045, seed + 17, 3);
  const detail = fbm2(x * 0.14, z * 0.14, seed + 61, 2);
  let h = 34;
  if (biome === BIOME.SAND_FLATS) h = 36 + broad * 2.2 + detail * 0.6;
  else if (biome === BIOME.REEF) {
    h = 34 + broad * 2.6 + detail * 1.2;
    const mound = Math.max(0, fbm2(x * 0.11 + 8, z * 0.11 - 4, seed + 203, 2));
    h += mound * mound * 7;
  } else if (biome === BIOME.KELP_FOREST) h = 31.5 + broad * 2.4 + detail * 0.8;
  else if (biome === BIOME.SEAGRASS) h = 35 + broad * 1.5 + detail * 0.4;
  else if (biome === BIOME.RIDGE) {
    const ridge = Math.max(0, fbm2(x * 0.06 - 4, z * 0.06 + 9, seed + 149, 3));
    h = 35 + ridge * 13 + detail * 1.2;
  } else if (biome === BIOME.TRENCH) {
    const depth = 1 - Math.min(1, Math.abs(z - 129) / 21);
    h = 17 + broad * 2.4 + depth * 5 + detail * 0.8;
  } else if (biome === BIOME.WRECK_SHELF) h = 34.5 + broad * 1.2;

  // The shell house sits on a flattened reef shelf.
  const d = Math.hypot(x - HOUSE.x, (z - HOUSE.z) * 1.1);
  if (d < 15) h = HOUSE.floor;
  else if (d < 21) h = HOUSE.floor + (h - HOUSE.floor) * ((d - 15) / 6);
  return Math.max(4, Math.min(51, Math.round(h)));
}

/** The block that caps a column, by region and a little noise. */
export function surfaceBlock(x, z, biome, height, seed) {
  const n = noise2(x * 0.33, z * 0.33, seed + 811);
  const m = fbm2(x * 0.09, z * 0.09, seed + 421, 2);
  if (biome === BIOME.SAND_FLATS) {
    if (n > 0.58) return GRAVEL;
    if (m > 0.24) return RIPPLED_SAND;
    return SAND;
  }
  if (biome === BIOME.REEF) {
    if (n > 0.4) return BRAIN_CORAL;
    if (m > 0.1) return CORAL_STONE;
    if (n < -0.55) return GRAVEL;
    return SAND;
  }
  if (biome === BIOME.KELP_FOREST) return m < -0.35 ? GRAVEL : SAND;
  if (biome === BIOME.SEAGRASS) return n > 0.6 ? RIPPLED_SAND : SAND;
  if (biome === BIOME.RIDGE) return n > 0.1 || height > 42 ? MOSSY_BASALT : BASALT;
  if (biome === BIOME.TRENCH) return n > 0.35 ? GRAVEL : BASALT;
  return n > 0.5 ? GRAVEL : SAND;
}

/** Whether a column is a good place for a coral or a kelp holdfast. */
export function openSeaAbove(height) {
  return height < WORLD.height - 2;
}
