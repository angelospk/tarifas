// The old airport at Ελληνικό, where the map knows only of streets in an empty field: earth instead of lawns, tracks for lorries instead of streets with pavements, what is left of a runway, hoardings
// and gates along the streets, and huts, heaps and machines among the houses that are being built (tools/elliniko.mjs). The worker lays it over the pieces of the map, as grounds.js does.
// airfield-plan.js is drawn by hand, airfield-map.js is worked out from it by tools/airfield.mjs.
import { CHUNK, X0, Z0, rnd } from '../../tools/geo.mjs';
import { lay, put } from './grounds.js';
import { type } from './letters.js';
import { FIELDS, LAWNS, RUNWAY, SITE, TRACK, inside } from './airfield-plan.js';
import { BOARDS, LINES, ROADS, THINGS, TREES } from './airfield-map.js';

const Q = 1 / 50, KERB = 0.14, hyp = Math.hypot;
const ASPHALT = 0, WALK = 1, GRASS = 3, WHITE = 0, YELLOW = 1; // layers of the ground, and paints
const PINE = 2, CYPRESS = 3, PLANE = 5, BUSH = 6, THICKET = 7; // sorts of trees, as in grounds.js
const bound = (r) => { const b = [1e9, 1e9, -1e9, -1e9]; r.forEach((v, k) => { b[k % 2] = Math.min(b[k % 2], v), b[2 + (k % 2)] = Math.max(b[2 + (k % 2)], v); }); return b; };
const meets = (b, ox, oz, m = 0) => b[0] < ox + CHUNK + m && b[2] > ox - m && b[1] < oz + CHUNK + m && b[3] > oz - m;
const here = (x, z, ox, oz) => x >= ox && x < ox + CHUNK && z >= oz && z < oz + CHUNK;
const AREA = SITE.map(bound).reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
const roads = ROADS.map(([hw, ...line]) => ({ hw, line, b: bound(line) })), lines = LINES.map(([kind, ...line]) => ({ kind, line, b: bound(line) }));
const frame = (x, z, h) => (u, v) => [x + u * Math.cos(h) - v * Math.sin(h), z + u * Math.sin(h) + v * Math.cos(h)]; // u: ahead, v: to the right

/** The track: two straights and two half circles, r from the middle of its bends. */
const oval = (r, n = 10) => { const [x, z, h] = TRACK, P = frame(x, z, h); return [1, -1].flatMap((s) => Array.from({ length: n + 1 }, (_, k) => { const w = -Math.PI / 2 + (Math.PI * k) / n; return P(s * (42.2 + r * Math.cos(w)), s * r * Math.sin(w)); })); };

