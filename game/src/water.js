// The sea's surface: one translucent, gently moving mesh per chunk for every flooded cell, rebuilt
// when the flood moves. Water is drawn only where it touches air, so the ocean reads as a surface and
// the flooded caves read as pockets of green light.

import * as THREE from '../vendor/three.module.min.js';
import { SEA_START } from './config.js';

const WATER_SURFACE_DROP = 0.12;

function createWaterTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, size);
  gradient.addColorStop(0, '#2f8298');
  gradient.addColorStop(1, '#22657b');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(220, 249, 244, 0.5)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 7; i += 1) {
    const y = (i / 7) * size + 3;
    ctx.beginPath();
    for (let x = 0; x <= size; x += 4) {
      const yy = y + Math.sin((x / size) * Math.PI * 4 + i) * 1.6;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(240, 255, 251, 0.35)';
  for (let i = 0; i < 18; i += 1) {
    ctx.fillRect(Math.floor(Math.random() * size), Math.floor(Math.random() * size), 2, 1);
  }
  return canvas;
}

export function createWater(world, flood) {
  const scene = new THREE.Scene();
  scene.matrixAutoUpdate = false;
  const texture = new THREE.CanvasTexture(createWaterTexture());
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  const time = { value: 0 };
  const seaLine = { value: SEA_START };
  const material = new THREE.MeshPhongMaterial({
    map: texture,
    color: 0xd3f2f4,
    transparent: true,
    opacity: 0.86,
    shininess: 42,
    specular: 0x4f8f99,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.uniforms.uSeaLine = seaLine;
    shader.vertexShader = `uniform float uTime;\nuniform float uSeaLine;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       if (position.y > uSeaLine - 0.3) {
         transformed.y += sin((position.x + position.z) * 0.85 + uTime * 1.7) * 0.035;
       }`,
    );
  };
  material.needsUpdate = true;

  const meshes = new Map();
  const group = new THREE.Group();
  scene.add(group);
  let seaLevel = SEA_START;

  // Four strips of open sea beyond the playable island, so the world edge never shows as a rim.
  const skirt = [];
  const strips = [
    { w: 1328, h: 600, x: 64, z: -300 },
    { w: 1328, h: 600, x: 64, z: 428 },
    { w: 600, h: 128, x: -300, z: 64 },
    { w: 600, h: 128, x: 428, z: 64 },
  ];
  // Beyond the playable island the sea is a calm colour rather than a grid of ripples.
  const openSeaMaterial = new THREE.MeshPhongMaterial({
    color: 0x2f7f92,
    transparent: true,
    opacity: 0.9,
    shininess: 42,
    specular: 0x4f8f99,
    depthWrite: false,
  });
  const deepMaterial = new THREE.MeshBasicMaterial({ color: 0x123f4c });
  const deep = [];
  for (const strip of strips) {
    const geometry = new THREE.PlaneGeometry(strip.w, strip.h, 8, 8);
    geometry.rotateX(-Math.PI / 2);
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (uv.getX(i) * strip.w) / 32, (uv.getY(i) * strip.h) / 32);
    const mesh = new THREE.Mesh(geometry, openSeaMaterial);
    mesh.position.set(strip.x, SEA_START - WATER_SURFACE_DROP, strip.z);
    mesh.renderOrder = 1;
    group.add(mesh);
    skirt.push(mesh);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(strip.w, strip.h), deepMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(strip.x, SEA_START - 1.1, strip.z);
    group.add(floor);
    deep.push(floor);
  }

  const isWet = (x, y, z) => flood.isCellFlooded(x, y, z) === true;

  function buildChunk(cx, cz) {
    const key = cx + cz * world.chunksX;
    const old = meshes.get(key);
    if (old) {
      group.remove(old);
      old.geometry.dispose();
      meshes.delete(key);
    }
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    let vertex = 0;
    const addQuad = (corners, normal) => {
      for (let i = 0; i < 4; i += 1) {
        const [px, py, pz] = corners[i];
        positions.push(px, py, pz);
        normals.push(normal[0], normal[1], normal[2]);
        // World-space UVs, so the ripple pattern runs on across block seams.
        if (normal[1] !== 0) uvs.push(px / 7, pz / 7);
        else if (normal[0] !== 0) uvs.push(pz / 7, py / 7);
        else uvs.push(px / 7, py / 7);
      }
      indices.push(vertex, vertex + 1, vertex + 2, vertex, vertex + 2, vertex + 3);
      vertex += 4;
    };

    const x0 = cx * world.chunk;
    const z0 = cz * world.chunk;
    const x1 = Math.min(x0 + world.chunk, world.sizeX);
    const z1 = Math.min(z0 + world.chunk, world.sizeZ);
    for (let x = x0; x < x1; x += 1) {
      for (let z = z0; z < z1; z += 1) {
        for (let y = 0; y < seaLevel; y += 1) {
          if (!isWet(x, y, z)) continue;
          const upWet = isWet(x, y + 1, z);
          const upSolid = world.isSolid(x, y + 1, z);
          const top = y + (upSolid ? 1 : 1 - WATER_SURFACE_DROP);
          if (!upWet && !upSolid) {
            addQuad(
              [[x, top, z + 1], [x + 1, top, z + 1], [x + 1, top, z], [x, top, z]],
              [0, 1, 0],
            );
          }
          if (!world.isSolid(x, y, z - 1) && !isWet(x, y, z - 1)) {
            addQuad([[x + 1, y, z], [x, y, z], [x, top, z], [x + 1, top, z]], [0, 0, -1]);
          }
          if (!world.isSolid(x, y, z + 1) && !isWet(x, y, z + 1)) {
            addQuad([[x, y, z + 1], [x + 1, y, z + 1], [x + 1, top, z + 1], [x, top, z + 1]], [0, 0, 1]);
          }
          if (!world.isSolid(x - 1, y, z) && !isWet(x - 1, y, z)) {
            addQuad([[x, y, z], [x, y, z + 1], [x, top, z + 1], [x, top, z]], [-1, 0, 0]);
          }
          if (!world.isSolid(x + 1, y, z) && !isWet(x + 1, y, z)) {
            addQuad([[x + 1, y, z + 1], [x + 1, y, z], [x + 1, top, z], [x + 1, top, z + 1]], [1, 0, 0]);
          }
        }
      }
    }
    if (vertex === 0) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(vertex > 65535 ? new THREE.Uint32BufferAttribute(indices, 1) : new THREE.Uint16BufferAttribute(indices, 1));
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = 2;
    group.add(mesh);
    meshes.set(key, mesh);
  }

  function rebuildAll() {
    for (let cz = 0; cz < world.chunksZ; cz += 1) {
      for (let cx = 0; cx < world.chunksX; cx += 1) buildChunk(cx, cz);
    }
  }

  function setSeaLevel(level) {
    seaLevel = level;
    seaLine.value = level;
    for (const mesh of skirt) mesh.position.y = level - WATER_SURFACE_DROP;
    for (const mesh of deep) mesh.position.y = level - 1.1;
    rebuildAll();
  }

  function update(dt) {
    time.value += dt;
    texture.offset.x = time.value * 0.018;
    texture.offset.y = time.value * 0.011;
  }

  return { group, rebuildAll, setSeaLevel, update };
}
