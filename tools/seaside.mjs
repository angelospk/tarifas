// The famous buildings of the southern suburbs, and the ships that lie there for good. Written like those in famous.mjs: metres along (u) and out of (v) a wall.
// The outlines are the map's. Heights come from the pages named here, or were measured on photographs (Wikimedia Commons and those pages) against people, doors and storeys.
import { GLASS, GLASSY, LOUVRE, NEO, SLABS, SLOTS, WHITE, circle, grow, portico, range, rect } from './site.mjs';

const lerp = (a, b, t) => a + (b - a) * t, mix = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
const middle = (r) => [0, 1].map((k) => r.reduce((s, p) => s + p[k], 0) / r.length);
/** Where a line from a to b points, as prisms want it. */
const course = (a, b) => Math.round((((Math.atan2(b[0] - a[0], a[1] - b[1]) * 180) / Math.PI + 360) % 360) * 10) / 10;
/** Where n lines from c, evenly all round, leave a ring. */
const rays = (ring, c, n) => Array.from({ length: n }, (_, k) => {
  const d = [Math.cos((k / n) * 2 * Math.PI), Math.sin((k / n) * 2 * Math.PI)];
  let far = 0;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], e = [b[0] - a[0], b[1] - a[1]], w = [a[0] - c[0], a[1] - c[1]], q = d[0] * e[1] - d[1] * e[0], t = (w[0] * e[1] - w[1] * e[0]) / q, s = (w[0] * d[1] - w[1] * d[0]) / q;
    if (s >= -1e-6 && s <= 1 + 1e-6 && t > far) far = t;
  });
  return [c[0] + d[0] * far, c[1] + d[1] * far];
});
/** A straight bar between two points in the air, t thick. */
function bar(S, a, ya, b, yb, t, col, o) {
  const F = S.face(a, b, [a[0] - (b[1] - a[1]), a[1] + (b[0] - a[0])]);
  if (!(F.L > 0.05)) return S.prism(circle(...a, t / 2, 6), ya, yb, col, o);
  const high = Math.min(3 * t, (t * Math.hypot(F.L, yb - ya)) / F.L);
  F.beam(0, ya - high / 2, F.L, yb - high / 2, high, -t / 2, t / 2, col, o);
}

