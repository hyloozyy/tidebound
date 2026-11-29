// TIDEBOUND DEEP — particles — see README
// Everything that floats: a field of plankton that wraps around the camera, rising bubbles from the
// vents and the shell house's chimney and the diver's own breath, and short-lived puffs of sand and
// shell when a block gives way. One tiny shader draws round, soft particles from a single pool.

import * as THREE from '../vendor/three.module.min.js';

const PARTICLE_VERTEX = `
  attribute float aSize;
  attribute float aAlpha;
  attribute vec3 aColor;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    vAlpha = aAlpha;
    vColor = aColor;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (240.0 / max(1.0, -mv.z));
    gl_Position = projectionMatrix * mv;
  }
`;

const PARTICLE_FRAGMENT = `
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.1, d) * vAlpha;
    gl_FragColor = vec4(vColor, a);
  }
`;

function particleMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: PARTICLE_VERTEX,
    fragmentShader: PARTICLE_FRAGMENT,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
  });
}

export function createParticles(scene, vents, chimney, world) {
  const random = Math.random;
  // ---- plankton ----
  const PLANKTON = 800;
  const offsets = new Float32Array(PLANKTON * 3);
  const planktonPos = new Float32Array(PLANKTON * 3);
  const planktonSize = new Float32Array(PLANKTON);
  const planktonAlpha = new Float32Array(PLANKTON);
  const planktonColor = new Float32Array(PLANKTON * 3);
  for (let i = 0; i < PLANKTON; i += 1) {
    offsets[i * 3] = (random() - 0.5) * 46;
    offsets[i * 3 + 1] = (random() - 0.5) * 32;
    offsets[i * 3 + 2] = (random() - 0.5) * 46;
    planktonSize[i] = 0.35 + random() * 0.9;
    planktonAlpha[i] = 0.06 + random() * 0.18;
    const warm = random() > 0.8;
    planktonColor[i * 3] = warm ? 0.85 : 0.55;
    planktonColor[i * 3 + 1] = warm ? 0.78 : 0.82;
    planktonColor[i * 3 + 2] = warm ? 0.55 : 0.8;
  }
  const planktonGeometry = new THREE.BufferGeometry();
  planktonGeometry.setAttribute('position', new THREE.BufferAttribute(planktonPos, 3));
  planktonGeometry.setAttribute('aSize', new THREE.BufferAttribute(planktonSize, 1));
  planktonGeometry.setAttribute('aAlpha', new THREE.BufferAttribute(planktonAlpha, 1));
  planktonGeometry.setAttribute('aColor', new THREE.BufferAttribute(planktonColor, 3));
  const planktonGeometryRef = planktonGeometry;
  const plankton = new THREE.Points(planktonGeometry, particleMaterial());
  plankton.frustumCulled = false;
  scene.add(plankton);

  // ---- bubbles and puffs ----
  const POOL = 420;
  const pos = new Float32Array(POOL * 3);
  const vel = new Float32Array(POOL * 3);
  const life = new Float32Array(POOL);
  const maxLife = new Float32Array(POOL);
  const size = new Float32Array(POOL);
  const alpha = new Float32Array(POOL);
  const col = new Float32Array(POOL * 3);
  const kind = new Uint8Array(POOL); // 0 = free, 1 = bubble, 2 = sand
  for (let i = 0; i < POOL; i += 1) pos[i * 3 + 1] = -100;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  const points = new THREE.Points(geometry, particleMaterial());
  points.frustumCulled = false;
  scene.add(points);

  let cursor = 0;
  function spawn(type, x, y, z, vx, vy, vz, seconds, px, r, g, b) {
    for (let tries = 0; tries < POOL; tries += 1) {
      const at = (cursor + tries) % POOL;
      if (kind[at] !== 0) continue;
      cursor = (at + 1) % POOL;
      kind[at] = type;
      pos[at * 3] = x;
      pos[at * 3 + 1] = y;
      pos[at * 3 + 2] = z;
      vel[at * 3] = vx;
      vel[at * 3 + 1] = vy;
      vel[at * 3 + 2] = vz;
      life[at] = seconds;
      maxLife[at] = seconds;
      size[at] = px;
      alpha[at] = 0.8;
      col[at * 3] = r;
      col[at * 3 + 1] = g;
      col[at * 3 + 2] = b;
      return;
    }
  }

  function bubbleStream(x, y, z, count = 3) {
    for (let i = 0; i < count; i += 1) {
      spawn(1, x + (random() - 0.5) * 0.5, y + random() * 0.4, z + (random() - 0.5) * 0.5,
        (random() - 0.5) * 0.15, 1.1 + random() * 1.1, (random() - 0.5) * 0.15,
        3 + random() * 3, 1.1 + random() * 1.8, 0.72, 0.95, 0.95);
    }
  }

  function puff(x, y, z, color = [0.8, 0.72, 0.55], count = 12) {
    for (let i = 0; i < count; i += 1) {
      spawn(2, x + (random() - 0.5) * 0.7, y + (random() - 0.5) * 0.7, z + (random() - 0.5) * 0.7,
        (random() - 0.5) * 1.6, (random() - 0.2) * 1.4, (random() - 0.5) * 1.6,
        0.5 + random() * 0.7, 1.4 + random() * 2.4, color[0], color[1], color[2]);
    }
  }

  let ventTimer = 0;
  let playerTimer = 0;
  const chimneyPoint = chimney ?? { x: 80, y: 52, z: 78 };

  function update(dt, elapsed, camera, player) {
    // Plankton: offsets drift a little and wrap in a box around the camera.
    const cx = camera.position.x;
    const cy = camera.position.y;
    const cz = camera.position.z;
    for (let i = 0; i < PLANKTON; i += 1) {
      const at = i * 3;
      offsets[at] += Math.sin(elapsed * 0.3 + i) * dt * 0.06;
      offsets[at + 1] += Math.cos(elapsed * 0.22 + i * 0.7) * dt * 0.04;
      offsets[at + 2] += Math.sin(elapsed * 0.26 + i * 1.3) * dt * 0.06;
      if (offsets[at] > 23) offsets[at] -= 46;
      if (offsets[at] < -23) offsets[at] += 46;
      if (offsets[at + 1] > 16) offsets[at + 1] -= 32;
      if (offsets[at + 1] < -16) offsets[at + 1] += 32;
      if (offsets[at + 2] > 23) offsets[at + 2] -= 46;
      if (offsets[at + 2] < -23) offsets[at + 2] += 46;
      planktonPos[at] = cx + offsets[at];
      planktonPos[at + 1] = cy + offsets[at + 1];
      planktonPos[at + 2] = cz + offsets[at + 2];
    }
    planktonGeometryRef.attributes.position.needsUpdate = true;

    // Vent and chimney bubble streams.
    ventTimer += dt;
    if (ventTimer > 0.12) {
      ventTimer = 0;
      for (const vent of vents) {
        if (Math.abs(vent.x - cx) < 40 && Math.abs(vent.z - cz) < 40) bubbleStream(vent.x, vent.y + 0.3, vent.z, 1);
      }
      if (Math.abs(chimneyPoint.x - cx) < 40) bubbleStream(chimneyPoint.x, chimneyPoint.y, chimneyPoint.z, 1);
    }
    if (player && player.headInWater) {
      playerTimer += dt;
      if (playerTimer > 1.4) {
        playerTimer = 0;
        bubbleStream(player.x, player.y, player.z, 2);
      }
    }

    for (let i = 0; i < POOL; i += 1) {
      if (kind[i] === 0) continue;
      life[i] -= dt;
      if (life[i] <= 0) {
        kind[i] = 0;
        pos[i * 3 + 1] = -100;
        alpha[i] = 0;
        continue;
      }
      const at = i * 3;
      if (kind[i] === 1) {
        vel[at + 1] += dt * 0.3;
        pos[at] += Math.sin(elapsed * 2 + i) * dt * 0.35;
        pos[at + 2] += Math.cos(elapsed * 1.7 + i) * dt * 0.3;
      } else {
        vel[at + 1] -= dt * 1.4;
        vel[at] *= 0.94;
        vel[at + 2] *= 0.94;
      }
      pos[at] += vel[at] * dt;
      pos[at + 1] += vel[at + 1] * dt;
      pos[at + 2] += vel[at + 2] * dt;
      const k = life[i] / maxLife[i];
      alpha[i] = kind[i] === 1 ? Math.min(0.85, k * 1.4) : k * 0.7;
      if (pos[at + 1] > 56) {
        kind[i] = 0;
        alpha[i] = 0;
      }
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.aAlpha.needsUpdate = true;
    geometry.attributes.aSize.needsUpdate = true;
    geometry.attributes.aColor.needsUpdate = true;
  }

  return { update, bubbleStream, puff, plankton };
}
