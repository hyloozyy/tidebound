// TIDEBOUND DEEP — chunk mesher — see README
// The mesh builder. Each 16×16×64 chunk becomes three geometries: the opaque shell (with per-vertex
// ambient occlusion baked into its colours and each block's glow in a separate attribute), the
// transparent sea-glass pass, and the shimmering water faces that line every sealed air pocket. Only
// faces that touch something see-through are emitted, so a whole reef is a few draw calls.

import * as THREE from '../vendor/three.module.min.js';
import { AIR, BLOCKS } from './block-registry.js';
import { SEA_LEVEL } from './config.js';
import { tileUV } from './block-textures.js';
import { cellHash } from './voxel-world.js';

/** The six face directions, each with its four corners wound outward and its baked face shade. */
export const FACES = [
  { dir: [1, 0, 0], shade: 0.82, corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { dir: [-1, 0, 0], shade: 0.74, corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { dir: [0, 1, 0], shade: 1.0, corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { dir: [0, -1, 0], shade: 0.52, corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { dir: [0, 0, 1], shade: 0.9, corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { dir: [0, 0, -1], shade: 0.7, corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
];

const UV_ORDER = [[0, 0], [1, 0], [1, 1], [0, 1]];

function emitColor(block) {
  if (!block.glow || !block.glowColor) return [0, 0, 0];
  const value = Number.parseInt(block.glowColor.slice(1), 16);
  const r = ((value >> 16) & 255) / 255;
  const g = ((value >> 8) & 255) / 255;
  const b = (value & 255) / 255;
  return [r * block.glow, g * block.glow, b * block.glow];
}

function aoAt(world, n, corner, axis, uAxis, vAxis) {
  const uOff = corner[uAxis] === 1 ? 1 : -1;
  const vOff = corner[vAxis] === 1 ? 1 : -1;
  const side1 = world.isOpaque(n[0] + (uAxis === 0 ? uOff : 0), n[1] + (uAxis === 1 ? uOff : 0), n[2] + (uAxis === 2 ? uOff : 0)) ? 1 : 0;
  const side2 = world.isOpaque(n[0] + (vAxis === 0 ? vOff : 0), n[1] + (vAxis === 1 ? vOff : 0), n[2] + (vAxis === 2 ? vOff : 0)) ? 1 : 0;
  const diag = world.isOpaque(
    n[0] + (uAxis === 0 ? uOff : 0) + (vAxis === 0 ? vOff : 0),
    n[1] + (uAxis === 1 ? uOff : 0) + (vAxis === 1 ? vOff : 0),
    n[2] + (uAxis === 2 ? uOff : 0) + (vAxis === 2 ? vOff : 0),
  ) ? 1 : 0;
  if (side1 === 1 && side2 === 1) return 0;
  return 3 - (side1 + side2 + diag);
}

class QuadBuilder {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.uvs = [];
    this.colors = [];
    this.emits = [];
    this.indices = [];
    this.vertex = 0;
  }

  quad(corners, normal, uvBox, shade, ao, emit, tint) {
    for (let i = 0; i < 4; i += 1) {
      const corner = corners[i];
      this.positions.push(corner[0], corner[1], corner[2]);
      this.normals.push(normal[0], normal[1], normal[2]);
      const order = UV_ORDER[i];
      this.uvs.push(order[0] === 0 ? uvBox[0] : uvBox[2], order[1] === 0 ? uvBox[1] : uvBox[3]);
      const light = shade * (0.44 + 0.56 * (ao[i] / 3)) * tint;
      this.colors.push(light, light * 0.99, light * 0.97);
      this.emits.push(emit[0], emit[1], emit[2]);
    }
    this.indices.push(this.vertex, this.vertex + 1, this.vertex + 2, this.vertex, this.vertex + 2, this.vertex + 3);
    this.vertex += 4;
  }

  geometry() {
    if (this.vertex === 0) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute('aEmit', new THREE.Float32BufferAttribute(this.emits, 3));
    geometry.setIndex(this.vertex > 65535 ? new THREE.Uint32BufferAttribute(this.indices, 1) : new THREE.Uint16BufferAttribute(this.indices, 1));
    geometry.computeBoundingSphere();
    return geometry;
  }
}

/** Build the three geometries of one chunk. Water faces come from the sealed air map. */
export function buildChunkGeometry(world, air, cx, cz) {
  const solid = new QuadBuilder();
  const glass = new QuadBuilder();
  const water = new QuadBuilder();
  const { chunk } = world;
  const x0 = cx * chunk;
  const z0 = cz * chunk;
  const x1 = Math.min(x0 + chunk, world.sizeX);
  const z1 = Math.min(z0 + chunk, world.sizeZ);

  for (let x = x0; x < x1; x += 1) {
    for (let z = z0; z < z1; z += 1) {
      for (let y = 0; y < world.maxY; y += 1) {
        const id = world.blocks[world.index(x, y, z)];
        if (id === AIR) continue;
        const block = BLOCKS[id];
        const variant = block.variants > 1 ? Math.floor(cellHash(x, y, z) * block.variants) : 0;
        const uvBox = tileUV(block.tile + variant);
        const tint = 0.94 + cellHash(x + 71, y + 13, z + 37) * 0.12;
        const target = block.glass ? glass : solid;
        for (let f = 0; f < FACES.length; f += 1) {
          const face = FACES[f];
          const [dx, dy, dz] = face.dir;
          const nx = x + dx;
          const ny = y + dy;
          const nz = z + dz;
          if (world.isOpaque(nx, ny, nz)) continue;
          if (nx >= 0 && ny >= 0 && nz >= 0 && nx < world.sizeX && ny < world.maxY && nz < world.sizeZ) {
            const ahead = BLOCKS[world.blocks[world.index(nx, ny, nz)]];
            // Sea-glass does not show its neighbour's glass face through itself.
            if (ahead.glass && block.glass) continue;
          }
          const axis = dx !== 0 ? 0 : dy !== 0 ? 1 : 2;
          const uAxis = axis === 0 ? 1 : 0;
          const vAxis = axis === 2 ? 1 : 2;
          const ao = [0, 0, 0, 0];
          for (let c = 0; c < 4; c += 1) ao[c] = aoAt(world, [nx, ny, nz], face.corners[c], axis, uAxis, vAxis);
          target.quad(
            face.corners.map((corner) => [x + corner[0], y + corner[1], z + corner[2]]),
            face.dir,
            uvBox,
            face.shade,
            ao,
            emitColor(block),
            tint,
          );
        }
      }
    }
  }

  // Water faces: every wet cell that touches a sealed air pocket shows its shimmering wall.
  const sea = SEA_LEVEL;
  for (let x = x0; x < x1; x += 1) {
    for (let z = z0; z < z1; z += 1) {
      for (let y = 0; y < sea; y += 1) {
        if (world.isOpaque(x, y, z)) continue;
        if (air.isAir(x, y, z)) continue;
        for (let f = 0; f < FACES.length; f += 1) {
          const face = FACES[f];
          const [dx, dy, dz] = face.dir;
          if (dy === 1 && y + 1 >= sea) continue;
          const nx = x + dx;
          const ny = y + dy;
          const nz = z + dz;
          if (!air.isAir(nx, ny, nz)) continue;
          water.quad(
            face.corners.map((corner) => [x + corner[0], y + corner[1], z + corner[2]]),
            face.dir,
            [0, 0, 1, 1],
            1,
            [3, 3, 3, 3],
            [0, 0, 0],
            1,
          );
        }
      }
    }
  }

  return { solid: solid.geometry(), glass: glass.geometry(), water: water.geometry() };
}
