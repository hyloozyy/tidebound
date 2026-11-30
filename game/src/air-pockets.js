// TIDEBOUND · DEEP — sealed air (see README).
// This is the twist in one file. Every cell under the sea line is wet unless the ocean cannot get to
// it. A flood starts at the reef's outer walls and at any open column at the surface, then spreads
// through every non-solid cell below the sea line. Cells it never reaches are sealed: dry, breathable,
// and worth points. Wall a room shut and it fills with air; knock a hole in one and the sea takes it
// back the next time this runs.

import { SEA_LEVEL } from './config.js';

export class AirPockets {
  constructor(world) {
    this.world = world;
    this.sizeX = world.sizeX;
    this.sizeZ = world.sizeZ;
    this.maxY = world.height ?? world.maxY;

    const cells = this.sizeX * this.maxY * this.sizeZ;
    this.air = new Uint8Array(cells);
    this.reached = new Uint8Array(cells);
    this.queue = new Int32Array(cells);

    this.count = 0;
    this.previousCount = 0;
  }

  index(x, y, z) {
    return x + z * this.sizeX + y * this.sizeX * this.sizeZ;
  }

  /** Flood from the open sea and mark every cell the water could not enter as air. */
  recompute() {
    const { sizeX, sizeZ, maxY, world, reached, queue, air } = this;

    reached.fill(0);
    air.fill(0);

    const layer = sizeX * sizeZ;
    let head = 0;
    let tail = 0;

    // One helper for both seeding and spreading: wet a cell if it is open water and not yet visited.
    const wet = (x, y, z) => {
      if (x < 0 || z < 0 || x >= sizeX || z >= sizeZ) return;
      if (y < 0 || y >= SEA_LEVEL) return;
      if (world.isSolid(x, y, z)) return;
      const at = this.index(x, y, z);
      if (reached[at]) return;
      reached[at] = 1;
      queue[tail] = at;
      tail += 1;
    };

    // The world's four walls, for every water layer.
    for (let y = 0; y < SEA_LEVEL; y += 1) {
      for (let x = 0; x < sizeX; x += 1) {
        wet(x, y, 0);
        wet(x, y, sizeZ - 1);
      }
      for (let z = 0; z < sizeZ; z += 1) {
        wet(0, y, z);
        wet(sizeX - 1, y, z);
      }
    }

    // A column that is open to the sky at the top water layer is sea, not a sealed pocket.
    for (let z = 0; z < sizeZ; z += 1) {
      for (let x = 0; x < sizeX; x += 1) {
        const openBelow = !world.isSolid(x, SEA_LEVEL - 1, z);
        if (openBelow && !world.isSolid(x, SEA_LEVEL, z)) wet(x, SEA_LEVEL - 1, z);
      }
    }

    while (head < tail) {
      const at = queue[head];
      head += 1;
      const y = Math.floor(at / layer);
      const inLayer = at - y * layer;
      const z = Math.floor(inLayer / sizeX);
      const x = inLayer - z * sizeX;

      wet(x + 1, y, z);
      wet(x - 1, y, z);
      wet(x, y, z + 1);
      wet(x, y, z - 1);
      wet(x, y + 1, z);
      wet(x, y - 1, z);
    }

    // Whatever the flood could not touch, and is not a block, is dry air.
    let sealed = 0;
    for (let y = 0; y < SEA_LEVEL; y += 1) {
      for (let z = 0; z < sizeZ; z += 1) {
        for (let x = 0; x < sizeX; x += 1) {
          const at = this.index(x, y, z);
          if (reached[at]) continue;
          if (world.isSolid(x, y, z)) continue;
          air[at] = 1;
          sealed += 1;
        }
      }
    }

    this.previousCount = this.count;
    this.count = sealed;
    return sealed;
  }

  /** Is this cell dry, breathable air? Anything above the sea line is. */
  isAir(x, y, z) {
    const bx = Math.floor(x);
    const by = Math.floor(y);
    const bz = Math.floor(z);

    if (by >= SEA_LEVEL) return true;
    if (bx < 0 || bz < 0 || bx >= this.sizeX || bz >= this.sizeZ) return false;
    if (by < 0 || by >= this.maxY) return false;
    return this.air[this.index(bx, by, bz)] === 1;
  }

  /** Is this cell sea water? Nothing above the surface is. */
  isWater(x, y, z) {
    const bx = Math.floor(x);
    const by = Math.floor(y);
    const bz = Math.floor(z);

    if (by >= SEA_LEVEL) return false;
    if (bx < 0 || bz < 0 || bx >= this.sizeX || bz >= this.sizeZ) return true;
    if (by < 0 || by >= this.maxY) return false;
    if (this.world.isSolid(bx, by, bz)) return false;
    return this.air[this.index(bx, by, bz)] === 0;
  }

  /** Does the pocket holding this point count as air? */
  at(x, y, z) {
    return this.isAir(x, y, z);
  }
}
