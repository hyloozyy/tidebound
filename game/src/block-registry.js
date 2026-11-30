// TIDEBOUND · DEEP — the block table (see README).
// Nineteen materials make up the reef, and this is the only place that says what each one is: its
// atlas tiles (two to four hand-drawn variants), how long it takes to mine, how many currents it
// survives, whether it is glass, whether it gives off light, and whether the diver can swim through
// it. All of it is original: sand, basalt, coral, shell, pearl brick, driftwood, kelp, sponge, ore.

export const AIR = 0;
export const SAND = 1;
export const RIPPLED_SAND = 2;
export const GRAVEL = 3;
export const BASALT = 4;
export const MOSSY_BASALT = 5;
export const CORAL_STONE = 6;
export const BRAIN_CORAL = 7;
export const SEA_GLASS = 8;
export const SHELL_PLATE = 9;
export const PEARL_BRICK = 10;
export const DRIFTWOOD = 11;
export const KELP = 12;
export const SPONGE = 13;
export const GLOW_ORE = 14;
export const LANTERN_JELLY = 15;
export const CLAM = 16;
export const CORAL_BRANCH = 17;
export const CHEST = 18;
export const RIDGE_SHELL = 19;

/**
 * One row per block, indexed by its id. `tile` is the first atlas cell, `variants` how many were
 * painted after it, `solid` whether the body stops the diver, `opaque` whether it hides the face
 * behind it, `glass` whether it belongs to the transparent pass, `passable` for the fronds a diver
 * swims through, `cutout` for alpha-tested foliage, `glow` a block's own light from 0 to 1 with the
 * colour in `glowColor`, `hardness` the seconds of holding to break it, `strength` the crack stages
 * it survives, and `collect` the find it holds.
 */
export const BLOCKS = [
  {
    id: AIR, name: 'Sea', tile: 0, variants: 0,
    solid: false, opaque: false, hardness: 0, strength: 0,
  },
  {
    id: SAND, name: 'Sand', tile: 0, variants: 3,
    solid: true, opaque: true, hardness: 0.42, strength: 1,
  },
  {
    id: RIPPLED_SAND, name: 'Rippled Sand', tile: 3, variants: 3,
    solid: true, opaque: true, hardness: 0.42, strength: 1,
  },
  {
    id: GRAVEL, name: 'Gravel', tile: 6, variants: 3,
    solid: true, opaque: true, hardness: 0.5, strength: 2,
  },
  {
    id: BASALT, name: 'Basalt', tile: 9, variants: 3,
    solid: true, opaque: true, hardness: 1.15, strength: 4,
  },
  {
    id: MOSSY_BASALT, name: 'Mossy Basalt', tile: 12, variants: 2,
    solid: true, opaque: true, hardness: 1.05, strength: 4,
  },
  {
    id: CORAL_STONE, name: 'Coral Stone', tile: 14, variants: 3,
    solid: true, opaque: true, hardness: 0.75, strength: 2,
  },
  {
    id: BRAIN_CORAL, name: 'Brain Coral', tile: 17, variants: 2,
    solid: true, opaque: true, hardness: 0.85, strength: 2,
  },
  {
    id: SEA_GLASS, name: 'Sea-glass', tile: 19, variants: 2,
    solid: true, opaque: false, glass: true, hardness: 0.65, strength: 1,
  },
  {
    id: SHELL_PLATE, name: 'Shell Plate', tile: 21, variants: 3,
    solid: true, opaque: true, hardness: 1.7, strength: 6,
  },
  {
    id: PEARL_BRICK, name: 'Pearl Brick', tile: 24, variants: 2,
    solid: true, opaque: true, hardness: 1.45, strength: 5,
  },
  {
    id: DRIFTWOOD, name: 'Driftwood Planks', tile: 26, variants: 3,
    solid: true, opaque: true, hardness: 0.65, strength: 2,
  },
  {
    id: KELP, name: 'Kelp Bundle', tile: 29, variants: 2,
    solid: false, opaque: false, passable: true, cutout: true, hardness: 0.22, strength: 1,
  },
  {
    id: SPONGE, name: 'Sponge Block', tile: 31, variants: 2,
    solid: true, opaque: true, hardness: 0.38, strength: 1,
  },
  {
    id: GLOW_ORE, name: 'Glow-ore', tile: 33, variants: 3,
    solid: true, opaque: true, glow: 0.95, glowColor: '#4fe8cf', hardness: 1.35, strength: 5,
  },
  {
    id: LANTERN_JELLY, name: 'Lantern Jelly', tile: 36, variants: 2,
    solid: true, opaque: true, glow: 0.9, glowColor: '#ffbf66', hardness: 0.45, strength: 2,
  },
  {
    id: CLAM, name: 'Giant Clam', tile: 38, variants: 2,
    solid: true, opaque: true, hardness: 0.8, strength: 2,
    glow: 0.12, glowColor: '#bfefff', collect: 'pearl',
  },
  {
    id: CORAL_BRANCH, name: 'Coral Branch', tile: 40, variants: 3,
    solid: false, opaque: false, passable: true, cutout: true, hardness: 0.5, strength: 1,
  },
  {
    id: CHEST, name: 'Treasure Chest', tile: 43, variants: 1,
    solid: true, opaque: true, hardness: 0.9, strength: 3, collect: 'treasure',
  },
  {
    id: RIDGE_SHELL, name: 'Ridge Shell', tile: 44, variants: 1,
    solid: true, opaque: true, hardness: 1.6, strength: 6,
  },
];

/** Tiles the atlas must hold: the sum of every block's painted variants. */
export const TOTAL_TILES = BLOCKS.reduce((painted, block) => painted + (block.variants ?? 0), 0);

/** The eight buildable materials on the hotbar, keys 1 through 8. */
export const HOTBAR = [
  SHELL_PLATE,
  DRIFTWOOD,
  SAND,
  CORAL_STONE,
  BASALT,
  SEA_GLASS,
  GLOW_ORE,
  LANTERN_JELLY,
];

/** What a fresh dive starts with: enough shell plate to close a wall, and light to find it again. */
export const STARTING_BLOCKS = [
  [SHELL_PLATE, 14],
  [DRIFTWOOD, 10],
  [SAND, 18],
  [CORAL_STONE, 8],
  [BASALT, 6],
  [SEA_GLASS, 4],
  [GLOW_ORE, 1],
  [LANTERN_JELLY, 3],
];

/** A block's row by id, with the sea standing in for anything unknown. */
export function blockOf(id) {
  return BLOCKS[id] ?? BLOCKS[0];
}
