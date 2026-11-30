// Jellies that pulse and glow while they drift, and the trench eel that keeps its slow circuit of the
// dark. Each jelly is a translucent bell, a bright rim, a few oral arms and three trailing tentacles;
// the eel is a chain of tapering segments with two glowing eyes at the head.

import * as THREE from '../vendor/three.module.min.js';

const JELLY_COLORS = ['#ffcf8a', '#8fe6d8', '#d6a8f2', '#ff9fc4'];

// Where the eight jellies hang in the water: x, y, z.
const JELLY_SITES = [
  [82, 44, 92],
  [70, 47, 70],
  [96, 42, 62],
  [38, 40, 58],
  [30, 44, 96],
  [112, 24, 128],
  [72, 20, 136],
  [124, 34, 52],
];

function tentacleMaterial(color) {
  return new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.55 });
}

/** The same small seeded stream the world generator uses, so the jellies never reshuffle. */
function seededStream(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export function createJellyfish(scene, seed) {
  const jellies = [];
  const random = seededStream(seed);

  for (let i = 0; i < JELLY_SITES.length; i += 1) {
    const [x, y, z] = JELLY_SITES[i];
    const color = new THREE.Color(JELLY_COLORS[i % JELLY_COLORS.length]);
    const group = new THREE.Group();

    const bellMaterial = new THREE.MeshLambertMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.58,
      transparent: true,
      opacity: 0.46,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const bell = new THREE.Mesh(
      new THREE.SphereGeometry(0.52, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.58),
      bellMaterial,
    );
    bell.scale.set(1, 0.82, 1);
    group.add(bell);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.48, 0.035, 4, 14),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6 }),
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.02;
    group.add(rim);

    // Five short oral arms tucked under the bell.
    for (let arm = 0; arm < 5; arm += 1) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.45, 4), bellMaterial);
      const angle = (arm / 5) * Math.PI * 2;
      cone.position.set(Math.cos(angle) * 0.22, -0.24, Math.sin(angle) * 0.22);
      cone.rotation.z = Math.cos(angle) * 0.3;
      cone.rotation.x = Math.sin(angle) * 0.3;
      group.add(cone);
    }

    // Three tentacles, each a run of short segments joined end to end.
    const trail = [];
    for (let t = 0; t < 3; t += 1) {
      const angle = (t / 3) * Math.PI * 2 + random();
      const hangX = Math.cos(angle) * 0.3;
      const hangZ = Math.sin(angle) * 0.3;
      for (let seg = 0; seg < 8; seg += 1) {
        const down = -0.3 - seg * 0.35;
        const sx = hangX + Math.sin(seg * 0.9) * 0.08;
        const sz = hangZ + Math.cos(seg * 0.8) * 0.08;
        trail.push(sx, down, sz);
        if (seg > 0) {
          // A segment is a pair of points: repeat the one behind, then add this one.
          const behind = trail.length - 6;
          trail.push(trail[behind], trail[behind + 1], trail[behind + 2]);
          trail.push(sx, down, sz);
        }
      }
    }
    const lines = new THREE.BufferGeometry();
    lines.setAttribute('position', new THREE.Float32BufferAttribute(trail, 3));
    group.add(new THREE.LineSegments(lines, tentacleMaterial(color)));

    const scale = 0.65 + random() * 0.8;
    group.scale.setScalar(scale);
    group.position.set(x, y, z);
    scene.add(group);

    jellies.push({
      group,
      bell,
      rim,
      color,
      base: new THREE.Vector3(x, y, z),
      phase: random() * Math.PI * 2,
      drift: 5 + random() * 6,
      speed: 0.05 + random() * 0.05,
      scale,
    });
  }

  function update(dt, elapsed) {
    for (const jelly of jellies) {
      const angle = elapsed * jelly.speed + jelly.phase;
      jelly.group.position.set(
        jelly.base.x + Math.cos(angle) * jelly.drift,
        jelly.base.y + Math.sin(elapsed * 0.25 + jelly.phase) * 2.2,
        jelly.base.z + Math.sin(angle * 0.8) * jelly.drift,
      );

      const pulse = 1 + Math.sin(elapsed * 1.5 + jelly.phase) * 0.16;
      jelly.bell.scale.set(pulse, 0.82 / pulse, pulse);
      jelly.rim.scale.setScalar(pulse);
      jelly.rim.rotation.z = elapsed * 0.3 + jelly.phase;
      jelly.group.rotation.y = Math.sin(elapsed * 0.2 + jelly.phase) * 0.5;
      jelly.bell.material.emissiveIntensity = 0.34 + Math.sin(elapsed * 1.5 + jelly.phase) * 0.14;
    }
  }

  return { update, jellies };
}

/** The trench eel: fourteen tapering segments following a slow figure-eight, eyes lit. */
export function createEel(scene) {
  const SEGMENTS = 14;
  const hide = new THREE.MeshLambertMaterial({
    color: 0x3f5f52,
    emissive: 0x0d2a24,
    emissiveIntensity: 0.6,
  });
  const eyeGlow = new THREE.MeshBasicMaterial({ color: 0x9fe8c8, transparent: true, opacity: 0.75 });

  const group = new THREE.Group();
  const parts = [];

  for (let i = 0; i < SEGMENTS; i += 1) {
    const radius = Math.max(0.07, 0.18 - i * 0.007);
    const segment = new THREE.Mesh(new THREE.SphereGeometry(radius, 8, 6), hide);

    if (i === 0) {
      const eyeLeft = new THREE.Mesh(new THREE.SphereGeometry(0.035, 5, 4), eyeGlow);
      eyeLeft.position.set(0.08, 0.06, 0.12);
      segment.add(eyeLeft);

      const eyeRight = eyeLeft.clone();
      eyeRight.position.x = -0.08;
      segment.add(eyeRight);
    }

    group.add(segment);
    parts.push(segment);
  }

  scene.add(group);

  // The eel's line through the trench, given how far along the path it is.
  const path = (t) => new THREE.Vector3(
    82 + Math.cos(t) * 16 + Math.sin(t * 2) * 5,
    23 + Math.sin(t * 1.4) * 3.5,
    130 + Math.sin(t) * 12,
  );

  const eel = {
    group,
    head: path(0),
    update(dt, elapsed) {
      const along = elapsed * 0.22;
      eel.head = path(along);

      for (let i = 0; i < parts.length; i += 1) {
        parts[i].position.copy(path(along - i * 0.11));
        parts[i].lookAt(path(along - (i - 1) * 0.11));
        parts[i].scale.setScalar(1 - i * 0.035);
      }
    },
  };

  return eel;
}
