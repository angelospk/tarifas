// Ramps cut into the ground, and what lies on the roof of the street below: done to the pieces of the map as they come in, by the list in
// levels.data.js. The road on the way down is part of the streets' own mesh: it costs no draw call.
import { CHUNK, X0, Z0 } from '../../tools/geo.mjs';
import { bound, GRASS, lay, meets, Q, WALK } from './grounds.js';
import { laid, WALL, WAYS } from './levels.js';

const ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8], hyp = Math.hypot;
const DASH = 3, GAP = 6; // metres of paint between two lanes, and without

/** The part of a street around it that is not on the ground any more: [way, how far along], or null. m: with so many metres to spare. */
const pit = (ways, x, z, m) => { for (const w of ways) { const s = w.on(x, z, m); if (s !== null && !w.double(s)) return true; } return false; };

/** c: a piece of the map; i, j: which. Notes in c.deck what the street below needs: { surf: [[four corners [x, z, dy], slope, way there, roofed]], marks: [[ax, az, ya, bx, bz, yb, how wide]] }. */
export function dig(c, i, j) {
  const ox = X0 + i * CHUNK, oz = Z0 + j * CHUNK, ways = WAYS.filter((w) => meets(w.box, ox, oz, 25));
  if (!ways.length) return;
  const sites = new Set(ways.map((w) => w.site)), here = (x, z) => x >= ox && x < ox + CHUNK && z >= oz && z < oz + CHUNK;
  const put = (to, from, polys) => { const l = polys.filter((p) => meets(bound(p), ox, oz)); if (l.length) lay(c, ox, oz, to, from, ...l); }, holes = [];
  for (const t of sites) for (const [name, to] of [['walk', WALK], ['grass', GRASS]]) put(to, name === 'walk' ? [0] : [WALK], t.lay[name].map((p) => p.map((v) => v / 10)));
  const surf = [], marks = [];
  for (const w of ways) {
    const K = w.shape(), at = (k, o) => [k.x + k.nx * o, k.z + k.nz * o];
    for (let n = 1; n < K.length; n++) {
      const a = K[n - 1], b = K[n], s = (a.s + b.s) / 2, roof = w.double(s);
      if (!roof && w.deep < 0) holes.push([...at(a, -a.l), ...at(b, -b.l), ...at(b, b.r + WALL), ...at(a, a.r + WALL)]);
      if (here((a.x + b.x) / 2, (a.z + b.z) / 2)) surf.push([[[...at(a, -a.l), a.dy], [...at(b, -b.l), b.dy], [...at(b, b.r + 0.05), b.dy], [...at(a, a.r + 0.05), a.dy]], (b.dy - a.dy) / (b.s - a.s), [(a.nz + b.nz) / 2, -(a.nx + b.nx) / 2], roof]);
    }
    // its lanes are painted anew all along: there are fewer than there were
    const line = (s0, s1, o, wide) => { const [ax, az] = w.point(s0, o), [bx, bz] = w.point(s1, o); if (here((ax + bx) / 2, (az + bz) / 2)) marks.push([ax, az, w.dy(s0), bx, bz, w.dy(s1), wide]); };
    for (let s = 12; s < w.len - 12 - DASH; s += DASH + GAP) for (let k = 1; k < w.lanes.length; k++) line(s, s + DASH, (w.lanes[k - 1] + w.lanes[k]) / 2, 0.12);
    for (let s = w.at[0] - 14; s < w.at[3] + 14; s += 5) for (const o of [w.r - 0.35, 0.35 - (w.mate ? Math.min(w.l, 3.8) : w.l)]) line(s, Math.min(s + 5, w.at[3] + 14), o, 0.12);
  }
  put(null, ALL, holes);
  c.deck = { surf, marks };
  const X = (v) => ox + v * Q, Z = (v) => oz + v * Q, keep = (S, n, f) => { if (!S) return S; const out = []; for (let q = 0; q < S.length; q += n) if (f(X(S[q]), Z(S[q + 1]), q)) for (let e = 0; e < n; e++) out.push(S[q + e]); return S.constructor.from(out); };
  const away = (m) => (x, z) => !pit(ways, x, z, m);
  c.s.stuff = keep(c.s.stuff, 4, away(0.9)), c.s.trees = keep(c.s.trees, 4, away(1.2)), c.s.lamps = keep(c.s.lamps, 4, away(0.7)), c.s.cars = keep(c.s.cars, 4, away(1.6)), c.s.signals = keep(c.s.signals, 5, away(0.5));
  // old paint: what ran along the way, and what crossed the hole or the new lawn
  const M = c.s.mark;
  c.s.mark = keep(M, 6, (ax, az, q) => {
    const bx = X(M[q + 2]), bz = Z(M[q + 3]), x = (ax + bx) / 2, z = (az + bz) / 2, l = hyp(bx - ax, bz - az) || 1;
    if (pit(ways, x, z, 0.4) || pit(ways, ax, az, 0) || pit(ways, bx, bz, 0) || laid(x, z)) return false;
    return !ways.some((w) => { const p = w.near(x, z); if (!p || p[0] < 8 || p[0] > w.len - 8 || p[1] > w.r + 1.6 || p[1] < -w.l) return false; const [, , ux, uz] = w.point(p[0]); return l > 1 && Math.abs(((bx - ax) * ux + (bz - az) * uz) / l) > 0.97; });
  });
  // kerbs: gone in the hole and round the roof, but for those that levels.mjs found round it anew
  const K = c.s.kerb, out = [], out2 = [];
  const edge = (x, z) => pit(ways, x, z, WALL + 0.1) || ways.some((w) => { const p = w.near(x, z); return p && p[0] > w.at[0] - 14.5 && p[0] < w.at[3] + 14.5 && p[1] < w.r + 3.6 && p[1] > -w.l - (w.mate ? 0.1 : 3.4) && beside(w, p); });
  const beside = (w, p) => (w.double(p[0]) ? p[1] < w.r + 1.9 : p[1] > w.r); // where the pavement was laid anew
  for (let k = 0; K && k < K.length; k += 4) {
    const ax = X(K[k]), az = Z(K[k + 1]), dx = X(K[k + 2]) - ax, dz = Z(K[k + 3]) - az, n = Math.max(1, Math.ceil(hyp(dx, dz) / 0.5));
    let from = null;
    const add = (q) => { if (from !== null) out.push(...[ax + (dx * from) / n - ox, az + (dz * from) / n - oz, ax + (dx * q) / n - ox, az + (dz * q) / n - oz].map((v) => Math.round(v / Q))), (from = null); };
    for (let q = 0; q < n; q++) edge(ax + (dx * (q + 0.5)) / n, az + (dz * (q + 0.5)) / n) ? add(q) : (from ??= q);
    add(n);
  }
  for (const t of sites) for (const k of t.kerb) if (here((k[0] + k[2]) / 20, (k[1] + k[3]) / 20)) out2.push(...k.map((v, e) => Math.round((v / 10 - (e % 2 ? oz : ox)) / Q)));
  if (K || out2.length) c.s.kerb = Int16Array.from([...out, ...out2]);
}
