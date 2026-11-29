// TIDEBOUND DEEP — crabs — see README
// Crabs on the sand flats: a flat shell body, two raised claws and eight jointed legs that scuttle
// sideways. Each crab patrols a small circle of reef, its body rocking and its legs ticking.

import * as THREE from '../vendor/three.module.min.js';

function buildCrab(color) {
  const group = new THREE.Group();
  const shell = new THREE.MeshLambertMaterial({ color, emissive: 0x1a0d06, emissiveIntensity: 0.3 });
  const pale = new THREE.MeshLambertMaterial({ color: 0xe8c9a0 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 5), shell);
  body.scale.set(1.25, 0.42, 0.92);
  group.add(body);
  for (const side of [-1, 1]) {
    const claw = new THREE.Mesh(new THREE.SphereGeometry(0.105, 6, 5), shell);
    claw.position.set(side * 0.3, 0.06, 0.22);
    claw.scale.set(1.1, 0.8, 1.4);
    const pincer = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 4), pale);
    pincer.position.set(side * 0.35, 0.1, 0.36);
    pincer.rotation.x = Math.PI / 2.6;
    group.add(claw, pincer);
  }
  const legs = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i += 1) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.025, 0.38, 4), pale);
      leg.position.set(side * 0.26, -0.02, -0.16 + i * 0.11);
      leg.rotation.z = side * 0.95;
      group.add(leg);
      legs.push({ mesh: leg, side, index: i });
    }
  }
  return { group, legs };
}

export function createCrabs(scene, world) {
  const crabs = [];
  const sites = [
    [66, 90], [92, 70], [86, 98], [58, 44], [104, 58], [72, 50],
  ];
  const colors = [0xd06b3f, 0xb85a48, 0xd9a04f, 0x9d6a5a];
  sites.forEach(([x, z], i) => {
    const y = world.surfaceY(x, z) + 1.05;
    const { group, legs } = buildCrab(colors[i % colors.length]);
    group.position.set(x, y, z);
    group.scale.setScalar(0.9 + (i % 3) * 0.12);
    scene.add(group);
    crabs.push({
      group, legs, base: new THREE.Vector3(x, y, z),
      radius: 2 + (i % 3) * 1.4, phase: i * 1.7, speed: 0.22 + (i % 2) * 0.1,
      facing: i * 1.3,
    });
  });

  function update(dt, elapsed) {
    for (const crab of crabs) {
      const a = elapsed * crab.speed + crab.phase;
      crab.group.position.set(
        crab.base.x + Math.cos(a) * crab.radius,
        crab.base.y + Math.sin(elapsed * 3 + crab.phase) * 0.03,
        crab.base.z + Math.sin(a) * crab.radius,
      );
      crab.group.rotation.y = -a - Math.PI / 2;
      crab.group.rotation.z = Math.sin(elapsed * 3 + crab.phase) * 0.05;
      for (const leg of crab.legs) {
        leg.mesh.rotation.x = Math.sin(elapsed * 8 + crab.phase + leg.index * 1.2 + (leg.side > 0 ? 0 : 1.4)) * 0.5;
      }
    }
  }

  return { update, crabs };
}
