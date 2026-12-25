// The old airport of Athens, and what is being built on it: the shapes of tools/more.mjs that stand between Άλιμος and Γλυφάδα. As it was in December 2026: the tower with the casino has
// 18 of its 42 storeys, the houses of Little Athens are half done, the shopping centre is foundations, and the 747 waits beside the old terminal. Which plot has which house is a guess.
import { GLASS, GLASSY, LOUVRE, OFFICE, ROUGH, SLABS, SLOTS, circle, grow, range, rect } from './site.mjs';

const RAW = 0xb9b3a7, RAW2 = 0xa8a296, FAIR = 0xe9e5da, STEEL = 0x8f9496, RUST = 0x7d4a33, BRICK = 0xb0654a, LAMP = 0xff2a1c, GREEN = 0x5d6b3c;
const NET = [0x3f6f9a, 0x4f7f5c, 0xd9d6cc]; // what hangs on scaffolds
const lerp = (a, b, t) => a + (b - a) * t, mid = (r) => [0, 1].map((k) => r.reduce((s, p) => s + p[k], 0) / r.length);
/** A place and which way it looks (0: east, a quarter turn more: south), to measure from: u ahead, v to the right. */
const at = ([x, z], h) => (u, v = 0) => [x + u * Math.cos(h) - v * Math.sin(h), z + u * Math.sin(h) + v * Math.cos(h)];
const box = (P, u0, u1, v0, v1) => [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)];

/** A straight bar in the air from a to b, each [x, y, z]: three sides are enough for something so thin. */
function bar(S, a, b, t, col, o) {
  const d = b.map((v, k) => v - a[k]), l = Math.hypot(...d), up = Math.abs(d[1]) > 0.9 * l ? [1, 0, 0] : [0, 1, 0], cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const r = cross(d, up), rl = Math.hypot(...r), R = r.map((v) => v / rl), W = cross(R, d.map((v) => v / l)), ring = (p) => [0, 1, 2].map((k) => { const w = (k / 3) * 2 * Math.PI, c = Math.cos(w) * t * 0.6, s = Math.sin(w) * t * 0.6; return p.map((v, e) => v + W[e] * c + R[e] * s); });
  S.skin([ring(a), ring(b)], col, o);
}
/** A shade darker. */
const dim = (c) => [16, 8, 0].reduce((t, k) => t + (Math.round(((c >> k) & 255) * 0.8) << k), 0);
/** A tower crane, `high` metres to its jib, which is so long and points towards h. It stays whole however far away: its bars would be the first to go (lean.js). */
export function crane(S, p, high, long, h, col) {
  const P = at(p, h), o = { whole: true, flood: 0.03 }, M = 0.85, up = (u, v, y) => { const [x, z] = P(u, v); return [x, y, z]; }, B = (a, b, t, c = col) => bar(S, up(...a), up(...b), t, c, o), C = [[-M, -M], [M, -M], [M, M], [-M, M]];
  S.prism(box(P, -2.6, 2.6, -2.6, 2.6), 0, 0.9, RAW, { flood: 0.03 }), S.block(box(P, -2.7, 2.7, -2.7, 2.7));
  for (const [u, v] of C) B([u, v, 0.8], [u, v, high], 0.28);
  B([0.2, 0.2, 0.8], [0.2, 0.2, high], 0.85, dim(col)); // the ladder in its cage, and what is left of the mast from half a kilometre
  for (let y = 1, k = 0; y < high - 3; y += 5.4, k++) C.forEach((c, n) => { const e = C[(n + 1) % 4], [from, to] = k % 2 ? [c, e] : [e, c]; B([...from, y], [...to, Math.min(high, y + 5.4)], 0.13); });
  S.prism(box(P, -1.2, 1.2, -1.2, 1.2), high, high + 1.1, STEEL, o), S.prism(box(P, 0.2, 2, 1.2, 2.7), high - 0.6, high + 1.6, 0xf0eee6, { ...o, pat: [GLASS, 1.4, 2.2], lit: 0 });
  const J = high + 1.2, top = high + 8.5, n = Math.round(long / 4.4);
  for (const v of [-0.6, 0.6]) B([-15, v, J], [long, v, J], 0.24), B([0, v, J], [0, 0, top], 0.36);
  B([1.5, 0, J + 1.3], [long - 1, 0, J + 1.3], 0.26);
  S.skin([-15, long].map((u) => [[-0.16, J - 0.05], [0.16, J - 0.05], [0.16, J + 0.85], [-0.16, J + 0.85]].map(([v, y]) => up(u, v, y))), dim(col), o);
  for (let k = 0; k < n; k++) for (const v of [-0.6, 0.6]) { const u = 1.5 + ((long - 2.5) * k) / n, w = u + (long - 2.5) / n; k % 2 ? B([u, v, J], [w, 0, J + 1.3], 0.1) : B([u, 0, J + 1.3], [w, v, J], 0.1); }
  for (const u of [long * 0.38, long * 0.78]) B([0, 0, top], [u, 0, J + 1.3], 0.09, 0x3a3d40);
  B([0, 0, top], [-13, 0, J], 0.1, 0x3a3d40);
  S.prism(box(P, -15.4, -11.6, -1, 1), J - 2.6, J + 0.2, RAW2, o);
  const hook = long * 0.62, low = high * 0.45;
  S.prism(box(P, hook - 0.8, hook + 0.8, -0.7, 0.7), J - 0.45, J - 0.1, 0x3a3d40, o), B([hook, 0, J - 0.4], [hook, 0, low], 0.07, 0x2a2c2e), S.prism(box(P, hook - 0.3, hook + 0.3, -0.2, 0.2), low - 0.8, low, 0xd9a21e, o);
  for (const [u, y] of [[0, top], [long - 0.5, J + 0.2], [-15, J + 0.3]]) S.prism(box(P, u - 0.3, u + 0.3, -0.3, 0.3), y, y + 0.55, LAMP, { whole: true, flood: 1 });
}
export const YELLOW = 0xe0a81c, REDDISH = 0xc23c26, PALE = 0xe6e3da;
/** [place, height, length of the jib, which way it points, colour] */
const CRANES = [
  [[-968, 9022], 104, 58, 0.5, YELLOW], [[-866, 9068], 92, 52, 2.7, YELLOW], // the casino
  [[-742, 8704], 66, 50, 3.5, REDDISH], [[-905, 8226], 38, 45, 0.9, YELLOW], [[-786, 8216], 34, 42, 2.2, PALE], [[-676, 8290], 42, 46, 4, YELLOW], [[-918, 8672], 40, 46, 5.2, REDDISH], [[-1002, 8886], 34, 44, 1.2, PALE],
  [[862, 8646], 48, 60, 0.4, YELLOW], [[928, 8790], 54, 60, 3.9, REDDISH], [[812, 8806], 44, 50, 5.4, YELLOW], // the shopping centre
  [[-560, 10410], 40, 48, 4.4, YELLOW], [[-470, 10760], 36, 44, 2.6, PALE], // by the sea
];
const cranes = (from, to) => (S) => { for (const [p, ...c] of CRANES.slice(from, to)) S.settle([p]), crane(S, p, ...c); };

