// TIDEBOUND DEEP — plants — see README
// The living garden: seagrass blades, kelp fronds, sea fans, anemones and starfish, all painted as
// small triangle meshes and drawn with instancing. One shader bend sways every plant more at its tip
// than at its root, each in its own phase, so the whole meadow moves with the swell.

import * as THREE from '../vendor/three.module.min.js';

function bladeGeometry(blades, height, width, spread) {
  const positions = [];
  const indices = [];
  let base = 0;
  for (let b = 0; b < blades; b += 1) {
    const angle = (b / blades) * Math.PI * 2 + 0.3;
    const lean = spread * (0.4 + (b % 3) * 0.25);
    const bx = Math.cos(angle) * 0.05;
    const bz = Math.sin(angle) * 0.05;
    const tx = bx + Math.cos(angle) * lean;
    const tz = bz + Math.sin(angle) * lean;
    const sx = Math.cos(angle + Math.PI / 2) * width;
    const sz = Math.sin(angle + Math.PI / 2) * width;
    positions.push(
      bx - sx, 0, bz - sz,
      bx + sx, 0, bz + sz,
      tx + sx * 0.25, height, tz + sz * 0.25,
      tx - sx * 0.25, height, tz - sz * 0.25,
    );
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    base += 4;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function fanGeometry() {
  const positions = [];
  const indices = [];
  const ribs = 7;
  for (let plane = 0; plane < 2; plane += 1) {
    const base = positions.length / 3;
    for (let i = 0; i <= ribs; i += 1) {
      const a = -Math.PI * 0.62 + (i / ribs) * Math.PI * 1.24;
      const r = 0.55 + (i % 2) * 0.18;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r + 0.25;
      positions.push(plane === 0 ? x : 0, y, plane === 0 ? 0 : x);
    }
    for (let i = 0; i < ribs; i += 1) indices.push(base + i, base + i + 1, base + ribs + 1);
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

function starfishGeometry() {
  const positions = [0, 0.01, 0];
  const indices = [];
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2;
    const r = i % 2 === 0 ? 0.45 : 0.17;
    positions.push(Math.cos(a) * r, 0.01 + (i % 2 === 0 ? 0.06 : 0.02), Math.sin(a) * r);
  }
  for (let i = 1; i <= 10; i += 1) indices.push(0, i, i === 10 ? 1 : i + 1);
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
  starfish: { geometry: starfishGeometry, sway: 0 },
};

function swayMaterial(uniforms, amount) {
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaTest: 0.35 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       #ifdef USE_INSTANCING
         vec4 plantOrigin = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
         float bend = max(transformed.y, 0.0);
         float phase = plantOrigin.x * 0.55 + plantOrigin.z * 0.4;
         transformed.x += sin(uTime * 1.25 + phase) * bend * bend * ${amount.toFixed(3)};
         transformed.z += cos(uTime * 1.05 + phase * 1.3) * bend * bend * ${(amount * 0.7).toFixed(3)};
       #endif`,
    );
  };
  material.customProgramCacheKey = () => `plant-${amount}`;
  return material;
}

/** Build every plant type into its own instanced mesh, and return a group to add to the scene. */
export function createPlants(scene, plants) {
  const uniforms = { uTime: { value: 0 } };
  const group = new THREE.Group();
  const color = new THREE.Color();
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const byType = new Map();
  for (const plant of plants) {
    if (!byType.has(plant.type)) byType.set(plant.type, []);
    byType.get(plant.type).push(plant);
  }
  for (const [type, list] of byType) {
    const def = TYPES[type];
    if (!def || list.length === 0) continue;
    const mesh = new THREE.InstancedMesh(def.geometry(), swayMaterial(uniforms, def.sway), list.length);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    list.forEach((p, i) => {
      position.set(p.x, p.y, p.z);
      quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.phase);
      scale.setScalar(p.scale ?? 1);
      matrix.compose(position, quaternion, scale);
      mesh.setMatrixAt(i, matrix);
      color.set(p.color ?? '#6d9258');
      mesh.setColorAt(i, color);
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
