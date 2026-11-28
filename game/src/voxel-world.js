// The block world itself: a flat array of block ids, chunk bookkeeping, and the face-culled mesh
// builder. Only faces that touch open air are emitted, so a whole island is a few hundred thousand
// triangles instead of millions of hidden cubes.

import * as THREE from '../vendor/three.module.min.js';
import { AIR, BLOCKS, WORLD } from './config.js';
import { tileUV } from './block-textures.js';

/** The six face directions, each with its four corners wound outward and its baked brightness. */
const FACES = [
  { dir: [1, 0, 0], shade: 0.82, corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { dir: [-1, 0, 0], shade: 0.76, corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { dir: [0, 1, 0], shade: 1.0, corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { dir: [0, -1, 0], shade: 0.54, corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { dir: [0, 0, 1], shade: 0.9, corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { dir: [0, 0, -1], shade: 0.7, corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
];

const UV_ORDER = [[0, 0], [1, 0], [1, 1], [0, 1]];

export class VoxelWorld {
  constructor(generated) {
    this.blocks = generated.blocks;
    this.heights = generated.heights;
    this.spawn = generated.spawn;
    this.treasures = generated.treasures;
    this.sizeX = WORLD.sizeX;
    this.sizeZ = WORLD.sizeZ;
    this.maxY = WORLD.height;
    this.chunk = WORLD.chunk;
    this.chunksX = Math.ceil(this.sizeX / this.chunk);
    this.chunksZ = Math.ceil(this.sizeZ / this.chunk);
    this.dirty = new Set();
    for (let cz = 0; cz < this.chunksZ; cz += 1) {
      for (let cx = 0; cx < this.chunksX; cx += 1) this.dirty.add(cx + cz * this.chunksX);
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

  isSolid(x, y, z) {
    if (!this.inBounds(x, y, z)) return false;
    return BLOCKS[this.blocks[this.index(x, y, z)]].solid === true;
  }

  /** Set one block, and mark its chunk (and any chunk across a seam) for a mesh rebuild. */
  set(x, y, z, id) {
    if (!this.inBounds(x, y, z)) return AIR;
    const at = this.index(x, y, z);
    const before = this.blocks[at];
    if (before === id) return before;
    this.blocks[at] = id;
    this.markDirtyAround(x, z);
    return before;
  }

  markDirtyAround(x, z) {
    const cx = Math.floor(x / this.chunk);
    const cz = Math.floor(z / this.chunk);
    this.dirty.add(cx + cz * this.chunksX);
    const lx = x % this.chunk;
    const lz = z % this.chunk;
    if (lx === 0 && cx > 0) this.dirty.add(cx - 1 + cz * this.chunksX);
    if (lx === this.chunk - 1 && cx < this.chunksX - 1) this.dirty.add(cx + 1 + cz * this.chunksX);
    if (lz === 0 && cz > 0) this.dirty.add(cx + (cz - 1) * this.chunksX);
    if (lz === this.chunk - 1 && cz < this.chunksZ - 1) this.dirty.add(cx + (cz + 1) * this.chunksX);
  }

  /** Build one chunk's opaque mesh. Returns null when the chunk is empty. */
  buildChunkGeometry(cx, cz) {
    const positions = [];
    const normals = [];
    const uvs = [];
    const colors = [];
    const indices = [];
    const { chunk } = this;
    const x0 = cx * chunk;
    const z0 = cz * chunk;
    const x1 = Math.min(x0 + chunk, this.sizeX);
    const z1 = Math.min(z0 + chunk, this.sizeZ);
    const light = new THREE.Color();
    let vertex = 0;

    for (let x = x0; x < x1; x += 1) {
      for (let z = z0; z < z1; z += 1) {
        for (let y = 0; y < this.maxY; y += 1) {
          const id = this.blocks[this.index(x, y, z)];
          if (id === AIR) continue;
          const block = BLOCKS[id];
          const [u0, v0, u1, v1] = tileUV(block.tile);
          for (const face of FACES) {
            const [dx, dy, dz] = face.dir;
            const nx = x + dx;
            const ny = y + dy;
            const nz = z + dz;
            // A face shows only against air (water is drawn separately and is not a block here).
            if (this.isSolid(nx, ny, nz)) continue;
            const glow = block.glow ?? 0;
            const shade = face.shade + glow * 0.25;
            light.setRGB(shade, shade, shade);
            for (let c = 0; c < 4; c += 1) {
              const corner = face.corners[c];
              positions.push(x + corner[0], y + corner[1], z + corner[2]);
              normals.push(dx, dy, dz);
              const [ou, ov] = UV_ORDER[c];
              uvs.push(ou === 0 ? u0 : u1, ov === 0 ? v0 : v1);
              colors.push(light.r, light.g, light.b);
            }
            indices.push(vertex, vertex + 1, vertex + 2, vertex, vertex + 2, vertex + 3);
            vertex += 4;
          }
        }
      }
    }
    if (vertex === 0) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(vertex > 65535 ? new THREE.Uint32BufferAttribute(indices, 1) : new THREE.Uint16BufferAttribute(indices, 1));
    geometry.computeBoundingSphere();
    return geometry;
  }

  /** The topmost solid block at a column, for spawns and eye-level checks. */
  surfaceY(x, z) {
    for (let y = this.maxY - 1; y >= 0; y -= 1) {
      if (this.isSolid(x, y, z)) return y;
    }
    return 0;
  }
}
