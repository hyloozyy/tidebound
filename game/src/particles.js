// TIDEBOUND · DEEP — what floats (see README).
// Three things live in one small system: the plankton haze that always surrounds the diver (its offsets
// wrap in a box around the camera, so it never runs out), rising bubbles from the vents, the shell
// house's chimney and the diver's own breath, and short-lived puffs of sand and shell when a block
// breaks. One additive point shader draws every round soft particle from a single pool.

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

const PLANKTON_COUNT = 1500;
const POOL_SIZE = 640;

// A particle is free, a bubble, or a grain of sand.
const FREE = 0;
const BUBBLE = 1;
const SAND = 2;

export function createParticles(scene, vents, chimney, world) {
  const random = Math.random;

  // ---- the plankton haze ----
  const offsets = new Float32Array(PLANKTON_COUNT * 3);
  const hazePos = new Float32Array(PLANKTON_COUNT * 3);
  const hazeSize = new Float32Array(PLANKTON_COUNT);
  const hazeAlpha = new Float32Array(PLANKTON_COUNT);
  const hazeColor = new Float32Array(PLANKTON_COUNT * 3);

  for (let i = 0; i < PLANKTON_COUNT; i += 1) {
    const at = i * 3;
    offsets[at] = (random() - 0.5) * 50;
    offsets[at + 1] = (random() - 0.5) * 34;
    offsets[at + 2] = (random() - 0.5) * 50;

    // A wide spread of sizes: a few near specks read sharp, the rest blur into haze.
    hazeSize[i] = 0.3 + random() * random() * 2.1;
    hazeAlpha[i] = 0.07 + random() * 0.24;

    // One in five specks is a warm one, the rest cool, so the haze is not uniform.
    const warm = random() > 0.8;
    hazeColor[at] = warm ? 0.85 : 0.55;
    hazeColor[at + 1] = warm ? 0.78 : 0.82;
    hazeColor[at + 2] = warm ? 0.55 : 0.8;
  }

  const hazeGeometry = new THREE.BufferGeometry();
  hazeGeometry.setAttribute('position', new THREE.BufferAttribute(hazePos, 3));
  hazeGeometry.setAttribute('aSize', new THREE.BufferAttribute(hazeSize, 1));
  hazeGeometry.setAttribute('aAlpha', new THREE.BufferAttribute(hazeAlpha, 1));
  hazeGeometry.setAttribute('aColor', new THREE.BufferAttribute(hazeColor, 3));

  const haze = new THREE.Points(hazeGeometry, particleMaterial());
  haze.frustumCulled = false;
  scene.add(haze);

  // ---- the bubble and sand pool ----
  const pos = new Float32Array(POOL_SIZE * 3);
  const vel = new Float32Array(POOL_SIZE * 3);
  const life = new Float32Array(POOL_SIZE);
  const totalLife = new Float32Array(POOL_SIZE);
  const size = new Float32Array(POOL_SIZE);
  const alpha = new Float32Array(POOL_SIZE);
  const col = new Float32Array(POOL_SIZE * 3);
  const kind = new Uint8Array(POOL_SIZE);

  // Everything starts parked far below the reef.
  for (let i = 0; i < POOL_SIZE; i += 1) pos[i * 3 + 1] = -100;

  const poolGeometry = new THREE.BufferGeometry();
  poolGeometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  poolGeometry.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  poolGeometry.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
  poolGeometry.setAttribute('aColor', new THREE.BufferAttribute(col, 3));

  const pool = new THREE.Points(poolGeometry, particleMaterial());
  pool.frustumCulled = false;
  scene.add(pool);

  let cursor = 0;

  /** Take the next free slot, walking the whole pool if it has to. */
  function spawn(type, x, y, z, vx, vy, vz, seconds, pointSize, r, g, b) {
    for (let step = 0; step < POOL_SIZE; step += 1) {
      const slot = (cursor + step) % POOL_SIZE;
      if (kind[slot] !== FREE) continue;

      cursor = (slot + 1) % POOL_SIZE;
      kind[slot] = type;

      pos[slot * 3] = x;
      pos[slot * 3 + 1] = y;
      pos[slot * 3 + 2] = z;
      vel[slot * 3] = vx;
      vel[slot * 3 + 1] = vy;
      vel[slot * 3 + 2] = vz;

      life[slot] = seconds;
      totalLife[slot] = seconds;
      size[slot] = pointSize;
      alpha[slot] = 0.8;
      col[slot * 3] = r;
      col[slot * 3 + 1] = g;
      col[slot * 3 + 2] = b;
      return;
    }
  }

  function bubbleStream(x, y, z, count = 3) {
    for (let i = 0; i < count; i += 1) {
      spawn(
        BUBBLE,
        x + (random() - 0.5) * 0.5,
        y + random() * 0.4,
        z + (random() - 0.5) * 0.5,
        (random() - 0.5) * 0.15,
        1.1 + random() * 1.35,
        (random() - 0.5) * 0.15,
        3.4 + random() * 3.4,
        1.2 + random() * 2.3,
        0.72, 0.95, 0.95,
      );
    }
  }

  function puff(x, y, z, colour = [0.8, 0.72, 0.55], count = 12) {
    for (let i = 0; i < count; i += 1) {
      spawn(
        SAND,
        x + (random() - 0.5) * 0.7,
        y + (random() - 0.5) * 0.7,
        z + (random() - 0.5) * 0.7,
        (random() - 0.5) * 1.6,
        (random() - 0.2) * 1.4,
        (random() - 0.5) * 1.6,
        0.5 + random() * 0.7,
        1.4 + random() * 2.4,
        colour[0], colour[1], colour[2],
      );
    }
  }

  let ventClock = 0;
  let breathClock = 0;
  const chimneyPoint = chimney ?? { x: 80, y: 52, z: 78 };

  function update(dt, elapsed, camera, player) {
    // The haze drifts and wraps inside a 46 by 32 by 46 box centred on the camera.
    const camX = camera.position.x;
    const camY = camera.position.y;
    const camZ = camera.position.z;

    for (let i = 0; i < PLANKTON_COUNT; i += 1) {
      const at = i * 3;
      offsets[at] += Math.sin(elapsed * 0.3 + i) * dt * 0.09;
      // Marine snow sinks slowly while the swell pushes it sideways.
      offsets[at + 1] += Math.cos(elapsed * 0.22 + i * 0.7) * dt * 0.04 - dt * (0.05 + (i % 7) * 0.012);
      offsets[at + 2] += Math.sin(elapsed * 0.26 + i * 1.3) * dt * 0.09;

      if (offsets[at] > 25) offsets[at] -= 50;
      else if (offsets[at] < -25) offsets[at] += 50;
      if (offsets[at + 1] > 17) offsets[at + 1] -= 34;
      else if (offsets[at + 1] < -17) offsets[at + 1] += 34;
      if (offsets[at + 2] > 25) offsets[at + 2] -= 50;
      else if (offsets[at + 2] < -25) offsets[at + 2] += 50;

      hazePos[at] = camX + offsets[at];
      hazePos[at + 1] = camY + offsets[at + 1];
      hazePos[at + 2] = camZ + offsets[at + 2];
    }
    hazeGeometry.attributes.position.needsUpdate = true;

    // Vents and the chimney keep bubbling, but only for vents near enough to be seen.
    ventClock += dt;
    if (ventClock > 0.12) {
      ventClock = 0;
      for (const vent of vents) {
        const near = Math.abs(vent.x - camX) < 40 && Math.abs(vent.z - camZ) < 40;
        if (near) bubbleStream(vent.x, vent.y + 0.3, vent.z, 2);
      }
      if (Math.abs(chimneyPoint.x - camX) < 40) {
        bubbleStream(chimneyPoint.x, chimneyPoint.y, chimneyPoint.z, 2);
      }
    }

    // The diver breathes out a couple of bubbles every second and a half.
    if (player && player.headInWater) {
      breathClock += dt;
      if (breathClock > 1.2) {
        breathClock = 0;
        bubbleStream(player.x, player.y, player.z, 3);
      }
    }

    for (let i = 0; i < POOL_SIZE; i += 1) {
      if (kind[i] === FREE) continue;

      life[i] -= dt;
      if (life[i] <= 0) {
        kind[i] = FREE;
        pos[i * 3 + 1] = -100;
        alpha[i] = 0;
        continue;
      }

      const at = i * 3;
      if (kind[i] === BUBBLE) {
        // Bubbles accelerate upward and wander as they rise.
        vel[at + 1] += dt * 0.3;
        pos[at] += Math.sin(elapsed * 2 + i) * dt * 0.35;
        pos[at + 2] += Math.cos(elapsed * 1.7 + i) * dt * 0.3;
      } else {
        // Sand falls, and drags to a stop sideways.
        vel[at + 1] -= dt * 1.4;
        vel[at] *= 0.94;
        vel[at + 2] *= 0.94;
      }

      pos[at] += vel[at] * dt;
      pos[at + 1] += vel[at + 1] * dt;
      pos[at + 2] += vel[at + 2] * dt;

      const left = life[i] / totalLife[i];
      alpha[i] = kind[i] === BUBBLE ? Math.min(0.85, left * 1.4) : left * 0.7;

      // A bubble that reaches the surface is simply gone.
      if (pos[at + 1] > 56) {
        kind[i] = FREE;
        alpha[i] = 0;
      }
    }

    poolGeometry.attributes.position.needsUpdate = true;
    poolGeometry.attributes.aAlpha.needsUpdate = true;
    poolGeometry.attributes.aSize.needsUpdate = true;
    poolGeometry.attributes.aColor.needsUpdate = true;
  }

  return { update, bubbleStream, puff, plankton: haze };
}
