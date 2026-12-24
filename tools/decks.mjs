// The bridges and underpasses of one chunk, as solid things: the road up there or down there, its walls, what it stands on. bridges.mjs says how high every street
// is, and only the south has any. Up to OPEN metres a road goes up on a solid ramp, above that on a slab with pillars; down it goes between two walls, and through a
// tunnel where something passes over it.
import * as G from './geo.mjs';
import { CLOSED, ctDifference, ctIntersection, ctUnion, offset, op, OPEN as ROUND, orient, ribbons, SC, slice, toC, tree, triangles } from './clip.mjs';
import { Decks, liftAt, onStreet, ROOM } from '../src/game/decks.js';

const NONE = 0.02, LOW = 0.25; // metres up or down that nobody sees, and that need no wall
const DEEP = 2.6, OPEN = 3.2, HIGH = 7.8; // metres: of two roads over each other each is in another of the BANDS between these
const BANDS = [[-99, -DEEP], [-DEEP, -NONE], [NONE, OPEN], [OPEN, HIGH], [HIGH, 99]], [PIT, CUT, RAMP, ...DECKS] = BANDS.keys();
const EDGE = 0.35, WALL = 0.3, RAIL = 0.85, SLAB = 0.9, ROOF = 0.5, KERB = 0.14; // metres: asphalt beyond the lanes, walls, how high they are, how thick a deck is, and the ground over a tunnel
const EVERY = 24; // metres between pillars
const SHORT = 6; // metres: a shorter piece of ground between two ramps goes with them
const TALL = 3.9; // metres that a road has to be down to have a pavement over it
const ASPHALT = 0, STONE = 9; // as the page numbers its LAYERS

const bandOf = (up) => (Math.abs(up) <= NONE ? null : BANDS.findIndex(([lo, hi]) => up >= lo && up < hi));

/** Notes how far along a street each of its points is, and the box around its asphalt. */
function measure(e) {
  const m = e.hw + 1, xs = e.pts.map((p) => p[0]), zs = e.pts.map((p) => p[1]);
  e.bb = [Math.min(...xs) - m, Math.min(...zs) - m, Math.max(...xs) + m, Math.max(...zs) + m];
  e.cum = [0];
  for (let k = 1; k < e.pts.length; k++) e.cum.push(e.cum[k - 1] + Math.hypot(xs[k] - xs[k - 1], zs[k] - zs[k - 1]));
}
const close = ({ bb }, x, z) => x > bb[0] && x < bb[2] && z > bb[1] && z < bb[3];
/** x, z so far along a street, and which way it goes there. */
function along(e, d) {
  let k = 1;
  while (k < e.cum.length - 1 && e.cum[k] < d) k++;
  const [ax, az] = e.pts[k - 1], [bx, bz] = e.pts[k], l = e.cum[k] - e.cum[k - 1] || 1, t = Math.min(1, (d - e.cum[k - 1]) / l);
  return [ax + (bx - ax) * t, az + (bz - az) * t, (bx - ax) / l, (bz - az) / l];
}
/** The part of a street between two places on it, as a street of its own. */
function part(e, from, to, high) {
  const ends = [from, to].map((d) => along(e, d).slice(0, 2)), pts = [ends[0], ...e.pts.filter((_, k) => e.cum[k] > from + 0.05 && e.cum[k] < to - 0.05), ends[1]];
  return { ...e, pts, len: to - from, from, high, ta: Math.max(0, e.ta - from), tb: Math.max(0, e.tb - (e.len - to)), sa: from === 0 ? e.sa : 0, sb: to === e.len ? e.sb : 0, whole: e };
}
/** A street cut where which(up) changes: [from, to, which]. */
function runs(e, which) {
  const n = e.up.length - 1, out = [];
  for (let k = 0; k < n; k++) {
    const w = which(e.up[k], e.up[k + 1]), last = out.at(-1);
    if (last?.[2] === w) last[1] = k + 1;
    else out.push([k, k + 1, w]);
  }
  return out.map(([a, b, w]) => [(a / n) * e.len, b === n ? e.len : (b / n) * e.len, w]);
}
/** The streets of a chunk, those with ramps in pieces: the ones on the ground, and the others, which are `high`. */
export function onGround(edges) {
  return edges.flatMap((e) => {
    if (!e.up) return [e];
    const all = [];
    for (const [a, b, high] of runs(e, (u, v) => Math.abs(u) > NONE || Math.abs(v) > NONE)) {
      const last = all.at(-1);
      if (last && (last[2] === high || (!high && b - a < SHORT))) last[1] = b;
      else all.push([a, b, high]);
    }
    return all.map(([a, b, high]) => part(e, a, b, high));
  });
}