/** Changes a piece of the map as it comes in. */
export function tend(c, i, j, fine) {
  const ox = X0 + i * CHUNK, oz = Z0 + j * CHUNK, { s } = c;
  if (!meets(AREA, ox, oz)) return;
  // the fields the map made up: earth here, and lawns where it is a park already
  const site = SITE.filter((r) => meets(bound(r), ox, oz)), lawns = LAWNS.filter((r) => meets(bound(r), ox, oz)), move = { site: [], grass: [] };
  for (const l of ['forest', 'grass', 'ground']) {
    const P = s[l + 'P'], I = s[l + 'I'], stay = [];
    if (P) for (let k = 0; k < I.length; k += 3) {
      const t = [0, 1, 2].map((e) => [P[I[k + e] * 2], P[I[k + e] * 2 + 1]]), x = ox + ((t[0][0] + t[1][0] + t[2][0]) / 3) * Q, z = oz + ((t[0][1] + t[1][1] + t[2][1]) / 3) * Q;
      const to = lawns.some((r) => inside(r, x, z)) ? 'grass' : site.some((r) => inside(r, x, z)) ? 'site' : l;
      to === l || (l === 'ground' && to === 'grass') ? stay.push(I[k], I[k + 1], I[k + 2]) : move[to].push(t);
    }
    if (P && stay.length < I.length) s[l + 'I'] = I.constructor.from(stay);
  }
  for (const l of ['site', 'grass']) if (move[l].length) put(c, l, move[l]);
  // tracks lie as deep as the street did, with a bank of earth on either side
  const near = roads.filter(({ b }) => meets(b, ox, oz, 6)), soft = [];
  for (const { hw, line } of near) along(line, (ax, az, bx, bz, ux, uz) => {
    const quad = (w, e) => [ax - ux * e - uz * w, az - uz * e + ux * w, bx + ux * e - uz * w, bz + uz * e + ux * w, bx + ux * e + uz * w, bz + uz * e - ux * w, ax - ux * e + uz * w, az - uz * e - ux * w];
    lay(c, ox, oz, 'track', [ASPHALT], quad(hw + 1.2, 1)), lay(c, ox, oz, 'site', [WALK], quad(hw + 3, 1.5));
  });
  const besides = (x, z, m) => near.some(({ hw, line, b }) => x > b[0] - 9 && x < b[2] + 9 && z > b[1] - 9 && z < b[3] + 9 && far(line, x, z) < hw + m), K = s.kerb || [], kerb = [];
  for (let k = 0; k < K.length; k += 4) (besides(ox + ((K[k] + K[k + 2]) / 2) * Q, oz + ((K[k + 1] + K[k + 3]) / 2) * Q, 1.3) ? soft : kerb).push(K[k], K[k + 1], K[k + 2], K[k + 3]);
  if (soft.length) (s.kerb = Int16Array.from([...kerb, ...soft])), (c.soft = soft.length / 4);
  if (near.length) for (const name of ['stuff', 'trees']) if (s[name]) s[name] = s[name].filter((_, k, S) => !besides(ox + S[k - (k % 4)] * Q, oz + S[k - (k % 4) + 1] * Q, 3.4));
  // the runway, and where aeroplanes stood
  for (const r of RUNWAY) if (meets(bound(r), ox, oz)) lay(c, ox, oz, 'tar', ['site'], r);
  // where people run
  const mark = [], line = (ax, az, bx, bz, wide, paint = WHITE) => { if (here((ax + bx) / 2, (az + bz) / 2, ox, oz)) mark.push(...[ax - ox, az - oz, bx - ox, bz - oz].map((v) => Math.round(v / Q)), wide, paint); };
  const round = oval(46.4);
  if (meets(bound(round.flat()), ox, oz)) {
    lay(c, ox, oz, 'run', [GRASS, 'site'], round.flat()), lay(c, ox, oz, 'pitch', ['run'], oval(36.5).flat());
    if (s.trees) s.trees = s.trees.filter((_, k, S) => !inside(round.flat(), ox + S[k - (k % 4)] * Q, oz + S[k - (k % 4) + 1] * Q));
    for (const r of fine ? [36.6, 39, 41.4, 43.8, 46.2] : [36.6, 46.2]) oval(r).forEach((p, k, l) => line(...p, ...l[(k + 1) % l.length], 8));
  }
  for (const [x, z, h, long, wide] of FIELDS) if (meets([x - 65, z - 65, x + 65, z + 65], ox, oz)) {
    const P = frame(x, z, h), L = long / 2, W = wide / 2, go = (...l) => { for (let k = 2; k < l.length; k += 2) line(...P(l[k - 2], l[k - 1]), ...P(l[k], l[k + 1]), 13); };
    go(-L, -W, L, -W, L, W, -L, W, -L, -W), go(0, -W, 0, W), go(...Array.from({ length: 13 }, (_, k) => [9.15 * Math.cos((k / 6) * Math.PI), 9.15 * Math.sin((k / 6) * Math.PI)]).flat());
    for (const e of [-1, 1]) go(e * L, -20.1, e * (L - 16.5), -20.1, e * (L - 16.5), 20.1, e * L, 20.1), go(e * L, -9.1, e * (L - 5.5), -9.1, e * (L - 5.5), 9.1, e * L, 9.1);
  }
  stripes(line);
  if (mark.length) s.mark = Int16Array.from([...(s.mark || []), ...mark]);
  const T = TREES[i + '_' + j];
  if (T) {
    // a phone gets one tall sort and one low one, those that the piece has anyway: each sort in each piece is drawn by itself
    const more = [], old = s.trees || [], most = (l) => l.map((v) => [v, old.reduce((n, q, k) => n + (k % 4 === 2 && q === v), 0)]).sort((a, b) => b[1] - a[1])[0][0], tall = most([PINE, CYPRESS, PLANE]), low = most([THICKET, BUSH]);
    for (let k = 0; k < T.length; k += 3) {
      const [x, z, v] = [0, 1, 2].map((e) => T.charCodeAt(k + e) - 40), at = (q, e) => Math.min(CHUNK / Q - 1, Math.round((q + 0.5 + 0.7 * (rnd(x, z, e + k) - 0.5)) * STEP));
      if (fine || k % 6) more.push(at(x, 0), at(z, 1), fine ? v % 10 : v % 10 < BUSH ? tall : low, 40 + 12 * Math.floor(v / 10));
    }
    s.trees = Int16Array.from([...(s.trees || []), ...more]);
  }
}
const STEP = CHUNK / Q / 80; // trees are kept by squares, eighty to a side: three letters each, for where it is and what it is
/** Along a line, stretch by stretch: from where to where, and which way that is. */
function along(line, f) {
  for (let k = 2; k < line.length; k += 2) { const [ax, az, bx, bz] = [line[k - 2], line[k - 1], line[k], line[k + 1]], l = hyp(bx - ax, bz - az); if (l > 0.05) f(ax, az, bx, bz, (bx - ax) / l, (bz - az) / l, l); }
}
function far(line, x, z) {
  let d = 1e9;
  along(line, (ax, az, bx, bz, ux, uz, l) => { const t = Math.max(0, Math.min(l, (x - ax) * ux + (z - az) * uz)); d = Math.min(d, hyp(x - ax - ux * t, z - az - uz * t)); });
  return d;
}
/** What was painted on the runway: the dashes along its middle, its ends, and the crosses that tell a pilot not to. */
function stripes(line) {
  const [ax, az, bx, bz, cx, cz, dx, dz] = RUNWAY[0], a = [(ax + bx) / 2, (az + bz) / 2], b = [(cx + dx) / 2, (cz + dz) / 2], L = hyp(b[0] - a[0], b[1] - a[1]), h = Math.atan2(b[1] - a[1], b[0] - a[0]), P = frame(...a, h);
  const go = (u, v, w, q, wide, paint) => line(...P(u, v), ...P(w, q), wide, paint);
  for (let u = 70; u < L - 90; u += 50) if (rnd(u, 3, 1) > 0.15) go(u, 0, u + 30, 0, 75);
  for (const e of [0, 1]) for (let k = 0; k < 12; k++) { const v = (k - 5.5) * 3.6 + Math.sign(k - 5.5) * 1.5, u = e ? L - 38 : 8; go(u, v, u + 30, v, 170); }
  for (const v of [-28, 28]) for (let u = 4; u < L - 20; u += 21) if (rnd(u, v, 2) > 0.2) go(u, v, u + 18, v, 60);
  for (const u of [120, L / 2, L - 130]) go(u - 14, -14, u + 14, 14, 240, YELLOW), go(u - 14, 14, u + 14, -14, 240, YELLOW);
}