// ---------------------------------------------------------------- Neo Faliro
/** Karaiskakis, 2004: red stands under a white ring of canvas, which hangs from 14 red trusses that stand outside. The concrete part ends at 6.44 m (majowiecki.com). */
function karaiskakis(S, [b]) {
  const N = 56, RED = 0xb01c28, [out, pitch] = b.rings, c = middle(rect(pitch)), O = rays(out, c, N), I = rays(grow(pitch, 1.5), c, N), at = (t) => O.map((p, k) => mix(I[k], p, t));
  S.flood = 0.35;
  for (let k = 0; k < 9; k++) S.prism(at(0.1 + (k + 1) * 0.085), 0, 2 + k * 1.95, k % 2 ? 0xa31a25 : 0xb8222e, { holes: [at(0.1 + k * 0.085)], flood: 0.5 });
  S.prism(at(0.08), 0, 1.3, 0xe8e6e0, { holes: [at(0.06)] });
  // the concourse, and grey sheets above it
  S.prism(at(0.93), 0, 6.4, GLASSY, { holes: [at(0.85)], pat: [GLASS, 2.4, 3.2], lit: 0.7 });
  S.prism(at(0.98), 6.4, 17.6, 0x8b9092, { holes: [at(0.86)], pat: [SLABS, 3.2, 11.2], roof: 0x9a9a96 });
  S.prism(at(1), 6.1, 6.9, 0xdad8d2, { holes: [at(0.9)] });
  const each = (k, a, b2, f) => { const p = O[k], q = O[(k + 1) % N], i = I[k], j = I[(k + 1) % N]; f([mix(i, p, b2), mix(j, q, b2), mix(j, q, a), mix(i, p, a)], course(p, q)); };
  for (let k = 0; k < N; k++) {
    // canvas over hoops, and the small white waves over the gates
    each(k, 0.3, 1.02, (q, dir) => S.prism(q, 20.7, 22.5, 0xf2f1ec, { shape: 1, rh: 1.2, dir, flood: 0.5 }));
    each(k, 0.94, 1.09, (q, dir) => S.prism(q, k % 2 ? 4.4 : 5.4, k % 2 ? 4.65 : 5.65, 0xf2f1ec, { dir, skew: k % 2 ? 1 : -1 }));
  }
  for (const t of [0.3, 1.01]) S.prism(at(t + 0.012), 20.2, 21.2, 0xd4d4d0, { holes: [at(t)] });
  // the trusses, evenly round the outside
  const far = [0];
  for (let k = 0; k < N; k++) far.push(far[k] + Math.hypot(O[(k + 1) % N][0] - O[k][0], O[(k + 1) % N][1] - O[k][1]));
  for (let m = 0; m < 14; m++) {
    const s = ((m + 0.5) / 14) * far[N], k = far.findIndex((f) => f > s) - 1, t = (s - far[k]) / (far[k + 1] - far[k]), p = mix(O[k], O[(k + 1) % N], t), i = mix(I[k], I[(k + 1) % N], t);
    const L = Math.hypot(i[0] - p[0], i[1] - p[1]), d = [(i[0] - p[0]) / L, (i[1] - p[1]) / L], P = (inn, side) => [p[0] + d[0] * inn - d[1] * side, p[1] + d[1] * inn + d[0] * side], reach = L * 0.7, o = { flood: 0.6 };
    for (const side of [-3.2, 3.2]) {
      for (const inn of [-1.6, 2.4]) S.prism(circle(...P(inn, side), 0.42, 6), inn > 0 ? 17 : 0, 22.8, RED, o);
      for (const [y0, y1] of [[1, 11.5], [11.5, 22]]) bar(S, P(-1.6, side), y0, P(-1.6, -side), y1, 0.3, RED, o);
      bar(S, P(-1.6, side), 22.6, P(1.5, 0), 33.6, 0.5, RED, o), bar(S, P(1.5, 0), 33.4, P(reach, side * 1.7), 23, 0.6, RED, o), bar(S, P(2.4, side), 22.7, P(reach, side * 1.7), 23, 0.4, RED, o);
      for (const [a, y, z] of [[0.33, 30, 0.42], [0.66, 26.6, 0.8]]) bar(S, P(lerp(1.5, reach, a), side * 1.7 * a), y, P(lerp(1.5, reach, z), side * lerp(1, 1.7, z)), 23, 0.26, RED, o);
    }
    S.block([P(-2.2, -3.8), P(-2.2, 3.8), P(2, 3.8), P(2, -3.8)]);
  }
  const F = S.around(out).sort((a, b2) => b2.L - a.L)[0];
  F.sign('ΣΤΑΔΙΟ ΓΕΩΡΓΙΟΣ ΚΑΡΑΪΣΚΑΚΗΣ', F.L / 2, 0.15, 14.4, 2, 0xf6f4ee, { glow: 1 });
}
/** Peace and Friendship, 1985, by Thymios Papagiannis: a ring shaped like a saddle, on concrete ribs that lean outwards. */
function friendship(S, [base, b]) {
  const [out, ...holes] = base.rings, ring = b.rings[0], c = middle(rect(ring)), P = 5.2, N = 72, R = rays(ring, c, N), A = Math.atan2(0.41, 0.91), concrete = 0xcfccc4;
  const h = (a) => P + 19 + 6.5 * Math.cos(2 * (a - A)), at = (k, t) => mix(c, R[((k % N) + N) % N], t), angle = (k) => (k / N) * 2 * Math.PI;
  const piece = (k, n, t0, t1) => [at(k, t1), at(k + n, t1), at(k + n, t0), at(k, t0)];
  S.flood = 0.4;
  S.prism(out, 0, P, 0xd5d1c7, { holes, roof: 0xbdb8ac, pat: [SLABS, 4, 2.6] });
  S.prism(grow(out, 0.12), P, P + 1.1, WHITE, { holes: [grow(out, -0.35)] });
  for (let k = 0; k < N; k++) {
    const y0 = h(angle(k)), y1 = h(angle(k + 1)), dir = course(at(k, 1), at(k + 1, 1));
    S.prism(piece(k, 1, 0.885, 1), y0 - 6.4, y0, 0xe6e5e0, { dir, skew: y1 - y0, flood: 0.6 });
    S.prism(piece(k, 1, 0.99, 1.006), y0 - 1.1, y0 + 0.5, 0xf3f2ee, { dir, skew: y1 - y0, flood: 0.8 });
    if (k % 3) continue;
    // the hall behind the ribs grows wider towards the top
    const top = Math.min(y0, h(angle(k + 3))) - 5.6;
    for (const [t, a, z] of [[0.74, 0, 0.4], [0.8, 0.4, 0.7], [0.87, 0.7, 1]]) S.prism(piece(k, 3, 0.6, t), lerp(P, top, a), lerp(P, top, z), 0x4a4d4f, { pat: [GLASS, 3, 3.4], lit: a ? 0.15 : 0.8, from: P });
  }
  for (let k = 0; k < 36; k++) {
    const F = S.face(at(k * 2, 0.7), at(k * 2, 0.985), at(k * 2 + 9, 0.8)), y = h(angle(k * 2)) - 6.3;
    F.beam(0, P - 3.2, F.L, y - 2.2, 4.6, -0.85, 0.85, concrete, { flood: 0.5 });
  }
  // the roof: a net of cables between the high and the low sides, in flat pieces that follow the saddle
  const r = 60, u = [Math.cos(A), Math.sin(A)], put = ([a, e]) => [c[0] + u[0] * a - u[1] * e, c[1] + u[1] * a + u[0] * e], bend = 6.5 / (r * r), M = 24;
  for (let i = 0; i < 4; i++) for (let k = 0; k < M; k++) {
    const q = [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]].slice(i ? 0 : 1).concat(i ? [] : [[0, 0]]).map(([j, m]) => [Math.cos((m / M) * 2 * Math.PI) * j * 15, Math.sin((m / M) * 2 * Math.PI) * j * 15]);
    const [a, e] = middle(q), g = [2 * bend * a, -2 * bend * e], steep = Math.hypot(...g) || 1e-9, along = q.map((p) => ((p[0] - a) * g[0] + (p[1] - e) * g[1]) / steep), low = Math.min(...along), y = P + 17.2 + bend * (a * a - e * e) + low * steep;
    S.prism(q.map(put), y - 0.6, y, 0xb9bcbd, { dir: course(put([0, 0]), put(g.map((v) => v / steep))), skew: (Math.max(...along) - low) * steep });
  }
  const F = S.around(out).filter((q) => q.n[1] < -0.5).sort((a, b2) => b2.L - a.L)[0];
  F.sign('ΣΤΑΔΙΟ ΕΙΡΗΝΗΣ ΚΑΙ ΦΙΛΙΑΣ', F.L / 2, 0.15, 3.4, 1.8, 0x3a3a38, { glow: 0.4 });
}

