// Lamp light from the shell house's portholes spilling into the water. Each porthole gets two additive
// sprites built from one soft radial texture — a wide halo and a tight core — and both breathe on a
// slow sine so the house reads as lit from inside.

import * as THREE from '../vendor/three.module.min.js';

function glowTexture() {
  const side = 128;
  const canvas = document.createElement('canvas');
  canvas.width = side;
  canvas.height = side;
  const ctx = canvas.getContext('2d');
  const half = side / 2;
  const gradient = ctx.createRadialGradient(half, half, 2, half, half, half);
  gradient.addColorStop(0, 'rgba(255, 245, 220, 1)');
  gradient.addColorStop(0.22, 'rgba(255, 214, 150, 0.85)');
  gradient.addColorStop(0.55, 'rgba(255, 170, 96, 0.32)');
  gradient.addColorStop(1, 'rgba(255, 150, 80, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, side, side);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function sprite(texture, colour, opacity, size, order) {
  const material = new THREE.SpriteMaterial({
    map: texture,
    color: colour,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const created = new THREE.Sprite(material);
  created.scale.setScalar(size);
  created.renderOrder = order;
  return created;
}

export function createWindowGlow(scene, portholes = []) {
  const texture = glowTexture();
  const group = new THREE.Group();
  const lamps = [];

  for (const hole of portholes) {
    const halo = sprite(texture, 0xffb264, 0.34, 4.6, 5);
    const core = sprite(texture, 0xffd9a2, 0.62, 1.9, 5);
    halo.position.set(hole.x, hole.y, hole.z);
    core.position.set(hole.x, hole.y, hole.z);
    group.add(halo, core);
    // A per-window phase keeps the portholes from pulsing in lockstep.
    lamps.push({ halo, core, phase: hole.x * 0.7 + hole.y });
  }

  scene.add(group);

  function update(elapsed) {
    for (const lamp of lamps) {
      const breathe = 0.5 + 0.5 * Math.sin(elapsed * 1.1 + lamp.phase);
      lamp.halo.material.opacity = 0.28 + breathe * 0.12;
      lamp.core.material.opacity = 0.54 + breathe * 0.16;
    }
  }

  return { group, update };
}
