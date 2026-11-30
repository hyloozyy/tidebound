// TIDEBOUND · DEEP — the voxel store (see README).
// One flat block array holds the whole reef, with just enough chunk bookkeeping to know what has to be
// remeshed after an edit. Everything the diver or the mesher asks of the world goes through here:
// solidity, opacity, what sits at a cell, and where the floor is. Water is not stored at all — the sea
// is implicit, and air-pockets.js decides which cells are dry.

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

    // Chunks waiting for a rebuild, split by material pass.
    this.dirty = new Set();
    this.dirtyWater = new Set();
    this.edits = new Set();

    const total = this.chunksX * this.chunksZ;
    for (let key = 0; key < total; key += 1) {
      this.dirty.add(key);
      this.dirtyWater.add(key);
    }
  }

  index(x, y, z) {
    return x + z * this.sizeX + y * this.sizeX * this.sizeZ;
  }

  inBounds(x, y, z) {
    const inside = x >= 0 && y >= 0 && z >= 0;
    return inside && x < this.sizeX && y < this.maxY && z < this.sizeZ;
  }

  get(x, y, z) {
    if (!this.inBounds(x, y, z)) return AIR;
    return this.blocks[this.index(x, y, z)];
  }

  /** Would the diver's body be stopped here? Kelp and coral branches are swum through. */
  isSolid(x, y, z) {
    if (!this.inBounds(x, y, z)) return false;
    return BLOCKS[this.blocks[this.index(x, y, z)]].solid === true;
  }

  /** Does this cell hide the face of the one behind it? */
  isOpaque(x, y, z) {
    if (!this.inBounds(x, y, z)) return false;
    return BLOCKS[this.blocks[this.index(x, y, z)]].opaque === true;
  }

  /** Could the diver's pick land on this cell? */
  isTargetable(x, y, z) {
    if (!this.inBounds(x, y, z)) return false;
    return this.blocks[this.index(x, y, z)] !== AIR;
  }

  /** The block row at a cell, with sea standing in outside the world. */
  blockAt(x, y, z) {
    if (!this.inBounds(x, y, z)) return BLOCKS[0];
    return BLOCKS[this.blocks[this.index(x, y, z)]];
  }

  /** Write one block, queue the chunks it touches, and remember it if a player did it. */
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

  /** Queue this cell's chunk, plus any neighbour chunk whose seam it sits on. */
  markDirtyAround(x, y, z) {
    const cx = Math.floor(x / this.chunk);
    const cz = Math.floor(z / this.chunk);
    const at = this.chunkKey(cx, cz);
    this.dirty.add(at);
    this.dirtyWater.add(at);

    const localX = x % this.chunk;
    const localZ = z % this.chunk;
    if (localX === 0 && cx > 0) this.markChunk(cx - 1, cz);
    if (localX === this.chunk - 1 && cx < this.chunksX - 1) this.markChunk(cx + 1, cz);
    if (localZ === 0 && cz > 0) this.markChunk(cx, cz - 1);
    if (localZ === this.chunk - 1 && cz < this.chunksZ - 1) this.markChunk(cx, cz + 1);

    // A cell on a chunk's vertical seam also opens the sea into the chunk below or above.
    const localY = y % this.chunk;
    if (localY === 0 || localY === this.chunk - 1) this.markChunk(cx, cz);
  }

  chunkKey(cx, cz) {
    return cx + cz * this.chunksX;
  }

  markChunk(cx, cz) {
    const at = this.chunkKey(cx, cz);
    this.dirty.add(at);
    this.dirtyWater.add(at);
  }

  /** Height of the highest solid block in a column, or 0 for an empty one. */
  surfaceY(x, z) {
    for (let y = this.maxY - 1; y >= 0; y -= 1) {
      if (this.isSolid(x, y, z)) return y;
    }
    return 0;
  }

  /** The first free cell above the floor: where a diver lands or a coral takes hold. */
  openY(x, z) {
    return this.surfaceY(x, z) + 1;
  }
}

/** A cheap deterministic hash of a cell, used to pick a texture variant and a tint. */
export function cellHash(x, y, z) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