// ---------------------------------------------------------------- what is being built
/** One storey after another as they stand before anybody closes them: floors on columns, the lift shaft, and on top the iron for the next.
    done: how many from below have their windows, net: how many over those are behind a scaffold. */
function frame(S, ring, floors, H, { done = 0, net = 0, from = 0, deck = 0.42, bay = 7, brick = 0, tint = 0, slab = RAW, balcony = 0 } = {}) {
  const c = mid(ring), inner = grow(ring, -1.6), top = from + floors * H, walls = S.around(ring), F = walls.reduce((a, b) => (b.L > a.L ? b : a));
  for (let f = 1; f <= floors; f++) S.prism(f <= done && balcony ? grow(ring, balcony) : ring, from + f * H - deck, from + f * H + (f <= done && balcony ? 0.12 : 0), f <= done ? FAIR : f % 2 ? slab : RAW2, { roof: f === floors ? 0xc2bcaf : undefined });
  if (done) S.prism(grow(ring, -0.9), from, from + done * H - deck, GLASSY, { pat: [GLASS, 2.1, H], from, lit: 0.06 });
  if (done && balcony) for (let f = 1; f < done; f++) S.prism(grow(ring, balcony - 0.08), from + f * H + 0.12, from + f * H + 1.05, 0xb9c4c6, { holes: [grow(ring, balcony - 0.16)] }); // glass in front of the balconies
  if (floors > done) {
    for (const E of S.around(inner)) for (let k = 0, n = Math.max(1, Math.round(E.L / bay)); k < n && E.L > 2.2; k++) E.box((E.L * k) / n - 0.26, (E.L * k) / n + 0.26, -0.26, 0.26, from + done * H, top + (k % 2 ? 0 : 0.9), k % 2 ? RAW2 : RAW);
    const Q = F.quad(F.L / 2 - 3.2, F.L / 2 + 3.2, -9.5, -4);
    S.prism(Q, from, top + H * 0.9, RAW);
    const [x, z] = mid(Q); // iron for the next storey; and the whole house stays whole from afar, or its thin floors would be gone
    for (const u of [-1.5, 1.5]) bar(S, [x + u, top + H * 0.8, z], [x + u, top + H * 0.9 + 1.4, z], 0.12, RUST, { whole: true });
  }
  if (brick) for (let f = done; f < Math.min(floors, done + brick); f++) for (const [k, E] of walls.entries()) if (E.L > 5 && (k + f) % 3) E.box(E.L * 0.12, E.L * 0.8, -1.3, -1.1, from + f * H, from + (f + 1) * H - deck, BRICK, { pat: [ROUGH, 0.34, 0.2] });
  if (net) for (const [k, E] of walls.entries()) if (E.L > 5 && k % 4 !== 3) {
    const y0 = from + done * H, y1 = Math.min(top + 1, y0 + net * H);
    E.box(0, E.L, 1.25, 1.31, y0 + 0.4, y1, NET[tint % NET.length], { pat: [SLABS, 2.4, 2] });
    E.fins(0, E.L, Math.max(1, Math.round(E.L / 4.8)), 0.09, 1.31, 1.4, y0 ? y0 : 0, y1 + 0.6, STEEL);
  }
  return { c, top };
}
/** The house is there: white floors, dark glass, green on top. */
function finished(S, ring, floors, H, green = true) {
  frame(S, ring, floors, H, { done: floors, balcony: 1.5 });
  const top = floors * H, roof = grow(ring, -3.4);
  S.prism(roof, top, top + 2.7, GLASSY, { pat: [GLASS, 2.1, 2.7], lit: 0.05 }), S.prism(grow(ring, -2.4), top + 2.7, top + 2.95, FAIR);
  if (green) S.prism(grow(ring, 0.9), top + 0.1, top + 0.85, GREEN, { holes: [grow(ring, -0.2)] });
}
/** All that stops a cab at a building site: the outline. */
const shut = (S, ring) => S.block(rect(ring));

