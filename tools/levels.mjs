// Which streets go under others: node tools/levels.mjs writes src/world/levels.data.js from the list below and the map in public/map.
// The map knows only one ground, so the way down is cut into it when a piece of the city is put together (src/world/levels.js), and nobody
// has to load the map again. Run it after `npm run map`: streets are found by the places of their junctions, not by number.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ClipperLib from 'clipper-lib';
import earcut from 'earcut';
import * as G from './geo.mjs';
import { STEEP, WALL, Way } from '../src/world/levels.js';

/** ways: the junctions a street runs through, and between which of them it has a roof (under). deep: how far down, at its deepest. ramp: how long the ways down and up are.
    r, l: from the middle of the lanes to the wall on the right and on the left. pair: two one-way streets side by side share the wall between them. top: what lies on the roof. */
const LIST = [
  {
    name: 'Χαμοστέρνας', deep: -5.8, ramp: 108, r: 3.4, l: 4.2, lanes: [-1.7, 1.7], pair: true, top: 'grass',
    ways: [
      { through: [[-2910.3, 890.7], [-3067.6, 762.8], [-3127.2, 540.1], [-2986.8, 397]], under: [1, 2] },
      { through: [[-2994.5, 391.3], [-3132.5, 533.4], [-3073.2, 769.3], [-2917, 900.3]], under: [1, 2] },
    ],
  },
];

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), at = (f) => path.join(root, 'public/map', f);
const SC = 100, Q = 1 / 50, hyp = Math.hypot, { ctUnion, ctDifference, ctIntersection } = ClipperLib.ClipType, NZ = ClipperLib.PolyFillType.pftNonZero;
const toC = (pts) => pts.map(([x, z]) => ({ X: Math.round(x * SC), Y: Math.round(z * SC) }));
function op(type, subj, clip = [], tree) {
  const c = new ClipperLib.Clipper(), out = tree ? new ClipperLib.PolyTree() : new ClipperLib.Paths();
  c.AddPaths(subj, ClipperLib.PolyType.ptSubject, true), clip.length && c.AddPaths(clip, ClipperLib.PolyType.ptClip, true), c.Execute(type, out, NZ, NZ);
  return tree ? ClipperLib.JS.PolyTreeToExPolygons(out) : out;
}
function offset(paths, d, end = ClipperLib.EndType.etClosedPolygon, join = ClipperLib.JoinType.jtMiter) {
  const co = new ClipperLib.ClipperOffset(2, 12), out = new ClipperLib.Paths();
  return co.AddPaths(paths, join, end), co.Execute(out, d * SC), out;
}

/** The ground as the map has it: which layer is at a place. */
const chunks = new Map();
function layerAt(x, z) {
  const i = Math.floor((x - G.X0) / G.CHUNK), j = Math.floor((z - G.Z0) / G.CHUNK), k = i + '_' + j;
  if (!chunks.has(k)) {
    const b = fs.readFileSync(at(`c/${k}.bin`)), buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), n = new DataView(buf).getUint32(0, true), { s } = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
    const read = (l) => s[l] && new { i2: Int16Array, u2: Uint16Array, u4: Uint32Array }[s[l][0]](buf, 4 + n + s[l][1], s[l][2]);
    chunks.set(k, { P: read('asphaltP') || [], I: read('asphaltI') || [] });
  }
  const { P, I } = chunks.get(k), u = (x - G.X0 - i * G.CHUNK) / Q, v = (z - G.Z0 - j * G.CHUNK) / Q;
  for (let t = 0; t < I.length; t += 3) if (G.pointInRing(u, v, [0, 1, 2].map((e) => [P[I[t + e] * 2], P[I[t + e] * 2 + 1]]))) return 'asphalt';
  return null;
}

