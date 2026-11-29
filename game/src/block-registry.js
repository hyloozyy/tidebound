// TIDEBOUND DEEP — block registry — see README
// The block table: the nineteen materials the sea floor is made of, what each one is worth, and how
// it behaves. Every block has an atlas tile range (2 to 4 hand-painted variants), a hardness for
// mining, a strength that decides how many deep currents it survives, and flags for glass, glow and
// the passable kelp fronds. Nothing here is borrowed from another game.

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
 * A block's row. `tile` is its first atlas tile, `variants` how many were painted, `solid` whether
 * the body collides, `opaque` whether it hides the face behind it, `glass` whether it is drawn in
 * the transparent pass, `glow` its own light (0 to 1), `hardness` seconds of holding to break,
 * `strength` crack stages it survives, `collect` what breaking it gives the diver.
 */
export const BLOCKS = [
  { id: 0, name: 'Sea', tile: 0, variants: 0, solid: false, opaque: false, hardness: 0, strength: 0 },
  { id: 1, name: 'Sand', tile: 0, variants: 3, solid: true, opaque: true, hardness: 0.42, strength: 1 },
  { id: 2, name: 'Rippled Sand', tile: 3, variants: 3, solid: true, opaque: true, hardness: 0.42, strength: 1 },
  { id: 3, name: 'Gravel', tile: 6, variants: 3, solid: true, opaque: true, hardness: 0.5, strength: 2 },
  { id: 4, name: 'Basalt', tile: 9, variants: 3, solid: true, opaque: true, hardness: 1.15, strength: 4 },
  { id: 5, name: 'Mossy Basalt', tile: 12, variants: 2, solid: true, opaque: true, hardness: 1.05, strength: 4 },
  { id: 6, name: 'Coral Stone', tile: 14, variants: 3, solid: true, opaque: true, hardness: 0.75, strength: 2 },
  { id: 7, name: 'Brain Coral', tile: 17, variants: 2, solid: true, opaque: true, hardness: 0.85, strength: 2 },
  { id: 8, name: 'Sea-glass', tile: 19, variants: 2, solid: true, opaque: false, glass: true, hardness: 0.65, strength: 1 },
  { id: 9, name: 'Shell Plate', tile: 21, variants: 3, solid: true, opaque: true, hardness: 1.7, strength: 6 },
  { id: 10, name: 'Pearl Brick', tile: 24, variants: 2, solid: true, opaque: true, hardness: 1.45, strength: 5 },
  { id: 11, name: 'Driftwood Planks', tile: 26, variants: 3, solid: true, opaque: true, hardness: 0.65, strength: 2 },
  { id: 12, name: 'Kelp Bundle', tile: 29, variants: 2, solid: false, opaque: false, passable: true, cutout: true, hardness: 0.22, strength: 1 },
  { id: 13, name: 'Sponge Block', tile: 31, variants: 2, solid: true, opaque: true, hardness: 0.38, strength: 1 },
  { id: 14, name: 'Glow-ore', tile: 33, variants: 3, solid: true, opaque: true, glow: 0.95, glowColor: '#4fe8cf', hardness: 1.35, strength: 5 },
  { id: 15, name: 'Lantern Jelly', tile: 36, variants: 2, solid: true, opaque: true, glow: 0.9, glowColor: '#ffbf66', hardness: 0.45, strength: 2 },
  { id: 16, name: 'Giant Clam', tile: 38, variants: 2, solid: true, opaque: true, hardness: 0.8, strength: 2, glow: 0.12, glowColor: '#bfefff', collect: 'pearl' },
  { id: 17, name: 'Coral Branch', tile: 40, variants: 3, solid: false, opaque: false, passable: true, cutout: true, hardness: 0.5, strength: 1 },
  { id: 18, name: 'Treasure Chest', tile: 43, variants: 1, solid: true, opaque: true, hardness: 0.9, strength: 3, collect: 'treasure' },
  { id: 19, name: 'Ridge Shell', tile: 44, variants: 1, solid: true, opaque: true, hardness: 1.6, strength: 6 },
];

/** Every block's atlas tile count, so the texture painter and mesher agree. */
export const TOTAL_TILES = BLOCKS.reduce((n, b) => n + (b.variants ?? 0), 0);

/** The eight materials on the hotbar, in key order 1 to 8. */
export const HOTBAR = [SHELL_PLATE, DRIFTWOOD, SAND, CORAL_STONE, BASALT, SEA_GLASS, GLOW_ORE, LANTERN_JELLY];

/** What the diver carries on the first dive: enough shell to patch a wall and air to get home. */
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

/** Faces too small to mine by hand are drawn, not stored. */
export function blockOf(id) {
  return BLOCKS[id] ?? BLOCKS[0];
}