/** The tower with the casino: a skeleton of 18 storeys that is going to be a hotel of 42, on wide halls. */
function casino(S, [{ rings: [R] }]) {
  const H = 4.2, c = mid(R), FROM = 11.5, q = rect(R), P = at(c, Math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0])), low = box(P, -66, 52, -44, 38);
  S.flood = 0.05;
  // the halls of the casino and the congress round its foot
  S.prism(low, 0, 5, 0x5a5650, { pat: [SLABS, 8, 5] }), S.prism(grow(low, 0.8), 5, 5.5, RAW), S.prism(grow(low, 0.8), 10.6, 11.2, FAIR, { roof: 0xb7b1a5 });
  for (const E of S.faces(low)) E.fins(0.4, E.L - 0.4, Math.round(E.L / 8.5), 0.6, -0.6, 0.1, 0, 10.6, RAW);
  S.prism(grow(low, -7), 5.5, 10.6, GLASSY, { pat: [GLASS, 2.4, 5], lit: 0.12 });
  S.block(low);
  const { top } = frame(S, R, 18, H, { done: 5, net: 4, from: FROM, bay: 8.5, brick: 0 });
  // both lifts of the works, and the shafts, which are always some storeys ahead
  for (const [u, v] of [[-24, 0], [14, -4]]) S.prism(box(P, u, u + 9, v - 5, v + 5), top, top + 9.5, RAW), S.prism(box(P, u - 0.6, u + 9.6, v - 5.6, v + 5.6), top + 7.5, top + 8.6, 0xb98a3c);
  for (const u of [-34, 26]) S.prism(box(P, u, u + 1.6, -30, -28.4), 0, top + 3, YELLOW, { pat: [SLABS, 1.6, 1.5] });
  // the shuttering of the next floor
  for (const E of S.around(R)) if (E.L > 4) E.box(0, E.L, 0.1, 0.22, top - 1.2, top + 1.3, 0xc58d2f);
}