// ---------------------------------------------------------------- Faliro Delta
/** Stavros Niarchos Foundation Cultural Center, 2016, by Renzo Piano. The roofs go on with the slope of the park, to a terrace 30 m above the ground (building.co.uk). Over that a sheet of ferrocement, 100 m by 100 m. */
function niarchos(S, [b, cars]) {
  const e = [-0.7146, 0.6995], g = [0.6995, 0.7146], o = [-3742.4, 3849.1], at = (s, w) => [o[0] + e[0] * s + g[0] * w, o[1] + e[1] * s + g[1] * w], down = course([0, 0], [-e[0], -e[1]]);
  const top = (s) => 11.5 + (18.5 * s) / 192, box = (s0, s1, w0, w1) => [at(s0, w0), at(s1, w0), at(s1, w1), at(s0, w1)], wall = 0xdcd9d2, plants = 0x74774a;
  const body = (s0, s1, w0, w1, col, o2) => S.prism(box(s0, s1, w0, w1), 0, top(s1), col, { shape: 3, rh: top(s1) - top(s0), dir: down, ...o2 });
  S.flood = 0.35;
  body(0, 66.7, 0, 90, wall, { roof: plants });
  body(66.7, 94, 22, 50, GLASSY, { roof: 0xc9c5bb, pat: [GLASS, 2.6, 4.4], lit: 0.8 });
  S.prism(box(94, 192, -5, 95), 0, 29.4, wall, { roof: 0xc9c5bb });
  S.prism(box(93.6, 192.4, -5.4, 95.4), 29.2, 30.5, 0xefece4, { holes: [box(94.4, 191.6, -4.6, 94.6)] });
  if (cars) S.prism(cars.rings[0], 0, 9.5, 0xb9b5aa, { roof: plants, pat: [LOUVRE, 6, 0.9] });
  // glass towards the square, the canal and the sea, in the shade of white slabs
  const glazed = (a, z, y0, y1, floor = 4.6) => {
    const F = S.face(a, z, at(120, 45));
    F.box(1, F.L - 1, -0.3, 0.25, y0, y1, GLASSY, { pat: [GLASS, 2.4, floor], from: y0, lit: 0.75 });
    F.fins(1, F.L - 1, Math.round(F.L / 7.2), 0.35, 0, 0.9, y0, y1, 0xf1efe9);
    for (let y = y0 + floor; y < y1 - 1; y += floor) F.box(0.5, F.L - 0.5, 0, 1.5, y - 0.15, y + 0.15, 0xf1efe9);
  };
  const lib = S.face(at(66.7, 50.5), at(66.7, 90), at(30, 45));
  lib.box(1, lib.L - 1, -0.3, 0.25, 0.4, 16.6, GLASSY, { pat: [GLASS, 2.4, 4], lit: 0.85 });
  lib.fins(1, lib.L - 1, 6, 0.35, 0, 0.9, 0.4, 16.6, 0xf1efe9);
  glazed(at(94, 50.5), at(94, 95), 0.4, 26);
  glazed(at(100, 95), at(188, 95), 0.4, 19);
  glazed(at(192, 91), at(192, 0), 12, 27);
  const side = S.face(at(4, 90), at(64, 90), at(30, 45));
  side.box(0, side.L, -0.3, 0.2, 1.2, 9.4, GLASSY, { pat: [GLASS, 2.4, 4], lit: 0.7 });
  S.prism(box(66.7, 94, 50, 90), 0, 0.35, 0xd6d1c4);
  // the Lighthouse, a room all of glass, and the sheet over it on thin columns
  S.prism(box(108, 158, 15, 75), 29.4, 35.4, 0x32424c, { pat: [GLASS, 3, 6], lit: 0.95, roof: 0xe9e7e1 });
  const m = 143, w = 45, sheet = (r) => box(m - r, m + r, w - r, w + r);
  for (const s of range(-37, 37, 6)) for (const t of range(-37, 37, 6)) if (Math.max(Math.abs(s), Math.abs(t)) > 30) S.prism(circle(...at(m + s, w + t), 0.26, 6), 29.4, 43.6, WHITE);
  for (const [r, y] of [[36, 43.2], [43, 43.7], [48, 44.2]]) S.prism(sheet(r), y, y + 0.55, 0xf4f3ef, { flood: 0.9 });
  S.prism(sheet(50), 44.7, 45.2, 0xf7f6f2, { flood: 0.9, roof: 0x2c3646 });
  S.prism(circle(...at(m, w), 0.5, 8), 45.2, 64, WHITE), S.prism(circle(...at(m, w), 0.24, 6), 64, 84, WHITE);
}

