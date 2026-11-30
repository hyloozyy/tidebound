// TIDEBOUND · DEEP — the tuning sheet (see README).
// Everything the dive obeys is on this page: the reef's extent, where the sea surface sits, how long
// a breath lasts, how often the deep current returns and what each find is worth. Lengths are blocks,
// and the whole reef stays below the waterline — that is the game's premise.

/** The fixed simulation step, in seconds. Every timer below is counted in steps of this. */
export const STEP = 1 / 60;

/** Canvas size for the screenshot scenes; live play scales it to the window instead. */
export const VIEW = { width: 1280, height: 720 };

/** Reef extent in blocks, and the edge of one meshed chunk. */
export const WORLD = {
  sizeX: 160,
  sizeZ: 160,
  height: 64,
  chunk: 16,
};

/** The water's surface. Below it, a cell is sea unless a sealed room has pushed the sea out. */
export const SEA_LEVEL = 56;

/** Seconds between currents, and how many currents a full dive has to survive. */
export const CURRENT_SECONDS = 120;
export const WIN_CURRENTS = 8;

/** Breath in seconds, how fast a sealed room tops it up, and what an air vent gives from how far. */
export const AIR = {
  seconds: 30,
  refill: 4.5,
  ventRadius: 3.2,
  ventRefill: 0.55,
};

/** Points per sealed air cell, per pearl, per survived current, per treasure. */
export const SCORE = {
  airCell: 10,
  pearl: 50,
  current: 100,
  treasure: 150,
};

/** The diver's body: capsule size, eye height, swim and walk speeds, jump, gravity and reach. */
export const PLAYER = {
  width: 0.66,
  height: 1.78,
  eye: 1.62,
  swimSpeed: 4.3,
  swimSprint: 6.4,
  swimUp: 3.9,
  swimGravity: 0.8,
  walkSpeed: 4.6,
  jump: 6.2,
  gravity: 22,
  reach: 6,
  breakReach: 6,
};

/** The shell house's plot: a flat shelf near the middle of the reef. */
export const HOUSE = { x: 80, z: 78, floor: 36 };

/** Crack stages a block survives before the current takes it, scaled by the block's strength. */
export const CRACK_STAGES = 5;
