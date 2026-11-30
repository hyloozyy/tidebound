// TIDEBOUND · DEEP — regions of the sea floor (see README).
// Seven regions, each with a floor height of its own and a top block of its own: warm sand flats, the
// coral reef that holds the shell house, a kelp forest, a seagrass meadow, a basalt ridge, the dark
// trench and a flat shelf for the wreck. Noise ruffles every border, so no region is a rectangle.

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

export const BIOME_NAMES = [
  'Sand Flats',
  'Coral Reef',
  'Kelp Forest',
  'Seagrass Meadow',
  'Basalt Ridge',
  'The Trench',
  'Wreck Shelf',
];

const REEF_RADIUS = 21;
const RIDGE_EDGE_X = 114;
const TRENCH_MID_Z = 129;

/** Which region a column falls in. Ridge and trench are tested early so their borders stay crisp. */
export function biomeAt(x, z, seed) {
  const wobble = noise2(x * 0.08, z * 0.08, seed + 311) * 5;

  const offX = x - HOUSE.x;
  const offZ = z - HOUSE.z;
  if (Math.hypot(offX, offZ * 1.25) < REEF_RADIUS + wobble) return BIOME.REEF;
  if (z > 108 + wobble && z < 150 && x > 16 && x < 144) return BIOME.TRENCH;
  if (x > RIDGE_EDGE_X + wobble && z < 86) return BIOME.RIDGE;
  if (x < 46 + wobble && z < 124) return BIOME.KELP_FOREST;
  if (z < 36 + wobble || (z < 70 && x > 118)) return BIOME.SEAGRASS;
  if (x > 96 && z > 88 && z < 110) return BIOME.WRECK_SHELF;

  // Everything else is flats, speckled with patches of reef.
  const patch = fbm2(x * 0.026, z * 0.026, seed + 97, 3);
  return patch > 0.12 ? BIOME.REEF : BIOME.SAND_FLATS;
}

/** Height of the top solid block in a column, before the surface block is chosen. */
export function floorHeight(x, z, biome, seed) {
  const broad = fbm2(x * 0.045, z * 0.045, seed + 17, 3);
  const detail = fbm2(x * 0.14, z * 0.14, seed + 61, 2);
  let height = 34;

  switch (biome) {
    case BIOME.SAND_FLATS:
      height = 36 + broad * 2.2 + detail * 0.6;
      break;
    case BIOME.REEF: {
      height = 34 + broad * 2.6 + detail * 1.2;
      const mound = Math.max(0, fbm2(x * 0.11 + 8, z * 0.11 - 4, seed + 203, 2));
      height += mound * mound * 7;
      break;
    }
    case BIOME.KELP_FOREST:
      height = 31.5 + broad * 2.4 + detail * 0.8;
      break;
    case BIOME.SEAGRASS:
      height = 35 + broad * 1.5 + detail * 0.4;
      break;
    case BIOME.RIDGE: {
      const spine = Math.max(0, fbm2(x * 0.06 - 4, z * 0.06 + 9, seed + 149, 3));
      height = 35 + spine * 13 + detail * 1.2;
      break;
    }
    case BIOME.TRENCH: {
      // Deep in the middle of the trench, shallower toward its shoulders.
      const depth = 1 - Math.min(1, Math.abs(z - TRENCH_MID_Z) / 21);
      height = 17 + broad * 2.4 + depth * 5 + detail * 0.8;
      break;
    }
    case BIOME.WRECK_SHELF:
      height = 34.5 + broad * 1.2;
      break;
    default:
      break;
  }

  // Flatten a shelf for the shell house and blend it out into the reef.
  const away = Math.hypot(x - HOUSE.x, (z - HOUSE.z) * 1.1);
  if (away < 15) {
    height = HOUSE.floor;
  } else if (away < 21) {
    height = HOUSE.floor + (height - HOUSE.floor) * ((away - 15) / 6);
  }

  return Math.max(4, Math.min(51, Math.round(height)));
}

/** The block capping a column, chosen by region with a little noise to break up the field. */
export function surfaceBlock(x, z, biome, height, seed) {
  const grain = noise2(x * 0.33, z * 0.33, seed + 811);
  const patch = fbm2(x * 0.09, z * 0.09, seed + 421, 2);

  switch (biome) {
    case BIOME.SAND_FLATS:
      if (grain > 0.58) return GRAVEL;
      if (patch > 0.24) return RIPPLED_SAND;
      return SAND;
    case BIOME.REEF:
      if (grain > 0.4) return BRAIN_CORAL;
      if (patch > 0.1) return CORAL_STONE;
      if (grain < -0.55) return GRAVEL;
      return SAND;
    case BIOME.KELP_FOREST:
      return patch < -0.35 ? GRAVEL : SAND;
    case BIOME.SEAGRASS:
      return grain > 0.6 ? RIPPLED_SAND : SAND;
    case BIOME.RIDGE:
      return grain > 0.1 || height > 42 ? MOSSY_BASALT : BASALT;
    case BIOME.TRENCH:
      return grain > 0.35 ? GRAVEL : BASALT;
    default:
      return grain > 0.5 ? GRAVEL : SAND;
  }
}

/** Is there water column left above a column, i.e. room for coral and kelp to grow? */
export function openSeaAbove(height) {
  return height < WORLD.height - 2;
}