// ---------------------------------------------------------------- ships
const HULL = [[0, 0.03], [0.03, 0.34], [0.09, 0.62], [0.19, 0.86], [0.34, 1], [0.67, 1], [0.8, 0.82], [0.9, 0.5], [0.975, 0.16], [1, 0.02]];
/** Everything on a ship is measured from the stern (u) and to starboard (v), and up from the water. */
function ship(S, stern, bow, beam, y = 0.05) {
  const F = S.face(stern, bow, [stern[0] - (bow[1] - stern[1]), stern[1] + (bow[0] - stern[0])]);
  S.y = y;
  const hull = (d = 0, from = 0, to = 1) => {
    const all = HULL.filter(([t]) => t >= from && t <= to);
    return [...all.map(([t, w]) => F.at(lerp(d, F.L - d, t), Math.max(0.05, (w * beam) / 2 - d))), ...all.slice().reverse().map(([t, w]) => F.at(lerp(d, F.L - d, t), -Math.max(0.05, (w * beam) / 2 - d)))];
  };
  const drum = (u, v, r, y0, y1, col, o, n = 14) => S.prism(circle(...F.at(u, v), r, n), y0, y1, col, o), line = (u0, v0, y0, u1, v1, y1, t, col) => bar(S, F.at(u0, v0), y0, F.at(u1, v1), y1, t, col, { flood: 0.3 });
  return { F, L: F.L, hull, drum, line };
}
const WOOD = 0xa58a66, STEEL = 0xbcbab0;
/** The battleship Averof, 1910, a museum since 1984. Funnels, masts and turrets stand where Brassey's Naval Annual of 1923 has them. */
function averof(S) {
  const { F, L, hull, drum, line } = ship(S, [-4537.2, 4596.9], [-4418.8, 4662.6], 21), at = (u) => (u / 135) * L, dark = 0x55544e;
  S.flood = 0.35;
  S.prism(hull(0.25), 0, 0.7, 0x6d3830), S.prism(hull(), 0.6, 6.2, STEEL, { roof: WOOD });
  S.prism(hull(-0.12), 5.9, 6.15, 0x9d9b92), S.prism(hull(0.1), 6.9, 6.96, dark, { holes: [hull(0.18)] });
  S.prism(hull(0, 0.8), 6.2, 7.3, STEEL, { roof: WOOD });
  const oct = (u0, u1, v, cut) => [[u0 + cut, -v], [u1 - cut, -v], [u1, -v + cut], [u1, v - cut], [u1 - cut, v], [u0 + cut, v], [u0, v - cut], [u0, -v + cut]].map(([u, w]) => F.at(at(u), w));
  S.prism(oct(39, 94, 9.4, 5), 6.2, 8.7, STEEL, { roof: WOOD, pat: [SLOTS, 5, 2.5], from: 6.2 });
  S.prism(oct(45, 89, 5.6, 2), 8.7, 10.6, 0xc6c4ba, { roof: 0x8e8b80, pat: [SLOTS, 3.2, 1.9], from: 8.7 });
  S.prism(oct(84, 93, 4.6, 1.5), 10.6, 13.3, 0xc6c4ba, { pat: [GLASS, 1.3, 2.7], from: 10.6, lit: 0.3 }), S.prism(oct(83.4, 93.6, 5.6, 1.5), 13.3, 13.6, 0xd2d0c6);
  drum(at(91), 0, 2, 8.7, 13, STEEL);
  for (const u of [60, 71.6, 83]) drum(at(u), 0, 2.3, 10.4, 12.4, STEEL), drum(at(u), 0, 1.85, 12.4, 20.6, 0xc6c4ba, {}, 18), drum(at(u), 0, 2, 19.4, 19.8, dark, {}, 18), drum(at(u), 0, 1.95, 20.6, 21.2, 0x2c2b28, {}, 18);
  // turrets: two of 9.2 inches at the ends, four of 7.5 at the sides
  const turret = (u, v, r, y, way, long) => {
    drum(at(u), v, r * 0.92, 6.2, y, STEEL), drum(at(u), v, r, y, y + r * 0.56, 0xc6c4ba, { roof: 0xb0aea4 }, 16);
    for (const w of [-0.3, 0.3]) line(at(u) + way * r * 0.8, v + w * r, y + r * 0.3, at(u) + way * (r + long), v + w * r, y + r * 0.3 + long * 0.05, r * 0.13, dark);
  };
  turret(99.5, 0, 4.1, 8.8, 1, 8), turret(33.6, 0, 4.1, 8.2, -1, 8);
  for (const v of [-7.6, 7.6]) turret(76.5, v, 3.1, 8.8, 1, 6), turret(50, v, 3.1, 8.8, -1, 6);
  // the masts: a pole behind, a tripod in front
  for (const [u, top] of [[41.5, 23], [89, 25]]) {
    drum(at(u), 0, 0.5, 8, top + 2.4, dark, {}, 8), drum(at(u), 0, 0.22, top + 2.4, 39, dark, {}, 6), drum(at(u), 0, 1.9, top, top + 0.3, dark), drum(at(u), 0, 1.7, top + 0.3, top + 2, 0xc6c4ba, { pat: [GLASS, 1, 1.7], from: top + 0.3, lit: 0 });
    line(at(u), -5.5, top + 7, at(u), 5.5, top + 7, 0.18, dark);
    for (const v of [-6.5, 6.5]) line(at(u) - 3, v, 6.4, at(u), v * 0.08, top + 4, 0.09, dark);
  }
  for (const v of [-4, 4]) line(at(84), v, 10.6, at(89), v * 0.1, 25, 0.5, dark);
  line(at(41.5), 0, 38, at(89), 0, 38, 0.07, dark), line(at(89), 0, 38, at(131), 0, 8, 0.07, dark), line(at(41.5), 0, 38, at(4), 0, 7, 0.07, dark);
  // boats on deck, flags at both ends
  for (const [u, v] of [[56, -4.6], [56, 4.6], [66, -4.6], [66, 4.6]]) S.prism(oct(u - 4, u + 4, 1.1, 0.9).map((p) => [p[0] + F.n[0] * v, p[1] + F.n[1] * v]), 10.8, 11.9, 0xe9e7df, { roof: 0x8a6a44 });
  drum(at(2), 0, 0.08, 6.2, 13, 0xe8e6de, {}, 6), F.box(at(-1.6), at(2), -0.03, 0.03, 10.6, 12.9, 0x2559a5), F.box(at(-1.6), at(2), -0.04, 0.04, 11.4, 11.7, WHITE), F.box(at(-1.6), at(2), -0.04, 0.04, 12.1, 12.4, WHITE);
  drum(at(132), 0, 0.07, 7.2, 11, 0xe8e6de, {}, 6);
}
/** The cable ship Thales of Miletus, 1909, and the one that lies beside her. */
const steamer = (stern, bow, beam, paint) => (S) => {
  const { F, L, hull, drum, line } = ship(S, stern, bow, beam);
  S.prism(hull(0.15), 0, 0.5, 0x6d3830), S.prism(hull(), 0.4, 3.4, paint, { roof: WOOD }), S.prism(hull(0, 0.8), 3.4, 4.6, paint, { roof: WOOD }), S.prism(hull(-0.08), 3.2, 3.45, WHITE);
  F.box(L * 0.3, L * 0.62, -beam * 0.3, beam * 0.3, 3.4, 5.9, 0xeceae2, { pat: [GLASS, 1.4, 2.5], from: 3.4, lit: 0.3 }), F.box(L * 0.5, L * 0.6, -beam * 0.34, beam * 0.34, 5.9, 8.2, 0xeceae2, { pat: [GLASS, 1.2, 2.3], from: 5.9, lit: 0.3 });
  drum(L * 0.42, 0, 1.1, 5.9, 11.4, 0xd9b35a), drum(L * 0.42, 0, 1.15, 10.4, 11.5, 0x2c2b28);
  for (const u of [0.24, 0.76]) drum(L * u, 0, 0.18, 3.4, 17, 0x6b5a44, {}, 6), line(L * u, 0, 16.5, L * (u < 0.5 ? 0.02 : 0.98), 0, 4.6, 0.05, 0x55544e);
};
/** Olympias, 1987: an Athenian ship with three rows of oars, out of the water under her roof. */
function trireme(S) {
  const y = S.H(-4396, 4558) + 0.2, { F, L, hull, drum, line } = ship(S, [-4381.4, 4565.6], [-4411.6, 4547.9], 5.4, y);
  S.prism(hull(0.6), 0, 1.2, 0x5a3f2a), S.prism(hull(), 1.2, 3.1, 0x8a5c36, { roof: WOOD, pat: [SLOTS, 1.1, 0.62], from: 1.2 }), S.prism(hull(-0.15), 2.9, 3.15, 0x6b4527);
  line(L - 1, 0, 0.9, L + 2.2, 0, 0.7, 0.5, 0x8d7a3c), line(1, 0, 3, -1.6, 0, 6.4, 0.4, 0x8a5c36), drum(L * 0.55, 0, 0.16, 3, 11, 0x7b5a3a, {}, 6), line(L * 0.55, -4.5, 10, L * 0.55, 4.5, 10, 0.16, 0x7b5a3a);
}
/** The submarine Proteus, S 113. */
function submarine(S) {
  const y = Math.max(0.05, S.H(-4366, 4698)), { F, L, hull, drum } = ship(S, [-4390.7, 4685.8], [-4341.4, 4711.6], 6.2, y), black = 0x2b2f31;
  S.prism(hull(0.5), 0, 0.8, 0x6d3830), S.prism(hull(), 0.7, 3.4, black), S.prism(hull(0.9), 3.4, 4.3, black), F.box(L * 0.5, L * 0.66, -0.9, 0.9, 4.3, 9, black);
  for (const [u, h] of [[0.54, 12], [0.58, 13.2], [0.61, 11.4]]) drum(L * u, 0, 0.14, 9, h, 0x4a4f52, {}, 6);
  F.box(L * 0.05, L * 0.1, -0.12, 0.12, 3, 6.4, black);
}

