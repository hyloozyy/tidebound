// TIDEBOUND DEEP — voxel world — see README
// The sunken world as data: one flat block array, the chunk bookkeeping that decides what to remesh,
// the collision/opacity questions the diver and the mesher ask, and helpers for finding the floor.
// Water is not stored: the sea fills every non-solid cell below its surface unless air-pockets.js has
// sealed it into a dry room.

import { AIR, BLOCKS } from './block-registry.js';
import { WORLD } from './config.js';

export class VoxelWorld {
  constructor(generated) {
    this.blocks = generated.blocks;
    this.heights = generated.heights;
    this.spawn = generated.spawn;
    this.sizeX = WORLD.sizeX;
    this.sizeZ = WORLD.sizeZ;
    this.maxY = WORLD.height;
    this.chunk = WORLD.chunk;
    this.chunksX = Math.ceil(this.sizeX / this.chunk);
    this.chunksZ = Math.ceil(this.sizeZ / this.chunk);
    this.dirty = new Set();
    this.edits = new Set();
    this.dirtyWater = new Set();
    for (let cz = 0; cz < this.chunksZ; cz += 1) {
      for (let cx = 0; cx < this.chunksX; cx += 1) {
        this.dirty.add(cx + cz * this.chunksX);
        this.dirtyWater.add(cx + cz * this.chunksX);
      }
    }
  }

  index(x, y, z) {
    return x + z * this.sizeX + y * this.sizeX * this.sizeZ;
  }

  inBounds(x, y, z) {
    return x >= 0 && y >= 0 && z >= 0 && x < this.sizeX && y < this.maxY && z < this.sizeZ;
  }

  get(x, y, z) {
    if (!this.inBounds(x, y, z)) return AIR;
    return this.blocks[this.index(x, y, z)];
  }

  /** Does the diver's body stop here? (Kelp and coral branches are passable.) */
  isSolid(x, y, z) {
    if (!this.inBounds(x, y, z)) return false;
    return BLOCKS[this.blocks[this.index(x, y, z)]].solid === true;
  }

  /** Does this block hide the face of the block behind it? */
  isOpaque(x, y, z) {
    if (!this.inBounds(x, y, z)) return false;
    return BLOCKS[this.blocks[this.index(x, y, z)]].opaque === true;
  }

  isTargetable(x, y, z) {
    if (!this.inBounds(x, y, z)) return false;
    return this.blocks[this.index(x, y, z)] !== AIR;
  }

  blockAt(x, y, z) {
    if (!this.inBounds(x, y, z)) return BLOCKS[0];
    return BLOCKS[this.blocks[this.index(x, y, z)]];
  }

  /** Set one block, mark its chunk and any chunk across a seam, and remember a player edit. */
  set(x, y, z, id, edited = false) {
    if (!this.inBounds(x, y, z)) return AIR;
    const at = this.index(x, y, z);
    const before = this.blocks[at];
    if (before === id) return before;
    this.blocks[at] = id;
    this.markDirtyAround(x, y, z);
    if (edited) this.edits.add(at);
    return before;
  }

  markDirtyAround(x, y, z) {
    const cx = Math.floor(x / this.chunk);
    const cz = Math.floor(z / this.chunk);
    const key = cx + cz * this.chunksX;
    this.dirty.add(key);
    this.dirtyWater.add(key);
    const lx = x % this.chunk;
    const lz = z % this.chunk;
    if (lx === 0 && cx > 0) this._touch(cx - 1, cz);
    if (lx === this.chunk - 1 && cx < this.chunksX - 1) this._touch(cx + 1, cz);
    if (lz === 0 && cz > 0) this._touch(cx, cz - 1);
    if (lz === this.chunk - 1 && cz < this.chunksZ - 1) this._touch(cx, cz + 1);
    // The sea boundary reaches into a neighbour chunk vertically too.
    if (y % this.chunk === 0 || y % this.chunk === this.chunk - 1) this._touch(cx, cz);
  }

  _touch(cx, cz) {
    const key = cx + cz * this.chunksX;
    this.dirty.add(key);
    this.dirtyWater.add(key);
  }

  /** The topmost solid block in a column, or 0. */
  surfaceY(x, z) {
    for (let y = this.maxY - 1; y >= 0; y -= 1) {
      if (this.isSolid(x, y, z)) return y;
    }
    return 0;
  }

  /** The first open cell above the floor at a column: where a diver or a coral can stand. */
  openY(x, z) {
    return this.surfaceY(x, z) + 1;
  }
}

/** A small deterministic hash of a cell, for picking a texture variant and a tint. */
export function cellHash(x, y, z) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