const HIGH = 2.4, WALL = 2.1; // metres
/** What stops a cab: [ax, az, bx, bz] of every hoarding, hut and heap in this piece. */
export function walls(i, j) {
  const ox = X0 + i * CHUNK, oz = Z0 + j * CHUNK, out = [];
  if (!meets(AREA, ox, oz)) return out;
  for (const { line, b } of lines) if (meets(b, ox, oz)) split(line, (a, e) => { if (here((a[0] + e[0]) / 2, (a[1] + e[1]) / 2, ox, oz)) out.push([...a, ...e]); });
  for (const [sort, x, z, h] of THINGS) if (here(x, z, ox, oz)) {
    const [L, W] = SIZE[sort], P = frame(x, z, h / 100), q = [P(-L, -W), P(L, -W), P(L, W), P(-L, W)];
    q.forEach((a, k) => out.push([...a, ...q[(k + 1) % 4]]));
  }
  return out;
}
/** Along a line in stretches of up to fourteen metres. */
export const split = (line, f) => along(line, (ax, az, bx, bz, ux, uz, l) => { const n = Math.ceil(l / 14); for (let k = 0; k < n; k++) f([ax + (ux * l * k) / n, az + (uz * l * k) / n], [ax + (ux * l * (k + 1)) / n, az + (uz * l * (k + 1)) / n], ux, uz); });

