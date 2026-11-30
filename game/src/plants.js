// TIDEBOUND · DEEP — the living garden (see README).
// Seagrass, kelp fronds, sea fans, anemones and starfish, each a handful of triangles drawn instanced.
// One vertex-shader patch bends every plant: the tip sways more than the root, and each clump has its
// own phase taken from where it stands, so the meadow moves with the swell as one thing.

import * as THREE from '../vendor/three.module.min.js';

/** A ring of upright blades: a quad per blade, narrow at the root and leaning outward at the tip. */
function bladeGeometry(blades, height, width, spread) {
  const positions = [];
  const indices = [];
  let first = 0;

  for (let b = 0; b < blades; b += 1) {
    const heading = (b / blades) * Math.PI * 2 + 0.3;
    const reach = spread * (0.4 + (b % 3) * 0.25);

    const rootX = Math.cos(heading) * 0.05;
    const rootZ = Math.sin(heading) * 0.05;
    const tipX = rootX + Math.cos(heading) * reach;
    const tipZ = rootZ + Math.sin(heading) * reach;

    const across = heading + Math.PI / 2;
    const sideX = Math.cos(across) * width;
    const sideZ = Math.sin(across) * width;

    positions.push(
      rootX - sideX, 0, rootZ - sideZ,
      rootX + sideX, 0, rootZ + sideZ,
      tipX + sideX * 0.25, height, tipZ + sideZ * 0.25,
      tipX - sideX * 0.25, height, tipZ - sideZ * 0.25,
    );

    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    first += 4;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** A sea fan: two crossed rows of ribs, each rib a triangle off the stem. */
function fanGeometry() {
  const positions = [];
  const indices = [];
  const ribs = 7;

  for (let plane = 0; plane < 2; plane += 1) {
    const base = positions.length / 3;

    for (let i = 0; i <= ribs; i += 1) {
      const angle = -Math.PI * 0.62 + (i / ribs) * Math.PI * 1.24;
      const length = 0.55 + (i % 2) * 0.18;
      const out = Math.cos(angle) * length;
      const up = Math.sin(angle) * length + 0.25;
      // The two planes are the same fan stood on the other axis.
      positions.push(plane === 0 ? out : 0, up, plane === 0 ? 0 : out);
    }

    for (let i = 0; i < ribs; i += 1) {
      indices.push(base + i, base + i + 1, base + ribs + 1);
    }

    // The stem: one more vertex closes the fan at its root.
    positions.push(0, 0, 0);
    indices.push(base, base + ribs + 1, base + ribs + 2);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function anemoneGeometry() {
  return bladeGeometry(8, 0.55, 0.055, 0.34);
}

/** A cluster of open coral tubes: short tapered pipes, each a ring of five quads. */
function tubeGeometry() {
  const positions = [];
  const indices = [];
  const tubes = 4;
  let first = 0;

  for (let t = 0; t < tubes; t += 1) {
    const heading = (t / tubes) * Math.PI * 2 + 0.4;
    const radius = 0.11 + (t % 2) * 0.05;
    const height = 0.7 + (t % 3) * 0.26;
    const cx = Math.cos(heading) * 0.2;
    const cz = Math.sin(heading) * 0.2;
    const sides = 5;

    for (let s = 0; s < sides; s += 1) {
      const angle = (s / sides) * Math.PI * 2;
      const nx = Math.cos(angle);
      const nz = Math.sin(angle);
      positions.push(cx + nx * radius, 0.04, cz + nz * radius);
      positions.push(cx + nx * radius * 0.82, height, cz + nz * radius * 0.82);
    }

    for (let s = 0; s < sides; s += 1) {
      const a = first + s * 2;
      const b = first + ((s + 1) % sides) * 2;
      indices.push(a, b, b + 1, a, b + 1, a + 1);
    }

    first += sides * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** A starfish: ten rim points alternating long and short around a raised centre. */
function starfishGeometry() {
  const positions = [0, 0.01, 0];
  const indices = [];
  const points = 10;

  for (let i = 0; i < points; i += 1) {
    const angle = (i / points) * Math.PI * 2;
    const arm = i % 2 === 0;
    const radius = arm ? 0.45 : 0.17;
    positions.push(Math.cos(angle) * radius, 0.01 + (arm ? 0.06 : 0.02), Math.sin(angle) * radius);
  }

  for (let i = 1; i <= points; i += 1) {
    indices.push(0, i, i === points ? 1 : i + 1);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const TYPES = {
  seagrass: { geometry: () => bladeGeometry(5, 1.15, 0.06, 0.5), sway: 0.13 },
  kelpfrond: { geometry: () => bladeGeometry(3, 2.4, 0.13, 0.9), sway: 0.24 },
  fan: { geometry: fanGeometry, sway: 0.16 },
  anemone: { geometry: anemoneGeometry, sway: 0.08 },
  tube: { geometry: tubeGeometry, sway: 0.045 },
  starfish: { geometry: starfishGeometry, sway: 0 },
};

/** Lambert shading plus a bend applied after three.js has built `transformed`. */
function swayMaterial(uniforms, amount) {
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaTest: 0.35 });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;

    const bend = `
       #ifdef USE_INSTANCING
         vec4 plantOrigin = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
         float bend = max(transformed.y, 0.0);
         float phase = plantOrigin.x * 0.55 + plantOrigin.z * 0.4;
         transformed.x += sin(uTime * 1.25 + phase) * bend * bend * ${amount.toFixed(3)};
         transformed.z += cos(uTime * 1.05 + phase * 1.3) * bend * bend * ${(amount * 0.7).toFixed(3)};
       #endif`;

    shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>\n${bend}`,
    );
  };

  material.customProgramCacheKey = () => `plant-${amount}`;
  return material;
}

/** Build one instanced mesh per plant type and hand back a group plus a clock to tick. */
export function createPlants(scene, plants) {
  const uniforms = { uTime: { value: 0 } };
  const group = new THREE.Group();

  const tint = new THREE.Color();
  const matrix = new THREE.Matrix4();
  const facing = new THREE.Quaternion();
  const at = new THREE.Vector3();
  const size = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  const grouped = new Map();
  for (const plant of plants) {
    if (!grouped.has(plant.type)) grouped.set(plant.type, []);
    grouped.get(plant.type).push(plant);
  }

  for (const [type, list] of grouped) {
    const def = TYPES[type];
    if (!def || list.length === 0) continue;

    const mesh = new THREE.InstancedMesh(def.geometry(), swayMaterial(uniforms, def.sway), list.length);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);

    list.forEach((plant, i) => {
      at.set(plant.x, plant.y, plant.z);
      facing.setFromAxisAngle(up, plant.phase);
      size.setScalar(plant.scale ?? 1);
      matrix.compose(at, facing, size);
      mesh.setMatrixAt(i, matrix);
      tint.set(plant.color ?? '#6d9258');
      mesh.setColorAt(i, tint);
    });

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
  }

  scene.add(group);

  return {
    group,
    update(dt) {
      uniforms.uTime.value += dt;
    },
  };
}
