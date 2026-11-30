// TIDEBOUND · DEEP — the wreck (see README).
// East of the shell house, on a flat shelf, a wooden wreck lies half swallowed by sand: ribs and
// planking along its length, the port side stove in toward the bow, a snapped mast leaning over the
// reef with a rope of planks hanging off it, crates in the hold and two chests of pearls. A few
// glow-ore lanterns and a jelly still burn where the crew left them.

import { AIR, CHEST, DRIFTWOOD, GLOW_ORE, LANTERN_JELLY, SAND, SPONGE } from './block-registry.js';

export function buildWreck(world, seed, random) {
  const centreX = 118;
  const centreZ = 98;
  const keel = world.surfaceY(centreX, centreZ) + 1;
  const put = (x, y, z, id) => world.set(x, y, z, id, false);

  // Scour a shallow bowl first, so the hull sits down in the floor rather than on top of it.
  for (let offsetZ = -7; offsetZ <= 7; offsetZ += 1) {
    for (let offsetX = -9; offsetX <= 9; offsetX += 1) {
      const distance = Math.hypot(offsetX / 9, offsetZ / 7);
      if (distance > 1) continue;
      const x = centreX + offsetX;
      const z = centreZ + offsetZ;
      for (let y = keel - 1; y <= keel + 1; y += 1) put(x, y, z, AIR);
      put(x, keel - 1, z, distance > 0.72 ? DRIFTWOOD : SAND);
    }
  }

  // The hull: ribs up the length, planked along the sides, tapering at bow and stern.
  const ribs = 18;
  for (let step = 0; step < ribs; step += 1) {
    const x = centreX - 8 + step;
    const taper = 1 - Math.abs(step - 8) / 12;
    const halfWidth = 1.4 + taper * 2.2;
    const list = Math.round(Math.sin(step * 0.24) * 0.8);
    const spread = Math.ceil(halfWidth);

    for (let offsetZ = -spread; offsetZ <= spread; offsetZ += 1) {
      const atEdge = Math.abs(offsetZ) > halfWidth - 1.2;
      for (let rise = 0; rise <= 4; rise += 1) {
        const onShell = rise === 0 || atEdge;
        if (!onShell) continue;
        // The torn-away side: a hole toward the bow on the starboard quarter.
        if (offsetZ > 1 && step > 10 && rise < 3) continue;
        put(x, keel + rise + list, centreZ + offsetZ, DRIFTWOOD);
      }
    }

    // Deck beams every third rib.
    if (step % 3 === 0) {
      for (let offsetZ = -Math.floor(halfWidth); offsetZ <= Math.floor(halfWidth); offsetZ += 1) {
        put(x, keel + 4 + list, centreZ + offsetZ, DRIFTWOOD);
      }
    }
  }

  // Mast, snapped short, leaning off the port rail.
  for (let segment = 0; segment < 9; segment += 1) {
    put(
      centreX + 2 + Math.floor(segment * 0.5),
      keel + 4 + segment,
      centreZ - 1 - Math.floor(segment * 0.35),
      DRIFTWOOD,
    );
  }
  put(centreX + 7, keel + 13, centreZ - 5, LANTERN_JELLY);

  // Rigging: a slack line of planks running back down to the deck.
  for (let knot = 0; knot < 6; knot += 1) {
    put(centreX + 6 - knot, keel + 12 - knot, centreZ - 4 + knot, DRIFTWOOD);
  }

  // Cargo in the hold, just visible through the broken side.
  const cargo = [
    [centreX - 3, keel + 1, centreZ + 1],
    [centreX - 2, keel + 1, centreZ + 2],
    [centreX - 3, keel + 2, centreZ + 2],
    [centreX + 4, keel + 1, centreZ - 1],
  ];
  for (const [x, y, z] of cargo) put(x, y, z, DRIFTWOOD);
  put(centreX - 3, keel + 1, centreZ + 2, CHEST);
  put(centreX + 5, keel + 1, centreZ + 2, SPONGE);
  put(centreX - 6, keel + 1, centreZ - 2, CHEST);

  // Debris scattered over the sand, and one lantern standing free of the hull.
  for (let piece = 0; piece < 10; piece += 1) {
    const x = centreX + Math.floor((random() - 0.5) * 26);
    const z = centreZ + Math.floor((random() - 0.5) * 20);
    const y = world.surfaceY(x, z) + 1;
    if (!world.isSolid(x, y, z)) put(x, y, z, DRIFTWOOD);
  }

  const lampX = centreX - 10;
  const lampZ = centreZ + 4;
  const lampY = world.surfaceY(lampX, lampZ) + 1;
  put(lampX, lampY, lampZ, GLOW_ORE);
  put(lampX, lampY + 1, lampZ, GLOW_ORE);

  return {
    x: centreX,
    z: centreZ,
    chests: [
      { x: centreX - 3, y: keel + 1, z: centreZ + 2 },
      { x: centreX - 6, y: keel + 1, z: centreZ - 2 },
    ],
  };
}
