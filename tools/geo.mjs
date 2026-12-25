// Shared constants and helpers for the map pipeline.
// World space: x = metres east, z = metres SOUTH (north is -z), y = up. Origin: Syntagma.
export const LAT0 = 37.9755;
export const LON0 = 23.7348;
const phi = (LAT0 * Math.PI) / 180;
export const M_LAT = 111132.92 - 559.82 * Math.cos(2 * phi) + 1.175 * Math.cos(4 * phi);
export const M_LON = 111412.84 * Math.cos(phi) - 93.5 * Math.cos(3 * phi);

export const toX = (lon) => (lon - LON0) * M_LON;
export const toZ = (lat) => -(lat - LAT0) * M_LAT;
export const toLon = (x) => x / M_LON + LON0;
export const toLat = (z) => -z / M_LAT + LAT0;

export const CHUNK = 250; // metres
export const CELL = 25; // terrain cell, metres
export const X0 = -4500;
export const Z0 = -6750;
export const NCX = 39; // chunks in x
export const NCZ = 40; // chunks in z
export const HNX = (NCX * CHUNK) / CELL + 1;
export const HNZ = (NCZ * CHUNK) / CELL + 1;

/** The map comes in two sheets, counted in chunks from the same corner: the centre, which everybody loads, and the southern suburbs down to
    the sea, for whoever drives there. They overlap: see tools/south.mjs. */
export const sheet = (i0, j0, ni, nj) => ({ i0, j0, ni, nj, x0: X0 + i0 * CHUNK, z0: Z0 + j0 * CHUNK, nx: (ni * CHUNK) / CELL + 1, nz: (nj * CHUNK) / CELL + 1 });
export const CENTRE = sheet(0, 0, NCX, NCZ);
export const SOUTH = sheet(-25, 30, 64, 54);
/** Where land with nothing on it is a yard and not a square: west of the Kifisos, but not in Piraeus itself, where people stroll. On the edges of pieces. */
export const yard = (x, z) => x < -4750 && (z < 2750 || x < -9000);
/** How its far.bin counts, to fit 16 bits: from where, and so many steps to the metre. */
SOUTH.at = [-2750, 7500, 4];
/** Both in one. */
export const WHOLE = sheet(SOUTH.i0, CENTRE.j0, SOUTH.ni, SOUTH.j0 + SOUTH.nj);
/** Where one goes by the centre: outside it by the south, if that is there. Where they overlap both say the same. West of the centre and north of
    the south there is no map, and a street or two ends a few steps into it: there the ground goes on as it is at the edge of the centre. */
export const central = (x, z) => z <= CENTRE.z0 + (CENTRE.nz - 1) * CELL && (x >= CENTRE.x0 || z < SOUTH.z0);

/** Piecewise-linear terrain height: every cell is split along its x+z diagonal. */
export function makeHeight(grid, { x0, z0, nx, nz } = CENTRE) {
  return (x, z) => {
    let fx = (x - x0) / CELL;
    let fz = (z - z0) / CELL;
    fx = Math.min(Math.max(fx, 0), nx - 1.0001);
    fz = Math.min(Math.max(fz, 0), nz - 1.0001);
    const i = Math.floor(fx);
    const j = Math.floor(fz);
    fx -= i;
    fz -= j;
    const k = j * nx + i;
    const a = grid[k], b = grid[k + 1], c = grid[k + nx], d = grid[k + nx + 1];
    return fx + fz <= 1 ? a + fx * (b - a) + fz * (c - a) : d + (1 - fx) * (c - d) + (1 - fz) * (b - d);
  };
}

/** Deterministic hash -> [0,1). */
export function rnd(a, b = 0, c = 0) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  h = Math.imul(h, 2246822519);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/** Smooth value noise, period `s` metres. */
export function noise(x, z, s, seed = 0) {
  const fx = x / s, fz = z / s;
  const i = Math.floor(fx), j = Math.floor(fz);
  const u = fx - i, v = fz - j;
  const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  const a = rnd(i, j, seed), b = rnd(i + 1, j, seed), c = rnd(i, j + 1, seed), d = rnd(i + 1, j + 1, seed);
  return (a + (b - a) * su) * (1 - sv) + (c + (d - c) * su) * sv;
}