const turned = (p, h, long, wide) => box(at(p, h), -long / 2, long / 2, -wide / 2, wide / 2);
/** Nine round houses towards Άλιμος. */
const ROUND = [[-962, 8262, 0], [-916, 8240, 3], [-868, 8214, 2], [-820, 8192, 1], [-772, 8170, 0], [-722, 8146, 1], [-938, 8316, 1], [-888, 8292, 0], [-838, 8268, 2]];
function rounds(S) {
  S.flood = 0.04;
  for (const [k, [x, z, stage]] of ROUND.entries()) {
    const ring = circle(x, z, 14.5, 16), floors = k % 2 ? 5 : 4;
    S.settle(ring), S.block(circle(x, z, 16, 8));
    stage === 3 ? finished(S, circle(x, z, 13.4, 16), floors, 3.4) : frame(S, ring, stage ? floors : 2 + (k % 2), 3.4, { done: stage === 2 ? 2 : 0, net: stage === 2 ? 3 : 0, brick: stage === 1 ? 2 : 0, tint: k, bay: 9 });
  }
}
/** [x, z, which way, long, wide, storeys, stage] */
const BLOCKS = [
  [-742, 8246, 0.46, 32, 18, 6, 3], [-690, 8222, 0.46, 32, 18, 6, 2], [-636, 8196, 0.46, 32, 18, 6, 1], [-762, 8302, 0.46, 32, 18, 6, 2], [-708, 8276, 0.46, 32, 18, 6, 1], [-650, 8250, 0.46, 32, 18, 5, 0], [-600, 8222, 0.46, 32, 18, 6, 2],
  [-722, 8398, 0.3, 30, 28, 5, 1], [-676, 8412, 0.3, 30, 28, 5, 2], [-734, 8446, 0.3, 30, 28, 5, 3], [-688, 8460, 0.3, 30, 28, 4, 0],
  [-884, 8640, 0.9, 66, 15, 5, 2], [-858, 8712, 1.15, 66, 15, 5, 1], [-838, 8786, 1.35, 60, 15, 4, 0],
];
const YARDS = [[-1128, 8876, 1], [-1088, 8860, 2], [-1048, 8844, 0], [-1116, 8920, 0], [-1076, 8904, 3], [-1036, 8888, 1], [-1102, 8964, 2], [-1062, 8948, 1], [-1022, 8932, 0], [-1084, 9008, 0], [-1044, 8992, 1]].map(([x, z, stage]) => [x, z, -0.38, 25, 21, 4, stage]);
const blocks = (list) => (S) => {
  S.flood = 0.04;
  for (const [k, [x, z, h, long, wide, floors, stage]] of list.entries()) {
    const ring = turned([x, z], h, long, wide);
    S.settle(ring), S.block(grow(ring, 1.5));
    stage === 3 ? finished(S, grow(ring, -1.2), floors, 3.3) : frame(S, ring, stage ? floors : 2, 3.3, { done: stage === 2 ? Math.ceil(floors / 2) : 0, net: stage === 2 ? 3 : 0, brick: stage === 1 ? 3 : 0, tint: k, balcony: 0 });
  }
};
/** Twelve storeys in a bow beside the park. */
function bow(S) {
  const C = [-640, 8800], n = 9, arc = (r) => range(2.55, 3.75, n).map((w) => [C[0] + r * Math.cos(w), C[1] + r * Math.sin(w)]), ring = [...arc(82), ...arc(64).reverse()];
  S.flood = 0.05, S.settle(ring), S.block([...range(2.55, 3.75, 5).map((w) => [C[0] + 84 * Math.cos(w), C[1] + 84 * Math.sin(w)]), ...range(3.75, 2.55, 5).map((w) => [C[0] + 62 * Math.cos(w), C[1] + 62 * Math.sin(w)])]);
  frame(S, ring, 12, 3.7, { done: 4, net: 4, bay: 8, tint: 2 });
}
/** The shopping centre: columns, two floors where there will be three, and walls against the earth. */
function mall(S) {
  const P = at([892, 8720], 1.5), H = 6.4;
  S.flood = 0.05, S.settle(box(P, -90, 90, -58, 58), 0.6), S.block(box(P, -92, 92, -60, 60));
  for (const [u0, u1, v0, v1, floors] of [[-90, -14, -58, 58, 2], [-8, 52, -58, 10, 1], [58, 90, -58, 58, 1]]) {
    for (let f = 1; f <= floors; f++) S.prism(box(P, u0, u1, v0, v1), f * H - 0.6, f * H, f % 2 ? RAW : RAW2, { roof: 0xc6c0b3 });
    for (let u = u0 + 3; u < u1; u += 11.7) for (let v = v0 + 3; v < v1; v += 11) if (u < u0 + 5 || u > u1 - 12 || v < v0 + 5 || v > v1 - 10) S.prism(box(P, u - 0.5, u + 0.5, v - 0.5, v + 0.5), 0, floors * H + ((u + v) % 3 > 1 ? 3 : 1.3), RAW);
  }
  for (const [u, v] of [[-52, -20], [-40, 30], [20, -30], [74, 6]]) S.prism(box(P, u - 5, u + 5, v - 4, v + 4), 0, 19, RAW2), S.prism(box(P, u - 5.3, u + 5.3, v - 4.3, v + 4.3), 14.5, 17, 0xc58d2f);
  for (let u = -4; u < 52; u += 8) for (let v = 16; v < 56; v += 9) S.prism(box(P, u - 0.45, u + 0.45, v - 0.45, v + 0.45), 0, 2.6 + (Math.abs(u * 7 + v) % 5), (u + v) % 3 ? RAW : RUST); // only columns yet, and iron
}
/** Houses among gardens at the sea, nearly done. [x, z, which way, long, wide, storeys, stage] */
const COVE = [[-606, 10470, 1.1, 30, 17, 3, 3], [-590, 10520, 1.1, 30, 17, 3, 3], [-566, 10566, 1.1, 30, 17, 3, 2], [-528, 10640, 1.1, 34, 18, 4, 3], [-504, 10692, 1.1, 34, 18, 4, 2]];