// ---------------------------------------------------------------- Piraeus
/** Piraeus Tower: a bare frame since 1975, finished in 2023 by PILA behind a zigzag of upright blades. 88 m, 22 storeys (designboom.com). */
function piraeusTower(S, [podium, tower, plant]) {
  const T = tower.rings[0], FROM = 15.6, TOP = 84.6, n = 20, H = (TOP - FROM) / n, blade = 0xd3d9dc;
  S.flood = 0.3;
  S.prism(podium.rings[0], 0, 12.4, 0x59626a, { pat: [GLASS, 2.6, 4.1], lit: 0.9, roof: 0x9a9a96 });
  for (const F of S.around(podium.rings[0])) if (F.L > 9) F.fins(0.4, F.L - 0.4, Math.round(F.L / 1.05), 0.14, 0, 0.55, 3.8, 12.9, 0x9aa3a9), F.box(0, F.L, 0, 0.7, 3.5, 4, 0x9aa3a9);
  S.prism(grow(T, -1.5), 12.4, FROM, 0x222a30, { pat: [GLASS, 2.4, 3.2], lit: 0.8 });
  S.prism(T, FROM, TOP, 0x2b3a45, { pat: [GLASS, 2.35, H], lit: 0.5, roof: 0xa9aba8 });
  for (let f = 0; f <= n; f++) S.prism(grow(T, f === n ? 0.75 : 0.5), FROM + f * H - 0.14, FROM + f * H + (f === n ? 0.9 : 0.14), blade);
  for (const F of S.faces(T)) for (let f = 0; f < n; f += 1) {
    const w = 2.35, k = Math.floor(F.L / w), lean = (f % 2 ? 1 : -1) * 0.55;
    for (let i = 0; i < k; i++) { const u = (F.L - k * w) / 2 + (i + 0.5) * w; F.S.prism([F.at(u - lean, 0), F.at(u - lean + 0.12, 0), F.at(u + 0.12, 0.6), F.at(u, 0.6)], FROM + f * H, FROM + (f + 1) * H, blade, { flood: 0.35 }); }
  }
  S.prism(plant.rings[0], TOP, 88, 0x8f979c, { pat: [LOUVRE, 4, 0.5] });
}
/** The Municipal Theatre, 1895, by Ioannis Lazarimos. */
function theatre(S) {
  const A = [-7738.7, 3586.6], B = [-7778.2, 3560], C = [-7758, 3530.2], D = [-7718.5, 3556.9], q = [A, B, C, D], c = middle(q), wall = 0xeae3d3, trim = 0xf6f1e6, F = S.face(D, A, c), u = F.L / 2;
  S.flood = 0.55;
  S.prism(grow(q, 0.35), 0, 2.5, 0xd8d0bf, { pat: [SLABS, 1.8, 0.62] });
  S.prism(q, 2.5, 13, wall, { pat: [NEO, 3.42, 5.2], from: 2.6, lit: 0.35 });
  S.prism(grow(q, 0.12), 7.6, 7.95, trim), S.prism(grow(q, 0.3), 12.6, 14.4, trim), S.prism(grow(q, 0.95), 14.4, 15.1, trim, { roof: 0xb9b3a5 });
  S.prism(grow(q, 0.35), 15.1, 16.4, trim, { roof: 0xb9b3a5, holes: [grow(q, -0.25)] });
  for (const E of S.faces(q)) E.fins(0.55, E.L - 0.55, Math.round(E.L / 3.42), 0.75, -0.1, 0.38, 2.5, 12.7, trim);
  // the hall rises out of the middle like a temple of its own
  const hall = F.quad(u - 11, u + 11, -44, -3.4);
  S.prism(hall, 14.6, 20, wall, { pat: [SLABS, 2.4, 1.2], roof: 0x9c968a }), S.prism(grow(hall, 0.5), 19.4, 20.4, trim);
  S.prism(grow(hall, 0.9), 20.4, 24.2, trim, { shape: 1, rh: 3.7, dir: F.along(), roof: 0x8f8a7f }), F.pediment(u - 11.9, u + 11.9, -3.6, -2.45, 20.4, 3.9, trim, wall);
  F.box(u - 6.2, u + 6.2, 0, 0.12, 2.6, 11.6, 0xe0d6c1);
  for (const w of [-3.9, 0, 3.9]) F.box(u + w - 0.95, u + w + 0.95, 0.1, 0.2, 2.6, 6.6, 0x4a3324), F.box(u + w - 0.95, u + w + 0.95, 0.1, 0.2, 7.6, 11, 0x2b3238, { pat: [GLASS, 0.95, 1.7], lit: 0.8 });
  portico(F, u - 6.6, u + 6.6, 4, { v: 3.1, r: 0.62, y0: 2.6, y1: 12, gable: 1.9, steps: 14, col: trim, inner: wall });
}

