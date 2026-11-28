// The rule of the game: water is not a block you place, it is the sea finding its way in. Every tide
// the sea level climbs one block, and a breadth-first flood from the ocean fills every open cell below
// it that the water can reach. A gap in a wall, a fresh dig, an open cave mouth: all become a channel.
// Cells sealed inside solid blocks stay dry, which is the whole reason to build a tight shelter.

import { SEA_START, WORLD } from './config.js';

export class TideFlood {
  constructor(world) {
    this.world = world;
    this.seaLevel = SEA_START;
    this.sizeX = WORLD.sizeX;
    this.sizeZ = WORLD.sizeZ;
    this.maxY = WORLD.height;
    this.flooded = new Uint8Array(this.sizeX * this.maxY * this.sizeZ);
    this.queue = new Int32Array(this.sizeX * this.maxY * this.sizeZ);
    this.wetCells = 0;
  }

  index(x, y, z) {
    return x + z * this.sizeX + y * this.sizeX * this.sizeZ;
  }

  setSeaLevel(level) {
    this.seaLevel = level;
    this.recompute();
  }

  /** Flood from every ocean-edge cell below the sea line, then settle. */
  recompute() {
    const { sizeX, sizeZ, maxY, seaLevel, flooded, queue, world } = this;
    flooded.fill(0);
    let head = 0;
    let tail = 0;
    const seed = (x, y, z) => {
      if (y < 0 || y >= seaLevel || x < 0 || z < 0 || x >= sizeX || z >= sizeZ) return;
      if (world.isSolid(x, y, z)) return;
      const at = this.index(x, y, z);
      if (flooded[at]) return;
      flooded[at] = 1;
      queue[tail++] = at;
    };
    for (let y = 0; y < seaLevel; y += 1) {
      for (let x = 0; x < sizeX; x += 1) {
        seed(x, y, 0);
        seed(x, y, sizeZ - 1);
      }
      for (let z = 0; z < sizeZ; z += 1) {
        seed(0, y, z);
        seed(sizeX - 1, y, z);
      }
    }
    const layer = sizeX * sizeZ;
    const tryPush = (x, y, z) => {
      if (y < 0 || y >= seaLevel) return;
      if (x < 0 || z < 0 || x >= sizeX || z >= sizeZ) return;
      if (world.isSolid(x, y, z)) return;
      const at = this.index(x, y, z);
      if (flooded[at]) return;
      flooded[at] = 1;
      queue[tail++] = at;
    };
    while (head < tail) {
      const at = queue[head++];
      const y = Math.floor(at / layer);
      const rest = at - y * layer;
      const z = Math.floor(rest / sizeX);
      const x = rest - z * sizeX;
      tryPush(x - 1, y, z);
      tryPush(x + 1, y, z);
      tryPush(x, y, z - 1);
      tryPush(x, y, z + 1);
      tryPush(x, y - 1, z);
      tryPush(x, y + 1, z);
    }
    this.wetCells = tail;
  }

  isWaterAt(x, y, z) {
    if (y >= this.seaLevel) return false;
    const bx = Math.floor(x);
    const by = Math.floor(y);
    const bz = Math.floor(z);
    if (bx < 0 || bz < 0 || bx >= this.sizeX || bz >= this.sizeZ) return by >= 0 && by < this.seaLevel;
    if (by < 0 || by >= this.maxY) return false;
    return this.flooded[this.index(bx, by, bz)] === 1;
  }

  /** How much air the cell at the camera's head has above water: dry, wet, or the sea itself. */
  isCellFlooded(x, y, z) {
    if (!this.world.inBounds(x, y, z)) return false;
    return this.flooded[this.index(x, y, z)] === 1;
  }
}