// ---------------------------------------------------------------- the airport
/** An airliner that will not fly again. b: how it is built, all in metres: from its nose (s), across (v) and from the ground (y). */
function airliner(S, p, h, b) {
  const P = at(p, h), N = 16, up = (s, v, y) => { const [x, z] = P(-s, v); return [x, y, z]; };
  const round = (s, y, r, n = N, wide = 1) => Array.from({ length: n }, (_, k) => { const w = (k / n) * 2 * Math.PI; return up(s, Math.sin(w) * r * wide, y + Math.cos(w) * r); });
  const WHITE = 0xf3f1ea, BLUE = 0x1f4f9c, METAL = 0xb4b8b9, DARK = 0x23282c, SUN = 0xf0b02c, both = (l) => Array.from({ length: N }, (_, k) => l[k < N / 2 ? k : N - 1 - k]), o = { smooth: true, flood: 0.35 };
  S.skin(b.body.map(([s, y, r]) => round(s, y, r)), both([WHITE, WHITE, WHITE, WHITE, BLUE, METAL, METAL, METAL]), { ...o, windows: [3, N - 4], pat: [OFFICE, 0.75], lit: 0.2 });
  if (b.hump) S.skin(b.hump.map(([s, y, r]) => round(s, y, r)), both([WHITE, WHITE, WHITE, WHITE, WHITE, WHITE, WHITE, WHITE]), o);
  S.skin(b.cockpit.map(([s, y, r]) => round(s, y, r)), both([WHITE, WHITE, DARK, DARK, WHITE, WHITE, WHITE, WHITE]), { ...o, flood: 0.1 });
  const wing = (rows, col, thick = 0.12) => { for (const side of [-1, 1]) S.skin(rows.map(([v, s0, s1, y]) => { const c = s1 - s0, t = c * thick; return [[0, 0], [0.28, 0.5], [0.65, 0.35], [1, 0], [0.65, -0.3], [0.28, -0.42]].map(([a, e]) => up(s0 + c * a, side * v, y + e * t)); }), col, { flood: 0.3 }); };
  wing(b.wings, METAL), wing(b.stab, METAL, 0.09);
  const F = b.fin, sheet = (rows, col, e = 0) => S.skin(rows.map(([y, s0, s1, t]) => [[s0 - e, 0], [lerp(s0, s1, 0.35), t + e], [s1 + e, 0], [lerp(s0, s1, 0.35), -t - e]].map(([s, v]) => up(s, v, y))), col, { flood: 0.5 });
  sheet(F, BLUE), sheet([0.86, 1].map((t) => F[0].map((v, k) => lerp(v, F[1][k], t))), WHITE, 0.02);
  const [sy, ss, sr] = b.sun;
  S.skin([-1, 1].map((v) => Array.from({ length: 14 }, (_, k) => up(ss + sr * Math.cos((k / 14) * 6.2832), v * 0.62, sy + sr * Math.sin((k / 14) * 6.2832)))), SUN, { flood: 0.6 });
  for (const [s, v, y, r, long] of b.engines) for (const side of v ? [-1, 1] : [1]) {
    const E = [[0, r * 0.92], [long * 0.12, r], [long * 0.55, r * 0.94], [long, r * 0.5]];
    S.skin(E.map(([e, q]) => round(s + e, y, q, 12).map(([X, Y, Z]) => { const [dx, dz] = P(0, side * v); return [X + dx - p[0], Y, Z + dz - p[1]]; })), WHITE, o);
    S.skin([[-0.03, r * 0.78], [0.02, r * 0.78]].map(([e, q]) => round(s + e, y, q, 12).map(([X, Y, Z]) => { const [dx, dz] = P(0, side * v); return [X + dx - p[0], Y, Z + dz - p[1]]; })), DARK, { flood: 0 });
    if (v && !b.tail) S.skin([[s + long * 0.3, s + long * 1.1, y + r * 0.8], [s + long * 0.6, s + long * 1.5, y + r * 1.9]].map(([a, c, e]) => [[a, -0.18], [c, -0.18], [c, 0.18], [a, 0.18]].map(([q, w]) => up(q, side * v + w, e))), METAL);
  }
  for (const [s, v, r, wide] of b.gear) for (const side of v ? [-1, 1] : [1]) {
    const [c] = [[s, side * v]];
    S.prism(box(P, -c[0] - 0.22, -c[0] + 0.22, c[1] - 0.22, c[1] + 0.22), r, b.belly + 0.6, METAL);
    for (const w of [-1, 1]) S.skin([0.18, 0.18 + wide].map((e) => Array.from({ length: 10 }, (_, k) => up(c[0] + r * Math.cos((k / 10) * 6.2832), c[1] + w * e, r + r * Math.sin((k / 10) * 6.2832)))), 0x1d1e1f, { flood: 0.05 });
  }
  for (const side of [-1, 1]) {
    const a = P(-b.name[0], side * (b.name[2] + 0.02)), e = P(-b.name[0] - 1, side * (b.name[2] + 0.02)), F2 = S.face(side > 0 ? e : a, side > 0 ? a : e, P(-b.name[0], 0));
    F2.sign('ΕΛΛΗΝΙΚΑΙ ΑΕΡΟΓΡΑΜΜΑΙ', F2.L / 2, 0, b.name[1], b.name[3], BLUE, { serif: true });
  }
  const [s0, s1, w] = b.shut;
  S.block(box(P, -s1, -s0, -w, w));
}
const JUMBO = {
  body: [[0, 4.9, 0.06], [0.7, 4.95, 0.95], [2, 5.05, 1.75], [4.2, 5.25, 2.5], [7.5, 5.45, 3.0], [11.5, 5.55, 3.25], [24, 5.55, 3.25], [36, 5.55, 3.25], [46, 5.55, 3.25], [53, 5.85, 2.95], [60, 6.5, 2.2], [66, 7.2, 1.25], [70.2, 7.7, 0.35]],
  hump: [[2.6, 7.2, 0.3], [4, 7.7, 1.1], [6, 8.05, 1.7], [9, 8.2, 1.9], [20, 8.2, 1.9], [25, 7.7, 1.6], [30, 7, 1.2]], cockpit: [[4.3, 7.8, 1.27], [5.7, 8.03, 1.68]],
  wings: [[2.6, 19.5, 34.5, 4], [11.5, 26.5, 35.5, 5], [29.8, 42.5, 46.5, 7.4]], stab: [[1, 57.5, 66.5, 7.4], [11, 66, 69.5, 8.6]], fin: [[8, 54, 66.5, 0.55], [19.3, 65.5, 70.5, 0.2]], sun: [14.4, 63.6, 1.9],
  engines: [[22.5, 11.8, 2.5, 1.3, 5.6], [31.5, 21, 3.5, 1.3, 5.6]], gear: [[7.6, 0, 0.62, 0.45], [31.5, 5.4, 0.66, 0.5], [35, 1.9, 0.66, 0.5]], belly: 2.6, name: [21, 7.55, 2.62, 0.95], shut: [-0.5, 68, 3.4],
};
const TRIJET = { // three engines at its tail
  body: [[0, 3.1, 0.05], [0.8, 3.15, 0.8], [2.4, 3.3, 1.45], [5, 3.45, 1.88], [14, 3.45, 1.88], [28, 3.45, 1.88], [34, 3.6, 1.75], [40, 4.2, 1.1], [44, 4.7, 0.5]], cockpit: [[1.9, 3.42, 1.4], [3, 3.5, 1.68]],
  wings: [[1.5, 15.5, 25, 2.5], [6, 19, 25.6, 2.75], [16.5, 27, 29.6, 3.5]], stab: [[0.2, 41.8, 46, 9.9], [5.4, 45, 47.4, 9.7]], fin: [[4.9, 33.5, 43, 0.5], [10, 41.5, 46.6, 0.25]], sun: [7.6, 41, 1.05],
  engines: [[32.5, 2.75, 4.2, 0.75, 6], [33, 0, 5.9, 0.8, 5]], gear: [[4.6, 0, 0.4, 0.3], [23.5, 2.8, 0.6, 0.4]], belly: 1.9, name: [14.5, 4.6, 1.52, 0.6], shut: [-0.4, 44, 2.1], tail: true,
};
/** The old terminal of the airport, 1969: a gallery of white concrete that hangs out over the apron, and behind it halls. */
function terminal(S, all) {
  S.flood = 0.2;
  for (const [k, b] of all.entries()) {
    const R = b.rings[0], A = b.area, q = rect(R);
    if (k === 0 || A > 6000) { // sheds behind it
      S.prism(R, 0, k ? 11.5 : 9, 0xc9c3b4, { pat: [SLABS, 6, 2.2], roof: 0xa49e92 }), S.prism(grow(R, 0.25), k ? 11 : 8.6, k ? 12 : 9.5, 0xdcd7ca, { roof: 0xa49e92 });
      for (const E of S.around(R)) if (E.L > 24) E.box(3, E.L - 3, 0, 0.14, k ? 7.4 : 5.4, k ? 9.6 : 7.6, GLASSY, { pat: [GLASS, 2.4, 2.2], lit: 0.05 });
      continue;
    }
    const hall = A > 2500, top = hall ? 12.6 : 9.4;
    S.prism(grow(R, -1.8), 0, 4.4, 0x6a6a64, { pat: [OFFICE, 3.2, 4.4], lit: 0.04 });
    S.prism(R, 4.2, 5.3, 0xe4dfd2), S.prism(grow(R, -0.5), 5.3, top - 1.2, 0x2a3239, { pat: [GLASS, 1.7, 3.4], lit: 0.06 }), S.prism(grow(R, 0.7), top - 1.4, top, 0xece8dc, { roof: 0xaaa498 });
    for (const E of S.around(R)) if (E.L > 6) E.fins(0.5, E.L - 0.5, Math.round(E.L / 3.4), 0.34, -0.6, 0.35, 5.3, top - 1.2, 0xe9e4d8), E.fins(1.2, E.L - 1.2, Math.max(1, Math.round(E.L / 10.2)), 0.7, -1.4, -0.5, 0, 4.3, 0xd8d3c6);
    if (hall) S.prism(grow(q, -9), top, top + 3, 0xe4dfd2, { pat: [LOUVRE, 2, 0.6], roof: 0xa49e92 });
  }
  const R = all[1].rings[0], F = S.around(R).filter((E) => E.n[0] < -0.4).reduce((a, b) => (b.L > a.L ? b : a));
  F.sign('ΑΘΗΝΑΙ', F.L * 0.36, 0.9, 12.7, 2.3, 0x1f4f9c, { glow: 0.4 }), F.sign('ATHENS', F.L * 0.7, 0.9, 12.7, 2.3, 0x1f4f9c, { glow: 0.4 });
}
/** Where the planes were told what to do. */
function control(S, [tower, offices]) {
  const [x, z] = mid(tower.rings[0]), o = offices.rings[0], W = 0xe2dccd;
  S.flood = 0.25;
  S.prism(o, 0, 10.5, W, { pat: [OFFICE, 3, 3.5], lit: 0.2, roof: 0xa9a397 }), S.prism(grow(o, 0.4), 10.2, 11.2, 0xf0ece1, { roof: 0xa9a397 });
  S.prism(circle(x, z, 3.5, 8), 0, 27, W, { pat: [SLOTS, 2.7, 4], lit: 0.1 });
  S.prism(circle(x, z, 5.4, 8), 26.4, 27.6, 0xf0ece1), S.prism(circle(x, z, 3.9, 8), 27.6, 28.6, 0x9b9b95), S.prism(circle(x, z, 4.4, 8), 28.6, 31.6, 0x2c3b42, { pat: [GLASS, 1.8, 3], lit: 0.2 }), S.prism(circle(x, z, 5, 8), 31.6, 32.4, 0xf0ece1, { roof: 0xa9a397 });
  S.prism(circle(x, z, 0.12, 4), 32.4, 39, STEEL), S.prism(circle(x + 1.6, z, 0.08, 4), 32.4, 36, STEEL), S.prism(circle(x, z, 0.3, 4), 39, 39.6, LAMP, { flood: 1 });
}
/** Sheds for aeroplanes, under round roofs; one of them is now where flats are sold. */
function hangars(S, all) {
  S.flood = 0.3;
  for (const [k, b] of all.entries()) {
    const q = rect(b.rings[0]), h = [12, 10.5, 12.5][k], rise = 3.6, F = S.faces(q)[1], G2 = S.faces(q)[3], dir = (F.along() + 360) % 360, wall = [0xd7d1c2, 0xc9c6bd, 0xf0ede4][k];
    S.settle(q, 0.5), S.block(grow(q, 0.3));
    S.prism(q, 0, h + rise, wall, { shape: 4, rh: rise, dir, pat: [SLABS, 1.1, 40], roof: k === 2 ? 0xe9e6dd : 0x9aa0a0 });
    for (const E of [F, G2]) E.box(E.L * 0.1, E.L * 0.9, 0, 0.16, 0, h * 0.74, k === 2 ? GLASSY : 0x7d878a, k === 2 ? { pat: [GLASS, 3, 3], lit: 0.7 } : { pat: [SLABS, 4.6, 20] }), E.box(E.L * 0.08, E.L * 0.92, 0, 0.35, h * 0.74, h * 0.74 + 0.5, 0x5d6466);
    for (const E of [S.faces(q)[0], S.faces(q)[2]]) E.fins(0.4, E.L - 0.4, Math.round(E.L / 7), 0.5, 0, 0.55, 0, h - 0.4, wall), E.box(1, E.L - 1, 0, 0.1, h * 0.62, h * 0.85, GLASSY, { pat: [GLASS, 1.5, 1.4], lit: k === 2 ? 0.6 : 0 });
  }
}

