// The landmark: one giant conch shell lying on its side, a wide rounded body tapering into a
// spiral cone that tips up and sideways, with three visible ridge bands wrapping the whorls, a
// flared lip framing the arched door and porthole windows, and the bubble chimney at the tip.
// Cream / pearl-pink palette with soft stepped shading. The sealed room stays inside.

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

  // ---- the conch body: one bulbous rounded mass lying on its side ----
  // The body is an ellipsoid stretched along +X (the pointed cone goes that way),
  // sitting on the reef floor around floor+2.4.
  const bodyCX = cx + 1.5;
  const bodyCY = floor + 2.2;
  const bodyCZ = cz + 1.0;
  const ax = 6.0;   // half-length along the pointing axis (X)
  const by = 3.6;   // half-height
  const bz = 4.6;   // half-width across
  for (let dz = -5; dz <= 5; dz += 1) {
    for (let dy = -4; dy <= 4; dy += 1) {
      for (let dx = -6; dx <= 6; dx += 1) {
        // Body centered at bodyCX/bodyCY/bodyCZ, but we shift dx to sculpt the taper.
        const lx = dx - 1.2;   // slightly shift the long axis
        const n = (lx * lx) / (ax * ax) + (dy * dy) / (by * by) + (dz * dz) / (bz * bz);
        if (n > 1) continue;
        // Graduated shading: darker cream around the sides, pearl on top.
        const topness = dy / by;            // -1..1
        const sides = Math.abs(dz) / bz;   // 0..1
        let id = SHELL_PLATE;
        if (topness > 0.55) id = PEARL_BRICK;            // top: pearl
        else if (topness > 0.15 && sides > 0.65) id = PEARL_BRICK; // top-ish with side = pearl
        else if (sides > 0.75) {
          // flank: subtle ridge banding along the pointing axis
          const band = Math.sin((dx + 4) * 1.25 + dz * 0.5) * 0.5 + 0.5;
          if (band > 0.72) id = PEARL_BRICK;
          else if (band > 0.60) id = CORAL_STONE;
        } else if (topness < -0.3 && Math.abs(dx) < 4) {
          // belly: keep it cream but a touch darker
          id = CORAL_STONE;
        }
        set(bodyCX + dx, bodyCY + dy, bodyCZ + dz, id);
      }
    }
  }

  // ---- a wide flared lip around the arched opening, framing the door ----
  // Mouth faces +X. Mouth centre on the body surface.
  const moX = bodyCX + ax - 0.8;   // around bodyCX + 5.2
  const moY = bodyCY + 0.0;
  const moZ = bodyCZ;
  const mouthN = (dx, dy) => (dx * dx) / (4.4 * 4.4) + (dy * dy) / (3.4 * 3.4);

  // The outer flared lip: a thickened ring just outside the mouth aperture.
  for (let dz = -5; dz <= 5; dz += 1) {
    for (let dy = -4; dy <= 4; dy += 1) {
      for (let dx = 0; dx <= 3; dx += 1) {
        // Lip is a narrow shell thickening on the +X side of the mouth.
        const ddx = dx - 1.5;
        const n = mouthN(ddx, dy) + (dz * dz) / (2.6 * 2.6);
        if (n < 0.75 || n > 1.35) continue;
        const lip = n > 1.12 ? CORAL_STONE : (n > 0.95 ? PEARL_BRICK : SHELL_PLATE);
        set(moX + dx, moY + dy, moZ + dz, lip);
      }
    }
  }

  // ---- the mouth opening (the arched door hole) ----
  // Cut a clean elliptical aperture through the front of the body.
  for (let dz = -3; dz <= 3; dz += 1) {
    for (let dy = -3; dy <= 3; dy += 1) {
      for (let dx = 0; dx <= 1; dx += 1) {
        if (mouthN(dx - 1.5, dy) > 1) continue;
        set(moX + dx, moY + dy, moZ + dz, AIR);
      }
    }
  }

  // ---- the oval shell face (nacre disc) with a pearl rim, centred on the mouth ----
  const faceCX = moX - 1.0;
  const faceCY = moY - 0.4;
  const faceCZ = moZ;
  const FRX = 5.0;
  const FRY = 4.2;
  for (let dz = -1; dz <= 1; dz += 1) {
    for (let dy = -4; dy <= 4; dy += 1) {
      for (let dx = -5; dx <= 5; dx += 1) {
        const rr = Math.hypot(dx / FRX, dy / FRY);
        if (rr > 1) continue;
        // Rim: pearl; inside: shell plate; mouth hole is cut later.
        const rim = rr > 0.82;
        // A faint radial rib on the face.
        let id = rim ? PEARL_BRICK : SHELL_PLATE;
        if (!rim && Math.abs(dx) < 1 && Math.abs(dy) < 1) id = CORAL_STONE;
        set(faceCX + dx, faceCY + dy, faceCZ + dz, id);
      }
    }
  }

  // ---- a spiral ridge band winding around the shell body (3 visible turns) ----
  // Place 3-4 darker cream bands that wrap the body around the long axis,
  // using a helix around the pointing axis (+X).
  const spiralTurns = 3.2;
  const spiralR = 4.6;
  for (let i = 0; i <= 1400; i += 1) {
    const t = i / 1400;
    const th = t * spiralTurns * Math.PI * 2;
    // A point on a helix around the body, offset along X slightly.
    const xOff = Math.cos(th) * spiralR * 0.55;
    const yOff = Math.sin(th) * spiralR * 0.55;
    const zOff = Math.sin(th * 0.7) * spiralR;
    const px = Math.round(bodyCX + xOff);
    const py = Math.round(bodyCY + yOff);
    const pz = Math.round(bodyCZ + zOff);
    // Only stamp where the body exists.
    const lx = px - bodyCX;
    const ddy = py - bodyCY;
    const ddz = pz - bodyCZ;
    const n = (lx * lx) / (ax * ax) + (ddy * ddy) / (by * by) + (ddz * ddz) / (bz * bz);
    if (n > 0.92 || n < 0.08) continue;
    // Soft ridge: a single darker cream voxel band.
    set(px, py, pz, CORAL_STONE);
    // A faint adjacent pearl highlight to one side of the ridge.
    if (i % 3 === 0) {
      const highlightX = Math.round(px + Math.sign(lx) * 0.6);
      const highlightY = Math.round(py + 0.6);
      if (Math.hypot((highlightX - bodyCX) / ax, (highlightY - bodyCY) / by, (pz - bodyCZ) / bz) < 1)
        set(highlightX, highlightY, pz, PEARL_BRICK);
    }
  }

  // ---- two round porthole windows beside the door ----
  for (const dz of [-2.2, 2.2]) {
    for (let dy = -1.5; dy <= 1.5; dy += 1) {
      for (let dx = -1.5; dx <= 1.5; dx += 1) {
        if (dx * dx + dy * dy > 1.7 * 1.7) continue;
        set(moX - 2.0, moY + dy, moZ + dz, SEA_GLASS);
      }
    }
  }

  // ---- the sealed room inside the body ----
  const rx0 = Math.round(bodyCX - 3.0);
  const rx1 = Math.round(bodyCX + 3.0);
  const ry0 = Math.round(bodyCY - 1.2);
  const ry1 = Math.round(bodyCY + 1.4);
  const rz0 = Math.round(bodyCZ - 3.0);
  const rz1 = Math.round(bodyCZ + 3.0);
  for (let x = rx0; x <= rx1; x += 1) {
    for (let y = ry0; y <= ry1; y += 1) {
      for (let z = rz0; z <= rz1; z += 1) set(x, y, z, AIR);
    }
  }
  // Walls: pearl brick with a driftwood lintel band.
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

  // ---- interior furnishing (task 2): sponge bed, driftwood shelf with shells, hanging lantern, rug ----
  // Sponge bed along the back wall.
  for (let dx = 0; dx <= 2; dx += 1) {
    for (let dz = 0; dz <= 1; dz += 1) set(rx0 + dx, ry0, rz1 - dz, SPONGE);
  }
  // A driftwood shelf on one side with a few shell plates.
  set(rx1, ry0 + 2, rz0, DRIFTWOOD);
  set(rx1 - 1, ry0 + 2, rz0, DRIFTWOOD);
  set(rx1, ry0 + 2, rz0 + 1, SHELL_PLATE);
  set(rx1 - 1, ry0 + 2, rz0 + 1, SHELL_PLATE);
  set(rx1, ry0 + 2, rz0 - 1, SHELL_PLATE);
  // Hanging lantern-jelly lamp from the ceiling (centre-ish).
  set(rx0 + 1, ry1 + 1, rz1 - 1, LANTERN_JELLY);
  // A small rug (shell plate mat) on the floor.
  set(rx0 + 1, ry0, rz1 - 2, SHELL_PLATE);
  set(rx0 + 2, ry0, rz1 - 2, SHELL_PLATE);
  // A clam as a little bedside piece.
  set(rx0, ry0 + 1, rz1 - 1, CLAM);
  // Do NOT place any glowing ore in the room centre; the odd glowing ore block is removed.

  // ---- the pointed spiral cone tapering off the body, pointing sideways/up ----
  // Build a tapering cone that goes in +X and up, coiling one and a half turns.
  const tipBaseX = bodyCX + ax - 1.5;
  const tipBaseY = bodyCY;
  const tipBaseZ = bodyCZ;
  // Spiral cone: as we go further along X and up, radius shrinks.
  const coneLen = 6.0;
  const coneRise = 7.0;
  for (let i = 0; i <= 300; i += 1) {
    const t = i / 300;
    const coneX = tipBaseX + t * coneLen;
    const coneY = tipBaseY + t * coneRise;
    const coneZLocal = tipBaseZ;
    const radius = Math.max(0.6, (1 - t) * 3.2);
    // One and a half turns of the cone around its long axis.
    const angle = t * 1.5 * Math.PI * 2;
    for (let ring = -2; ring <= 2; ring += 1) {
      for (let along = -1; along <= 1; along += 1) {
        const xx = Math.round(coneX + along);
        const ringAngle = angle + ring * 0.5;
        const rr = radius * (1 - Math.abs(along) * 0.15);
        const yy = Math.round(coneY + Math.cos(ringAngle) * rr * 0.7);
        const zz = Math.round(coneZLocal + Math.sin(ringAngle) * rr);
        const toTip = (xx - tipBaseX) / coneLen;
        const localR = Math.hypot(yy - coneY, zz - coneZLocal);
        if (localR > radius + 0.4) continue;
        // Taper shading: pearl near the tip, shell plate / coral stone along the cone.
        let id = toTip > 0.6 ? PEARL_BRICK : (toTip > 0.25 ? SHELL_PLATE : CORAL_STONE);
        // Add a couple of darker cream ridge voxels on the cone body.
        if (ring % 2 === 0 && Math.abs(along) <= 0) id = CORAL_STONE;
        set(xx, yy, zz, id);
      }
    }
  }
  // ---- the bubble chimney at the tip of the cone ----
  const chimX = Math.round(tipBaseX + coneLen);
  const chimY = Math.round(tipBaseY + coneRise);
  const chimZ = Math.round(tipBaseZ);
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
  set(moX - 5, moY + 2, moZ + 5, LANTERN_JELLY);
  set(moX + 5, moY + 2, moZ + 5, LANTERN_JELLY);
  set(moX - 5, moY + 3, moZ + 4, PEARL_BRICK);
  set(moX + 5, moY + 3, moZ + 4, PEARL_BRICK);

  // ---- the mailbox with a pearl number ----
  const boxX = bodyCX - 8;
  const boxZ = bodyCZ + 7;
  for (let y = floor + 1; y <= floor + 3; y += 1) set(boxX, y, boxZ, CORAL_STONE);
  set(boxX, floor + 4, boxZ, PEARL_BRICK);
  set(boxX, floor + 5, boxZ, GLOW_ORE);
  set(boxX + 1, floor + 4, boxZ, SHELL_PLATE);

  // ---- the flat-stone path from the door to the spawn ----
  for (let z = moZ + 5; z <= moZ + 13; z += 1) {
    const wobble = Math.round(Math.sin((z - moZ) * 0.7) * 1.3);
    for (let dx = -1; dx <= 1; dx += 1) {
      if ((z + dx) % 3 === 0) continue;
      set(moX + wobble + dx, floor, z, dx === 0 ? SHELL_PLATE : CORAL_STONE);
    }
  }

  // ---- the garden in front ----
  const garden = [
    [bodyCX - 6, moZ + 9, BRAIN_CORAL], [bodyCX + 6, moZ + 9, BRAIN_CORAL],
    [bodyCX + 5, moZ + 12, CORAL_STONE], [bodyCX - 4, moZ + 13, CORAL_STONE],
    [bodyCX + 8, moZ + 5, BRAIN_CORAL], [bodyCX - 8, moZ + 4, CLAM],
    [bodyCX + 2, moZ + 15, CLAM], [bodyCX - 7, moZ + 13, GLOW_ORE],
  ];
  for (const [x, z, id] of garden) set(x, floor + 1, z, id);
  for (const [x, z] of [[bodyCX - 5, moZ + 8], [bodyCX + 4, moZ + 9], [bodyCX - 2, moZ + 13], [bodyCX + 7, moZ + 12]]) {
    set(x, floor + 1, z, CORAL_BRANCH);
    set(x, floor + 2, z, CORAL_BRANCH);
  }

  return {
    spawn: { x: moX + 0.5, y: floor + 1.02, z: moZ + 12.5, yaw: 0 },
    door: { x: moX, y: moY - 1.2, z: moZ + 4.5 },
    room: { x: bodyCX, y: ry0 + 1, z: bodyCZ },
    roomBox: { x0: rx0 - 1, x1: rx1 + 1, y0: ry0, y1: ry1, z0: rz0, z1: rz1, frontZ: moZ - 1 },
    chimney: { x: chimX + 0.5, y: chimTop + 5, z: chimZ + 0.5 },
    lamps: [
      { x: bodyCX, y: ry0 + 1, z: bodyCZ, color: 0xffd9a8, intensity: 7, distance: 11 },
      { x: moX, y: moY + 2, z: moZ + 6, color: 0xffd9a8, intensity: 4, distance: 8 },
    ],
    garden: { x: bodyCX, z: moZ + 12 },
  };
}
