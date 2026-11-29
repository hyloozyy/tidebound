// Jellyfish that pulse and glow as they drift, and the trench eel that patrols the dark and snaps at a
// diver who swims too close. The jellies are a translucent bell and a fringe of tentacles; the eel is a
// chain of glowing segments that follows a slow circuit of the trench.

import * as THREE from '../vendor/three.module.min.js';

const JELLY_COLORS = ['#ffcf8a', '#8fe6d8', '#d6a8f2', '#ff9fc4'];

function tentacleMaterial(color) {
  return new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.55 });
}

export function createJellyfish(scene, seed) {
  const jellies = [];
  const sites = [
    [82, 44, 92], [70, 47, 70], [96, 42, 62], [38, 40, 58],
    [30, 44, 96], [112, 24, 128], [72, 20, 136], [124, 34, 52],
  ];
  const random = (() => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })();

  for (let i = 0; i < sites.length; i += 1) {
    const [x, y, z] = sites[i];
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
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.58), bellMaterial);
    bell.scale.set(1, 0.82, 1);
    group.add(bell);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.035, 4, 14), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6 }));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.02;
    group.add(rim);
    // Short oral arms under the bell.
    for (let a = 0; a < 5; a += 1) {
      const arm = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.45, 4), bellMaterial);
      const angle = (a / 5) * Math.PI * 2;
      arm.position.set(Math.cos(angle) * 0.22, -0.24, Math.sin(angle) * 0.22);
      arm.rotation.z = Math.cos(angle) * 0.3;
      arm.rotation.x = Math.sin(angle) * 0.3;
      group.add(arm);
    }
    // Three long trailing tentacles.
    const linePositions = [];
    for (let t = 0; t < 3; t += 1) {
      const angle = (t / 3) * Math.PI * 2 + random();
      const bx = Math.cos(angle) * 0.3;
      const bz = Math.sin(angle) * 0.3;
      for (let s = 0; s < 8; s += 1) {
        const yy = -0.3 - s * 0.35;
        linePositions.push(bx + Math.sin(s * 0.9) * 0.08, yy, bz + Math.cos(s * 0.8) * 0.08);
        if (s > 0) {
          const prev = linePositions.length - 6;
          // The line strip is drawn as pairs of consecutive points.
          linePositions.push(linePositions[prev], linePositions[prev + 1], linePositions[prev + 2]);
          linePositions.push(bx + Math.sin(s * 0.9) * 0.08, yy, bz + Math.cos(s * 0.8) * 0.08);
        }
      }
    }
    const lines = new THREE.BufferGeometry();
    lines.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));
    group.add(new THREE.LineSegments(lines, tentacleMaterial(color)));

    const scale = 0.65 + random() * 0.8;
    group.scale.setScalar(scale);
    group.position.set(x, y, z);
    scene.add(group);
    jellies.push({
      group, bell, rim, color, base: new THREE.Vector3(x, y, z),
      phase: random() * Math.PI * 2, drift: 5 + random() * 6, speed: 0.05 + random() * 0.05,
      scale,
    });
  }

  function update(dt, elapsed) {
    for (const jelly of jellies) {
      const a = elapsed * jelly.speed + jelly.phase;
      jelly.group.position.set(
        jelly.base.x + Math.cos(a) * jelly.drift,
        jelly.base.y + Math.sin(elapsed * 0.25 + jelly.phase) * 2.2,
        jelly.base.z + Math.sin(a * 0.8) * jelly.drift,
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

/** The trench eel: a chain of segments following a slow figure-eight, with a head that bites. */
export function createEel(scene) {
  const segments = 14;
  const material = new THREE.MeshLambertMaterial({ color: 0x3f5f52, emissive: 0x0d2a24, emissiveIntensity: 0.6 });
  const glow = new THREE.MeshBasicMaterial({ color: 0x9fe8c8, transparent: true, opacity: 0.75 });
  const group = new THREE.Group();
  const parts = [];
  for (let i = 0; i < segments; i += 1) {
    const radius = 0.18 - i * 0.007;
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.07, radius), 8, 6), material);
    if (i === 0) {
      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.035, 5, 4), glow);
      eyeL.position.set(0.08, 0.06, 0.12);
      mesh.add(eyeL);
      const eyeR = eyeL.clone();
      eyeR.position.x = -0.08;
      mesh.add(eyeR);
    }
    group.add(mesh);
    parts.push(mesh);
  }
  scene.add(group);
  const path = (t) => new THREE.Vector3(
    82 + Math.cos(t) * 16 + Math.sin(t * 2) * 5,
    23 + Math.sin(t * 1.4) * 3.5,
    130 + Math.sin(t) * 12,
  );
  let time = 0;
  return {
    group,
    update(dt, elapsed) {
      time = elapsed * 0.22;
      const head = path(time);
      for (let i = 0; i < parts.length; i += 1) {
        const p = path(time - i * 0.11);
        parts[i].position.copy(p);
        const ahead = path(time - (i - 1) * 0.11);
        parts[i].lookAt(ahead);
        parts[i].scale.setScalar(1 - i * 0.035);
      }
      group.visible = true;
      this.head = head;
    },
    head: path(0),
  };
}
