// What the streets below others are built of: walls, a roof, the wall between two ways, parapets and lamps, one mesh for each place.
// Where they run and how deep: levels.js; the hole in the ground and the asphalt in it: dig.js.
import { ALWAYS, PLAIN, STONE, TILES } from './build.js';
import { SITES } from './levels.data.js';
import { CLOSE, MIDDLE, WIDE } from './rings.js';
import { SLAB, WALL, walls } from './levels.js';
import { SMALL } from '../level.js';

const CONCRETE = 0xb3aea3, DARK = 0x8d8980, CEILING = 0x9d998f, TILE = 0xdcd8c9, BAND = 0x4f7387, LAMP = 0xffe3b4;
const HIGH = 1, NOSE = 0.85; // of the parapet above the ground, of the wall between two ways above the road
const DOWN = [0, -1, 0], UP = [0, 1, 0];

function draw(B, site, H, ox, oz) {
  const ways = site.all;
  for (const w of ways) {
    const K = w.shape(), at = (k, o, y) => [k.x + k.nx * o - ox, y, k.z + k.nz * o - oz], ground = (k, o) => H(k.x + k.nx * o, k.z + k.nz * o), road = (k, o) => ground(k, o) + k.dy;
    /** An upright strip between two places, o to the side, each from y0 to y1; f: looks to the right (1) or to the left. */
    const strip = (a, b, o, y0, y1, f, col, kind = PLAIN, light = 0) => { const n = [((a.nx + b.nx) / 2) * f, 0, ((a.nz + b.nz) / 2) * f]; B.quad(at(a, o[0], y0[0]), at(b, o[1], y0[1]), at(b, o[1], y1[1]), at(a, o[0], y1[0]), n, col, kind, [[a.s, 0], [b.s, 0], [b.s, y1[1] - y0[1]], [a.s, y1[0] - y0[0]]], light); };
    const flat = (a, b, o0, o1, y0, y1, n, col, kind = PLAIN, light = 0) => B.quad(at(a, o0[0], y0[0]), at(b, o0[1], y0[1]), at(b, o1[1], y1[1]), at(a, o1[0], y1[0]), n, col, kind, [[a.s, 0], [b.s, 0], [b.s, o1[1] - o0[1]], [a.s, o1[0] - o0[0]]], light);
    const [from, , , to] = w.at, low = (k) => HIGH * Math.min(1, 0.35 + Math.min(k.s - from, to - k.s) / 9); // parapets rise from a low end
    for (let i = 1; i < K.length; i++) {
      const a = K[i - 1], b = K[i], roof = w.double((a.s + b.s) / 2), two = (f) => [f(a), f(b)];
      for (const f of [1, -1]) {
        const shared = f < 0 && w.mate, thick = shared ? 0.14 : 0, o = two((k) => f * (f > 0 ? k.r : k.l) - f * thick), foot = two((k) => road(k, f * (f > 0 ? k.r : k.l) - f * thick) - 0.05);
        const top = two((k) => ground(k, f * (f > 0 ? k.r : k.l)) + (roof ? -SLAB : low(k)));
        if (roof) {
          // tiles as high as a car, a blue band over them, bare concrete above
          const mid = foot.map((y) => y + 2.45), rim = mid.map((y) => y + 0.24);
          strip(a, b, o, foot, mid, -f, TILE, TILES), strip(a, b, o, mid, rim, -f, BAND, TILES), strip(a, b, o, rim, top, -f, CONCRETE);
        } else if (shared) {
          // in the open the two ways see each other over a low wall
          const m = two((k) => { const p = w.mate.near(k.x - k.nx * k.l, k.z - k.nz * k.l, [], true); return ground(k, -k.l) + Math.max(k.dy, w.mate.dy(p[0])) + NOSE * Math.min(1, 0.3 + Math.min(k.s - from, to - k.s) / 9); });
          strip(a, b, o, foot, m, 1, CONCRETE), flat(a, b, o, two((k) => -k.l), m, m, UP, CONCRETE);
        } else {
          const out = o.map((v) => v + f * WALL), base = two((k) => ground(k, f * (f > 0 ? k.r : k.l) + f * WALL) - 0.15), line = top.map((y) => y - HIGH - 0.25);
          strip(a, b, o, foot, line, -f, DARK, STONE), strip(a, b, o, line, top, -f, CONCRETE), strip(a, b, out, base, top, f, CONCRETE), flat(a, b, o, out, top, top, UP, CONCRETE);
        }
      }
      if (!roof) continue;
      const lid = (o, up = 0) => two((k) => ground(k, o(k)) - SLAB + up), l = (k) => -k.l, r = (k) => k.r, over = [(k) => -k.l - (w.mate ? 0 : 1.2), (k) => k.r + 1.2];
      flat(a, b, two(l), two(r), lid(l), lid(r), DOWN, CEILING);
      // Close under the ceiling its shadow is too near to be seen, and the sun would shine in along the walls. So another roof lies on it, just under the street, and beyond the walls.
      flat(a, b, two(over[0]), two(over[1]), lid(over[0], SLAB - 0.15), lid(over[1], SLAB - 0.15), DOWN, CEILING);
      // lamps in two rows
      if (i % 2) for (const m of [-0.62, 0.62]) { const p = (e) => (k) => m * (m > 0 ? k.r : k.l) + e; flat(a, b, two(p(-0.13)), two(p(0.13)), lid(p(-0.13)).map((y) => y - 0.07), lid(p(0.13)).map((y) => y - 0.07), DOWN, LAMP, PLAIN, ALWAYS + 3.2); }
    }
    // where the roof begins and ends: a beam across, with the parapet of the street above on it
    for (const [s, f] of [[w.at[1], -1], [w.at[2], 1]]) {
      const k = K.find((q) => Math.abs(q.s - s) < 1e-6), t = [-k.nz * -f, 0, k.nx * -f], L = -k.l, R = k.r + WALL, on = (o, y, e) => { const p = at(k, o, y); return [p[0] + t[0] * e, y, p[2] + t[2] * e]; };
      const up = (o) => ground(k, o) + HIGH, beam = (o) => ground(k, o) - SLAB, uv = (h) => [[0, 0], [R - L, 0], [R - L, h], [0, h]];
      B.quad(on(L, beam(L), 0), on(R, beam(R), 0), on(R, up(R), 0), on(L, up(L), 0), t, CONCRETE, PLAIN, uv(HIGH + SLAB));
      B.quad(on(L, up(L), 0), on(R, up(R), 0), on(R, up(R), -WALL), on(L, up(L), -WALL), UP, CONCRETE, PLAIN, uv(WALL));
      B.quad(on(L, ground(k, L) - 0.1, -WALL), on(R, ground(k, R) - 0.1, -WALL), on(R, up(R), -WALL), on(L, up(L), -WALL), t.map((v) => -v), CONCRETE, PLAIN, uv(HIGH));
      if (w.mate) { const a = road(k, L), b = beam(L), q = 0.14; B.quad(on(L, a, 0), on(L + q, a, 0), on(L + q, b, 0), on(L, b, 0), t, CONCRETE, PLAIN, [[0, 0], [q, 0], [q, 4], [0, 4]]); }
    }
    // and where the walls begin
    for (const [k, f] of [[K[0], -1], [K.at(-1), 1]]) for (const [o0, o1, h] of [[k.r, k.r + WALL, HIGH * 0.35], w.mate ? [-k.l, -k.l + 0.14, NOSE * 0.3] : [-k.l - WALL, -k.l, HIGH * 0.35]]) {
      const y = ground(k, o0);
      B.quad(at(k, o0, y - 0.1), at(k, o1, y - 0.1), at(k, o1, y + h), at(k, o0, y + h), [-k.nz * -f, 0, k.nx * -f], CONCRETE, PLAIN, [[0, 0], [0.3, 0], [0.3, h], [0, h]]);
    }
  }
}

/** Builds them when somebody comes near, and tells the city at once what a cab runs into. */
export function addDecks(works, city) {
  const H = city.H;
  for (const s of SITES) {
    const all = s.all.flatMap((w) => w.shape().filter((_, i) => i % 6 === 0).map((k) => [k.x, k.z])), x = Math.round(all.reduce((n, p) => n + p[0], 0) / all.length), z = Math.round(all.reduce((n, p) => n + p[1], 0) / all.length);
    works.add(x, z, (B) => draw(B, s, H, x, z), SMALL ? 260 : 420, CLOSE | MIDDLE | WIDE, all);
  }
  for (const r of walls(H)) city.rocks.insert(Math.min(r[0], r[2]), Math.min(r[1], r[3]), Math.max(r[0], r[2]), Math.max(r[1], r[3]), r);
}
