// TIDEBOUND DEEP — config — see README
// Every tuning number of TIDEBOUND · Deep in one place: the size of the sunken world, the sea line,
// how long a breath lasts, how often the deep current hits, and what each thing is worth. One block
// is the unit of length; the whole world lies under the water.

/** The fixed simulation step, in seconds. */
export const STEP = 1 / 60;
/** Desktop canvas size used by the screenshot scenes; play scales it to the window. */
export const VIEW = { width: 1280, height: 720 };

/** The voxel world, in blocks, and the width of one mesh chunk. */
export const WORLD = { sizeX: 160, sizeZ: 160, height: 64, chunk: 16 };

/** The water's surface. Every non-solid cell below this line is sea unless it is a sealed air pocket. */
export const SEA_LEVEL = 56;

/** Seconds the deep current takes to return, and how many currents it takes to win. */
export const CURRENT_SECONDS = 120;
export const WIN_CURRENTS = 8;

/** Seconds of breath, how fast a sealed room refills it, and how far an air vent reaches. */
export const AIR = { seconds: 30, refill: 4.5, ventRadius: 3.2, ventRefill: 0.55 };

/** Score values. */
export const SCORE = { airCell: 10, pearl: 50, current: 100, treasure: 150 };

/** The player's body, swim speeds and reach. */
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

/** The shell house's site: a flat reef shelf near the middle of the world. */
export const HOUSE = { x: 80, z: 78, floor: 36 };

/** How many crack stages a block takes before it gives in to the current (by block strength). */
export const CRACK_STAGES = 5;
