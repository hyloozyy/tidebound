// TIDEBOUND DEEP — wreck — see README
// A sunken wooden wreck on a flat shelf east of the shell house: a ribbed hull half-buried in sand,
// its side stove in, a broken mast leaning over the reef, lashed crates and a chest of pearls in the
// hold. Built from driftwood planks with a few glow-ore lanterns the crew left burning.

import { AIR, CHEST, DRIFTWOOD, GLOW_ORE, LANTERN_JELLY, SAND, SPONGE } from './block-registry.js';

export function buildWreck(world, seed, random) {
  const wx = 118;
  const wz = 98;
  const base = world.surfaceY(wx, wz) + 1;
  const set = (x, y, z, id) => world.set(x, y, z, id, false);

  // Scour a shallow hollow so the wreck settles into the sand.
  for (let dz = -7; dz <= 7; dz += 1) {
    for (let dx = -9; dx <= 9; dx += 1) {
      const d = Math.hypot(dx / 9, dz / 7);
      if (d > 1) continue;
      for (let y = base - 1; y <= base + 1; y += 1) set(wx + dx, y, wz + dz, AIR);
      set(wx + dx, base - 1, wz + dz, d > 0.72 ? DRIFTWOOD : SAND);
    }
  }

  // Hull: ribs along the length, planked over, with the starboard side torn away.
  const length = 18;
  for (let i = 0; i < length; i += 1) {
    const x = wx - 8 + i;
    const taper = 1 - Math.abs(i - 8) / 12;
    const half = 1.4 + taper * 2.2;
    const tilt = Math.round(Math.sin(i * 0.24) * 0.8);
    for (let dz = -Math.ceil(half); dz <= Math.ceil(half); dz += 1) {
      const edge = Math.abs(dz) > half - 1.2;
      for (let dy = 0; dy <= 4; dy += 1) {
        const side = dy === 0 || edge;
        if (!side) continue;
        // The port side is stove in toward the bow.
        if (dz > 1 && i > 10 && dy < 3) continue;
        set(x, base + dy + tilt, wz + dz, DRIFTWOOD);
      }
    }
    // Deck beams spanning the hull.
    if (i % 3 === 0) {
      for (let dz = -Math.floor(half); dz <= Math.floor(half); dz += 1) set(x, base + 4 + tilt, wz + dz, DRIFTWOOD);
    }
  }

  // The broken mast leaning over the port rail.
  for (let i = 0; i < 9; i += 1) {
    set(wx + 2 + Math.floor(i * 0.5), base + 4 + i, wz - 1 - Math.floor(i * 0.35), DRIFTWOOD);
  }
  set(wx + 7, base + 13, wz - 5, LANTERN_JELLY);
  // Rigging: a rope of planks back down to the hull.
  for (let i = 0; i < 6; i += 1) set(wx + 6 - i, base + 12 - i, wz - 4 + i, DRIFTWOOD);

  // Crates and the chest in the hold, just visible through the broken side.
  const crates = [
    [wx - 3, base + 1, wz + 1],
    [wx - 2, base + 1, wz + 2],
    [wx - 3, base + 2, wz + 2],
    [wx + 4, base + 1, wz - 1],
  ];
  for (const [x, y, z] of crates) set(x, y, z, DRIFTWOOD);
  set(wx - 3, base + 1, wz + 2, CHEST);
  set(wx + 5, base + 1, wz + 2, SPONGE);
  set(wx - 6, base + 1, wz - 2, CHEST);

  // A little debris and a lantern on the sand.
  for (let i = 0; i < 10; i += 1) {
    const x = wx + Math.floor((random() - 0.5) * 26);
    const z = wz + Math.floor((random() - 0.5) * 20);
    if (!world.isSolid(x, world.surfaceY(x, z) + 1, z)) set(x, world.surfaceY(x, z) + 1, z, DRIFTWOOD);
  }
  const lx = wx - 10;
  const lz = wz + 4;
  const ly = world.surfaceY(lx, lz) + 1;
  set(lx, ly, lz, GLOW_ORE);
  set(lx, ly + 1, lz, GLOW_ORE);

  return { x: wx, z: wz, chests: [{ x: wx - 3, y: base + 1, z: wz + 2 }, { x: wx - 6, y: base + 1, z: wz - 2 }] };
}
