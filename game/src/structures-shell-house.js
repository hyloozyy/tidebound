// The landmark: one giant conch. A bulbous body rests on the reef with a round pearly mouth, a wooden
// hatch and sea-glass portholes; above it a thin horn of nacre coils one and a half times into a point,
// with water showing through the gaps between the whorls and rose growth bands along the rope. Inside
// the body: one dry room with a sponge bed, shelf, lantern and clam. Mailbox, shell path and anemone
// garden out front. Original shape.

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
  for (let dz = -9; dz <= 9; dz += 1) {
    for (let dx = -10; dx <= 10; dx += 1) {
      if (Math.hypot(dx / 10, dz / 8.5) > 1) continue;
      for (let dy = -2; dy <= 0; dy += 1) set(cx + dx, floor + dy, cz + dz, dy === 0 ? CORAL_STONE : BASALT);
    }
  }

  // ---- the bulbous body ----
  const bodyCY = floor + 2.4;
  for (let dz = -4; dz <= 4; dz += 1) {
    for (let dy = -4; dy <= 4; dy += 1) {
      for (let dx = -5; dx <= 5; dx += 1) {
        const n = (dx * dx) / (4.6 * 4.6) + (dy * dy) / (3.4 * 3.4) + (dz * dz) / (4.2 * 4.2);
        if (n > 1) continue;
        let id = SHELL_PLATE;
        // One soft pearl band and a thin rose growth line wrapping the body.
        const band = Math.sin((dy + 4) * 1.35 + dz * 0.25);
        if (band > 0.72) id = PEARL_BRICK;
        else if (band > 0.62) id = CORAL_STONE;
        set(cx + dx, bodyCY + dy, cz + dz, id);
      }
    }
  }

  // ---- the mouth and its frame ----
  const moX = cx;
  const moY = floor + 2.4;
  const front = cz + 4;
  const ORX = 4.2;
  const ORY = 3.2;
  const mouthN = (dx, dy) => (dx * dx) / (ORX * ORX) + (dy * dy) / (ORY * ORY);

  // ---- the oval shell face, a pale nacre disc with a pearl rim ----
  const faceCY = floor + 6.2;
  const FRX = 6.4;
  const FRY = 5.6;
  for (let dz = 0; dz <= 2; dz += 1) {
    for (let dy = -7; dy <= 7; dy += 1) {
      for (let dx = -8; dx <= 8; dx += 1) {
        const rr = Math.hypot(dx / FRX, dy / FRY);
        if (rr > 1) continue;
        set(cx + dx, faceCY + dy, front - 2 + dz, rr > 0.88 ? PEARL_BRICK : SHELL_PLATE);
      }
    }
  }

  // ---- the spiral seam, a glowing line wound across the shell face ----
  const turns = 1.3 * Math.PI * 2;
  const phase = Math.PI;
  for (let i = 0; i <= 2400; i += 1) {
    const t = i / 2400;
    const th = phase + t * turns;
    const rr = 0.7 + 5.0 * t;
    const sx = Math.round(cx + Math.cos(th) * rr * 1.12);
    const sy = Math.round(faceCY + Math.sin(th) * rr * 0.9);
    if (Math.hypot((sx - cx) / FRX, (sy - faceCY) / FRY) > 0.97) continue;
    if (mouthN(sx - moX, sy - moY) < 1.2) continue;
    // A deep one-wide channel, with a coral floor and a faint glowing seam.
    set(sx, sy, front, AIR);
    set(sx, sy, front - 1, AIR);
    set(sx, sy, front - 2, i % 61 === 0 ? GLOW_ORE : CORAL_STONE);
  }

  // Cut a shallow porch through the backplate, revealing the sealed wall behind it.
  for (let dz = 0; dz <= 1; dz += 1) {
    for (let dy = -4; dy <= 4; dy += 1) {
      for (let dx = -5; dx <= 5; dx += 1) {
        if (mouthN(dx, dy) > 1) continue;
        set(moX + dx, moY + dy, front + dz, AIR);
      }
    }
  }
  for (let dy = -4; dy <= 4; dy += 1) {
    for (let dx = -5; dx <= 5; dx += 1) {
      const n = mouthN(dx, dy);
      if (n > 1) continue;
      const hatch = Math.abs(dx) <= 1.3 && dy >= -1.9 && dy <= -0.7;
      const arch = Math.abs(dx) <= 0.5 && dy === -0.6;
      const porthole = (dx - 2.3) ** 2 + (dy - 0.7) ** 2 <= 2.0 || (dx + 2.3) ** 2 + (dy - 0.7) ** 2 <= 2.0;
      let id = n > 0.72 ? SHELL_PLATE : PEARL_BRICK;
      if (porthole) id = SEA_GLASS;
      if (hatch || arch) id = DRIFTWOOD;
      set(moX + dx, moY + dy, front - 1, id);
    }
  }
  // The flared lip around the mouth.
  for (let dy = -5; dy <= 5; dy += 1) {
    for (let dx = -6; dx <= 6; dx += 1) {
      const n = mouthN(dx, dy);
      if (n < 1.0 || n > 1.35) continue;
      const id = n > 1.18 ? CORAL_STONE : PEARL_BRICK;
      if (get(moX + dx, moY + dy, front) === AIR) set(moX + dx, moY + dy, front, id);
    }
  }

  // The pointed tip of the spire.
  set(cx - 1, floor + 12, front, PEARL_BRICK);
  set(cx, floor + 12, front, PEARL_BRICK);
  set(cx + 1, floor + 12, front, PEARL_BRICK);
  set(cx, floor + 13, front, PEARL_BRICK);
  set(cx, floor + 14, front, CORAL_STONE);

  // ---- the sealed room in the body ----
  const rx0 = cx - 2;
  const rx1 = cx + 2;
  const ry0 = floor + 1;
  const ry1 = floor + 3;
  const rz0 = cz - 2;
  const rz1 = cz + 2;
  for (let x = rx0; x <= rx1; x += 1) {
    for (let y = ry0; y <= ry1; y += 1) {
      for (let z = rz0; z <= rz1; z += 1) set(x, y, z, AIR);
    }
  }
  for (let x = rx0 - 1; x <= rx1 + 1; x += 1) {
    for (let z = rz0 - 1; z <= rz1 + 1; z += 1) {
      set(x, ry0 - 1, z, (x + z) % 3 === 0 ? DRIFTWOOD : PEARL_BRICK);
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
  // Inside: sponge bed, shelf, lantern and a clam.
  for (let dx = 0; dx <= 1; dx += 1) {
    for (let dz = 0; dz <= 1; dz += 1) set(rx0 + dx, ry0, rz1 - dz, SPONGE);
  }
  set(rx1, ry0 + 2, rz0, DRIFTWOOD);
  set(rx1 - 1, ry0 + 2, rz0, DRIFTWOOD);
  set(rx0, ry0 + 2, rz1, LANTERN_JELLY);
  set(rx0, ry0, rz1, CLAM);


  // ---- the bubble chimney on top of the coil ----
  const chimX = cx + 2;
  let chimTop = floor + 7;
  for (let y = 0; y < world.maxY; y += 1) if (get(chimX, y, cz) !== AIR) chimTop = y;
  for (let y = chimTop + 1; y <= chimTop + 2; y += 1) set(chimX, y, cz, SHELL_PLATE);
  for (let dz = -1; dz <= 1; dz += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      if (Math.abs(dx) + Math.abs(dz) > 1) continue;
      set(chimX + dx, chimTop + 3, cz + dz, PEARL_BRICK);
    }
  }
  set(chimX, chimTop + 4, cz, LANTERN_JELLY);

  // ---- hanging lantern jellies beside the mouth ----
  set(moX - 5, moY + 2, cz + 5, LANTERN_JELLY);
  set(moX + 5, moY + 2, cz + 5, LANTERN_JELLY);
  set(moX - 5, moY + 3, cz + 4, PEARL_BRICK);
  set(moX + 5, moY + 3, cz + 4, PEARL_BRICK);

  // ---- the coral mailbox with a pearl number ----
  const boxX = cx - 8;
  const boxZ = cz + 7;
  for (let y = floor + 1; y <= floor + 3; y += 1) set(boxX, y, boxZ, CORAL_STONE);
  set(boxX, floor + 4, boxZ, PEARL_BRICK);
  set(boxX, floor + 5, boxZ, GLOW_ORE);
  set(boxX + 1, floor + 4, boxZ, SHELL_PLATE);

  // ---- the flat-stone path from the door to the spawn ----
  for (let z = cz + 5; z <= cz + 13; z += 1) {
    const wobble = Math.round(Math.sin((z - cz) * 0.7) * 1.3);
    for (let dx = -1; dx <= 1; dx += 1) {
      if ((z + dx) % 3 === 0) continue;
      set(moX + wobble + dx, floor, z, dx === 0 ? SHELL_PLATE : CORAL_STONE);
    }
  }

  // ---- the garden in front ----
  const garden = [
    [cx - 6, cz + 9, BRAIN_CORAL], [cx + 6, cz + 9, BRAIN_CORAL],
    [cx + 5, cz + 12, CORAL_STONE], [cx - 4, cz + 13, CORAL_STONE],
    [cx + 8, cz + 5, BRAIN_CORAL], [cx - 8, cz + 4, CLAM],
    [cx + 2, cz + 15, CLAM], [cx - 7, cz + 13, GLOW_ORE],
  ];
  for (const [x, z, id] of garden) set(x, floor + 1, z, id);
  for (const [x, z] of [[cx - 5, cz + 8], [cx + 4, cz + 9], [cx - 2, cz + 13], [cx + 7, cz + 12]]) {
    set(x, floor + 1, z, CORAL_BRANCH);
    set(x, floor + 2, z, CORAL_BRANCH);
  }

  return {
    spawn: { x: moX + 0.5, y: floor + 1.02, z: cz + 12.5, yaw: 0 },
    door: { x: moX, y: moY - 1.2, z: cz + 4.5 },
    room: { x: moX, y: ry0 + 1, z: cz },
    roomBox: { x0: rx0 - 1, x1: rx1 + 1, y0: ry0, y1: ry1, z0: rz0, z1: rz1, frontZ: front - 1 },
    chimney: { x: chimX + 0.5, y: chimTop + 5, z: cz + 0.5 },
    lamps: [
      { x: moX, y: ry0 + 1, z: cz, color: 0xffd9a8, intensity: 7, distance: 11 },
      { x: moX, y: moY + 2, z: cz + 6, color: 0xffd9a8, intensity: 4, distance: 8 },
    ],
    garden: { x: moX, z: cz + 12 },
  };
}