// ---------------------------------------------------------------- Hellinikon
/** The Riviera Tower, by Foster + Partners: 200 m and 50 storeys, at its full height since 2026 and still without its glass at the top. */
const RIVIERA = [[-682.4, 10297.2], [-687.3, 10299.6], [-685.9, 10302.5], [-693.7, 10306.3], [-692.1, 10309.5], [-703.2, 10314.9], [-704.9, 10311.5], [-712.5, 10315.2], [-714.9, 10310.4], [-722.3, 10314], [-724.4, 10309.7], [-727.9, 10311.4], [-732.2, 10302.7], [-729.4, 10301.3], [-733.5, 10293], [-736.4, 10294.4], [-742.3, 10282.2],
  [-739.7, 10280.9], [-741.6, 10277.1], [-733, 10272.9], [-735.3, 10268.1], [-727.3, 10264.2], [-729.4, 10259.9], [-718.5, 10254.6], [-716.7, 10258.1], [-709.9, 10254.8], [-708.2, 10258.3], [-702.8, 10255.7], [-700.6, 10260.2], [-696.5, 10258.2], [-690.8, 10269.8], [-694.4, 10271.5], [-690.1, 10280.2], [-687.1, 10278.7], [-681.2, 10290.6], [-684.8, 10292.3]];
