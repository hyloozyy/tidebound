// The reef's life: a school of small fish that flock, separate and drift around the shell house, a
// second school over the kelp, and three big rays gliding above the sand. The fish are one instanced
// mesh per school with a few dozen triangles each, so a hundred of them cost two draw calls.

import * as THREE from '../vendor/three.module.min.js';
import { SEA_LEVEL } from './config.js';

function fishGeometry() {
  const positions = [];
  const colors = [];
  const indices = [];
  const push = (p, c) => {
    positions.push(p[0], p[1], p[2]);
    colors.push(c[0], c[1], c[2]);
    return positions.length / 3 - 1;
  };
  const body = [0.78, 0.84, 0.9];
  const fin = [0.62, 0.78, 0.85];
  // A pointed body: nose, four midship points, tail root.
  const nose = push([0.34, 0, 0], body);
  const top = push([0.02, 0.13, 0], body);
  const bottom = push([0.02, -0.11, 0], body);
  const left = push([0.02, 0, 0.11], body);
  const right = push([0.02, 0, -0.11], body);
  const tailRoot = push([-0.2, 0, 0], body);
  indices.push(nose, top, left, nose, left, bottom, nose, bottom, right, nose, right, top);
  indices.push(tailRoot, left, top, tailRoot, bottom, left, tailRoot, right, bottom, tailRoot, top, right);
  // Tail fan and a small dorsal fin.
  const t1 = push([-0.42, 0.16, 0], fin);
  const t2 = push([-0.38, 0, 0], fin);
  const t3 = push([-0.42, -0.16, 0], fin);
  indices.push(tailRoot, t1, t2, tailRoot, t2, t3);
  const d1 = push([0.02, 0.26, 0], fin);
  indices.push(top, d1, tailRoot);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function rayGeometry() {
  const geometry = new THREE.BufferGeometry();
  const positions = [
    0, 0.05, -0.95, -0.9, 0.05, -0.25, 0, 0.05, 0.05,
    0, 0.05, -0.95, 0, 0.05, 0.05, 0.9, 0.05, -0.25,
    0, 0.05, -0.95, 0, 0.02, -1.55, 0, 0.05, 0.05,
    0.95, 0.05, -0.3, 0.55, 0.4, -0.25, 0.35, 0.28, -0.62,
    -0.95, 0.05, -0.3, -0.55, 0.4, -0.25, -0.35, 0.28, -0.62,
  ];
  const colors = [];
  for (let i = 0; i < positions.length / 3; i += 1) {
    const shade = 0.55 + (i % 3) * 0.12;
    colors.push(0.36 * shade, 0.52 * shade, 0.58 * shade);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const SCHOOL_COLORS = [
  [0.62, 0.86, 0.92],
  [0.94, 0.78, 0.45],
  [0.55, 0.78, 0.7],
  [0.86, 0.62, 0.7],
];

export function createFishSchools(scene, world, seed) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const schools = [];
  const schoolsSpec = [
    { x: 78, z: 90, y: 41, count: 110, spread: 15, radius: 18 },
    { x: 38, z: 60, y: 38, count: 44, spread: 10, radius: 16 },
    { x: 118, z: 126, y: 26, count: 26, spread: 8, radius: 11 },
  ];

  schoolsSpec.forEach((spec, sIndex) => {
    const mesh = new THREE.InstancedMesh(fishGeometry(), material, spec.count);
    mesh.frustumCulled = false;
    const fish = [];
    const color = new THREE.Color();
    for (let i = 0; i < spec.count; i += 1) {
      const angle = (i / spec.count) * Math.PI * 2 + sIndex;
      const r = (0.3 + Math.random() * 0.7) * spec.spread;
      fish.push({
        pos: new THREE.Vector3(spec.x + Math.cos(angle) * r, spec.y + (Math.random() - 0.5) * spec.spread * 0.7, spec.z + Math.sin(angle) * r),
        vel: new THREE.Vector3(Math.cos(angle + 1.5) * 0.6, (Math.random() - 0.5) * 0.2, Math.sin(angle + 1.5) * 0.6),
        phase: Math.random() * Math.PI * 2,
      });
      const c = SCHOOL_COLORS[(i + sIndex) % SCHOOL_COLORS.length];
      color.setRGB(c[0], c[1], c[2]);
      mesh.setColorAt(i, color);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    scene.add(mesh);
    schools.push({ mesh, fish, spec, anchor: new THREE.Vector3(spec.x, spec.y, spec.z) });
  });

  // ---- three rays gliding over the reef ----
  const rayMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
  const rayMesh = new THREE.InstancedMesh(rayGeometry(), rayMaterial, 3);
  rayMesh.frustumCulled = false;
  const rays = [];
  for (let i = 0; i < 3; i += 1) {
    rays.push({
      cx: i === 0 ? 80 : 74 + i * 22,
      cz: i === 0 ? 78 : 66 + i * 16,
      radius: i === 0 ? 20 : 12 + i * 3,
      height: i === 0 ? 46.5 : 44 - i * 3,
      phase: i * 2.1,
      speed: 0.075 + i * 0.012,
    });
  }

  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scale = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  function update(dt, elapsed, focus) {
    for (const school of schools) {
      const { fish, spec } = school;
      // The school drifts around its reef, turning slowly like a slow current.
      const anchor = school.anchor;
      anchor.x = spec.x + Math.cos(elapsed * 0.05 + spec.radius) * spec.radius * 0.35;
      anchor.z = spec.z + Math.sin(elapsed * 0.04 + spec.radius) * spec.radius * 0.35;
      anchor.y = spec.y + Math.sin(elapsed * 0.12) * 1.5;
      if (focus) {
        const d = Math.hypot(anchor.x - focus.x, anchor.z - focus.z);
        if (d > 36) {
          anchor.x += (focus.x - anchor.x) * Math.min(1, dt * 0.4);
          anchor.z += (focus.z - anchor.z) * Math.min(1, dt * 0.4);
        }
      }
      for (let i = 0; i < fish.length; i += 1) {
        const f = fish[i];
        // Cohesion toward a slowly orbiting point, a little alignment and separation.
        tmp.set(0, 0, 0);
        let neighbors = 0;
        const sep = new THREE.Vector3();
        for (let j = 0; j < fish.length; j += 1) {
          if (i === j) continue;
          const other = fish[j];
          const dx = f.pos.x - other.pos.x;
          const dy = f.pos.y - other.pos.y;
          const dz = f.pos.z - other.pos.z;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < 1.6) {
            sep.x += dx / (d2 + 0.01);
            sep.y += dy / (d2 + 0.01);
            sep.z += dz / (d2 + 0.01);
          }
          if (d2 < 30) {
            tmp.x += other.vel.x;
            tmp.y += other.vel.y;
            tmp.z += other.vel.z;
            neighbors += 1;
          }
        }
        const orbitX = anchor.x + Math.cos(elapsed * 0.3 + f.phase + i * 0.31) * (2 + (i % 5));
        const orbitY = anchor.y + Math.sin(elapsed * 0.4 + f.phase) * 1.6;
        const orbitZ = anchor.z + Math.sin(elapsed * 0.26 + f.phase + i * 0.23) * (2 + (i % 4));
        const target = new THREE.Vector3(orbitX - f.pos.x, orbitY - f.pos.y, orbitZ - f.pos.z);
        const dist = target.length();
        if (dist > 0.001) target.multiplyScalar(1 / dist);
        const speed = 1.5;
        f.vel.x += (target.x * speed - f.vel.x) * Math.min(1, dt * 0.9);
        f.vel.y += (target.y * speed - f.vel.y) * Math.min(1, dt * 1.4);
        f.vel.z += (target.z * speed - f.vel.z) * Math.min(1, dt * 0.9);
        if (neighbors > 0) {
          f.vel.x += (tmp.x / neighbors) * dt * 0.25;
          f.vel.y += (tmp.y / neighbors) * dt * 0.25;
          f.vel.z += (tmp.z / neighbors) * dt * 0.25;
        }
        f.vel.x += sep.x * dt * 3.2;
        f.vel.y += sep.y * dt * 3.2;
        f.vel.z += sep.z * dt * 3.2;
        // Keep inside the tank and out of the rock.
        if (f.pos.y < 6) f.vel.y += dt * 4;
        if (f.pos.y > SEA_LEVEL - 4) f.vel.y -= dt * 4;
        if (Math.hypot(f.pos.x - 80, f.pos.z - 80) > 74) {
          f.vel.x -= (f.pos.x - 80) * dt * 0.08;
          f.vel.z -= (f.pos.z - 80) * dt * 0.08;
        }
        const aheadX = Math.floor(f.pos.x + f.vel.x * 0.35);
        const aheadY = Math.floor(f.pos.y + f.vel.y * 0.35);
        const aheadZ = Math.floor(f.pos.z + f.vel.z * 0.35);
        if (world.isSolid(aheadX, aheadY, aheadZ) || world.isSolid(aheadX, aheadY + 1, aheadZ)) {
          f.vel.y += dt * 5;
          f.vel.x += (Math.random() - 0.5) * dt * 6;
          f.vel.z += (Math.random() - 0.5) * dt * 6;
        }
        const maxSpeed = 3.1;
        if (f.vel.length() > maxSpeed) f.vel.setLength(maxSpeed);
        f.pos.addScaledVector(f.vel, dt);
        // A tail-waggle yaw and a body roll, then the instance transform.
        const yaw = Math.atan2(f.vel.x, f.vel.z) + Math.sin(elapsed * 7 + f.phase) * 0.12;
        const pitch = -Math.atan2(f.vel.y, Math.hypot(f.vel.x, f.vel.z)) * 0.7;
        euler.set(pitch, yaw, Math.sin(elapsed * 5 + f.phase) * 0.16, 'YXZ');
        quaternion.setFromEuler(euler);
        const size = 0.45 + (i % 4) * 0.05;
        scale.setScalar(size);
        matrix.compose(f.pos, quaternion, scale);
        school.mesh.setMatrixAt(i, matrix);
      }
      school.mesh.instanceMatrix.needsUpdate = true;
    }

    rays.forEach((ray, i) => {
      const a = elapsed * ray.speed * Math.PI * 2 + ray.phase;
      rayMesh.setMatrixAt(i, matrix.compose(
        new THREE.Vector3(ray.cx + Math.cos(a) * ray.radius, ray.height + Math.sin(a * 2) * 1.2, ray.cz + Math.sin(a) * ray.radius),
        quaternion.setFromEuler(euler.set(0.08 * Math.sin(a * 3), a + Math.PI / 2, 0.14 * Math.sin(a * 2), 'YXZ')),
        scale.setScalar(i === 0 ? 2.1 : 1.4 + i * 0.25),
      ));
    });
    rayMesh.instanceMatrix.needsUpdate = true;
  }

  const group = new THREE.Group();
  return { update, schools, rays };
}
