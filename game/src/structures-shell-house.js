// The landmark: one giant conch lying on the reef. A fat body whorl rests on its side and runs into a
// spiral cone that climbs up and to one side; darker cream ridge bands wind around the whorls, a wide
// flared lip frames an arched driftwood door, two round portholes look out either side of it, and a
// bubble chimney sits on the tip. Cream and pearl-pink, all stepped voxels. The dry room is inside the
// body: sponge bed, driftwood shelf, a hanging lantern-jelly, a coral rug.

import {
  AIR,
  BASALT,
  BRAIN_CORAL,
  CLAM,
  CORAL_BRANCH,
  CORAL_STONE,
  DRIFTWOOD,
  GLOW_ORE,
  LANTERN_JELLY,
  PEARL_BRICK,
  RIDGE_SHELL,
  SHELL_PLATE,
  SPONGE,
  SEA_GLASS,
} from './block-registry.js';
import { HOUSE } from './config.js';

export function buildShellHouse(world) {
  const cx = HOUSE.x;
  const cz = HOUSE.z;
  const floor = HOUSE.floor;

  const put = (x, y, z, id) => {
    if (!world.inBounds(x, y, z)) return;
    world.set(Math.round(x), Math.round(y), Math.round(z), id, true);
  };
  const at = (x, y, z) => world.get(Math.round(x), Math.round(y), Math.round(z));

  // First a firm plinth of reef rock for the shell to lie on.
  for (let dz = -10; dz <= 10; dz += 1) {
    for (let dx = -13; dx <= 13; dx += 1) {
      if (Math.hypot(dx / 13, dz / 9.5) > 1) continue;
      for (let dy = -2; dy <= 0; dy += 1) {
        put(cx + dx, floor + dy, cz + dz, dy === 0 ? CORAL_STONE : BASALT);
      }
    }
  }

  // ---- one continuous shell: a body ellipsoid plus a coiling cone of shrinking spheres ----
  const BX = cx;
  const BY = floor + 5.2;
  const BZ = cz;
  const RX = 8.5;
  const RY = 6.0;
  const RZ = 5.8;

  const whorls = [];
  const STEPS = 48;
  for (let i = 0; i <= STEPS; i += 1) {
    const t = i / STEPS;
    // Three collars thicken the spiral at fixed stations, so it reads as a coiled shell.
    const collar = 0.42 * Math.exp(-((t - 0.3) ** 2) / 0.005)
      + 0.34 * Math.exp(-((t - 0.55) ** 2) / 0.005)
      + 0.26 * Math.exp(-((t - 0.78) ** 2) / 0.004);

    whorls.push({
      t,
      collar,
      x: BX + 4.5 + 6.9 * t,
      y: BY + 0.9 + 6.9 * t,
      z: BZ - 0.7 * Math.sin(t * Math.PI * 0.9),
      r: 3.3 * Math.pow(1 - t, 1.2) + 0.4 + collar,
    });
  }

  const bodyField = (x, y, z) => {
    const dx = x - BX;
    const dy = y - BY;
    const dz = z - BZ;
    return (dx * dx) / (RX * RX) + (dy * dy) / (RY * RY) + (dz * dz) / (RZ * RZ);
  };

  const inCone = (x, y, z) => {
    for (const c of whorls) {
      const ex = x - c.x;
      const ey = y - c.y;
      const ez = z - c.z;
      if (ex * ex + ey * ey + ez * ez <= c.r * c.r) return true;
    }
    return false;
  };

  const inShell = (x, y, z) => bodyField(x, y, z) <= 1 || inCone(x, y, z);

  // Cream shading: growth ridges darker, the belly in rose shadow, everything else shell plate.
  const shellMaterial = (x, y, z) => {
    const dx = x - BX;
    const dy = y - BY;
    const dz = z - BZ;

    for (const c of whorls) {
      const ex = x - c.x;
      const ey = y - c.y;
      const ez = z - c.z;
      const reach = c.r + 0.4;
      if (ex * ex + ey * ey + ez * ez <= reach * reach && c.collar > 0.16) return RIDGE_SHELL;
    }

    const angle = Math.atan2(dy, dz);
    const ridge = Math.sin(angle - dx * 0.38 - dy * 0.16);
    if (ridge > 0.9) return RIDGE_SHELL;
    if (ridge > 0.835) return PEARL_BRICK;
    if (dy < -RY * 0.8) return CORAL_STONE;
    return SHELL_PLATE;
  };

  for (let y = floor - 1; y <= floor + 18; y += 1) {
    for (let z = cz - 9; z <= cz + 9; z += 1) {
      for (let x = cx - 10; x <= cx + 15; x += 1) {
        if (!inShell(x, y, z)) continue;
        put(x, y, z, shellMaterial(x, y, z));
      }
    }
  }

  // ---- the aperture: a deep oval hollow in the front of the body ----
  const mouthX = cx;
  const mouthY = floor + 3.9;
  const MOUTH_RX = 2.9;
  const MOUTH_RY = 3.3;
  const mouthField = (dx, dy) => (dx * dx) / (MOUTH_RX * MOUTH_RX) + (dy * dy) / (MOUTH_RY * MOUTH_RY);

  for (let dz = 1; dz <= 4; dz += 1) {
    for (let dy = -5; dy <= 5; dy += 1) {
      for (let dx = -5; dx <= 5; dx += 1) {
        if (mouthField(dx, dy) > 1) continue;
        put(mouthX + dx, mouthY + dy, cz + 3 + dz, AIR);
      }
    }
  }

  // ---- the flared lip: shallow rings that thicken the rim and roll it forward ----
  const lip = [
    { z: 1, out: 1.25, id: SHELL_PLATE },
    { z: 2, out: 1.5, id: RIDGE_SHELL },
    { z: 3, out: 1.7, id: PEARL_BRICK },
    { z: 4, out: 1.4, id: SHELL_PLATE },
    { z: 5, out: 1.12, id: PEARL_BRICK },
  ];

  for (const ring of lip) {
    for (let dy = -7; dy <= 7; dy += 1) {
      for (let dx = -7; dx <= 7; dx += 1) {
        const field = mouthField(dx, dy);
        if (field < 1 || field > ring.out) continue;
        put(mouthX + dx, mouthY + dy, cz + 3 + ring.z, ring.id);
      }
    }
  }

  // ---- the sealed room ----
  const rx0 = cx - 3;
  const rx1 = cx + 3;
  const ry0 = floor + 2;
  const ry1 = floor + 4;
  const rz0 = cz - 2;
  const rz1 = cz + 2;

  for (let x = rx0; x <= rx1; x += 1) {
    for (let y = ry0; y <= ry1; y += 1) {
      for (let z = rz0; z <= rz1; z += 1) put(x, y, z, AIR);
    }
  }

  // Floor and ceiling of the room, one block past its walls on every side.
  for (let x = rx0 - 1; x <= rx1 + 1; x += 1) {
    for (let z = rz0 - 1; z <= rz1 + 1; z += 1) {
      put(x, ry0 - 1, z, (x + z) % 4 === 0 ? DRIFTWOOD : PEARL_BRICK);
      put(x, ry1 + 1, z, SHELL_PLATE);
    }
  }

  // Its side walls and back wall.
  for (let y = ry0; y <= ry1; y += 1) {
    for (let z = rz0 - 1; z <= rz1 + 1; z += 1) {
      put(rx0 - 1, y, z, PEARL_BRICK);
      put(rx1 + 1, y, z, PEARL_BRICK);
    }
    for (let x = rx0 - 1; x <= rx1 + 1; x += 1) put(x, y, rz0 - 1, SHELL_PLATE);
  }

  // The front wall closes the mouth as well: shell and pearl brick, a door, two portholes.
  for (let y = ry0 - 1; y <= ry1 + 1; y += 1) {
    for (let x = rx0 - 1; x <= rx1 + 1; x += 1) {
      put(x, y, rz1 + 1, (x + y) % 3 === 0 ? SHELL_PLATE : PEARL_BRICK);
    }
  }

  for (const px of [rx0 + 1, rx1 - 1]) {
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (Math.abs(dx) + Math.abs(dy) > 1) continue;
        put(px + dx, ry0 + 3 + dy, rz1 + 1, SEA_GLASS);
      }
    }
  }

  for (let dx = -1; dx <= 1; dx += 1) {
    for (let y = ry0 + 1; y <= ry1; y += 1) put(cx + dx, y, rz1 + 1, DRIFTWOOD);
    put(cx + dx, ry1 + 1, rz1 + 1, PEARL_BRICK);
  }
  put(cx, ry1 + 1, rz1 + 1, DRIFTWOOD);

  // A driftwood lintel, and pearl doorposts sunk into the lip.
  for (let dx = -2; dx <= 2; dx += 1) {
    put(cx + dx, ry1 + 2, rz1 + 2, dx === 0 ? DRIFTWOOD : PEARL_BRICK);
  }
  for (const sx of [-2, 2]) {
    for (let y = ry0; y <= ry1 + 1; y += 1) put(cx + sx, y, rz1 + 2, PEARL_BRICK);
  }

  // ---- two round windows let into the front of the body ----
  const portholes = [];
  for (const px of [mouthX - 5.0, mouthX + 5.0]) {
    const py = floor + 5.8;

    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (dx * dx + dy * dy > 2.2) continue;

        // Walk inward from outside the shell to the first solid block: that is the wall to cut.
        let surface = null;
        for (let z = cz + 8; z >= cz + 1; z -= 1) {
          if (!inShell(px + dx, py + dy, z)) continue;
          if (at(px + dx, py + dy, z) !== AIR) {
            surface = z;
            break;
          }
        }
        if (surface === null) continue;

        put(px + dx, py + dy, surface, SEA_GLASS);
        put(px + dx, py + dy, surface - 1, SEA_GLASS);

        if (dx === 0 && dy === 0) {
          portholes.push({ x: px + 0.5, y: py + 0.5, z: surface + 0.6 });
        }
      }
    }
  }

  // ---- furnishing the dry room ----
  // A sponge bed in the back corner, with a pearl pillow and a driftwood headboard.
  for (const bx of [rx0 + 1, rx0 + 2]) {
    for (const bz of [rz0, rz0 + 1]) put(bx, ry0, bz, SPONGE);
  }
  put(rx0 + 1, ry0, rz0, PEARL_BRICK);
  put(rx0 + 1, ry0 + 1, rz0 - 1, DRIFTWOOD);
  put(rx0 + 2, ry0 + 1, rz0 - 1, DRIFTWOOD);
  put(rx0 + 1, ry0, rz0 + 2, DRIFTWOOD);
  put(rx0 + 2, ry0, rz0 + 2, DRIFTWOOD);

  // A driftwood shelf on the right wall, holding a few shells.
  for (const sz of [rz0 + 1, rz0 + 2, rz0 + 3]) put(rx1, ry0 + 1, sz, DRIFTWOOD);
  put(rx1, ry0 + 2, rz0 + 1, SHELL_PLATE);
  put(rx1, ry0 + 2, rz0 + 2, CLAM);
  put(rx1, ry0 + 2, rz0 + 3, PEARL_BRICK);

  // A lantern-jelly hangs from a short driftwood cord at the ceiling.
  put(cx + 1, ry1 + 1, cz, DRIFTWOOD);
  put(cx + 1, ry1, cz, LANTERN_JELLY);

  // A coral rug by the door.
  for (let dx = -1; dx <= 1; dx += 1) {
    for (let dz = 0; dz <= 1; dz += 1) put(cx + dx, ry0 - 1, cz + dz, CORAL_STONE);
  }
  for (let dx = -1; dx <= 1; dx += 1) put(cx + dx, ry0 - 1, cz - 1, PEARL_BRICK);

  // ---- the bubble chimney on the tip of the cone ----
  const tip = whorls[whorls.length - 1];
  const chimX = Math.round(tip.x);
  const chimZ = Math.round(tip.z);

  let chimTop = 0;
  for (let y = 0; y < world.maxY; y += 1) {
    if (at(chimX, y, chimZ) !== AIR) chimTop = y;
  }

  for (let y = chimTop + 1; y <= chimTop + 2; y += 1) put(chimX, y, chimZ, SHELL_PLATE);
  for (let dz = -1; dz <= 1; dz += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      if (Math.abs(dx) + Math.abs(dz) > 1) continue;
      put(chimX + dx, chimTop + 3, chimZ + dz, PEARL_BRICK);
    }
  }
  put(chimX, chimTop + 4, chimZ, LANTERN_JELLY);

  // ---- lantern jellies hanging either side of the mouth ----
  put(mouthX - 7, floor + 5, cz + 6, LANTERN_JELLY);
  put(mouthX + 7, floor + 5, cz + 6, LANTERN_JELLY);
  put(mouthX - 7, floor + 6, cz + 5, PEARL_BRICK);
  put(mouthX + 7, floor + 6, cz + 5, PEARL_BRICK);

  // ---- a coral mailbox with a glowing number ----
  const boxX = cx - 10;
  const boxZ = cz + 8;
  for (let y = floor + 1; y <= floor + 3; y += 1) put(boxX, y, boxZ, CORAL_STONE);
  put(boxX, floor + 4, boxZ, PEARL_BRICK);
  put(boxX, floor + 5, boxZ, GLOW_ORE);
  put(boxX + 1, floor + 4, boxZ, SHELL_PLATE);

  // ---- flat stones from the door out to where the diver starts ----
  for (let z = cz + 8; z <= cz + 14; z += 1) {
    const wobble = Math.round(Math.sin((z - cz) * 0.7) * 1.3);
    for (let dx = -1; dx <= 1; dx += 1) {
      if ((z + dx) % 3 === 0) continue;
      put(mouthX + wobble + dx, floor, z, dx === 0 ? SHELL_PLATE : CORAL_STONE);
    }
  }

  // ---- the little garden in front ----
  const garden = [
    [cx - 7, cz + 10, BRAIN_CORAL],
    [cx + 7, cz + 10, BRAIN_CORAL],
    [cx + 6, cz + 13, CORAL_STONE],
    [cx - 5, cz + 14, CORAL_STONE],
    [cx + 9, cz + 6, BRAIN_CORAL],
    [cx - 9, cz + 5, CLAM],
    [cx + 2, cz + 16, CLAM],
    [cx - 8, cz + 14, GLOW_ORE],
  ];
  for (const [x, z, id] of garden) put(x, floor + 1, z, id);

  for (const [x, z] of [[cx - 6, cz + 9], [cx + 5, cz + 10], [cx - 2, cz + 14], [cx + 8, cz + 13]]) {
    put(x, floor + 1, z, CORAL_BRANCH);
    put(x, floor + 2, z, CORAL_BRANCH);
  }

  return {
    spawn: { x: mouthX + 0.5, y: floor + 1.02, z: cz + 13.5, yaw: 0 },
    door: { x: mouthX, y: mouthY - 1.2, z: cz + 4.5 },
    room: { x: mouthX, y: ry0 + 1, z: cz },
    roomBox: { x0: rx0 - 1, x1: rx1 + 1, y0: ry0, y1: ry1, z0: rz0, z1: rz1, frontZ: rz1 + 1 },
    chimney: { x: chimX + 0.5, y: chimTop + 5, z: chimZ + 0.5 },
    portholes,
    lamps: [
      { x: cx + 1, y: ry1, z: cz + 1, color: 0xffd9a8, intensity: 7, distance: 11 },
      { x: mouthX, y: mouthY + 2, z: cz + 6, color: 0xffd9a8, intensity: 4, distance: 8 },
    ],
    garden: { x: mouthX, z: cz + 13 },
  };
}