const HILLS = 0x5f8050, FAR_HILLS = 0x9db59a, SKY = 0xbfd3dc, BACK = 0x8d9294, OLD = 0xc9bfa9, STEEL = 0x8f9496, DARK = 0x2a2e31, EARTH = 0x9c8059, GRAVEL = 0xb3ab9b, YELLOW_ = 0xd9a11f;
/** Half as long and half as wide as each of the things is, by their numbers in airfield-map.js. */
export const SIZE = [[4.2, 3.4], [2.6, 2.2], [3.1, 1.3], [3.1, 1.3], [3.6, 1.5], [4.1, 1.35], [3, 1], [2.4, 0.5], [1.8, 1.2], [6.2, 5]];
export const [HEAP, SMALL_HEAP, HUT, HUTS, DIGGER, TIPPER, PIPES, BLOCKS, PALLETS, BIG_HEAP] = SIZE.keys();

/** Draws them, into the mesh of the houses, so that they are seen from as far. quad(four corners, counter-clockwise from the front, its normal, its colour). */
export function draw(i, j, H, fine, quad) {
  const ox = X0 + i * CHUNK, oz = Z0 + j * CHUNK;
  if (!meets(AREA, ox, oz)) return;
  for (const { kind, line, b } of lines) if (meets(b, ox, oz)) split(line, (a, e, ux, uz) => {
    if (!here((a[0] + e[0]) / 2, (a[1] + e[1]) / 2, ox, oz)) return;
    // the street is on the left of who walks from a to e
    const ya = H(...a) + KERB, ye = H(...e) + KERB, n = [uz, 0, -ux], at = (p, y, o, up) => [p[0] + n[0] * o, y + up, p[1] + n[2] * o];
    const front = (o, y0, y1, col) => quad(at(e, ye, o, y0), at(a, ya, o, y0), at(a, ya, o, y1), at(e, ye, o, y1), n, col), rear = (o, y0, y1, col) => quad(at(a, ya, o, y0), at(e, ye, o, y0), at(e, ye, o, y1), at(a, ya, o, y1), [-n[0], 0, -n[2]], col);
    if (kind) {
      const col = [OLD, 0xbdb39e, 0xd3cab6][Math.floor(rnd(a[0], a[1], 3) * 3)];
      front(0.1, -0.5, WALL, col), rear(-0.1, -0.5, WALL, col), quad(at(e, ye, 0.13, WALL), at(a, ya, 0.13, WALL), at(a, ya, -0.13, WALL), at(e, ye, -0.13, WALL), [0, 1, 0], 0xe0d8c6);
      return;
    }
    // printed all over with hills under a sky; from behind it is sheet metal
    front(0.04, -0.4, HIGH, SKY), rear(0, -0.4, HIGH, BACK);
    for (const [o, low, more, m, col] of fine ? [[0.055, 1.05, 0.95, 5, FAR_HILLS], [0.07, 0.5, 0.75, 6, HILLS]] : [[0.07, 0.6, 0.9, 6, HILLS]]) {
      const [p, q] = [a, e].map((v) => low + more * rnd(v[0] * 10, v[1] * 10, m));
      quad(at(e, ye, o, -0.4), at(a, ya, o, -0.4), at(a, ya, o, p), at(e, ye, o, q), n, col);
    }
    if (fine) front(0.085, HIGH - 0.1, HIGH + 0.03, 0xeceae2);
  });
  for (const [sort, x, z, h] of THINGS) if (here(x, z, ox, oz)) thing(sort, x, H(x, z) + KERB, z, h / 100, rnd(x, z, 8), fine, quad);
}
/** To draw something at a place, turned by h, with u ahead, v to the right and y as its ground: where a point is, which way a side looks, and a box, whose top may be another colour.
    lean: how much further up its far end is than a level box would have it. */
