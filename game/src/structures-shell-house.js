// The landmark: a giant conch shell lying along the reef, its spire tapering away and its flared
// mouth facing the diver. It is built as a real tapered spiral tube: radius grows from a point to a
// wide aperture, ribbed whorls wrap around the body, and the lip flares out in coral and pearl bands.
// The wide end is sealed by a shell-plate wall with a driftwood hatch and a round sea-glass porthole;
// behind it, one dry room with a sponge bed, a shelf and a lantern. A coral mailbox, shell path and
// anemone garden sit in front. Original shape, no cartoon house.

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
  const tailX = cx - 10;
  const mouthX = cx + 7;
  const length = mouthX - tailX;
  const set = (x, y, z, id) => {
    if (!world.inBounds(x, y, z)) return;
    world.set(Math.round(x), Math.round(y), Math.round(z), id, true);
  };
  const get = (x, y, z) => world.get(Math.round(x), Math.round(y), Math.round(z));
  const solidAt = (x, y, z) => get(x, y, z) !== AIR;

  // A firm plinth of reef rock beneath the shell.
  for (let dz = -9; dz <= 9; dz += 1) {
    for (let dx = -13; dx <= 10; dx += 1) {
      const d = Math.hypot(dx / 12, dz / 8);
      if (d > 1) continue;
      for (let dy = -2; dy <= 0; dy += 1) set(cx + dx, floor + dy, cz + dz, d > 0.8 ? BASALT : CORAL_STONE);
    }
  }

  const profile = (t) => 0.7 + 4.7 * Math.pow(t, 1.18);
  const axis = (t) => ({
    y: floor + 1.2 + profile(t) * 0.94 + Math.sin(t * 2.5) * 0.55,
    z: cz + Math.sin(t * 2.0) * 0.85,
  });


  // ---- the tapering, ribbed body ----
  for (let x = tailX; x <= mouthX; x += 1) {
    const t = (x - tailX) / length;
    const r = profile(t);
    const c = axis(t);
    const reach = Math.ceil(r) + 2;
    for (let dy = -reach; dy <= reach; dy += 1) {
      for (let dz = -reach; dz <= reach; dz += 1) {
        const d = Math.hypot(dy, dz);
        const angle = Math.atan2(dy, dz);
        // The door wall plugs the mouth; the last column is the open recess in front of it.
        if (x === mouthX - 1 && d < 5.45) {
          const porthole = d <= 1.9;
          const ring = d > 1.9 && d <= 2.85;
          let id = DRIFTWOOD;
          if (porthole) id = SEA_GLASS;
          if (ring) id = PEARL_BRICK;
          if (d > 4.6) id = CORAL_STONE;
          set(x, c.y + dy, c.z + dz, id);
          continue;
        }
        if (x >= mouthX - 1 && d < 4.35) continue;
        if (d <= r) {
          set(x, c.y + dy, c.z + dz, SHELL_PLATE);
        } else if (d <= r + 0.8 && Math.sin(t * 24 + angle * 3) > 0.965) {
          // One slim raised rib following the whorl, the only break in the nacre skin.
          set(x, c.y + dy, c.z + dz, PEARL_BRICK);
        }
      }
    }
    // Flared lip at the mouth: a clean ring, ribbed in pearl, edged in coral.
    if (x >= mouthX - 1) {
      for (let dy = -8; dy <= 8; dy += 1) {
        for (let dz = -8; dz <= 8; dz += 1) {
          const d = Math.hypot(dy, dz);
          if (d < 4.5 || d > 6.3) continue;
          const angle = Math.atan2(dy, dz);
          let id = d > 5.7 ? CORAL_STONE : PEARL_BRICK;
          if (Math.sin(angle * 7) > 0.62) id = SHELL_PLATE;
          if (x === mouthX) set(x, c.y + dy, c.z + dz, id);
          else if (d < 5.6) set(x, c.y + dy, c.z + dz, id);
        }
      }
    }
  }

  // ---- the sealed room in the wide end ----
  const roomBack = mouthX - 7;
  const roomFront = mouthX - 2;
  const roomFloor = floor + 1;
  const roomCeil = floor + 7;
  const ry0 = floor + 2;
  const ry1 = floor + 6;
  const rz0 = cz - 2;
  const rz1 = cz + 2;
  for (let x = roomBack + 1; x <= roomFront; x += 1) {
    for (let y = ry0; y <= ry1; y += 1) {
      for (let z = rz0; z <= rz1; z += 1) set(x, y, z, AIR);
    }
  }
  // Floor, ceiling, back wall and side walls.
  for (let x = roomBack - 1; x <= mouthX - 1; x += 1) {
    for (let z = rz0 - 1; z <= rz1 + 1; z += 1) {
      set(x, roomFloor, z, (x + z) % 3 === 0 ? DRIFTWOOD : PEARL_BRICK);
      set(x, roomCeil, z, SHELL_PLATE);
    }
  }
  for (let y = ry0; y <= ry1; y += 1) {
    for (let x = roomBack - 1; x <= roomFront; x += 1) {
      set(x, y, rz0 - 1, SHELL_PLATE);
      set(x, y, rz1 + 1, SHELL_PLATE);
    }
    for (let z = rz0 - 1; z <= rz1 + 1; z += 1) set(roomBack - 1, y, z, PEARL_BRICK);
  }
  // A round porthole on each side wall, looking out onto the reef.
  for (const [wallZ, outDir] of [[rz1 + 1, 1], [rz0 - 1, -1]]) {
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const corner = Math.abs(dx) === 1 && Math.abs(dy) === 1;
        set(mouthX - 4 + dx, ry0 + 3 + dy, wallZ, corner ? SHELL_PLATE : SEA_GLASS);
        if (!corner) {
          for (let k = 1; k <= 4; k += 1) set(mouthX - 4 + dx, ry0 + 3 + dy, wallZ + outDir * k, AIR);
        }
      }
    }
  }
  // Inside: sponge bed, driftwood shelf, lantern and a clam on the sill.
  for (let dx = 0; dx <= 1; dx += 1) {
    for (let dz = 0; dz <= 1; dz += 1) set(roomBack + 1 + dx, ry0, rz0 + 1 + dz, SPONGE);
  }
  set(roomBack + 2, ry0 + 3, rz0, DRIFTWOOD);
  set(roomBack + 3, ry0 + 3, rz0, DRIFTWOOD);
  set(roomBack + 1, ry0 + 3, rz1, LANTERN_JELLY);
  set(roomBack + 1, ry0, rz1, CLAM);

  // ---- chimney on the spire ----
  const chimX = cx - 2;
  let chimTop = floor;
  for (let y = 0; y < world.maxY; y += 1) if (solidAt(chimX, y, cz)) chimTop = y;
  for (let y = chimTop + 1; y <= chimTop + 3; y += 1) set(chimX, y, cz, SHELL_PLATE);
  for (let dz = -1; dz <= 1; dz += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      if (Math.abs(dx) + Math.abs(dz) > 1) continue;
      set(chimX + dx, chimTop + 4, cz + dz, PEARL_BRICK);
    }
  }
  set(chimX, chimTop + 5, cz, LANTERN_JELLY);

  // ---- hanging lantern jellies beside the mouth ----
  for (const dz of [-4, 4]) {
    set(mouthX - 0.5, floor + 3, cz + dz, LANTERN_JELLY);
    set(mouthX - 0.5, floor + 4, cz + dz, PEARL_BRICK);
  }

  // ---- coral mailbox with a pearl number ----
  const boxX = mouthX + 3;
  const boxZ = cz + 6;
  for (let y = floor + 1; y <= floor + 3; y += 1) set(boxX, y, boxZ, CORAL_STONE);
  set(boxX, floor + 4, boxZ, PEARL_BRICK);
  set(boxX, floor + 5, boxZ, GLOW_ORE);
  set(boxX + 1, floor + 4, boxZ, SHELL_PLATE);

  // ---- the flat-stone path from the mouth out toward the spawn ----
  for (let x = mouthX + 1; x <= mouthX + 10; x += 1) {
    const wobble = Math.round(Math.sin((x - mouthX) * 0.7) * 1.4);
    for (let dz = -1; dz <= 1; dz += 1) {
      if ((x + dz) % 3 === 0) continue;
      set(x, floor, cz + wobble + dz, dz === 0 ? SHELL_PLATE : CORAL_STONE);
    }
  }

  // ---- the garden in front ----
  const garden = [
    [mouthX + 2, cz - 6, BRAIN_CORAL], [mouthX + 4, cz - 4, BRAIN_CORAL],
    [mouthX + 6, cz + 3, CORAL_STONE], [mouthX + 8, cz - 2, CORAL_STONE],
    [mouthX + 3, cz + 8, BRAIN_CORAL], [mouthX + 9, cz + 5, CLAM],
    [mouthX + 7, cz - 7, CLAM], [mouthX + 5, cz + 10, GLOW_ORE],
  ];
  for (const [x, z, id] of garden) set(x, floor + 1, z, id);
  for (const [x, z] of [[mouthX + 2, cz + 4], [mouthX + 5, cz - 8], [mouthX + 8, cz + 7], [mouthX + 10, cz - 4]]) {
    set(x, floor + 1, z, CORAL_BRANCH);
    set(x, floor + 2, z, CORAL_BRANCH);
  }

  return {
    spawn: { x: mouthX + 7.5, y: floor + 1.02, z: cz + 0.5, yaw: Math.PI / 2 },
    door: { x: mouthX - 0.5, y: ry0 + 1, z: cz },
    room: { x: mouthX - 4, y: ry0 + 3, z: cz },
    roomBox: { x0: roomBack, x1: roomFront, y0: ry0, y1: ry1, z0: rz0, z1: rz1, frontX: mouthX - 1 },
    chimney: { x: chimX + 0.5, y: chimTop + 6, z: cz + 0.5 },
    lamps: [
      { x: mouthX - 4, y: ry0 + 2, z: cz, color: 0xffd9a8, intensity: 6, distance: 10 },
      { x: mouthX + 0.5, y: ry0 + 2, z: cz + 4, color: 0xffd9a8, intensity: 4, distance: 7 },
      { x: mouthX + 0.5, y: ry0 + 2, z: cz - 4, color: 0xffd9a8, intensity: 4, distance: 7 },
    ],
    garden: { x: mouthX + 5, z: cz },
  };
}
