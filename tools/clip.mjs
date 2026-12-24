// Shapes on the ground, for the workers that build the chunks: joined, cut out of each other, made wider, and cut into triangles.
import ClipperLib from 'clipper-lib';
import earcut from 'earcut';
import * as G from './geo.mjs';

export const SC = 100; // clipper works in whole centimetres
const { ptSubject, ptClip } = ClipperLib.PolyType;
export const { ctUnion, ctDifference, ctIntersection } = ClipperLib.ClipType;
const NZ = ClipperLib.PolyFillType.pftNonZero;
const RND = ClipperLib.JoinType.jtRound;
export const toC = (pts, ox, oz) => pts.map((p) => ({ X: Math.round((p[0] - ox) * SC), Y: Math.round((p[1] - oz) * SC) }));

export function op(type, subj, clip) {
  const c = new ClipperLib.Clipper();
  if (subj.length) c.AddPaths(subj, ptSubject, true);
  if (clip?.length) c.AddPaths(clip, ptClip, true);
  const out = new ClipperLib.Paths();
  c.Execute(type, out, NZ, NZ);
  return out;
}
export function tree(type, subj, clip) {
  const c = new ClipperLib.Clipper();
  if (subj.length) c.AddPaths(subj, ptSubject, true);
  if (clip?.length) c.AddPaths(clip, ptClip, true);
  const out = new ClipperLib.PolyTree();
  c.Execute(type, out, NZ, NZ);
  return ClipperLib.JS.PolyTreeToExPolygons(out);
}
/** Without corners that are no more than 10 cm from the line between their neighbours, or from each other. */
export const clean = (polys) => ClipperLib.Clipper.CleanPolygons(polys, 0.1 * SC).filter((r) => r.length > 2);

export function offset(paths, d, end) {
  const co = new ClipperLib.ClipperOffset(2, 12);
  co.AddPaths(paths, RND, end);
  const out = new ClipperLib.Paths();
  co.Execute(out, d * SC);
  return out;
}
export const OPEN = ClipperLib.EndType.etOpenRound;
export const BLUNT = ClipperLib.EndType.etOpenButt;
export const CLOSED = ClipperLib.EndType.etClosedPolygon;
/** list: lines, and how far to either side. end: how a line ends. */
export function ribbons(list, end = OPEN) {
  const groups = new Map();
  for (const [pts, hw] of list) {
    const k = Math.round(hw * 10);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(pts);
  }
  let all = [];
  for (const [k, paths] of groups) all = all.concat(offset(paths, k / 10, end));
  return all.length ? op(ctUnion, all) : [];
}
export const orient = (ring) => (G.ringArea(ring.map((p) => [p.X, p.Y])) > 0 ? ring : ring.slice().reverse());

// Splits a convex polygon by the lines f(p) = k * step.
export function slice(polys, f, step) {
  const out = [];
  for (const poly of polys) {
    let lo = Infinity, hi = -Infinity;
    const v = poly.map(f);
    for (const a of v) (lo = Math.min(lo, a)), (hi = Math.max(hi, a));
    let k = Math.floor(lo / step + 1e-7) + 1;
    let rest = poly, rv = v;
    for (; k * step < hi - 1e-6 * step; k++) {
      const c = k * step;
      const below = [], above = [], av = [];
      for (let i = 0; i < rest.length; i++) {
        const j = (i + 1) % rest.length;
        const p = rest[i], a = rv[i], q = rest[j], b = rv[j];
        if (a <= c) below.push(p);
        if (a >= c) above.push(p), av.push(a);
        if ((a < c && b > c) || (a > c && b < c)) {
          const t = (c - a) / (b - a);
          const m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
          below.push(m);
          above.push(m);
          av.push(c);
        }
      }
      if (below.length > 2) out.push(below);
      rest = above;
      rv = av;
      if (rest.length < 3) break;
    }
    if (rest.length > 2) out.push(rest);
  }
  return out;
}
/** Triangles, as lists of three corners, of a shape with holes. */
export function triangles(outer, inner) {
  const flat = [], holes = [];
  outer.forEach((p) => flat.push(p[0], p[1]));
  for (const h of inner) holes.push(flat.length / 2), h.forEach((p) => flat.push(p[0], p[1]));
  const t = earcut(flat, holes), tris = [];
  for (let i = 0; i < t.length; i += 3) tris.push([0, 1, 2].map((k) => [flat[t[i + k] * 2], flat[t[i + k] * 2 + 1]]));
  return tris;
}