export function shapes(x, y, z, h, quad) {
  const P = frame(x, z, h), at = (u, v, up) => { const [a, b] = P(u, v); return [a, y + up, b]; }, turn = (u, v) => [u * Math.cos(h) - v * Math.sin(h), 0, u * Math.sin(h) + v * Math.cos(h)];
  const box = (u0, u1, v0, v1, y0, y1, col, top = col, lean = 0) => {
    const c = (u, v, up) => at(u, v, up + (u === u1 ? lean : 0));
    quad(c(u0, v1, y0), c(u1, v1, y0), c(u1, v1, y1), c(u0, v1, y1), turn(0, 1), col), quad(c(u1, v0, y0), c(u0, v0, y0), c(u0, v0, y1), c(u1, v0, y1), turn(0, -1), col);
    quad(c(u1, v1, y0), c(u1, v0, y0), c(u1, v0, y1), c(u1, v1, y1), turn(1, 0), col), quad(c(u0, v0, y0), c(u0, v1, y0), c(u0, v1, y1), c(u0, v0, y1), turn(-1, 0), col);
    quad(c(u0, v1, y1), c(u1, v1, y1), c(u1, v0, y1), c(u0, v0, y1), [0, 1, 0], top);
  };
  return { at, turn, box };
}
export function thing(sort, x, y, z, h, q, fine, quad) {
  const { at, turn, box } = shapes(x, y, z, h, quad);
  /** A wheel in eight corners, its outside at v; e: on which side of the axle. */
  const wheel = (u, v, r, wide, e) => {
    const p = Array.from({ length: 8 }, (_, k) => { const w = ((k + 0.5) / 8) * 6.2832; return [u + e * r * Math.cos(w), r + r * Math.sin(w), w]; }), out = turn(0, e);
    for (const [a, b, c, d] of [[0, 1, 2, 3], [0, 3, 4, 7], [4, 5, 6, 7]]) quad(...[a, b, c, d].map((k) => at(p[k][0], v, p[k][1])), out, 0x1d1e1f);
    if (!fine) return;
    quad(at(u - e * 0.22, v + e * 0.02, r - 0.22), at(u + e * 0.22, v + e * 0.02, r - 0.22), at(u + e * 0.22, v + e * 0.02, r + 0.22), at(u - e * 0.22, v + e * 0.02, r + 0.22), out, 0x9a9da0);
    for (let k = 0; k < 8; k++) { const a = p[k], b = p[(k + 1) % 8], w = a[2] + 0.3927, n = turn(e * Math.cos(w), 0); n[1] = Math.sin(w); quad(at(a[0], v, a[1]), at(a[0], v - e * wide, a[1]), at(b[0], v - e * wide, b[1]), at(b[0], v, b[1]), n, 0x1d1e1f); }
  };
  const heap = (L, W, high, col, du = 0, dv = 0) => {
    const n = fine ? 10 : 6, ring = (r, up, m) => Array.from({ length: n }, (_, k) => { const w = (k / n) * 6.2832, b = r * (0.76 + 0.48 * rnd(x + k + du, z, m)); return at(du + (m === 3 ? 0.12 * L : 0) + Math.cos(w) * L * b, dv + Math.sin(w) * W * b, up * (m === 2 ? 0.8 + 0.4 * rnd(x, z + k, 5) : 1)); }), R = [ring(1.05, -0.3, 1), ring(0.6, high * 0.66, 2), ring(0.2, high, 3)];
    for (const [k, r] of R.slice(1).entries()) for (let e = 0; e < n; e++) { const w = ((e + 0.5) / n) * 6.2832, d = turn(Math.cos(w) * W, Math.sin(w) * L), l = hyp(d[0], d[2]) || 1, s = k ? 0.62 : 0.76, f = (e + 1) % n; quad(R[k][f], R[k][e], r[e], r[f], [(d[0] / l) * s, Math.sqrt(1 - s * s), (d[2] / l) * s], col); }
  };
  if (sort === HEAP || sort === SMALL_HEAP || sort === BIG_HEAP) {
    const col = q < 0.3 ? GRAVEL : q < 0.7 ? EARTH : 0x8a6f4d, up = 0.8 + 0.4 * q;
    if (sort === BIG_HEAP) heap(3.6, 3.4, 3.1 * up, col, -2.2, -1.2), heap(3.4, 3.2, 2.5 * up, col, 2.3, 1.1), heap(2.6, 2.2, 1.6 * up, col, -1, 2.6);
    else heap(...SIZE[sort], (sort === HEAP ? 2.2 : 1.3) * up, col);
  }
  else if (sort === HUT || sort === HUTS) for (let k = 0; k <= (sort === HUTS ? 1 : 0); k++) {
    const col = [0xe9e7df, 0xdfe3e4, 0x4d7ea8, 0xe9e7df][Math.floor(((q * 7) % 1) * 4)], b = k * 2.62;
    box(-3.03, 3.03, -1.22, 1.22, b, b + 2.55, col, 0xd2d0c8);
    for (const u of [-1.7, 1.1]) quad(at(u - 0.55, 1.24, b + 1), at(u + 0.55, 1.24, b + 1), at(u + 0.55, 1.24, b + 1.95), at(u - 0.55, 1.24, b + 1.95), turn(0, 1), DARK);
    if (fine) quad(at(-0.55, 1.24, b + 0.08), at(0.3, 1.24, b + 0.08), at(0.3, 1.24, b + 2.1), at(-0.55, 1.24, b + 2.1), turn(0, 1), 0x5f6c74), box(-3.06, 3.06, 1.2, 1.26, b + 2.4, b + 2.58, 0x9aa3a8);
  } else if (sort === DIGGER) {
    for (const v of [-1.25, 0.65]) box(-1.9, 1.9, v, v + 0.6, 0, 0.85, DARK, 0x3a3f42);
    box(-2, 1.1, -1.2, 1.2, 1, 2, YELLOW_), box(-0.5, 1.1, -1.2, -0.1, 2, 3.05, DARK, YELLOW_), box(0.9, 3.4, 0.1, 0.55, 1.6, 2.1, YELLOW_, YELLOW_, 2.1), box(3.3, 5.3, 0.15, 0.5, 3.6, 4.1, YELLOW_, YELLOW_, -2.4), box(4.8, 5.7, -0.25, 0.9, 0.5, 1.4, 0x55524c);
  } else if (sort === TIPPER) {
    const paint = [0xb4402e, 0xe8e6df, 0x2f5c86][Math.floor(q * 3)], bed = q * 5 % 1 < 0.5 ? 0x8f9496 : 0xb98234, slope = (e) => quad(...[[-3.7, 1.1, 2.16], [1.7, 1.1, 2.16], [1.1, 0, 2.7], [-3, 0, 2.7]].map(([u, v, up]) => at(e * (u + 1) - 1, e * v, up)), turn(0, e * 0.4).map((n, k) => (k === 1 ? 0.9 : n)), EARTH);
    box(-3.9, 3.9, -0.45, 0.45, 0.7, 1.1, DARK), box(3.9, 4.06, -1.2, 1.2, 0.5, 0.82, 0xcfcdc5), box(2.2, 3.9, -1.2, 1.2, 0.72, 1.72, paint), box(2.2, 2.5, -1.18, 1.18, 1.72, 2.9, paint), box(2.5, 3.75, -1.14, 1.14, 1.72, 2.74, DARK), box(2.45, 3.85, -1.2, 1.2, 2.74, 2.9, paint);
    box(-3.95, 1.95, -1.22, 1.22, 1.12, 2.16, bed), slope(1), slope(-1);
    if (fine) for (let u = -3.6; u < 1.9; u += 1.05) for (const v of [-1.3, 1.22]) box(u, u + 0.12, v, v + 0.08, 1.12, 2.2, bed);
    for (const u of [-3, -1.75, 2.95]) for (const e of [1, -1]) wheel(u, e * 1.24, 0.52, 0.3, e);
  } else if (sort === PIPES) {
    const col = q < 0.5 ? 0xb9b3a7 : 0xb5642f;
    for (const [v, up] of [[-0.66, 0], [0, 0], [0.66, 0], [-0.33, 0.56], [0.33, 0.56]]) box(-2.9, 2.9, v - 0.29, v + 0.29, up, up + 0.55, col, col);
  } else if (sort === BLOCKS) for (let k = 0; k < 3; k++) box(-2.3 + k * 1.55, -0.85 + k * 1.55, -0.28, 0.28, 0, 0.95, k % 2 ? 0xc6502e : 0xe6e3da);
  else for (const [u, v, up] of [[-0.95, 0, 0], [0.45, 0.1, 0], [-0.9, 0, 1.02]]) box(u - 0.6, u + 0.6, v - 0.5, v + 0.5, up + 0.12, up + 1, q < 0.5 ? 0xb9b3a7 : 0xb0654a, 0xd9d6cc);
}

