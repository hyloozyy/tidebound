// TIDEBOUND DEEP — air pockets — see README
// The twist, in one file. The whole world is under water, so a cell is wet unless it lies in a pocket
// the sea cannot reach. A breadth-first flood starts at the ocean's edge (the world walls, and any open
// column at the surface) and spreads through every non-solid cell below the sea line. Whatever it
// cannot reach is sealed: that cell is air, dry, breathable, and worth ten points. Close a room with
// blocks and it fills with air; open a hole and the sea takes it back on the next recompute.

import { SEA_LEVEL } from './config.js';

export class AirPockets {
  constructor(world) {
    this.world = world;
    this.sizeX = world.sizeX;
    this.sizeZ = world.sizeZ;
    this.maxY = world.height ?? world.maxY;
    this.air = new Uint8Array(this.sizeX * this.maxY * this.sizeZ);
    this.reached = new Uint8Array(this.sizeX * this.maxY * this.sizeZ);
    this.queue = new Int32Array(this.sizeX * this.maxY * this.sizeZ);
    this.count = 0;
    this.previousCount = 0;
  }

  index(x, y, z) {
    return x + z * this.sizeX + y * this.sizeX * this.sizeZ;
  }

  /** Flood from the ocean and mark everything the sea cannot reach as air. */
  recompute() {
    const { sizeX, sizeZ, maxY, world, reached, queue, air } = this;
    reached.fill(0);
    air.fill(0);
    let head = 0;
    let tail = 0;
    const seed = (x, y, z) => {
      if (x < 0 || z < 0 || x >= sizeX || z >= sizeZ || y < 0 || y >= SEA_LEVEL) return;
      if (world.isSolid(x, y, z)) return;
      const at = this.index(x, y, z);
      if (reached[at]) return;
      reached[at] = 1;
      queue[tail++] = at;
    };
    for (let y = 0; y < SEA_LEVEL; y += 1) {
      for (let x = 0; x < sizeX; x += 1) {
        seed(x, y, 0);
        seed(x, y, sizeZ - 1);
      }
      for (let z = 0; z < sizeZ; z += 1) {
        seed(0, y, z);
        seed(sizeX - 1, y, z);
      }
    }
    // Any open column at the topmost water layer is the surface, not a sealed pocket.
    for (let z = 0; z < sizeZ; z += 1) {
      for (let x = 0; x < sizeX; x += 1) {
        if (!world.isSolid(x, SEA_LEVEL - 1, z) && !world.isSolid(x, SEA_LEVEL, z)) seed(x, SEA_LEVEL - 1, z);
      }
    }

    const layer = sizeX * sizeZ;
    const push = (x, y, z) => {
      if (x < 0 || z < 0 || x >= sizeX || z >= sizeZ || y < 0 || y >= SEA_LEVEL) return;
      if (world.isSolid(x, y, z)) return;
      const at = this.index(x, y, z);
      if (reached[at]) return;
      reached[at] = 1;
      queue[tail++] = at;
    };
    while (head < tail) {
      const at = queue[head++];
      const y = Math.floor(at / layer);
      const rest = at - y * layer;
      const z = Math.floor(rest / sizeX);
      const x = rest - z * sizeX;
      push(x + 1, y, z);
      push(x - 1, y, z);
      push(x, y, z + 1);
      push(x, y, z - 1);
      push(x, y + 1, z);
      push(x, y - 1, z);
    }

    let sealed = 0;
    for (let y = 0; y < SEA_LEVEL; y += 1) {
      for (let z = 0; z < sizeZ; z += 1) {
        for (let x = 0; x < sizeX; x += 1) {
          const at = this.index(x, y, z);
          if (!reached[at] && !world.isSolid(x, y, z)) {
            air[at] = 1;
            sealed += 1;
          }
        }
      }
    }
    this.previousCount = this.count;
    this.count = sealed;
    return sealed;
  }

  /** Is this cell dry, breathable air? Above the sea line it always is. */
  isAir(x, y, z) {
    const bx = Math.floor(x);
    const by = Math.floor(y);
    const bz = Math.floor(z);
    if (by >= SEA_LEVEL) return true;
    if (bx < 0 || bz < 0 || bx >= this.sizeX || bz >= this.sizeZ || by < 0 || by >= this.maxY) return false;
    return this.air[this.index(bx, by, bz)] === 1;
  }

  /** Is this cell sea water? Above the surface, no. */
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

  /** The sealed pocket that contains a point, if any. */
  at(x, y, z) {
    return this.isAir(x, y, z);
  }
}
