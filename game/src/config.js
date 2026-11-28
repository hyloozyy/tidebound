// Every tuning number of TIDEBOUND in one place: the island's size, the block kinds and their
// palette, the tide clock and the player's body, speed and reach. One block is the unit of length.

/** The fixed simulation step, in seconds. */
export const STEP = 1 / 60;
/** Desktop canvas size used by the screenshot scenes; play scales it to the window. */
export const VIEW = { width: 1280, height: 720 };

/** The voxel world, in blocks, and the width of one mesh chunk. */
export const WORLD = { sizeX: 128, sizeZ: 128, height: 64, chunk: 16 };

/** The sea starts this high (water fills every cell below it, its surface at y = seaLevel). */
export const SEA_START = 20;
/** One tide rises every this many seconds, and the sea climbs one block each time. */
export const TIDE_SECONDS = 90;
/** Ten tides is "the tide turns": the win screen. */
export const WIN_TIDES = 10;

export const AIR = 0;
export const SAND = 1;
export const CORAL_STONE = 2;
export const BASALT = 3;
export const DRIFTWOOD = 4;
export const THATCH = 5;
export const SHELL_BRICK = 6;
export const KELP_CLAY = 7;
export const LANTERN_SHELL = 8;
export const PEARL = 9;
export const CACHE = 10;

/**
 * Each block kind: its name, its tile in the painted atlas, whether it is solid, and what breaking
 * it gives. `glow` blocks are lit a little from inside so lanterns read at dusk and underwater.
 */
export const BLOCKS = [
  { name: 'Air', tile: -1, solid: false },
  { name: 'Sand', tile: 0, solid: true, hotbar: true },
  { name: 'Coral Stone', tile: 1, solid: true, hotbar: true },
  { name: 'Basalt', tile: 2, solid: true, hotbar: true },
  { name: 'Driftwood Planks', tile: 3, solid: true, hotbar: true },
  { name: 'Palm Thatch', tile: 4, solid: true, hotbar: true },
  { name: 'Shell Brick', tile: 5, solid: true, hotbar: true },
  { name: 'Kelp Clay', tile: 6, solid: true, hotbar: true },
  { name: 'Lantern Shell', tile: 7, solid: true, hotbar: true, glow: 0.55 },
  { name: 'Pearl', tile: 8, solid: true, collect: 'pearl', glow: 0.9 },
  { name: 'Driftwood Cache', tile: 9, solid: true, collect: 'cache' },
];

/** The eight block kinds on the hotbar, in key order (1 to 8). */
export const HOTBAR = [SAND, CORAL_STONE, BASALT, DRIFTWOOD, THATCH, SHELL_BRICK, KELP_CLAY, LANTERN_SHELL];

/** What a new castaway carries: enough to start a seawall, and a little light for the dark. */
export const STARTING_BLOCKS = [
  [SAND, 12],
  [CORAL_STONE, 8],
  [BASALT, 8],
  [DRIFTWOOD, 4],
  [THATCH, 6],
  [SHELL_BRICK, 10],
  [KELP_CLAY, 4],
  [LANTERN_SHELL, 2],
];

/** The player's body, speed, jump, reach and how long the air lasts under water. */
export const PLAYER = {
  width: 0.62,
  height: 1.78,
  eye: 1.62,
  speed: 5.4,
  sprint: 7.6,
  jump: 8.6,
  gravity: 26,
  swimGravity: 5,
  swimUp: 4.2,
  reach: 6,
  airSeconds: 24,
};

/** What a pearl is worth, and what each survived tide is worth. */
export const SCORE = { tide: 100, pearl: 25 };
export const BEST_KEY = 'tidebound-best';