/** c.edges: whole streets. Returns null, or what there is to draw and to run into, and where the ground is open. */
export function decksOf(c, ox, oz, H) {
  const { edges } = c, lifted = edges.filter((e) => e.up);
  if (!lifted.length) return null;
  edges.forEach(measure);
  const S = G.CHUNK, decks = new Decks({ edges }), square = [[{ X: 0, Y: 0 }, { X: S * SC, Y: 0 }, { X: S * SC, Y: S * SC }, { X: 0, Y: S * SC }]];
  const line = (e, a, b) => toC(part(e, a, b).pts, ox, oz);

  // ---- what they cover, band by band
  const paths = BANDS.map(() => []), tunnels = [], deep = [], clear = [];
  for (const e of lifted) {
    for (const [a, b, band] of runs(e, (u, v) => bandOf(Math.abs(u) > Math.abs(v) ? u : v))) {
      if (band === null) continue;
      paths[band].push([line(e, a, b), e.hw + EDGE]);
      if (band === PIT) for (const [c, d, on] of runs(e, (u, v) => Math.max(u, v) < -TALL)) if (on && c >= a - 0.1 && d <= b + 0.1) deep.push([line(e, c, d), e.hw + EDGE]);
      if (band === PIT && e.roof) tunnels.push([line(e, a, b), e.hw + EDGE + 0.5]);
      for (let d = a; d < b; d += 60) for (const r of offset([line(e, d, Math.min(b, d + 60))], e.hw + EDGE + 0.5, ROUND)) {
        const ring = r.map((p) => [p.X / SC + ox, p.Y / SC + oz]), xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
        clear.push({ rings: [ring], bb: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] });
      }
    }
  }
  const area = paths.map((p) => (p.length ? offset(offset(ribbons(p), 0.4, CLOSED), -0.4, CLOSED) : []));
  // a pit has a roof where a street, a ramp or the tram passes over it, and further down also under a pavement and where the map says that it is a tunnel
  const over = (e, beside) => [toC(e.pts, ox, oz), e.hw + beside], low = area[PIT].length ? onGround(edges).filter((e) => !e.high && e.cls < 6) : [];
  const above = [...ribbons(low.map((e) => over(e, 0.3))), ...area[RAMP], ...c.clear.map((t) => orient(toC(t.rings[0], ox, oz)))];
  const shade = deep.length ? op(ctIntersection, ribbons(deep), [...ribbons(low.map((e) => over(e, e.walk))), ...ribbons(tunnels)]) : [];
  const roofed = area[PIT].length ? op(ctIntersection, area[PIT], [...above, ...shade]) : [], pit = area[PIT].length ? op(ctDifference, area[PIT], roofed) : [];
  const holes = [...area[CUT], ...pit, ...area[RAMP]].map(orient);

  // ---- how high the road is
  /** Metres above the ground of the road in this band. */
  const level = (x, z, [lo, hi]) => {
    let best = -1e9, up = 0;
    for (const e of decks.near(x, z) || []) {
      const [d, s] = onStreet(e, x, z), u = liftAt(e, s), w = e.hw - d - 10 * Math.max(0, lo - u, u - hi);
      if (w > best) (best = w), (up = u);
    }
    return decks.at(x, z, up);
  };
  /** Is that inside another road at the same height, so that there is no wall? */
  const joined = (x, z, up) => edges.some((e) => {
    if ((e.cls >= 6 && !e.up) || !close(e, x, z)) return false;
    const [d, s] = onStreet(e, x, z), u = liftAt(e, s);
    return Math.abs(u - up) < 0.6 && d < e.hw + (Math.abs(u) > NONE ? EDGE - 0.15 : -0.05);
  });
  /** Where a wall from lo to hi would stand on another road, how high that road is: the wall may not be higher there. Some ramps have no room beside the next street. */
  const inTheWay = (a, b, lo, hi) => {
    for (const t of [0.5, 0.15, 0.85]) {
      const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, g = H(x, z);
      for (const e of edges) {
        if (e.cls >= 6 || !close(e, x, z)) continue;
        const [d, s] = onStreet(e, x, z), y = g + liftAt(e, s);
        if (d < e.hw - 0.5 && y + 2 > lo && y - 0.2 < hi) return y;
      }
    }
    return null;
  };
  // ---- drawn: x, z, y and layer of every corner, and three corners for every triangle
  const pos = [], idx = [], rails = [], q = (v) => Math.round(v * 50);
  const corner = (x, z, y, layer) => pos.push(q(x - ox), q(z - oz), q(y), layer) / 4 - 1;
  /** An upright face from a to b that looks to the south if b is east of a: y from [at a, at b] up to [at a, at b]. */
  const face = (a, b, from, to) => {
    if (to[0] - from[0] < 0.01 && to[1] - from[1] < 0.01) return;
    const v = [corner(...a, from[0], STONE), corner(...b, from[1], STONE), corner(...b, to[1], STONE), corner(...a, to[0], STONE)];
    idx.push(v[0], v[1], v[2], v[0], v[2], v[3]);
  };
  /** The same face seen from the other side. */
  const back = (a, b, from, to) => face(b, a, [from[1], from[0]], [to[1], to[0]]);
  /** The top of a wall between a, b and A, B. */
  const lid = (a, b, B, A, y) => {
    const v = [corner(...a, y[0], STONE), corner(...b, y[1], STONE), corner(...B, y[1], STONE), corner(...A, y[0], STONE)];
    idx.push(v[0], v[1], v[2], v[0], v[2], v[3]);
  };
  /** What a car runs into. */
  const stop = (a, b, lo, hi) => inTheWay(a, b, lo, hi) === null && rails.push(q(a[0] - ox), q(a[1] - oz), q(b[0] - ox), q(b[1] - oz), q(lo), q(hi));
  const metres = (r) => r.map((p) => [p.X / SC, p.Y / SC]);
  /** A flat thing that follows y(x, z). down: seen from below. */
  const plate = (polys, y, layer, down) => {
    for (const { outer, holes } of tree(ctIntersection, polys, square)) {
      const at = new Map(), vert = ([x, z]) => { const k = Math.round(x * 50) * 65536 + Math.round(z * 50); if (!at.has(k)) at.set(k, corner(x + ox, z + oz, y(x + ox, z + oz), layer)); return at.get(k); };
      for (const poly of slice(slice(slice(triangles(metres(outer), holes.map(metres)), (p) => p[0], 5), (p) => p[1], 5), (p) => p[0] + p[1], G.CELL)) {
        const ids = poly.map(vert);
        for (let i = 2; i < ids.length; i++) {
          let [a, b, d] = [ids[0], ids[i - 1], ids[i]];
          if (a === b || b === d || a === d) continue;
          const [ax, az, bx, bz, dx, dz] = [a, b, d].flatMap((v) => [pos[v * 4], pos[v * 4 + 1]]), turn = (bx - ax) * (dz - az) - (bz - az) * (dx - ax);
          if (!turn) continue;
          if (turn > 0 !== !!down) [b, d] = [d, b];
          idx.push(a, b, d);
        }
      }
    }
  };
  /** The outline of some shapes within this chunk, in short pieces, and which way the inside is. */
  const outline = (polys, each) => {
    const m = S * SC - 1;
    for (const { outer, holes } of tree(ctIntersection, polys, square)) for (const r of [outer, ...holes]) r.forEach((p, i) => {
      const o = r[(i + 1) % r.length];
      if ((p.X <= 1 && o.X <= 1) || (p.Y <= 1 && o.Y <= 1) || (p.X >= m && o.X >= m) || (p.Y >= m && o.Y >= m)) return;
      const a = [p.X / SC + ox, p.Y / SC + oz], b = [o.X / SC + ox, o.Y / SC + oz], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 4)), at = (k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
      if (l > 0.03) for (let k = 0; k < n; k++) each(at(k), at(k + 1), [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]);
    });
  };
  const inRoof = (x, z) => roofed.reduce((n, r) => n + G.pointInRing(x, z, r.map((p) => [p.X / SC + ox, p.Y / SC + oz])), 0) % 2 === 1;
  /** A wall with a top: the side towards the road from `lo` up, the other from `out` up. */
  const wall = (a, b, n, lo, out, hi) => {
    const y = inTheWay(a, b, Math.min(...lo, ...out), Math.max(...hi));
    if (y !== null) hi = hi.map((v, k) => Math.max(lo[k], Math.min(v, y)));
    const A = [a[0] - n[0] * WALL, a[1] - n[1] * WALL], B = [b[0] - n[0] * WALL, b[1] - n[1] * WALL];
    face(a, b, lo, hi), back(A, B, out, hi), lid(a, b, B, A, hi);
    stop(a, b, Math.min(...lo, ...out), Math.max(...hi));
  };

  area.forEach((polys, band) => {
    if (!polys.length) return;
    const up = (p) => level(...p, BANDS[band]), open = band > RAMP;
    plate(polys, (x, z) => H(x, z) + up([x, z]), ASPHALT);
    if (open) plate(polys, (x, z) => H(x, z) + up([x, z]) - SLAB, STONE, true);
    outline(polys, (a, b, n) => {
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], u = up(mid), g = [H(...a), H(...b)], y = [g[0] + up(a), g[1] + up(b)], plus = (l, by) => l.map((v) => v + by);
      if (joined(...mid, u)) {
        if (Math.abs(u) < 0.6) back(a, b, plus(g, -0.05), y), face(a, b, plus(y, -0.05), g); // it leaves another one, and is not quite as high any more
        if (band === RAMP && u > OPEN - 0.3) back(a, b, plus(g, -0.3), plus(y, -SLAB + 0.05)), stop(a, b, Math.min(...g), Math.min(...y) - SLAB); // where the slab begins
      } else if (Math.abs(u) < LOW) {
        face(a, b, plus(y, -0.05), y.map((v, k) => Math.max(v, g[k] + KERB))), back(a, b, plus(g, -0.1), y);
      } else if (open) {
        wall(a, b, n, plus(y, -0.05), plus(y, -SLAB), plus(y, RAIL));
      } else if (u > 0) {
        wall(a, b, n, plus(y, -0.05), plus(g, -0.3), plus(y, RAIL));
      } else if (band === PIT && inRoof(mid[0] + n[0] * 0.2, mid[1] + n[1] * 0.2)) {
        face(a, b, plus(y, -0.1), plus(g, -ROOF + 0.05)), stop(a, b, Math.min(...y), Math.min(...g) - ROOF);
      } else wall(a, b, n, plus(y, -0.1), plus(g, -0.1), plus(g, KERB + RAIL));
    });
  });
  if (roofed.length) {
    plate(roofed, (x, z) => H(x, z) - ROOF, STONE, true);
    outline(roofed, (a, b, n) => {
      const mid = [(a[0] + b[0]) / 2 - n[0] * 0.3, (a[1] + b[1]) / 2 - n[1] * 0.3];
      if (!lifted.some((e) => { const [d, s] = onStreet(e, ...mid); return liftAt(e, s) < -NONE && d < e.hw + EDGE; })) return; // that is a side of the tunnel, and not its mouth
      const g = [H(...a), H(...b)], hi = g.map((v) => v + KERB + RAIL), A = [a[0] + n[0] * WALL, a[1] + n[1] * WALL], B = [b[0] + n[0] * WALL, b[1] + n[1] * WALL];
      back(a, b, g.map((v) => v - ROOF), hi), face(A, B, g, hi), lid(A, B, b, a, hi);
      stop(a, b, Math.min(...g) - ROOF, Math.max(...hi));
    });
  }

  // ---- what the slabs stand on
  const lies = (e, x, z, r, up) => { const [d, s] = onStreet(e, x, z); return d < e.hw + r && liftAt(e, s) < up - ROOM; };
  const mine = (x, z) => x >= ox && x < ox + S && z >= oz && z < oz + S;
  for (const e of lifted) for (let d = EVERY / 2; d < e.len; d += EVERY) for (const by of [0, 3, -3, 6, -6, 9, -9]) {
    const s = d + by;
    if (s < 2 || s > e.len - 2 || liftAt(e, s) < OPEN + 0.6) continue;
    const [x, z, dx, dz] = along(e, s), half = Math.min(2.2, e.hw * 0.5), up = liftAt(e, s);
    const taken = (px, pz) => edges.some((f) => f !== e && f.cls < 6 && lies(f, px, pz, 1.2, up)) || c.clear.some((t) => G.pointInRing(px, pz, t.rings[0]));
    if ([-half, 0, half].some((v) => taken(x - dz * v, z + dx * v))) continue;
    if (!mine(x, z)) break;
    const at = (u, v) => [x + dx * u - dz * v, z + dz * u + dx * v], ring = [at(-0.5, -half), at(0.5, -half), at(0.5, half), at(-0.5, half)], top = H(x, z) + decks.at(x, z, up) - SLAB + 0.1;
    ring.forEach((a, k) => { const b = ring[(k + 1) % 4], g = Math.min(H(...a), H(...b)) - 0.3; face(b, a, [g, g], [top, top]), stop(a, b, g, top); });
    break;
  }
  const up = (e, x, z) => decks.at(x, z, liftAt(e, onStreet(e, x, z)[1]));
  return {
    pos, idx, rails, holes, clear, up,
    /** For a line across a road that is up or down: how high it is there. */
    across([x0, z0, x1, z1]) {
      const x = (x0 + x1) / 2, z = (z0 + z1) / 2, l = Math.hypot(x1 - x0, z1 - z0);
      const e = edges.find((e) => {
        const [d, s] = onStreet(e, x, z), [, , dx, dz] = along(e, s);
        return d < e.hw && Math.abs(dx * (x1 - x0) + dz * (z1 - z0)) < 0.3 * l;
      });
      return e?.up && Math.abs(up(e, x, z)) > NONE ? (px, pz) => up(e, px, pz) : undefined;
    },
  };
}
