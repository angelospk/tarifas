// The form of the land round the city, 60 by 60 kilometres: fine where a mountain stands over the houses, and coarse where nobody sees it. tools/hills.mjs writes it, hills.js draws it.
// It starts as four triangles that meet in Syntagma, one for each side of the sky. Each can be cut in two at the middle of its longest side, and so can its halves. The file says of
// one after the other whether it is cut (a bit), and of each new corner how much higher it lies than the middle of the line that it cuts (a byte, or three).

export const HALF = 30000, NET = 512; // metres from Syntagma to each side, and how many steps the finest net has from side to side
const STEP = (2 * HALF) / NET, FAR = -128; // what the byte says when it is not enough
export const place = (i) => i * STEP - HALF;
const SIDES = [[0, 0], [NET, 0], [NET, NET], [0, NET]], MIDDLE = [NET / 2, NET / 2];

/** Goes through all triangles, in the order of the file. cut(a, b, m): whether the one with the long side from a to b is cut there; whole(a, b, c, side): one that is not. */
export function walk(cut, whole) {
  const go = (a, b, c, side) => {
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (Math.abs(a[0] - c[0]) + Math.abs(a[1] - c[1]) < 2 || !cut(a, b, m)) return whole(a, b, c, side);
    go(c, a, m, side);
    go(b, c, m, side);
  };
  SIDES.forEach((a, k) => go(SIDES[(k + 1) % 4], a, MIDDLE, k));
}
const key = ([i, j]) => j * (NET + 1) + i;

/** height: of a point of the net, in metres. cut: as in walk. */
export function fold(height, cut) {
  const bits = [], rest = [], had = new Map();
  const point = (p, guess) => {
    if (had.has(key(p))) return;
    const h = Math.round(height(...p) * 2), d = h - guess;
    had.set(key(p), h);
    Math.abs(d) < 128 ? rest.push(d) : rest.push(FAR, h & 255, h >> 8);
  };
  for (const p of [...SIDES, MIDDLE]) point(p, 0);
  walk((a, b, m) => {
    const yes = cut(a, b, m);
    bits.push(yes);
    if (yes) point(m, (had.get(key(a)) + had.get(key(b))) >> 1);
    return yes;
  }, () => {});
  const out = new Uint8Array(4 + Math.ceil(bits.length / 8) + rest.length);
  new DataView(out.buffer).setUint32(0, bits.length, true);
  bits.forEach((b, i) => b && (out[4 + (i >> 3)] |= 1 << (i & 7)));
  out.set(rest.map((v) => v & 255), 4 + Math.ceil(bits.length / 8));
  return out;
}

/** The corners, x, height and z after each other, and for each side of the sky (north, east, south, west) which of them make its triangles, seen from above. */
export function unfold(file) {
  const view = new DataView(file), n = view.getUint32(0, true), at = [], ids = new Map(), sides = [[], [], [], []];
  let bit = 0, o = 4 + Math.ceil(n / 8);
  const point = (p, guess) => {
    const k = key(p), had = ids.get(k);
    if (had !== undefined) return had;
    let h = view.getInt8(o++);
    h === FAR ? ((h = view.getInt16(o, true)), (o += 2)) : (h += guess);
    ids.set(k, at.length / 3);
    return at.push(place(p[0]), h / 2, place(p[1])) / 3 - 1;
  };
  const twice = (p) => at[ids.get(key(p)) * 3 + 1] * 2;
  for (const p of [...SIDES, MIDDLE]) point(p, 0);
  walk((a, b, m) => {
    const yes = (view.getUint8(4 + (bit >> 3)) >> (bit & 7)) & 1;
    bit++;
    if (yes) point(m, (twice(a) + twice(b)) >> 1);
    return yes;
  }, (a, b, c, side) => sides[side].push(ids.get(key(a)), ids.get(key(b)), ids.get(key(c))));
  return { points: Float32Array.from(at), sides: sides.map((s) => Uint16Array.from(s)) };
}

const EDGE = 3 * STEP, ROUND = [[0, 0], ...[0.5, 1].flatMap((r) => Array.from({ length: 8 }, (_, k) => [r * EDGE * Math.cos((k * Math.PI) / 4), r * EDGE * Math.sin((k * Math.PI) / 4)]))];
/** How high a corner lies in the game: where the city has ground of its own this lies deep under it, and only near the city's edge right under it: with a ditch between them one would see the sea there.
    has(x, z): whether the city has any there. H: how high that is. */
export function settle(x, h, z, has, H) {
  if (!has(x, z)) return h <= 0.5 ? -2 : h; // the sea
  if (ROUND.every(([dx, dz]) => has(x + dx, z + dz))) return -60;
  return Math.min(...ROUND.map(([dx, dz]) => H(x + dx, z + dz))) - 2;
}
