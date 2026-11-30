// TIDEBOUND · DEEP — the chunk mesher (see README).
// One 16-by-16-by-64 chunk of reef becomes three geometries: the opaque shell (per-vertex ambient
// occlusion baked into the colours, each block's own glow in its own attribute), the transparent
// sea-glass pass, and the shimmering walls of water that line every sealed air pocket. A face is only
// emitted when the cell in front of it can be seen through, so the whole reef costs a few draw calls.

import * as THREE from '../vendor/three.module.min.js';
import { AIR, BLOCKS } from './block-registry.js';
import { SEA_LEVEL } from './config.js';
import { tileUV } from './block-textures.js';
import { cellHash } from './voxel-world.js';

/**
 * The six faces, each with the step to the cell in front of it, the shade baked into it (up is
 * brightest, down darkest) and its four corners wound outward.
 */
export const FACES = [
  { step: [1, 0, 0], shade: 0.82, corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { step: [-1, 0, 0], shade: 0.74, corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { step: [0, 1, 0], shade: 1.0, corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { step: [0, -1, 0], shade: 0.52, corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { step: [0, 0, 1], shade: 0.9, corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { step: [0, 0, -1], shade: 0.7, corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
];

// Corner order in the tile: bottom-left, bottom-right, top-right, top-left.
const UV_CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]];

/** How much light a block gives off, as an RGB triple scaled by its glow strength. */
function emitColor(block) {
  if (!block.glow || !block.glowColor) return [0, 0, 0];
  const packed = Number.parseInt(block.glowColor.slice(1), 16);
  const red = ((packed >> 16) & 255) / 255;
  const green = ((packed >> 8) & 255) / 255;
  const blue = (packed & 255) / 255;
  return [red * block.glow, green * block.glow, blue * block.glow];
}

/** Ambient occlusion for one face corner: 3 clear, 0 fully boxed in. */
function aoAt(world, ahead, corner, axis, uAxis, vAxis) {
  const uSide = corner[uAxis] === 1 ? 1 : -1;
  const vSide = corner[vAxis] === 1 ? 1 : -1;
  const offset = (a, b) => [a === 0 ? 1 : 0, a === 1 ? 1 : 0, a === 2 ? 1 : 0];

  const stepU = offset(uAxis);
  const stepV = offset(vAxis);

  const blockedU = world.isOpaque(
    ahead[0] + stepU[0] * uSide,
    ahead[1] + stepU[1] * uSide,
    ahead[2] + stepU[2] * uSide,
  ) ? 1 : 0;
  const blockedV = world.isOpaque(
    ahead[0] + stepV[0] * vSide,
    ahead[1] + stepV[1] * vSide,
    ahead[2] + stepV[2] * vSide,
  ) ? 1 : 0;

  if (blockedU === 1 && blockedV === 1) return 0;

  const blockedCorner = world.isOpaque(
    ahead[0] + stepU[0] * uSide + stepV[0] * vSide,
    ahead[1] + stepU[1] * uSide + stepV[1] * vSide,
    ahead[2] + stepU[2] * uSide + stepV[2] * vSide,
  ) ? 1 : 0;

  return 3 - (blockedU + blockedV + blockedCorner);
}

/** A growing list of quads, turned into one BufferGeometry at the end. */
class QuadBuilder {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.uvs = [];
    this.colors = [];
    this.emits = [];
    this.indices = [];
    this.count = 0;
  }

  quad(corners, normal, tile, shade, ao, emit, tint) {
    for (let i = 0; i < 4; i += 1) {
      const [px, py, pz] = corners[i];
      this.positions.push(px, py, pz);
      this.normals.push(normal[0], normal[1], normal[2]);

      const uv = UV_CORNERS[i];
      this.uvs.push(uv[0] === 0 ? tile[0] : tile[2], uv[1] === 0 ? tile[1] : tile[3]);

      // Shade * occlusion * per-block tint, with a faint warm bias so faces are not grey.
      const light = shade * (0.44 + 0.56 * (ao[i] / 3)) * tint;
      this.colors.push(light, light * 0.99, light * 0.97);
      this.emits.push(emit[0], emit[1], emit[2]);
    }

    this.indices.push(
      this.count, this.count + 1, this.count + 2,
      this.count, this.count + 2, this.count + 3,
    );
    this.count += 4;
  }

  geometry() {
    if (this.count === 0) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute('aEmit', new THREE.Float32BufferAttribute(this.emits, 3));

    // Small chunks fit in 16-bit indices; only huge ones need 32.
    const wide = this.count > 65535;
    const indices = wide
      ? new THREE.Uint32BufferAttribute(this.indices, 1)
      : new THREE.Uint16BufferAttribute(this.indices, 1);
    geometry.setIndex(indices);
    geometry.computeBoundingSphere();
    return geometry;
  }
}

/** Build the three geometries of the chunk at (cx, cz). */
export function buildChunkGeometry(world, air, cx, cz) {
  const solid = new QuadBuilder();
  const glass = new QuadBuilder();
  const water = new QuadBuilder();

  const span = world.chunk;
  const x0 = cx * span;
  const z0 = cz * span;
  const x1 = Math.min(x0 + span, world.sizeX);
  const z1 = Math.min(z0 + span, world.sizeZ);

  for (let x = x0; x < x1; x += 1) {
    for (let z = z0; z < z1; z += 1) {
      for (let y = 0; y < world.maxY; y += 1) {
        const id = world.blocks[world.index(x, y, z)];
        if (id === AIR) continue;

        const block = BLOCKS[id];
        const variant = block.variants > 1 ? Math.floor(cellHash(x, y, z) * block.variants) : 0;
        const tile = tileUV(block.tile + variant);
        const tint = 0.94 + cellHash(x + 71, y + 13, z + 37) * 0.12;
        const target = block.glass ? glass : solid;

        for (const face of FACES) {
          const [sx, sy, sz] = face.step;
          const ax = x + sx;
          const ay = y + sy;
          const az = z + sz;

          if (world.isOpaque(ax, ay, az)) continue;

          const inside = ax >= 0 && ay >= 0 && az >= 0
            && ax < world.sizeX && ay < world.maxY && az < world.sizeZ;
          if (inside) {
            const front = BLOCKS[world.blocks[world.index(ax, ay, az)]];
            // Two panes of sea-glass never draw the face between them.
            if (front.glass && block.glass) continue;
          }

          const axis = sx !== 0 ? 0 : sy !== 0 ? 1 : 2;
          const uAxis = axis === 0 ? 1 : 0;
          const vAxis = axis === 2 ? 1 : 2;

          const ao = [0, 0, 0, 0];
          for (let c = 0; c < 4; c += 1) {
            ao[c] = aoAt(world, [ax, ay, az], face.corners[c], axis, uAxis, vAxis);
          }

          target.quad(
            face.corners.map((corner) => [x + corner[0], y + corner[1], z + corner[2]]),
            face.step,
            tile,
            face.shade,
            ao,
            emitColor(block),
            tint,
          );
        }
      }
    }
  }

  // Water: every wet cell that faces a sealed pocket gets a shimmering wall on that side.
  for (let x = x0; x < x1; x += 1) {
    for (let z = z0; z < z1; z += 1) {
      for (let y = 0; y < SEA_LEVEL; y += 1) {
        if (world.isOpaque(x, y, z)) continue;
        if (air.isAir(x, y, z)) continue;

        for (const face of FACES) {
          const [sx, sy, sz] = face.step;
          // The surface itself is drawn by the sky, not by a water wall.
          if (sy === 1 && y + 1 >= SEA_LEVEL) continue;
          if (!air.isAir(x + sx, y + sy, z + sz)) continue;

          water.quad(
            face.corners.map((corner) => [x + corner[0], y + corner[1], z + corner[2]]),
            face.step,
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
