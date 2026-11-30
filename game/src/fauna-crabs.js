// TIDEBOUND · DEEP — crabs (see README).
// Crabs patrol the sand flats: a flattened shell of a body, two raised claws with pale pincers, and
// four jointed legs a side that tick as the animal scuttles. Each one walks a small circle around
// its own patch of reef, rocking slightly, turning to face where it is going.

import * as THREE from '../vendor/three.module.min.js';

const LEG_ROWS = 4;

function buildCrab(tint) {
  const group = new THREE.Group();
  const carapace = new THREE.MeshLambertMaterial({
    color: tint,
    emissive: 0x1a0d06,
    emissiveIntensity: 0.3,
  });
  const bone = new THREE.MeshLambertMaterial({ color: 0xe8c9a0 });

  const back = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 5), carapace);
  back.scale.set(1.25, 0.42, 0.92);
  group.add(back);

  for (const side of [-1, 1]) {
    const claw = new THREE.Mesh(new THREE.SphereGeometry(0.105, 6, 5), carapace);
    claw.position.set(side * 0.3, 0.06, 0.22);
    claw.scale.set(1.1, 0.8, 1.4);

    const pincer = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 4), bone);
    pincer.position.set(side * 0.35, 0.1, 0.36);
    pincer.rotation.x = Math.PI / 2.6;

    group.add(claw, pincer);
  }

  const legs = [];
  for (const side of [-1, 1]) {
    for (let row = 0; row < LEG_ROWS; row += 1) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.025, 0.38, 4), bone);
      leg.position.set(side * 0.26, -0.02, -0.16 + row * 0.11);
      leg.rotation.z = side * 0.95;
      group.add(leg);
      legs.push({ mesh: leg, side, row });
    }
  }

  return { group, legs };
}

export function createCrabs(scene, world) {
  const crabs = [];
  const tints = [0xd06b3f, 0xb85a48, 0xd9a04f, 0x9d6a5a];
  const patches = [
    [66, 90],
    [92, 70],
    [86, 98],
    [58, 44],
    [104, 58],
    [72, 50],
  ];

  patches.forEach(([x, z], index) => {
    const y = world.surfaceY(x, z) + 1.05;
    const { group, legs } = buildCrab(tints[index % tints.length]);
    group.position.set(x, y, z);
    group.scale.setScalar(0.9 + (index % 3) * 0.12);
    scene.add(group);

    crabs.push({
      group,
      legs,
      home: new THREE.Vector3(x, y, z),
      radius: 2 + (index % 3) * 1.4,
      phase: index * 1.7,
      speed: 0.22 + (index % 2) * 0.1,
    });
  });

  function update(dt, elapsed) {
    for (const crab of crabs) {
      const angle = elapsed * crab.speed + crab.phase;
      crab.group.position.set(
        crab.home.x + Math.cos(angle) * crab.radius,
        crab.home.y + Math.sin(elapsed * 3 + crab.phase) * 0.03,
        crab.home.z + Math.sin(angle) * crab.radius,
      );
      crab.group.rotation.y = -angle - Math.PI / 2;
      crab.group.rotation.z = Math.sin(elapsed * 3 + crab.phase) * 0.05;

      for (const leg of crab.legs) {
        const offset = leg.side > 0 ? 0 : 1.4;
        leg.mesh.rotation.x = Math.sin(elapsed * 8 + crab.phase + leg.row * 1.2 + offset) * 0.5;
      }
    }
  }

  return { update, crabs };
}