/** Leaves out the points of a ring that change it by less than m metres. */
function plain(ring, m) {
  const thin = (p) => {
    const a = p[0], b = p.at(-1), l = hyp(b.X - a.X, b.Y - a.Y) || 1;
    let far = 0, at = 0;
    for (let k = 1; k < p.length - 1; k++) { const d = Math.abs((b.X - a.X) * (p[k].Y - a.Y) - (b.Y - a.Y) * (p[k].X - a.X)) / l; if (d > far) (far = d), (at = k); }
    return far > m * SC ? [...thin(p.slice(0, at + 1)), ...thin(p.slice(at)).slice(1)] : [a, b];
  };
  const h = ring.reduce((n, p, k) => (hyp(p.X - ring[0].X, p.Y - ring[0].Y) > hyp(ring[n].X - ring[0].X, ring[n].Y - ring[0].Y) ? k : n), 0);
  return [...thin(ring.slice(0, h + 1)).slice(0, -1), ...thin([...ring.slice(h), ring[0]]).slice(0, -1)];
}
/** Cuts areas into few convex pieces, in decimetres. */
function pieces(paths) {
  const all = [];
  for (const { outer, holes } of op(ctUnion, paths.map((r) => plain(r, 0.12)).filter((r) => r.length > 2), [], true)) {
    const P = [outer, ...holes].flat().map((p) => [Math.round(p.X / 10), Math.round(p.Y / 10)]), cut = [];
    holes.reduce((n, h) => (cut.push(n), n + h.length), outer.length);
    const t = earcut(P.flat(), cut), area = (r) => G.ringArea(r.map((k) => P[k]));
    let list = Array.from({ length: t.length / 3 }, (_, k) => t.slice(k * 3, k * 3 + 3)).filter((r) => Math.abs(area(r)) > 0.5).map((r) => (area(r) < 0 ? r.reverse() : r));
    const convex = (r) => r.every((_, k) => { const [a, b, c] = [0, 1, 2].map((e) => P[r[(k + e) % r.length]]); return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) >= 0; });
    // two that share an edge become one, as long as that is convex
    for (let again = true; again; ) {
      again = false;
      search: for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) for (let k = 0; k < list[i].length; k++) {
        const a = list[i], b = list[j], n = b.indexOf(a[(k + 1) % a.length]);
        if (n < 0 || b[(n + 1) % b.length] !== a[k]) continue;
        const one = [...a.slice(k + 1), ...a.slice(0, k + 1), ...[...b.slice(n + 2), ...b.slice(0, n + 2)].slice(0, b.length - 2)];
        if (new Set(one).size < one.length || !convex(one)) continue;
        list = list.filter((_, q) => q !== i && q !== j), list.push(one), (again = true);
        break search;
      }
    }
    all.push(...list.map((r) => r.flatMap((k) => P[k])));
  }
  return all;
}

const graph = JSON.parse(fs.readFileSync(at('graph.json'))), H = G.makeHeight(Float32Array.from(new Int16Array(fs.readFileSync(at('height.bin')).buffer.slice(0)), (v) => v / 10));
const nodeAt = ([x, z]) => {
  let best = 1e9, n = -1;
  graph.edges.forEach((e) => { for (const [v, k] of [[e[0], 0], [e[1], e[9].length - 2]]) { const d = hyp(e[9][k] / 10 - x, e[9][k + 1] / 10 - z); if (d < best) (best = d), (n = v); } });
  if (best > 3) throw new Error(`no junction at ${x}, ${z}: the nearest is ${best.toFixed(1)} m away`);
  return n;
};
/** A street from junction to junction: [the streets of the map, its points in decimetres, how far along each junction is]. */
function trace(through) {
  const N = through.map(nodeAt), edges = [], pts = [], stops = [0];
  for (let k = 1; k < N.length; k++) {
    const e = graph.edges.find((q) => q[0] === N[k - 1] && q[1] === N[k]);
    if (!e) throw new Error(`no street from ${through[k - 1]} to ${through[k]}`);
    edges.push(e), pts.push(...(k > 1 ? e[9].slice(2) : e[9]));
    let s = 0;
    for (let q = 2; q < pts.length; q += 2) s += hyp(pts[q] - pts[q - 2], pts[q + 1] - pts[q - 1]) / 10;
    stops.push(s);
  }
  return { edges, pts, stops };
}