/** What is printed on the hoardings. The first is a warning beside a gate. */
const WORDS = [
  ['ΠΡΟΣΟΧΗ', 'ΕΞΟΔΟΣ ΦΟΡΤΗΓΩΝ'], ['ΕΔΩ ΘΑ ΓΙΝΕΙ ΠΑΡΚΟ', 'ΕΔΩ ΟΧΙ'], ['ΣΥΝΤΟΜΑ ΚΟΝΤΑ ΣΑΣ', 'ΑΠΟ ΤΟ 2001'], ['ΔΥΑΡΙΑ ΜΕ ΘΕΑ', 'ΤΑ ΑΠΕΝΑΝΤΙ ΔΥΑΡΙΑ'], ['Η ΠΟΛΗ ΤΩΝ 15 ΛΕΠΤΩΝ', 'ΑΝ ΔΕΝ ΕΧΕΙ ΚΙΝΗΣΗ'],
  ['Η ΘΑΛΑΣΣΑ ΕΙΝΑΙ ΠΙΣΩ', 'ΑΠΟ ΤΟΝ ΓΕΡΑΝΟ'], ['ΟΙ ΑΦΙΞΕΙΣ ΚΑΘΥΣΤΕΡΟΥΝ', '25 ΧΡΟΝΙΑ'], ['ΤΕΛΕΥΤΑΙΑ ΔΙΑΜΕΡΙΣΜΑΤΑ', 'ΤΑ ΠΡΩΤΑ ΣΕ ΛΙΓΟ'],
];
/** As `boards` in seafront.js. */
export function boards(i, j, H) {
  const ox = X0 + i * CHUNK, oz = Z0 + j * CHUNK;
  return BOARDS.filter(([, x, z]) => here(x, z, ox, oz)).map(([k, x, z, h]) => {
    const n = [Math.cos(h / 1000), Math.sin(h / 1000)], warn = k === 0;
    return { key: `site${k}`, w: warn ? 256 : 512, h: warn ? 128 : 128, draw: (g) => paint(g, ...WORDS[k], warn), x: x - ox + n[0] * 0.12, y: H(x, z) + KERB + 1.42, z: z - oz + n[1] * 0.12, r: [n[1], -n[0]], hw: warn ? 1.5 : 3.5, hh: warn ? 0.75 : 0.875, lit: 0.12, gap: 0 };
  });
}
function paint(g, a, b, warn) {
  const W = warn ? 256 : 512;
  (g.fillStyle = warn ? '#e8b01e' : '#f3f1ea'), g.fillRect(0, 0, W, 128), (g.fillStyle = warn ? '#17181a' : '#2c5a49'), warn || g.fillRect(0, 0, 14, 128);
  g.textAlign = 'center';
  (g.font = type('plain', warn ? 44 : 46)), g.fillText(a, W / 2 + (warn ? 0 : 7), 60, W - 40), (g.font = type('plain', warn ? 25 : 32, 500)), g.fillText(b, W / 2 + (warn ? 0 : 7), 102, W - 40);
}
