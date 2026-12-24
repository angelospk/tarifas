// The bridges and underpasses that a piece of the city brings along (tools/decks.mjs), made ready for the graphics card. The road up there or down there goes into the mesh
// of the streets, and all of the rest is a mesh of its own, with the material of the metro's stairs: no shader of theirs that would have to be made first.
const Q = 1 / 50, NONE = new Int16Array(0);

/** What every corner is made of, by its number in the pieces: its colour, its surface as in build.js, and how much it glows. The first two are road, open to the sky and under a roof. */
export const KINDS = { road: null, dry: null, concrete: [0xb3aea3, 0], stone: [0x8d8980, 8], tile: [0xdcd8c9, 2], band: [0x4f7387, 2], ceiling: [0x9d998f, 0], lamp: [0xffe3b4, 0, 13.2] };
const ALL = Object.values(KINDS), DRY = 1;
const linear = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * 255;

/** c: a piece of the city. Returns null, or { road: { pos, nrm, turn, idx }, built: { pos, nrm, col, info, idx }, rails: what a car runs into, [ax, az, bx, bz, from which height, to which] in metres, dark: the square metres under a roof, [x, z, how dark] }. */
export function spans({ s: { deckP: P, deckI: I, rails: R = NONE, dark = NONE } }, ox, oz) {
  if (!P) return null;
  const n = P.length / 4, sum = new Float32Array(n * 3), at = (v) => [P[v * 4] * Q, P[v * 4 + 2] * Q, P[v * 4 + 1] * Q];
  for (let k = 0; k < I.length; k += 3) {
    const [a, b, d] = [at(I[k]), at(I[k + 1]), at(I[k + 2])], [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    for (const v of [I[k], I[k + 1], I[k + 2]]) (sum[v * 3] += uy * vz - uz * vy), (sum[v * 3 + 1] += uz * vx - ux * vz), (sum[v * 3 + 2] += ux * vy - uy * vx);
  }
  const mesh = (mine) => {
    const to = new Int32Array(n).fill(-1), from = [], idx = I.filter((v) => mine(P[v * 4 + 3]));
    idx.forEach((v, k) => { if (to[v] < 0) to[v] = from.push(v) - 1; idx[k] = to[v]; });
    const pos = new Float32Array(from.length * 3), nrm = new Int8Array(from.length * 4);
    from.forEach((v, k) => {
      const l = Math.hypot(sum[v * 3], sum[v * 3 + 1], sum[v * 3 + 2]) || 1;
      pos.set(at(v), k * 3);
      for (let q = 0; q < 3; q++) nrm[k * 4 + q] = (sum[v * 3 + q] / l) * 127;
    });
    return { from, pos, nrm, idx: Uint32Array.from(idx) };
  };
  const road = mesh((k) => !ALL[k]), built = mesh((k) => ALL[k]);
  road.turn = Uint8Array.from(road.from, (v) => (P[v * 4 + 3] === DRY ? 255 : 0));
  (built.col = new Uint8Array(built.from.length * 4).fill(255)), (built.info = new Float32Array(built.from.length * 4));
  built.from.forEach((v, k) => {
    const [col, surface, glow = 0] = ALL[P[v * 4 + 3]], [x, y, z] = at(v), nx = sum[v * 3], ny = sum[v * 3 + 1], nz = sum[v * 3 + 2], l = Math.hypot(nx, nz) || 1, flat = Math.abs(ny) > l;
    built.col.set([linear(col >> 16), linear((col >> 8) & 255), linear(col & 255)], k * 4);
    built.info.set(flat ? [x, z, surface, glow] : [(x * nz - z * nx) / l, y, surface, glow], k * 4);
  });
  return { road, built, rails: Float32Array.from(R, (v, k) => v * Q + (k % 6 > 3 ? 0 : k % 2 ? oz : ox)), dark: Uint8Array.from(dark) }; // a copy: it goes to the page, and the piece stays here
}
