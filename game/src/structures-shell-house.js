// The landmark: one giant conch shell lying on the reef. A wide rounded body rests on its side and
// tapers into a spiral cone that rises up and to one side; darker cream ridge bands wind around the
// whorls, a wide flared lip frames the arched driftwood door, two round portholes look out beside it,
// and a bubble chimney sits on the pointed tip. Cream / pearl-pink palette, smooth stepped voxels.
// The sealed room stays inside the body: sponge bed, driftwood shelf, hanging lantern-jelly, rug.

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
  const set = (x, y, z, id) => {
    if (!world.inBounds(x, y, z)) return;
    world.set(Math.round(x), Math.round(y), Math.round(z), id, true);
  };
  const get = (x, y, z) => world.get(Math.round(x), Math.round(y), Math.round(z));

  // A firm plinth of reef rock beneath the shell.
  for (let dz = -10; dz <= 10; dz += 1) {
    for (let dx = -13; dx <= 13; dx += 1) {
      if (Math.hypot(dx / 13, dz / 9.5) > 1) continue;
      for (let dy = -2; dy <= 0; dy += 1) set(cx + dx, floor + dy, cz + dz, dy === 0 ? CORAL_STONE : BASALT);
    }
  }

  // ---- one continuous shell: a fat body whorl plus a tapering spiral cone ----
  // The body is an ellipsoid lying on its side; the cone is a chain of shrinking spheres that curves
  // up and to +X, merging into the body so the whole landmark reads as a single shell.
  const BX = cx;
  const BY = floor + 5.2;
  const BZ = cz;
  const RX = 8.5;
  const RY = 6.0;
  const RZ = 5.8;

  const cone = [];
  const steps = 48;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    // Three whorl collars thicken the spiral so the cone reads as coiled shell, not a smooth horn.
    const collar = 0.42 * Math.exp(-((t - 0.3) ** 2) / 0.005) + 0.34 * Math.exp(-((t - 0.55) ** 2) / 0.005)
      + 0.26 * Math.exp(-((t - 0.78) ** 2) / 0.004);
    cone.push({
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
  const insideCone = (x, y, z) => {
    for (const c of cone) {
      const ex = x - c.x;
      const ey = y - c.y;
      const ez = z - c.z;
      if (ex * ex + ey * ey + ez * ez <= c.r * c.r) return true;
    }
    return false;
  };
  const insideShell = (x, y, z) => bodyField(x, y, z) <= 1 || insideCone(x, y, z);

  // Soft cream shading: pearl-pink ridge bands wind around the whorls, the underside falls into a
  // rose shadow, and the crown catches the light.
  const shellMaterial = (x, y, z) => {
    const dx = x - BX;
    const dy = y - BY;
    const dz = z - BZ;
    // The whorl collars along the spire keep the darker cream of a growth ridge.
    for (const c of cone) {
      const ex = x - c.x;
      const ey = y - c.y;
      const ez = z - c.z;
      if (ex * ex + ey * ey + ez * ez <= (c.r + 0.4) * (c.r + 0.4) && c.collar > 0.16) return RIDGE_SHELL;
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
        if (!insideShell(x, y, z)) continue;
        set(x, y, z, shellMaterial(x, y, z));
      }
    }
  }

  // ---- the aperture: a deep oval hollow in the front of the body ----
  const mouthX = cx;
  const mouthY = floor + 3.9;
  const mouthRRX = 2.9;
  const mouthRRY = 3.3;
  const mouthN = (dx, dy) => (dx * dx) / (mouthRRX * mouthRRX) + (dy * dy) / (mouthRRY * mouthRRY);
  for (let dz = 1; dz <= 4; dz += 1) {
    for (let dy = -5; dy <= 5; dy += 1) {
      for (let dx = -5; dx <= 5; dx += 1) {
        if (mouthN(dx, dy) > 1) continue;
        set(mouthX + dx, mouthY + dy, cz + 3 + dz, AIR);
      }
    }
  }

  // ---- the wide flared lip framing the mouth, opening towards the diver ----
  // Three shallow rings thicken the rim and curl it forward without building a tunnel.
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
        const n = mouthN(dx, dy);
        if (n < 1 || n > ring.out) continue;
        set(mouthX + dx, mouthY + dy, cz + 3 + ring.z, ring.id);
      }
    }
  }

  // ---- the sealed room inside the body ----
  const rx0 = cx - 3;
  const rx1 = cx + 3;
  const ry0 = floor + 2;
  const ry1 = floor + 4;
  const rz0 = cz - 2;
  const rz1 = cz + 2;
  for (let x = rx0; x <= rx1; x += 1) {
    for (let y = ry0; y <= ry1; y += 1) {
      for (let z = rz0; z <= rz1; z += 1) set(x, y, z, AIR);
    }
  }
  for (let x = rx0 - 1; x <= rx1 + 1; x += 1) {
    for (let z = rz0 - 1; z <= rz1 + 1; z += 1) {
      set(x, ry0 - 1, z, (x + z) % 4 === 0 ? DRIFTWOOD : PEARL_BRICK);
      set(x, ry1 + 1, z, SHELL_PLATE);
    }
  }
  for (let y = ry0; y <= ry1; y += 1) {
    for (let z = rz0 - 1; z <= rz1 + 1; z += 1) {
      set(rx0 - 1, y, z, PEARL_BRICK);
      set(rx1 + 1, y, z, PEARL_BRICK);
    }
    for (let x = rx0 - 1; x <= rx1 + 1; x += 1) set(x, y, rz0 - 1, SHELL_PLATE);
  }

  // The front wall of the room also closes the mouth: two sea-glass portholes and the arched door.
  for (let y = ry0 - 1; y <= ry1 + 1; y += 1) {
    for (let x = rx0 - 1; x <= rx1 + 1; x += 1) {
      let id = (x + y) % 3 === 0 ? SHELL_PLATE : PEARL_BRICK;
      set(x, y, rz1 + 1, id);
    }
  }
  for (const px of [rx0 + 1, rx1 - 1]) {
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (Math.abs(dx) + Math.abs(dy) > 1) continue;
        set(px + dx, ry0 + 3 + dy, rz1 + 1, SEA_GLASS);
      }
    }
  }
  for (let dx = -1; dx <= 1; dx += 1) {
    for (let y = ry0 + 1; y <= ry1; y += 1) set(cx + dx, y, rz1 + 1, DRIFTWOOD);
    set(cx + dx, ry1 + 1, rz1 + 1, PEARL_BRICK);
  }
  set(cx, ry1 + 1, rz1 + 1, DRIFTWOOD);
  // A driftwood lintel and pearl doorposts sunk into the lip.
  for (let dx = -2; dx <= 2; dx += 1) set(cx + dx, ry1 + 2, rz1 + 2, dx === 0 ? DRIFTWOOD : PEARL_BRICK);
  for (const sx of [-2, 2]) {
    for (let y = ry0; y <= ry1 + 1; y += 1) set(cx + sx, y, rz1 + 2, PEARL_BRICK);
  }

  // ---- two round porthole windows set into the front of the body, one either side of the lip ----
  const portholes = [];
  for (const px of [mouthX - 5.0, mouthX + 5.0]) {
    const py = floor + 5.8;
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (dx * dx + dy * dy > 2.2) continue;
        let surface = null;
        for (let z = cz + 8; z >= cz + 1; z -= 1) {
          if (!insideShell(px + dx, py + dy, z)) continue;
          if (get(px + dx, py + dy, z) !== AIR) { surface = z; break; }
        }
        if (surface === null) continue;
        set(px + dx, py + dy, surface, SEA_GLASS);
        set(px + dx, py + dy, surface - 1, SEA_GLASS);
        if (dx === 0 && dy === 0) portholes.push({ x: px + 0.5, y: py + 0.5, z: surface + 0.6 });
      }
    }
  }

  // ---- inside the dry room ----
  // Sponge bed in the back-left corner, with a pearl pillow and a driftwood headboard.
  for (const bx of [rx0 + 1, rx0 + 2]) {
    for (const bz of [rz0, rz0 + 1]) set(bx, ry0, bz, SPONGE);
  }
  set(rx0 + 1, ry0, rz0, PEARL_BRICK);
  set(rx0 + 1, ry0 + 1, rz0 - 1, DRIFTWOOD);
  set(rx0 + 2, ry0 + 1, rz0 - 1, DRIFTWOOD);
  set(rx0 + 1, ry0, rz0 + 2, DRIFTWOOD);
  set(rx0 + 2, ry0, rz0 + 2, DRIFTWOOD);
  // A driftwood shelf on the right wall holding a few shells.
  for (const sz of [rz0 + 1, rz0 + 2, rz0 + 3]) set(rx1, ry0 + 1, sz, DRIFTWOOD);
  set(rx1, ry0 + 2, rz0 + 1, SHELL_PLATE);
  set(rx1, ry0 + 2, rz0 + 2, CLAM);
  set(rx1, ry0 + 2, rz0 + 3, PEARL_BRICK);
  // A lantern-jelly lamp hanging from a short driftwood cord at the ceiling.
  set(cx + 1, ry1 + 1, cz, DRIFTWOOD);
  set(cx + 1, ry1, cz, LANTERN_JELLY);
  // A small coral rug on the floor by the door.
  for (let dx = -1; dx <= 1; dx += 1) {
    for (let dz = 0; dz <= 1; dz += 1) set(cx + dx, ry0 - 1, cz + dz, CORAL_STONE);
  }
  for (let dx = -1; dx <= 1; dx += 1) set(cx + dx, ry0 - 1, cz - 1, PEARL_BRICK);

  // ---- the bubble chimney at the tip of the cone ----
  const tip = cone[cone.length - 1];
  const chimX = Math.round(tip.x);
  const chimZ = Math.round(tip.z);
  let chimTop = 0;
  for (let y = 0; y < world.maxY; y += 1) if (get(chimX, y, chimZ) !== AIR) chimTop = y;
  for (let y = chimTop + 1; y <= chimTop + 2; y += 1) set(chimX, y, chimZ, SHELL_PLATE);
  for (let dz = -1; dz <= 1; dz += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      if (Math.abs(dx) + Math.abs(dz) > 1) continue;
      set(chimX + dx, chimTop + 3, chimZ + dz, PEARL_BRICK);
    }
  }
  set(chimX, chimTop + 4, chimZ, LANTERN_JELLY);

  // ---- hanging lantern jellies beside the mouth ----
  set(mouthX - 7, floor + 5, cz + 6, LANTERN_JELLY);
  set(mouthX + 7, floor + 5, cz + 6, LANTERN_JELLY);
  set(mouthX - 7, floor + 6, cz + 5, PEARL_BRICK);
  set(mouthX + 7, floor + 6, cz + 5, PEARL_BRICK);

  // ---- the coral mailbox with a pearl number ----
  const boxX = cx - 10;
  const boxZ = cz + 8;
  for (let y = floor + 1; y <= floor + 3; y += 1) set(boxX, y, boxZ, CORAL_STONE);
  set(boxX, floor + 4, boxZ, PEARL_BRICK);
  set(boxX, floor + 5, boxZ, GLOW_ORE);
  set(boxX + 1, floor + 4, boxZ, SHELL_PLATE);

  // ---- the flat-stone path from the door to the spawn ----
  for (let z = cz + 8; z <= cz + 14; z += 1) {
    const wobble = Math.round(Math.sin((z - cz) * 0.7) * 1.3);
    for (let dx = -1; dx <= 1; dx += 1) {
      if ((z + dx) % 3 === 0) continue;
      set(mouthX + wobble + dx, floor, z, dx === 0 ? SHELL_PLATE : CORAL_STONE);
    }
  }

  // ---- the garden in front ----
  const garden = [
    [cx - 7, cz + 10, BRAIN_CORAL], [cx + 7, cz + 10, BRAIN_CORAL],
    [cx + 6, cz + 13, CORAL_STONE], [cx - 5, cz + 14, CORAL_STONE],
    [cx + 9, cz + 6, BRAIN_CORAL], [cx - 9, cz + 5, CLAM],
    [cx + 2, cz + 16, CLAM], [cx - 8, cz + 14, GLOW_ORE],
  ];
  for (const [x, z, id] of garden) set(x, floor + 1, z, id);
  for (const [x, z] of [[cx - 6, cz + 9], [cx + 5, cz + 10], [cx - 2, cz + 14], [cx + 8, cz + 13]]) {
    set(x, floor + 1, z, CORAL_BRANCH);
    set(x, floor + 2, z, CORAL_BRANCH);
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