const SITES = LIST.map(({ name, deep, ramp, r, l, lanes, pair, top, ways }) => {
  const T = ways.map((w) => trace(w.through)), own = new Set(T.flatMap((t) => t.edges));
  const data = T.map((t, k) => { const [b, c] = ways[k].under.map((n) => t.stops[n]), at = [b - ramp, b, c, c + ramp].map((v) => +v.toFixed(1)); if (at[0] < 0 || at[3] > t.stops.at(-1)) throw new Error(`${name}: no room for a ramp of ${ramp} m`); return { pts: t.pts, at, deep, l, r, lanes }; });
  const W = data.map((d) => new Way(d));
  if (pair) (W[0].mate = W[1]), (W[1].mate = W[0]);
  // what other streets need of the ground
  const near = (e) => e[9].some((v, k) => k % 2 === 0 && W.some((w) => v / 10 > w.box[0] - 40 && v / 10 < w.box[2] + 40 && e[9][k + 1] / 10 > w.box[1] - 40 && e[9][k + 1] / 10 < w.box[3] + 40));
  const others = op(ctUnion, graph.edges.filter((e) => !own.has(e) && near(e)).flatMap((e) => offset([toC(Array.from({ length: e[9].length / 2 }, (_, k) => [e[9][k * 2] / 10, e[9][k * 2 + 1] / 10]))], e[5] / 10, ClipperLib.EndType.etOpenRound, ClipperLib.JoinType.jtRound)));
  // the roof, and what is left of the street beside the ramps, which are narrower than it was: to be paved
  const quads = [], side = [], TAPER = 14;
  W.forEach((w, k) => {
    const K = w.shape(), wide = (s) => { let e = 0; while (e < T[k].edges.length - 1 && T[k].stops[e + 1] < s - 0.01) e++; return T[k].edges[e][5] / 10 + 1.5; }, p = (q, o) => [q.x + q.nx * o, q.z + q.nz * o];
    for (let i = 1; i < K.length; i++) {
      const a = K[i - 1], b = K[i], m = (a.s + b.s) / 2, out = wide(m), left = w.mate ? [a.l + 0.02, b.l + 0.02] : [out, out];
      if (w.double(m)) quads.push(toC([p(a, -left[0]), p(b, -left[1]), p(b, out), p(a, out)]));
      else for (const f of w.mate ? [1] : [1, -1]) side.push(toC([p(a, f * ((f > 0 ? a.r : a.l) + WALL)), p(b, f * ((f > 0 ? b.r : b.l) + WALL)), p(b, f * out), p(a, f * out)]));
    }
    for (const [s, d] of [[w.at[0], -1], [w.at[3], 1]]) for (const f of w.mate ? [1] : [1, -1]) {
      const out = wide(s + d), at = (s, o) => { const [x, z] = w.point(s, o); return [x, z]; }; // it narrows bit by bit before them
      side.push(toC([at(s, f * ((f > 0 ? w.r : w.l) + WALL)), at(s, f * out), at(s + d * TAPER, f * out), at(s + d * TAPER, f * (out - 1.5))]));
    }
  });
  const both = (list) => offset(offset(list.map((q) => (ClipperLib.Clipper.Orientation(q) ? q : q.slice().reverse())), 0.3), -0.3); // without the gaps between them
  const clean = (paths) => op(ctIntersection, offset(offset(paths, -0.3), 0.32), paths);
  const roof = clean(op(ctDifference, both(quads), others)), beside = clean(op(ctDifference, both(side), others)), all = op(ctUnion, [...roof, ...beside]);
  const lawn = top === 'walk' ? [] : offset(offset(roof, -2.6), 0.6, undefined, ClipperLib.JoinType.jtRound);
  // a kerb wherever it meets a street that stays, that street to the right of it; the rings have their inside to the right
  const kerb = [];
  for (const ring of all) ring.forEach((a, k) => {
    const b = ring[(k + 1) % ring.length], ax = a.X / SC, az = a.Y / SC, bx = b.X / SC, bz = b.Y / SC, L = hyp(bx - ax, bz - az), n = Math.max(1, Math.round(L / 2)), dx = (bx - ax) / L, dz = (bz - az) / L;
    let from = null;
    const add = (q) => { if (from !== null) kerb.push([ax + (dx * L * q) / n, az + (dz * L * q) / n, ax + (dx * L * from) / n, az + (dz * L * from) / n].map((v) => Math.round(v * 10))), (from = null); };
    for (let q = 0; q < n; q++) {
      const t = ((q + 0.5) / n) * L, px = ax + dx * t + dz * 0.35, pz = az + dz * t - dx * 0.35;
      const open = !W.some((w) => w.on(px, pz, WALL) !== null && !w.double(w.on(px, pz, WALL))) && layerAt(px, pz) === 'asphalt';
      if (!open) add(q); else from ??= q;
    }
    add(n);
  });
  for (const w of W) { const K = w.shape(); let most = 0; for (let k = 1; k < K.length; k++) most = Math.max(most, Math.abs(H(K[k].x, K[k].z) + K[k].dy - H(K[k - 1].x, K[k - 1].z) - K[k - 1].dy) / (K[k].s - K[k - 1].s)); console.log(name, 'length', w.len.toFixed(0), 'at', w.at.join(' '), 'steepest', (most * 100).toFixed(1) + ' %', 'of it the ramp', ((Math.abs(deep) / ramp) * STEEP * 100).toFixed(1) + ' %'); }
  const tops = { walk: pieces(all), grass: pieces(lawn) }; // the lawn goes on top of the paving
  console.log(name, 'paved', tops.walk.length, 'lawn', tops.grass.length, 'kerbs', kerb.length);
  return { name, pair: !!pair, ways: data, lay: tops, kerb };
});
fs.writeFileSync(path.join(root, 'src/world/levels.data.js'), `// Written by tools/levels.mjs: streets below others. All places in decimetres, but how far along a way something is (at) in metres.\nexport const SITES = ${JSON.stringify(SITES)};\n`);
console.log((fs.statSync(path.join(root, 'src/world/levels.data.js')).size / 1024).toFixed(1), 'kB');