export function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const zi = ring[i][1], zj = ring[j][1];
    if (zi > z !== zj > z && x < ((ring[j][0] - ring[i][0]) * (z - zi)) / (zj - zi) + ring[i][0]) inside = !inside;
  }
  return inside;
}

export function ringArea(r) {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1];
  return a / 2;
}

/** A ring without corners that are on top of each other or on the line between their neighbours. */
export function cleanRing(r) {
  let out = r.filter((p, i) => {
    const q = r[(i + r.length - 1) % r.length];
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.25;
  });
  out = out.filter((p, i) => {
    const a = out[(i + out.length - 1) % out.length], b = out[(i + 1) % out.length];
    const cross = (p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0]);
    return Math.abs(cross) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1) > 0.12;
  });
  return out;
}

/** Uniform-grid spatial hash. */
export class Hash {
  /** order: a number for everything in it, by which each square is sorted, whatever comes first. */
  constructor(size, order) {
    this.s = size;
    this.m = new Map();
    this.order = order;
  }
  insert(x0, z0, x1, z1, v) {
    const s = this.s;
    for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++)
      for (let j = Math.floor(z0 / s); j <= Math.floor(z1 / s); j++) {
        const k = i * 100003 + j;
        const a = this.m.get(k);
        if (!a) this.m.set(k, [v]);
        else {
          let n = a.length;
          if (this.order) for (const o = this.order(v); n && this.order(a[n - 1]) > o; ) n--;
          a.splice(n, 0, v);
        }
      }
  }
  /** Takes out again what is no longer wanted there. gone: is it one of those? */
  remove(x0, z0, x1, z1, gone) {
    const s = this.s;
    for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++)
      for (let j = Math.floor(z0 / s); j <= Math.floor(z1 / s); j++) {
        const k = i * 100003 + j, left = this.m.get(k)?.filter((v) => !gone(v));
        if (left?.length) this.m.set(k, left);
        else this.m.delete(k);
      }
  }
  query(x0, z0, x1, z1) {
    const s = this.s;
    const out = new Set();
    for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++)
      for (let j = Math.floor(z0 / s); j <= Math.floor(z1 / s); j++) {
        const a = this.m.get(i * 100003 + j);
        if (a) for (const v of a) out.add(v);
      }
    return out;
  }
}

/** Is a place within the walls [ax, az, bx, bz] that go round a house? */
export function behind(walls, x, z) {
  let odd = false;
  for (const [ax, az, bx, bz] of walls) if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) odd = !odd;
  return odd;
}

/** A ring [x, z, x, z, …] with each corner as the step from the one before: a third less to download. And back, in place. */
export const toSteps = (r) => r.map((v, i) => (i < 2 ? v : v - r[i - 2]));
export const fromSteps = (r) => { for (let i = 2; i < r.length; i++) r[i] += r[i - 2]; };

// Facade colours seen around Athens: off-whites, creams, ochres, greys.
export const TINTS = [
  0xece6d9, 0xe6dcc6, 0xdfd3ba, 0xe9e4dc, 0xd9cdb8, 0xf0ebe0, 0xd8d5cd, 0xe3d2b0, 0xcfc8bb, 0xe8ddd0, 0xd6c4a4, 0xc9c6c0,
  0xe2b98a, 0xd99c74, 0xe8c98f, 0xd8a9a0, 0xb9c4c2, 0xf3efe6, // neoclassical ochres, terracotta, pink
  0xd9caac, 0xcbbb9c, 0xe0d2b4, 0xc6bca8, // cut stone
  0xc4b196, 0xb7ab97, 0xd8b897, 0xbfc1bb, 0xaaa59b, 0xdfc793, 0xcf9c78, 0xc9b9ab, // the colourful minority of apartment blocks
];
export const tintIndex = (seed, style) =>
  style === 1 ? 12 + Math.floor(rnd(seed, 40) * 6) : style === 4 ? 5 : style === 7 ? 18 + Math.floor(rnd(seed, 42) * 4) : rnd(seed, 43) < 0.32 ? 22 + Math.floor(rnd(seed, 44) * 8) : Math.floor(rnd(seed, 41) * 12);

// People on the pavement: sampled every STRIDE metres along a street, at these distances from the kerb.
export const STRIDE = 2;
export const STEPS = [0.45, 0.7, 1, 1.4, 1.9, 2.5, 3.2];
