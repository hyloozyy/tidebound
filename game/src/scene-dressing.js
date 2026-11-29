// Warm lamp-light leaking out of the shell house's portholes into the water. Two additive sprites per
// window — a soft halo and a brighter core — breathe a little so the house reads as lived in.

import * as THREE from '../vendor/three.module.min.js';

function glowTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255, 245, 220, 1)');
  gradient.addColorStop(0.22, 'rgba(255, 214, 150, 0.85)');
  gradient.addColorStop(0.55, 'rgba(255, 170, 96, 0.32)');
  gradient.addColorStop(1, 'rgba(255, 150, 80, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createWindowGlow(scene, portholes = []) {
  const texture = glowTexture();
  const group = new THREE.Group();
  const windows = [];
  for (const point of portholes) {
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: texture,
      color: 0xffb264,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    halo.position.set(point.x, point.y, point.z);
    halo.scale.setScalar(4.6);
    halo.renderOrder = 5;
    group.add(halo);
    const core = new THREE.Sprite(new THREE.SpriteMaterial({
      map: texture,
      color: 0xffd9a2,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    core.position.set(point.x, point.y, point.z);
    core.scale.setScalar(1.9);
    core.renderOrder = 5;
    group.add(core);
    windows.push({ halo, core, phase: point.x * 0.7 + point.y });
  }
  scene.add(group);

  function update(elapsed) {
    for (const window of windows) {
      const breathe = 0.5 + 0.5 * Math.sin(elapsed * 1.1 + window.phase);
      window.halo.material.opacity = 0.28 + breathe * 0.12;
      window.core.material.opacity = 0.54 + breathe * 0.16;
    }
  }

  return { group, update };
}