function riviera(S, [{ rings: [R] }]) {
  const H = 3.86, FROM = 9, c = middle(R), inner = rays(R, c, 24).map((p) => mix(c, p, 0.8)), pale = 0xd9d5cb, open = new Set([11, 23, 35]);
  S.flood = 0.2;
  S.prism(inner, 0, 199, 0x3a4750, { pat: [GLASS, 2.6, H], from: FROM, lit: 0.12, roof: 0xb4b1a8 });
  S.prism(grow(R, -0.4), 0, FROM - 1, 0x46535b, { pat: [GLASS, 2.6, 4], lit: 0.4, roof: pale });
  for (let f = 0; f < 49; f++) if (!open.has(f)) S.prism(R, FROM + f * H - 0.25, FROM + f * H + 0.35, pale, { roof: 0xc4c0b5 });
  for (const p of rays(R, c, 12)) S.prism(circle(...mix(c, p, 0.93), 0.75, 6), 0, FROM + 48 * H, 0xc9c5ba);
  S.prism(grow(R, -1.5), 196.6, 200, pale);
}

/** Name, the outlines it takes the place of (or one of its own, for what the map does not count among the houses), recipe, and from how far one sees it: 9999 is from everywhere. */
export const SEASIDE = [
  ['Στάδιο Καραϊσκάκη', ['r1404718'], karaiskakis, 2600],
  ['Στάδιο Ειρήνης και Φιλίας', ['r3596004', 'w268204000'], friendship, 2600],
  ['Κέντρο Πολιτισμού Ίδρυμα Σταύρος Νιάρχος', ['w376880079', 'w448157449'], niarchos, 3000],
  ['Θωρηκτό Αβέρωφ', [[-4537.2, 4596.9], [-4486.5, 4612.2], [-4418.8, 4662.6], [-4495.8, 4629.9]], averof, 2200],
  ['Θαλής ο Μιλήσιος', [[-4427, 4602.6], [-4406, 4606.9], [-4384.6, 4622], [-4406.4, 4619.3]], steamer([-4427, 4603.6], [-4384.6, 4622.6], 10.4, 0xe4e2da), 900],
  ['Μουσειακό πλοίο', [[-4441, 4613.2], [-4410, 4624.2], [-4392, 4640.3], [-4418.5, 4630.6]], steamer([-4441, 4614], [-4392, 4640.3], 8.6, 0x3c4a56), 900],
  ['Τριήρης Ολυμπιάς', [[-4381.4, 4565.6], [-4391.4, 4556.2], [-4411.6, 4547.9], [-4405.4, 4555.6]], trireme, 400],
  ['Υποβρύχιο Πρωτεύς', [[-4390.7, 4685.8], [-4372.2, 4691.8], [-4341.4, 4711.6], [-4361.3, 4704.6]], submarine, 700],
  ['Πύργος Πειραιά', ['w204025377', 'w204025388', 'w944398654'], piraeusTower, 9999],
  ['Δημοτικό Θέατρο Πειραιά', ['w155056290'], theatre, 1200],
  ['Riviera Tower', RIVIERA, riviera, 9999],
];