// ---------------------------------------------------------------- where people run
/** Masts with floodlights round the pitches, a stand, and the low white houses of the sports ground. */
const LIGHTS = [[-520, 8790], [-436, 8790], [-354, 8790], [-268, 8790], [-520, 8910], [-436, 8910], [-354, 8910], [-268, 8910], [-440, 8296], [-352, 8310], [-466, 8440], [-376, 8456], [-250, 8614], [-262, 8736], [-166, 8612], [-166, 8736]];
function floodlights(S) {
  for (const p of LIGHTS) {
    const P = at(p, 0);
    S.settle([p]), S.block(box(P, -0.5, 0.5, -0.5, 0.5));
    S.prism(circle(...p, 0.34, 6), 0, 11, 0xc9cccb), S.prism(circle(...p, 0.22, 6), 11, 22, 0xc9cccb), S.prism(box(P, -1.9, 1.9, -0.25, 0.25), 20.4, 22.6, 0x5c6366, { flood: 0.2 });
    for (const v of [-0.3, 0.3]) S.prism(box(P, -1.8, 1.8, Math.min(v, v * 1.2), Math.max(v, v * 1.2)), 20.5, 22.5, 0xf4f2e6, { pat: [SLABS, 0.9, 1], flood: 1 });
  }
}
const sports = (floors, wall) => (S, [b]) => {
  const R = b.rings[0], H = 3.9, wood = floors === 2 && wall > 0x800000;
  S.flood = 0.3;
  S.prism(grow(R, -1.6), 0, floors * H, wall, wood ? { pat: [SLABS, 0.5, 30] } : { pat: [GLASS, 1.9, H], lit: 0.45 });
  for (let f = 1; f <= floors; f++) S.prism(grow(R, f === floors ? 0.9 : 0.3), f * H - 0.4, f * H + (f === floors ? 0.25 : 0), 0xf2efe6, { roof: f === floors ? 0xcfcabd : undefined });
  for (const E of S.around(R)) if (E.L > 9) E.fins(0.6, E.L - 0.6, Math.round(E.L / 5), 0.28, -0.3, 0.3, 0, floors * H - 0.4, 0xf2efe6);
};
/** Seven rows under a light roof, along the straight of the track. */
function stand(S) {
  const F = S.face([-398, 8606], [-376, 8522], [-460, 8560]), L = F.L;
  S.flood = 0.3, S.settle([F.at(0, 0), F.at(L, 0)]);
  for (let k = 0; k < 7; k++) F.box(4, L - 4, 2 + k * 0.85, 8.4, k ? 0.6 + (k - 1) * 0.45 : 0, 0.6 + k * 0.45, k % 2 ? 0xdedacd : 0x2f6fa8);
  F.fins(5, L - 5, 9, 0.35, 8.4, 8.9, 0, 8, 0xe6e3da), F.box(2, L - 2, 0.6, 9.4, 7.8, 8.2, 0xf2efe6);
  S.block(F.quad(3, L - 3, 1.5, 9.4));
}

