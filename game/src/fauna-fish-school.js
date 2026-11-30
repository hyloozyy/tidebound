// The reef's life: three schools of little fish that flock, keep their distance and drift around the
// shell house, plus three big rays gliding over the sand. Each school is one instanced mesh of a few
// dozen triangles, so a hundred and eighty fish still cost a couple of draw calls.

import * as THREE from '../vendor/three.module.min.js';
import { SEA_LEVEL } from './config.js';

/** A pointed little body, four nose facets, a fork of a tail and one dorsal fin. */
function fishGeometry() {
  const positions = [];
  const colors = [];
  const indices = [];

  const vertex = (x, y, z, tint) => {
    positions.push(x, y, z);
    colors.push(tint[0], tint[1], tint[2]);
    return positions.length / 3 - 1;
  };

  const BODY = [0.78, 0.84, 0.9];
  const FIN = [0.62, 0.78, 0.85];

  const nose = vertex(0.34, 0, 0, BODY);
  const top = vertex(0.02, 0.13, 0, BODY);
  const bottom = vertex(0.02, -0.11, 0, BODY);
  const left = vertex(0.02, 0, 0.11, BODY);
  const right = vertex(0.02, 0, -0.11, BODY);
  const tailRoot = vertex(-0.2, 0, 0, BODY);

  // The nose fan, then the four quarters back to the tail root.
  indices.push(
    nose, top, left,
    nose, left, bottom,
    nose, bottom, right,
    nose, right, top,
  );
  indices.push(
    tailRoot, left, top,
    tailRoot, bottom, left,
    tailRoot, right, bottom,
    tailRoot, top, right,
  );

  const forkTop = vertex(-0.42, 0.16, 0, FIN);
  const forkMid = vertex(-0.38, 0, 0, FIN);
  const forkLow = vertex(-0.42, -0.16, 0, FIN);
  indices.push(tailRoot, forkTop, forkMid, tailRoot, forkMid, forkLow);

  const dorsal = vertex(0.02, 0.26, 0, FIN);
  indices.push(top, dorsal, tailRoot);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** A ray: two wings sweeping back from a pointed snout, a tail spine and two raised shoulders. */
function rayGeometry() {
  const positions = [
    // Left wing, right wing, the spine behind the snout.
    0, 0.05, -0.95, -0.9, 0.05, -0.25, 0, 0.05, 0.05,
    0, 0.05, -0.95, 0, 0.05, 0.05, 0.9, 0.05, -0.25,
    0, 0.05, -0.95, 0, 0.02, -1.55, 0, 0.05, 0.05,
    // The raised shoulders that give it some thickness in the water.
    0.95, 0.05, -0.3, 0.55, 0.4, -0.25, 0.35, 0.28, -0.62,
    -0.95, 0.05, -0.3, -0.55, 0.4, -0.25, -0.35, 0.28, -0.62,
  ];

  const colors = [];
  for (let i = 0; i < positions.length / 3; i += 1) {
    const shade = 0.55 + (i % 3) * 0.12;
    colors.push(0.36 * shade, 0.52 * shade, 0.58 * shade);
  }

  const geometry = new THREE.BufferGeometry();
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
  [0.72, 0.64, 0.94],
  [0.9, 0.89, 0.82],
];

const SCHOOLS = [
  { x: 78, z: 90, y: 41, count: 110, spread: 15, radius: 18 },
  { x: 38, z: 60, y: 38, count: 44, spread: 10, radius: 16 },
  { x: 118, z: 126, y: 26, count: 26, spread: 8, radius: 11 },
];

export function createFishSchools(scene, world, seed) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const schools = [];

  SCHOOLS.forEach((spec, schoolIndex) => {
    const mesh = new THREE.InstancedMesh(fishGeometry(), material, spec.count);
    mesh.frustumCulled = false;

    const fish = [];
    const tint = new THREE.Color();

    for (let i = 0; i < spec.count; i += 1) {
      const angle = (i / spec.count) * Math.PI * 2 + schoolIndex;
      const ring = (0.3 + Math.random() * 0.7) * spec.spread;

      fish.push({
        pos: new THREE.Vector3(
          spec.x + Math.cos(angle) * ring,
          spec.y + (Math.random() - 0.5) * spec.spread * 0.7,
          spec.z + Math.sin(angle) * ring,
        ),
        vel: new THREE.Vector3(
          Math.cos(angle + 1.5) * 0.6,
          (Math.random() - 0.5) * 0.2,
          Math.sin(angle + 1.5) * 0.6,
        ),
        phase: Math.random() * Math.PI * 2,
      });

      // Each fish keeps its school's family of colour but takes its own shade, and the
      // schools mix in a few brighter individuals so no shoal reads as one flat colour.
      const colour = SCHOOL_COLORS[(i * 3 + schoolIndex * 2) % SCHOOL_COLORS.length];
      const shade = 0.82 + ((i * 37) % 23) / 23 * 0.34;
      tint.setRGB(colour[0] * shade, colour[1] * shade, colour[2] * shade);
      mesh.setColorAt(i, tint);
    }

    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    scene.add(mesh);
    schools.push({
      mesh,
      fish,
      spec,
      anchor: new THREE.Vector3(spec.x, spec.y, spec.z),
    });
  });

  // ---- the rays ----
  const rayMaterial = new THREE.MeshLambertMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
  });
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
  const average = new THREE.Vector3();
  const separation = new THREE.Vector3();
  const target = new THREE.Vector3();

  function update(dt, elapsed, focus) {
    for (const school of schools) {
      const { fish, spec } = school;
      const anchor = school.anchor;

      // The school as a whole wanders around its patch of reef.
      anchor.x = spec.x + Math.cos(elapsed * 0.05 + spec.radius) * spec.radius * 0.35;
      anchor.z = spec.z + Math.sin(elapsed * 0.04 + spec.radius) * spec.radius * 0.35;
      anchor.y = spec.y + Math.sin(elapsed * 0.12) * 1.5;

      // Drift toward the diver when they wander far off, but only slowly.
      if (focus) {
        const away = Math.hypot(anchor.x - focus.x, anchor.z - focus.z);
        if (away > 36) {
          const pull = Math.min(1, dt * 0.4);
          anchor.x += (focus.x - anchor.x) * pull;
          anchor.z += (focus.z - anchor.z) * pull;
        }
      }

      for (let i = 0; i < fish.length; i += 1) {
        const self = fish[i];

        // Average the neighbours' velocity, and push away from anyone too close.
        average.set(0, 0, 0);
        separation.set(0, 0, 0);
        let neighbours = 0;

        for (let j = 0; j < fish.length; j += 1) {
          if (i === j) continue;
          const other = fish[j];
          const dx = self.pos.x - other.pos.x;
          const dy = self.pos.y - other.pos.y;
          const dz = self.pos.z - other.pos.z;
          const distance2 = dx * dx + dy * dy + dz * dz;

          if (distance2 < 1.6) {
            const push = 1 / (distance2 + 0.01);
            separation.x += dx * push;
            separation.y += dy * push;
            separation.z += dz * push;
          }
          if (distance2 < 30) {
            average.x += other.vel.x;
            average.y += other.vel.y;
            average.z += other.vel.z;
            neighbours += 1;
          }
        }

        // The point on its private little orbit this fish is heading for.
        const orbitX = anchor.x + Math.cos(elapsed * 0.3 + self.phase + i * 0.31) * (2 + (i % 5));
        const orbitY = anchor.y + Math.sin(elapsed * 0.4 + self.phase) * 1.6;
        const orbitZ = anchor.z + Math.sin(elapsed * 0.26 + self.phase + i * 0.23) * (2 + (i % 4));

        target.set(orbitX - self.pos.x, orbitY - self.pos.y, orbitZ - self.pos.z);
        const distance = target.length();
        if (distance > 0.001) target.multiplyScalar(1 / distance);

        const cruise = 1.5;
        self.vel.x += (target.x * cruise - self.vel.x) * Math.min(1, dt * 0.9);
        self.vel.y += (target.y * cruise - self.vel.y) * Math.min(1, dt * 1.4);
        self.vel.z += (target.z * cruise - self.vel.z) * Math.min(1, dt * 0.9);

        if (neighbours > 0) {
          const blend = dt * 0.25;
          self.vel.x += (average.x / neighbours) * blend;
          self.vel.y += (average.y / neighbours) * blend;
          self.vel.z += (average.z / neighbours) * blend;
        }

        self.vel.addScaledVector(separation, dt * 3.2);

        // Stay inside the reef: off the floor, under the surface, out of the far wall.
        if (self.pos.y < 6) self.vel.y += dt * 4;
        if (self.pos.y > SEA_LEVEL - 4) self.vel.y -= dt * 4;
        if (Math.hypot(self.pos.x - 80, self.pos.z - 80) > 74) {
          self.vel.x -= (self.pos.x - 80) * dt * 0.08;
          self.vel.z -= (self.pos.z - 80) * dt * 0.08;
        }

        // Something solid just ahead: turn up and scatter a little.
        const aheadX = Math.floor(self.pos.x + self.vel.x * 0.35);
        const aheadY = Math.floor(self.pos.y + self.vel.y * 0.35);
        const aheadZ = Math.floor(self.pos.z + self.vel.z * 0.35);
        if (world.isSolid(aheadX, aheadY, aheadZ) || world.isSolid(aheadX, aheadY + 1, aheadZ)) {
          self.vel.y += dt * 5;
          self.vel.x += (Math.random() - 0.5) * dt * 6;
          self.vel.z += (Math.random() - 0.5) * dt * 6;
        }

        const topSpeed = 3.1;
        if (self.vel.length() > topSpeed) self.vel.setLength(topSpeed);
        self.pos.addScaledVector(self.vel, dt);

        // Yaw toward travel with a tail waggle, pitch with the climb, roll into the turn.
        const yaw = Math.atan2(self.vel.x, self.vel.z) + Math.sin(elapsed * 7 + self.phase) * 0.12;
        const pitch = -Math.atan2(self.vel.y, Math.hypot(self.vel.x, self.vel.z)) * 0.7;
        euler.set(pitch, yaw, Math.sin(elapsed * 5 + self.phase) * 0.16, 'YXZ');
        quaternion.setFromEuler(euler);

        // Small fry and a few big cruisers in the same shoal.
        scale.setScalar(0.34 + (i % 3) * 0.06 + ((i * 11) % 17) / 17 * 0.44);
        matrix.compose(self.pos, quaternion, scale);
        school.mesh.setMatrixAt(i, matrix);
      }

      school.mesh.instanceMatrix.needsUpdate = true;
    }

    rays.forEach((ray, i) => {
      const angle = elapsed * ray.speed * Math.PI * 2 + ray.phase;

      const at = new THREE.Vector3(
        ray.cx + Math.cos(angle) * ray.radius,
        ray.height + Math.sin(angle * 2) * 1.2,
        ray.cz + Math.sin(angle) * ray.radius,
      );
      euler.set(
        0.08 * Math.sin(angle * 3),
        angle + Math.PI / 2,
        0.14 * Math.sin(angle * 2),
        'YXZ',
      );
      quaternion.setFromEuler(euler);
      scale.setScalar(i === 0 ? 2.1 : 1.4 + i * 0.25);

      rayMesh.setMatrixAt(i, matrix.compose(at, quaternion, scale));
    });
    rayMesh.instanceMatrix.needsUpdate = true;
  }

  return { update, schools, rays };
}
