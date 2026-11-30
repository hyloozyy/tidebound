// TIDEBOUND · DEEP — seeded chance (see README).
// The reef has to come out the same every time a seed is reused, for the screenshots as much as for
// the player, so all generation reads from one deterministic stream plus a pair of value-noise
// fields: 2D for the reef's shape and 3D for the caves under it.

/** mulberry32, returning a function that yields [0, 1). Small and plenty for a day of diving. */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** One lattice corner's value in [0, 1), hashed from its three integer coordinates and the seed. */
function hash3(x, y, z, seed) {
  let h = seed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smoothstep: rounds the interpolation so noise has no visible lattice corners. */
function fade(t) {
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** 2D value noise in [-1, 1] — the reef outline, its dunes and its terrace steps. */
export function noise2(x, z, seed) {
  const gx = Math.floor(x);
  const gz = Math.floor(z);
  const fx = fade(x - gx);
  const fz = fade(z - gz);
  const near = lerp(hash3(gx, 0, gz, seed), hash3(gx + 1, 0, gz, seed), fx);
  const far = lerp(hash3(gx, 0, gz + 1, seed), hash3(gx + 1, 0, gz + 1, seed), fx);
  return lerp(near, far, fz) * 2 - 1;
}

/** A few octaves of 2D noise summed, each twice as fine and half as loud as the one before. */
export function fbm2(x, z, seed, octaves = 4) {
  let total = 0;
  let weight = 1;
  let scale = 0;
  let px = x;
  let pz = z;
  for (let octave = 0; octave < octaves; octave += 1) {
    total += noise2(px, pz, seed + octave * 101) * weight;
    scale += weight;
    weight *= 0.5;
    px *= 2.03;
    pz *= 2.03;
  }
  return total / scale;
}

/** 3D value noise in [-1, 1]: trilinear blend of eight hashed corners, used to carve caves. */
export function noise3(x, y, z, seed) {
  const gx = Math.floor(x);
  const gy = Math.floor(y);
  const gz = Math.floor(z);
  const fx = fade(x - gx);
  const fy = fade(y - gy);
  const fz = fade(z - gz);

  const low00 = lerp(hash3(gx, gy, gz, seed), hash3(gx + 1, gy, gz, seed), fx);
  const low10 = lerp(hash3(gx, gy + 1, gz, seed), hash3(gx + 1, gy + 1, gz, seed), fx);
  const low01 = lerp(hash3(gx, gy, gz + 1, seed), hash3(gx + 1, gy, gz + 1, seed), fx);
  const low11 = lerp(hash3(gx, gy + 1, gz + 1, seed), hash3(gx + 1, gy + 1, gz + 1, seed), fx);

  return lerp(lerp(low00, low10, fy), lerp(low01, low11, fy), fz) * 2 - 1;
}

/** One seeded element out of a list. */
export function pick(random, list) {
  return list[Math.floor(random() * list.length) % list.length];
}