/** Those that OpenStreetMap has no more use for than their outline are known by the number that the pieces of the map keep. */
const w = (...l) => l.map((n) => `w${n}`);
/** Name, about where, the houses of the map it takes the place of, recipe, and from how far one sees it: as in more.mjs, which has them in its list. */
export const ELLINIKO = [
  ['Πύργος του καζίνο', [-922, 9041], w(5128), casino, 9999],
  ['Γερανοί στο καζίνο', [-918, 9045], [], cranes(0, 2), 9999],
  ['Γερανοί στο Little Athens', [-830, 8480], [], cranes(2, 8), 3200],
  ['Γερανοί στο εμπορικό κέντρο', [870, 8740], [], cranes(8, 11), 3200],
  ['Γερανοί στην ακτή', [-515, 10585], [], cranes(11, 13), 3200],
  ['Στρογγυλά σπίτια', [-842, 8230], [], rounds, 1600],
  ['Κατοικίες στο πάρκο', [-740, 8480], [], blocks(BLOCKS), 1600],
  ['Κατοικίες στην Ποσειδώνος', [-1070, 8926], [], blocks(YARDS), 1500],
  ['Καμπύλη πολυκατοικία', [-712, 8792], [], bow, 2600],
  ['Εμπορικό κέντρο', [892, 8720], [], mall, 1500],
  ['Κατοικίες στην ακτή', [-552, 10580], [], blocks(COVE), 1500],
  ['Ανατολικός Αερολιμένας', [452, 9990], w(28142, 28205, 28217, 28220, 28224, 28200, 28221, 28176, 28210), terminal, 1800],
  ['Τζάμπο', [322, 10040], [], (S) => (S.settle([[322, 10040], [300, 10010]]), airliner(S, [340, 10072], 1.13 + Math.PI, JUMBO)), 1800],
  ['Τρικινητήριο', [1246, 9704], [], (S) => (S.settle([[1246, 9704]]), airliner(S, [1229, 9699], -1.2, TRIJET)), 1200],
  ['Πύργος ελέγχου', [140, 9540], w(23370, 23371), control, 2600],
  ['Υπόστεγα', [200, 8745], w(4325, 4323, 4326), hangars, 1200],
  ['Προβολείς', [-390, 8700], [], floodlights, 1500],
  ['Αποδυτήρια', [-308, 8775], w(4703), sports(2, 0xb98f62), 1200],
  ['Ξενώνας αθλητών', [-179, 8249], w(4704), sports(3, 0x3a464d), 1200],
  ['Κλειστό γυμναστήριο', [-78, 8495], w(4705), sports(2, 0x3a464d), 1200],
  ['Εξέδρα', [-388, 8564], [], stand, 900],
];
